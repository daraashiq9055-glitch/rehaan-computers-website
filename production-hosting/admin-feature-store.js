import {allocateTuition,feeMonthForDue,monthlyTuition,openFeeRows,projectTuition,receiptAllocations,validFeeDay} from './tuition-ledger.js';
import {indiaDay} from './admin-ui/payment-service.js?v=20261130-release-audit';
import {documentDefaults} from './admin-settings-state.js?v=20261102-settings-1';
// Admin-only persistence. Callers supply Firebase's transaction function and a
// session guard; no writes happen outside the transaction callback.
import {
  validateCard,
  indiaDate,
  makeReceipt,
  validateReceiptCorrection,
  receiptAuditSnapshot,
  validateReceiptDeletion,
} from "./admin-feature-model.js?v=20261102-settings-1";
import { canonicalRecord } from "./admin-records.js?v=20261102-settings-1";
function paise(value) {
  const number = Number(value);
  const cents = Math.round(number * 100);
  if (
    !Number.isFinite(number) ||
    number < 0 ||
    !Number.isSafeInteger(cents) ||
    Math.abs(number * 100 - cents) > 0.00001
  )
    throw Error(
      "The stored payment amount is invalid. Review this record before saving.",
    );
  return cents;
}
// Keep the legacy tuition summary aligned with the main fee balance.
async function writePilotSummary(transaction, db, id, data, due, paid, now) {
  if (data.admissionNumber !== '040' || data.status !== 'Approved' || data.enrolmentStatus === 'Cancelled') return;
  const current = {...data,monthlyFees:{...data.monthlyFees,[due]:paid}};
  await writeProjectedPilotSummary(transaction,db,id,current,now);
}
async function writeProjectedPilotSummary(transaction, db, id, data, now) {
  if (data.admissionNumber !== '040' || data.status !== 'Approved' || data.enrolmentStatus === 'Cancelled') return;
  const projected = projectTuition({id,data},indiaDay(new Date(now)));
  const {doc} = await import('https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js');
  transaction.set(doc(db,'studentFeeSummaries','ShnX2EUQARbWwD2plwEZhnLrbcZ2'),{admissionNumber:'040',pendingRupees:projected.totals.due/100});
}
export async function saveMarkCard({
  db,
  ref,
  runTransaction,
  assertSession,
  actor,
  card,
  expected,
  now = new Date().toISOString(),
}) {
  const clean = validateCard(card);
  const saved = { ...clean, updatedAt: now, updatedBy: actor };
  await runTransaction(db, async (transaction) => {
    assertSession();
    const snapshot = await transaction.get(ref);
    assertSession();
    if (!snapshot.exists())
      throw Error("Student record no longer exists. Refresh the register.");
    const data = snapshot.data();
    if (
      canonicalRecord(data.markCard ?? null) !==
      canonicalRecord(expected ?? null)
    )
      throw Error(
        "These marks changed in another session. Refresh and review before saving.",
      );
    transaction.update(ref, {
      markCard: saved,
      updatedAt: now,
      updatedBy: actor,
    });
  });
  return saved;
}
export async function saveMonthlyPayment({
  db,
  ref,
  runTransaction,
  assertSession,
  actor,
  id,
  due,
  amount,
  expectedPaid,
  expectedAdmission,
  expectedJoined,
  receiptId,
  counterRef = null,
  monthly = 999,
  now = new Date().toISOString(),
}) {
  if (!/^[a-f0-9]{32}$/.test(receiptId || ""))
    throw Error(
      "Receipt reference could not be generated. Close and reopen the payment form.",
    );
  const documentStyle = documentDefaults('receipt');
  const added = paise(amount),
    expected = paise(expectedPaid),
    fee = paise(monthly);
  if (!added || added > fee) throw Error("Enter a valid payment amount.");
  return runTransaction(db, async (transaction) => {
    assertSession();
    const snapshot = await transaction.get(ref);
    assertSession();
    if (!snapshot.exists()) throw Error("Student record no longer exists.");
    const data = snapshot.data();
    // A stable per-form ID makes retry after a lost acknowledgement idempotent.
    if(data.feeReceiptDeletions?.[receiptId])
      throw Error('This receipt was deleted. Reopen the payment form to record a new payment.');
    const recorded = data.feeReceipts?.[receiptId];
    if (recorded) {
      if (
        recorded.studentId !== id ||
        recorded.due !== due ||
        recorded.amount !== added
      )
        throw Error(
          "This receipt reference was already used for another payment. Refresh the register.",
        );
      return structuredClone(recorded);
    }
    if (
      data.status !== "Approved" ||
      !data.admissionNumber ||
      data.enrolmentStatus === "Cancelled"
    )
      throw Error("Student is no longer enrolled.");
    if (
      data.admissionNumber !== expectedAdmission ||
      (data.admissionDate || data.approvedAt || "") !== expectedJoined
    )
      throw Error(
        "Admission details changed. Close this form, refresh and review the fee date.",
      );
    const paid = paise(data.monthlyFees?.[due] ?? 0);
    if (paid !== expected)
      throw Error(
        "Payment record changed. Close this form, refresh and try again.",
      );
    if (paid + added > fee) throw Error("Payment exceeds remaining balance.");
    let sequence = null;
    if(counterRef){
      const counter = await transaction.get(counterRef);
      assertSession();
      const last = counter.exists() ? counter.data().last : 999;
      if(!Number.isSafeInteger(last)||last<999||last>=9999999)throw Error('Receipt numbering needs administrator review. No payment was saved.');
      sequence=last+1;
    }
    const receipt = makeReceipt({
      id,
      data,
      due,
      added: added / 100,
      total: (paid + added) / 100,
      monthly,
      receiptId,
      createdAt: now,
      createdBy: actor,
    });
    if(documentStyle)Object.assign(receipt,documentStyle);
    if(sequence!==null){receipt.number=String(sequence);transaction.set(counterRef,{last:sequence});}
    transaction.update(ref, {
      ["monthlyFees." + due]: (paid + added) / 100,
      ["feeReceipts." + receiptId]: receipt,
      updatedAt: now,
      updatedBy: actor,
    });
    await writePilotSummary(transaction, db, id, data, due, (paid + added) / 100, now);
    return receipt;
  });
}

function combinedReceiptBalances(data, receipt, expectedPaid) {
  const rows = receiptAllocations(receipt);
  if (!receipt.allocations || !rows.length) throw Error('The saved receipt breakdown needs review.');
  return rows.map(row => {
    const paid = paise(data.monthlyFees?.[row.due] ?? 0);
    if (paid !== paise(expectedPaid?.[row.due] ?? -1) || paid < row.amount)
      throw Error('The fee ledger changed. Refresh and review the balance.');
    const month = feeMonthForDue(row.due);
    const monthPaid = Object.entries(data.monthlyFees || {}).reduce((sum,[key,value])=>
      sum+(feeMonthForDue(key)===month?paise(value):0),0);
    return {...row,paid,monthPaid};
  });
}

// Receipt removal and its ledger reversal are one optimistic transaction.
// A small private marker prevents an acknowledged-late retry from restoring or
// subtracting the same payment again. It contains no printed student details.
export async function deleteReceipt({
  db, ref, runTransaction, assertSession, actor, id, receiptId, deletionId,
  input, expected, expectedPaid, now=new Date().toISOString(),
}) {
  const clean=validateReceiptDeletion(input),combined=expected?.allocations!==undefined;
  const paidExpected=combined?null:paise(expectedPaid);
  if(!/^[a-f0-9]{32}$/.test(receiptId||'')||!/^[a-f0-9]{32}$/.test(deletionId||'')||
     !actor||!id||expected?.id!==receiptId||expected?.studentId!==id||
     !Number.isSafeInteger(expected?.amount)||expected.amount<=0||
     !Number.isSafeInteger(expected?.billed)||expected.billed<=0||
     typeof expected?.due!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(expected.due)||
     !Number.isFinite(Date.parse(expected.due+'T00:00:00Z'))||
     new Date(expected.due+'T00:00:00Z').toISOString().slice(0,10)!==expected.due)
    throw Error('Invalid receipt deletion reference. Reopen the saved receipt.');
  const isMap=value=>value&&typeof value==='object'&&!Array.isArray(value);
  return runTransaction(db,async transaction=>{
    assertSession();const snapshot=await transaction.get(ref);assertSession();
    if(!snapshot.exists())throw Error('Student record no longer exists. Refresh the register.');
    const data=snapshot.data(),stored=data.feeReceipts?.[receiptId],marker=data.feeReceiptDeletions?.[receiptId];
    if(combined){
      if(!stored && marker?.id===deletionId && marker.by===actor && marker.reason===clean.reason &&
         marker.amount===expected.amount && marker.revision===(expected.revision||0) &&
         canonicalRecord(marker.ledgerBefore)===canonicalRecord(expectedPaid))
        return {receiptId,studentId:id,amount:expected.amount/100,monthlyFees:data.monthlyFees};
      if(!stored || marker || canonicalRecord(stored)!==canonicalRecord(expected))
        throw Error('This receipt changed. Refresh before deleting.');
      const rows = combinedReceiptBalances(data,stored,expectedPaid);
      const monthlyFees = {...data.monthlyFees}, feeReceipts = {...data.feeReceipts};
      delete feeReceipts[receiptId];
      const others = Object.values(feeReceipts).flatMap(receiptAllocations);
      for (const row of rows) {
        const remaining = row.paid - row.amount;
        const otherPaid = others.reduce((sum,other)=>sum+(other.due===row.due?other.amount:0),0);
        if (otherPaid>remaining) throw Error('Other receipts do not match the monthly ledger.');
        if (remaining===0) delete monthlyFees[row.due];
        else monthlyFees[row.due]=remaining/100;
      }
      transaction.update(ref,{monthlyFees,feeReceipts,updatedAt:now,updatedBy:actor,
        ['feeReceiptDeletions.'+receiptId]:{id:deletionId,by:actor,at:now,reason:clean.reason,
          amount:stored.amount,revision:stored.revision||0,ledgerBefore:expectedPaid}});
      await writeProjectedPilotSummary(transaction,db,id,{...data,monthlyFees,feeReceipts},now);
      assertSession();
      return {receiptId,studentId:id,amount:stored.amount/100,monthlyFees};
    }
    if(!stored){
      if(marker?.id===deletionId&&marker.by===actor&&marker.reason===clean.reason&&
         marker.amount===expected.amount&&marker.due===expected.due&&
         marker.revision===(expected.revision||0)&&marker.ledgerBefore===paidExpected)
        return {receiptId,studentId:id,due:marker.due,amount:marker.amount/100,totalPaid:paise(data.monthlyFees?.[marker.due]??0)/100};
      throw Error('Receipt was already deleted or no longer exists. Refresh the saved receipts.');
    }
    if(marker)throw Error('This receipt has conflicting deletion metadata. Refresh and review the record.');
    if(canonicalRecord(stored)!==canonicalRecord(expected))
      throw Error('This receipt changed in another session. Refresh and review before deleting.');
    if(!isMap(data.feeReceipts)||!isMap(data.monthlyFees)||(data.feeReceiptDeletions!==undefined&&!isMap(data.feeReceiptDeletions)))
      throw Error('The stored receipt or fee ledger needs review before deleting.');
    const paid=paise(data.monthlyFees[stored.due]??0);
    if(paid!==paidExpected)throw Error('The fee ledger changed. Refresh and review the balance before deleting.');
    if(paid<stored.amount)throw Error('The recorded monthly payment is smaller than this receipt. Review the ledger before deleting.');
    const total=paid-stored.amount,remaining={...data.feeReceipts};delete remaining[receiptId];
    let otherReceipts=0;
    for(const receipt of Object.values(remaining)){
      const lines=receiptAllocations(receipt);
      if(!lines.length && (receipt?.due===stored.due || receipt?.allocations?.some?.(row=>row?.due===stored.due)))
        throw Error('Another receipt for this month needs review. Nothing was deleted.');
      for(const line of lines) if(line.due===stored.due) otherReceipts+=line.amount;
    }
    if(!Number.isSafeInteger(otherReceipts)||otherReceipts>total)
      throw Error('The remaining receipts do not match the monthly ledger. Review the other payments before deleting.');
    const monthlyFees={...data.monthlyFees};
    if(total===0)delete monthlyFees[stored.due];else monthlyFees[stored.due]=total/100;
    transaction.update(ref,{
      feeReceipts:remaining,monthlyFees,
      ['feeReceiptDeletions.'+receiptId]:{id:deletionId,by:actor,at:now,reason:clean.reason,
        number:String(stored.number||stored.id),due:stored.due,amount:stored.amount,revision:stored.revision||0,
        ledgerBefore:paid,ledgerAfter:total},
      updatedAt:now,updatedBy:actor,
    });
    await writePilotSummary(transaction,db,id,data,stored.due,total/100,now);
    assertSession();return {receiptId,studentId:id,due:stored.due,amount:stored.amount/100,totalPaid:total/100};
  });
}

export async function correctReceipt({
  db,
  ref,
  runTransaction,
  assertSession,
  actor,
  receiptId,
  correctionId,
  input,
  expected,
  expectedPaid,
  now = new Date().toISOString(),
}) {
  const clean = validateReceiptCorrection(input,expected?.allocations?.length||1),
    paidExpected = expected?.allocations===undefined ? paise(expectedPaid) : null;
  if (
    !/^[a-f0-9]{32}$/.test(receiptId || "") ||
    !/^[a-f0-9]{32}$/.test(correctionId || "")
  )
    throw Error("Invalid correction reference. Reopen the receipt.");
  return runTransaction(db, async (transaction) => {
    assertSession();
    const snapshot = await transaction.get(ref);
    assertSession();
    if (!snapshot.exists()) throw Error("Student record no longer exists.");
    const data = snapshot.data(),
      stored = data.feeReceipts?.[receiptId];
    if (!stored) throw Error("Receipt no longer exists. Refresh the register.");
    const history = stored.amendments || [];
    if (!Array.isArray(history))
      throw Error("Receipt history needs review before editing.");
    const repeated = history.find((item) => item.id === correctionId);
    if (repeated) {
      const request = expected?.allocations ? {...clean,allocationAmounts:expected.allocations.map(row=>paise(input['amount-'+row.due]??row.amount/100))} : clean;
      if (canonicalRecord(repeated.request) !== canonicalRecord(request))
        throw Error(
          "This correction reference was already used. Reopen the receipt.",
        );
      return {
        receipt: structuredClone(stored),
        totalPaid: paise(data.monthlyFees?.[stored.due] ?? 0) / 100,
      };
    }
    if (canonicalRecord(stored) !== canonicalRecord(expected))
      throw Error(
        "This receipt changed in another session. Refresh and review before correcting.",
      );
    if (stored.allocations !== undefined) {
      const rows = combinedReceiptBalances(data,stored,expectedPaid);
      if (clean.amount !== stored.amount) throw Error('Use the per-month fields to correct a combined receipt.');
      const allocations = rows.map(row => {
        const amount = paise(input['amount-'+row.due] ?? row.amount/100);
        const change = amount-row.amount, receivedAtIssue = row.monthPaid+change;
        if (amount<=0 || receivedAtIssue>monthlyTuition || row.paid+change<amount)
          throw Error('Review the corrected amount for '+feeMonthForDue(row.due)+'.');
        return {due:row.due,amount,receivedAtIssue,balanceAtIssue:monthlyTuition-receivedAtIssue};
      });
      if (history.length>=100) throw Error('This receipt has reached the correction-history limit.');
      const changed = allocations.some((row,i)=>row.amount!==rows[i].amount);
      const receipt = {...stored,student:{...stored.student,name:clean.name,admission:clean.admission,course:clean.course},
        date:clean.date,method:clean.method,note:clean.note,revision:(stored.revision||0)+1,amendedAt:now,amendedBy:actor,
        ...(clean.paperColor?{paperColor:clean.paperColor}:{})};
      const monthlyFees={...data.monthlyFees};
      if (changed) {
        allocations.forEach((row,i)=>{monthlyFees[row.due]=(rows[i].paid+row.amount-rows[i].amount)/100;});
        Object.assign(receipt,{allocations,amount:allocations.reduce((sum,row)=>sum+row.amount,0),
          receivedAtIssue:allocations.reduce((sum,row)=>sum+row.receivedAtIssue,0),
          balanceAtIssue:allocations.reduce((sum,row)=>sum+row.balanceAtIssue,0),balanceBasis:'correction',balanceRecordedAt:now});
      }
      const request={...clean,allocationAmounts:allocations.map(row=>row.amount)};
      const before={...receiptAuditSnapshot(stored),allocations:stored.allocations};
      const after={...receiptAuditSnapshot(receipt),allocations:receipt.allocations};
      const ledgerBefore=rows.reduce((sum,row)=>sum+row.monthPaid,0);
      receipt.amendments=[...history,{id:correctionId,at:now,by:actor,reason:clean.reason,request,before,after,
        ledgerBefore,ledgerAfter:ledgerBefore+receipt.amount-stored.amount,amountDelta:receipt.amount-stored.amount}];
      transaction.update(ref,{['feeReceipts.'+receiptId]:receipt,updatedAt:now,updatedBy:actor,...(changed?{monthlyFees}:{})});
      await writeProjectedPilotSummary(transaction,db,stored.studentId,{...data,monthlyFees,feeReceipts:{...data.feeReceipts,[receiptId]:receipt}},now);
      return {receipt};
    }
    const paid = paise(data.monthlyFees?.[stored.due] ?? 0);
    if (paid !== paidExpected)
      throw Error(
        "The fee ledger changed. Refresh and review the current balance before correcting.",
      );
    if (
      !Number.isSafeInteger(stored.amount) ||
      stored.amount <= 0 ||
      !Number.isSafeInteger(stored.billed)
    )
      throw Error("Stored receipt values need review.");
    const delta = clean.amount - stored.amount,
      total = paid + delta;
    const feeMonth = feeMonthForDue(stored.due);
    const monthTotal = Object.entries(data.monthlyFees || {})
      .filter(([due]) => feeMonthForDue(due) === feeMonth)
      .reduce((sum,[,amount])=>sum+paise(amount),0) + delta;
    if (paid < stored.amount || total < clean.amount || monthTotal > stored.billed)
      throw Error(
        "This correction would make the monthly total invalid or exceed the monthly fee. Review the other payments first.",
      );
    if (history.length >= 100)
      throw Error(
        "This receipt has reached the correction-history limit. Review with the institute administrator.",
      );
    const receipt = {
      ...stored,
      student: {
        ...stored.student,
        name: clean.name,
        admission: clean.admission,
        course: clean.course,
      },
      date: clean.date,
      method: clean.method,
      note: clean.note,
      ...(clean.paperColor?{paperColor:clean.paperColor}:{}),
      amount: clean.amount,
      revision: (stored.revision || 0) + 1,
      amendedAt: now,
      amendedBy: actor,
    };
    if (delta !== 0) {
      receipt.receivedAtIssue = monthTotal;
      receipt.balanceAtIssue = stored.billed - monthTotal;
      receipt.balanceBasis = "correction";
      receipt.balanceRecordedAt = now;
    }
    const audit = {
      id: correctionId,
      at: now,
      by: actor,
      reason: clean.reason,
      request: clean,
      before: receiptAuditSnapshot(stored),
      after: receiptAuditSnapshot(receipt),
      ledgerBefore: paid,
      ledgerAfter: total,
      amountDelta: delta,
    };
    receipt.amendments = [...history, audit];
    const patch = {
      ["feeReceipts." + receiptId]: receipt,
      updatedAt: now,
      updatedBy: actor,
    };
    if (delta !== 0) patch["monthlyFees." + stored.due] = total / 100;
    transaction.update(ref, patch);
    await writePilotSummary(transaction, db, stored.studentId, data, stored.due, total / 100, now);
    return { receipt, totalPaid: total / 100 };
  });
}

// All allocations and the numbered receipts commit together.
export async function saveAllocatedMonthlyPayment(options) {
  const {db,ref,runTransaction,assertSession,actor,id,expectedAdmission,expectedJoined,
    receiptId,counterRef,amount,expected,asOf,advance,firstMonth,details,today=indiaDate(),
    now=new Date().toISOString()}=options;
  if(!/^[a-f0-9]{32}$/.test(receiptId)||!Number.isSafeInteger(amount)||amount<=0||!expected.length ||
    !validFeeDay(details?.date) || details.date>asOf ||
    !['Cash','UPI','Bank transfer','Manually recorded'].includes(details.method))
    throw Error('Open a new payment form and enter a valid amount.');
  const style=documentDefaults('receipt');
  return runTransaction(db,async tx=>{
    assertSession();
    const snapshot=await tx.get(ref);
    assertSession();
    if(!snapshot.exists())throw Error('Student record no longer exists.');
    const data=snapshot.data();
    if(data.feeReceiptDeletions?.[receiptId]) throw Error('This receipt was deleted. Refresh the register.');
    const saved = data.feeReceipts?.[receiptId];
    if(saved){
      const allocations = receiptAllocations(saved);
      if (saved.studentId !== id || saved.amount !== amount || allocations.length !== expected.length ||
          !allocations.every((row,i)=>row.due===expected[i].key && row.amount===expected[i].applied) ||
          saved.date!==details.date || saved.method!==details.method || saved.note!==details.note)
        throw Error('This payment reference was already used. Refresh the register.');
      return structuredClone(saved);
    }
    if(today!==asOf)throw Error('The payment form is from an earlier day. Reopen it before saving.');
    if(data.admissionNumber!==expectedAdmission || (data.admissionDate||data.approvedAt||'')!==expectedJoined)
      throw Error('Admission details changed. Reopen the payment form.');
    const statement=projectTuition({id,data},asOf,{firstMonth,advance});
    if(!statement.reliable)throw Error(statement.warnings[0]);
    const applied=allocateTuition(openFeeRows(statement,advance),amount);
    if(JSON.stringify(applied.map(({key,paid,ledgerPaid,applied})=>({key,paid,ledgerPaid,applied})))!==JSON.stringify(expected))
      throw Error('The fee balance changed. Refresh the register before recording payment.');
    const counter=await tx.get(counterRef);
    assertSession();
    const last=counter.exists()?counter.data().last:999;
    if(!Number.isSafeInteger(last)||last<999||last>=9999999)
      throw Error('Receipt numbering needs administrator review.');
    const patch={updatedAt:now,updatedBy:actor};
    if(firstMonth)patch.firstTuitionMonth=firstMonth;
    const balances={...data.monthlyFees};
    const allocations = applied.map(row => {
      const receivedAtIssue = row.paid + row.applied;
      return {due:row.key,amount:row.applied,receivedAtIssue,balanceAtIssue:monthlyTuition-receivedAtIssue};
    });
    const first = allocations[0];
    const receipt = makeReceipt({id,data,due:first.due,added:first.amount/100,total:first.receivedAtIssue/100,
      monthly:monthlyTuition/100,receiptId,createdAt:now,createdBy:actor});
    Object.assign(receipt,style,{date:details.date,method:details.method,note:details.note,number:String(last+1)});
    if (allocations.length > 1) {
      Object.assign(receipt,{allocations,amount,billed:monthlyTuition*allocations.length,
        receivedAtIssue:allocations.reduce((sum,row)=>sum+row.receivedAtIssue,0),
        balanceAtIssue:allocations.reduce((sum,row)=>sum+row.balanceAtIssue,0)});
    }
    for (const row of applied) {
      balances[row.key]=(row.ledgerPaid+row.applied)/100;
      patch['monthlyFees.'+row.key]=balances[row.key];
    }
    patch['feeReceipts.'+receiptId]=receipt;
    tx.set(counterRef,{last:last+1});
    tx.update(ref,patch);
    await writeProjectedPilotSummary(tx,db,id,{...data,firstTuitionMonth:firstMonth||data.firstTuitionMonth,monthlyFees:balances},now);
    return receipt;
  });
}
