export const monthlyTuition = 99900;
const dayMs = 86400000;
export const validFeeDay = value => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value + 'T00:00:00Z')) &&
  new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;

export function feePaise(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+(?:\.\d{1,2})?$/.test(value))) return null;
  const amount = Number(value) * 100, rounded = Math.round(amount);
  return Number.isSafeInteger(rounded) && rounded >= 0 && Math.abs(amount - rounded) < .00001 ? rounded : null;
}

export function shiftFeeMonth(month, offset) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 7);
}

export const feeMonthForDue = day => validFeeDay(day) ? shiftFeeMonth(day.slice(0,7), -1) : '';

function dueInMonth(month, day) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return month + '-' + String(Math.min(day, last)).padStart(2, '0');
}

const map = value => value && typeof value === 'object' && !Array.isArray(value);
const hasPayment = data => Object.values(data.monthlyFees || {}).some(v => (feePaise(v) || 0) > 0) ||
  Object.keys(data.feeReceipts || {}).length || Object.keys(data.feeReceiptDeletions || {}).length ||
  Object.keys(data.feeConcessions || {}).length;

// Older receipts have one due date. Combined receipts carry the same
// ledger allocation information for every month they cover.
export function receiptAllocations(receipt) {
  if (!validFeeDay(receipt?.due) || !Number.isSafeInteger(receipt.amount) || receipt.amount <= 0) return [];
  if (receipt.allocations === undefined) return [{due:receipt.due,amount:receipt.amount}];
  const rows = receipt.allocations;
  if (!Array.isArray(rows) || rows.length < 2 || rows[0]?.due !== receipt.due) return [];
  let total = 0, previous = '';
  for (const row of rows) {
    const month = feeMonthForDue(row?.due);
    if (!month || month <= previous || !Number.isSafeInteger(row.amount) || row.amount <= 0 ||
        row.amount > monthlyTuition) return [];
    total += row.amount;
    previous = month;
  }
  return total === receipt.amount ? rows : [];
}

export function firstFeeMonthOptions(data) {
  const joined = String(data.admissionDate || data.approvedAt || '').slice(0, 10);
  if (!validFeeDay(joined) || data.firstTuitionMonth || hasPayment(data)) return [];
  return [joined.slice(0, 7), shiftFeeMonth(joined.slice(0, 7), 1)];
}

export function projectTuition(entry, asOf, options = {}) {
  if (!validFeeDay(asOf)) throw Error('The statement date is invalid.');
  const data = entry.data || {}, joined = String(data.admissionDate || data.approvedAt || '').slice(0, 10);
  const warnings = [], unmatched = [], rows = [], groups = new Map();
  let reliable = true;
  const issue = message => { warnings.push(message); reliable = false; };
  const eligible = data.status === 'Approved' && Boolean(data.admissionNumber) && data.enrolmentStatus !== 'Cancelled';
  const dateReady = validFeeDay(joined) && joined <= asOf;
  const ledger = data.monthlyFees ?? {}, receipts = data.feeReceipts ?? {};
  if (!eligible) issue('Monthly billing needs an active approved admission.');
  if (!dateReady) issue('Review the admission date before relying on the balance.');
  if (!map(ledger)) issue('The stored monthly ledger needs review.');
  if (!map(receipts)) issue('Saved receipt metadata needs review.');
  const admissionMonth = joined.slice(0, 7);
  let first = options.firstMonth || data.firstTuitionMonth || admissionMonth;
  if (options.firstMonth && !firstFeeMonthOptions(data).includes(options.firstMonth)) issue('The first tuition month cannot be changed on this record.');
  if (!validFeeDay(first + '-01')) {
    issue('Review the first tuition month.');
    first = dateReady ? admissionMonth : '';
  }
  const todayMonth = asOf.slice(0, 7);
  const latest = options.advance ? shiftFeeMonth(todayMonth, 1) : todayMonth;
  const admissionDay = Number(joined.slice(8, 10));
  const recordedDays = new Set();
  const group = month => {
    if (!groups.has(month)) groups.set(month, { payments: new Map(), receipts: [] });
    return groups.get(month);
  };
  if (dateReady && eligible) {
    let month = first;
    for (let n = 0; month <= latest && n < 240; n++, month = shiftFeeMonth(month, 1)) group(month);
    if (month <= latest) issue('The history exceeds 240 tuition periods.');
    // A student may pay the first month before classes start.
    group(first);
  }
  for (const [key,value] of Object.entries(map(ledger) ? ledger : {})) {
    const paid = feePaise(value);
    if (!validFeeDay(key) || paid === null) {
      unmatched.push({key,amount:paid,stored:String(typeof value === 'object' ? 'Invalid amount' : value)});
      issue('An unmatched or invalid ledger entry needs review: ' + key + '.');
      continue;
    }
    const month = feeMonthForDue(key);
    if (paid === 0 && (month < first || month > latest) && !groups.has(month)) continue;
    group(month).payments.set(key,paid);
  }
  const seen = new Set();
  for (const receipt of Object.values(map(receipts) ? receipts : {})) {
    const allocations = receiptAllocations(receipt);
    if (!receipt || receipt.studentId !== entry.id || !/^[a-f0-9]{32}$/.test(receipt.id || '') ||
        seen.has(receipt.id) || !validFeeDay(receipt.due) || !validFeeDay(receipt.date) ||
        receipt.date > asOf || !allocations.length) {
      issue('A saved receipt needs review.');
      continue;
    }
    seen.add(receipt.id);
    if (Object.hasOwn(data.feeReceiptDeletions || {}, receipt.id)) continue;
    for (const allocation of allocations) {
      group(feeMonthForDue(allocation.due)).receipts.push({...allocation,date:receipt.date});
    }
    recordedDays.add(receipt.date);
  }
  if (eligible && dateReady) for (const [month, values] of [...groups.entries()].sort(([a],[b])=>a.localeCompare(b))) {
    const nominalDue = dueInMonth(shiftFeeMonth(month,1),admissionDay);
    const existingKeys = [...values.payments.keys()].sort();
    const key = values.payments.has(nominalDue) ? nominalDue : existingKeys[0] || nominalDue;
    const paid = [...values.payments.values()].reduce((sum,n)=>sum+n,0);
    const historical = month < first;
    if (historical && paid === 0 && values.receipts.length === 0) continue;
    const billed = historical ? paid : monthlyTuition;
    const balance = Math.max(0,billed-paid), credit = Math.max(0,paid-billed);
    const receipted = values.receipts.reduce((sum,r)=>sum+r.amount,0);
    const receiptsByDue = new Map();
    for (const receipt of values.receipts) {
      receiptsByDue.set(receipt.due, (receiptsByDue.get(receipt.due) || 0) + receipt.amount);
    }
    for (const [due, amount] of receiptsByDue) {
      if (amount > (values.payments.get(due) || 0)) issue('Receipt totals exceed the recorded payment for ' + due + '.');
    }
    if (credit) warnings.push('An overpayment for ' + month + ' is shown as credit for review.');
    rows.push({key,due:key,month,billed,paid,balance,credit,historical,
      upcoming:month>todayMonth,overdue:!historical && key<asOf && balance>0,
      status:historical?'Past payment':balance===0?'Paid':key<asOf?'Overdue':key===asOf?'Due today':month>todayMonth?'Upcoming':'Open',
      advancePaid:values.receipts.some(receipt=>receipt.date.slice(0,7)<month),
      receiptCount:values.receipts.length,legacyPaid:Math.max(0,paid-receipted),
      ledgerPaid:values.payments.get(key)??0, daysFromDue:Math.round((Date.parse(key)-Date.parse(asOf))/dayMs)});
  }
  const dueRows = rows.filter(row=>!row.upcoming && !row.historical);
  const totals={
    billed:dueRows.reduce((sum,r)=>sum+r.billed,0),
    received:rows.reduce((sum,r)=>sum+r.paid,0),
    due:dueRows.reduce((sum,r)=>sum+r.balance,0),
    upcoming:rows.filter(r=>r.upcoming).reduce((sum,r)=>sum+r.balance,0),
    credit:rows.reduce((sum,r)=>sum+r.credit,0),
    legacy:rows.reduce((sum,r)=>sum+r.legacyPaid,0)
  };
  if (!Object.values(totals).every(Number.isSafeInteger)) issue('Stored totals exceed the supported amount range.');
  return {rows,totals,oldest:dueRows.find(row=>row.balance>0)||null,joined,asOf,first,warnings:[...new Set(warnings)],unmatched,reliable,
    lastReceiptDate:[...recordedDays].sort().at(-1)||null};
}

export function openFeeRows(statement, advance = false) {
  const last = shiftFeeMonth(statement.asOf.slice(0, 7), advance ? 1 : 0);
  return statement.rows.filter(row=>!row.historical && row.month<=last && row.balance>0);
}

export function allocateTuition(rows, amount) {
  let remaining = amount;
  const allocations = [];
  for (const row of rows) {
    if (remaining <= 0) break;
    const applied = Math.min(row.balance,remaining);
    allocations.push({ ...row, applied });
    remaining -= applied;
  }
  if (remaining > 0) throw Error('The payment exceeds the selected fee balance.');
  return allocations;
}
