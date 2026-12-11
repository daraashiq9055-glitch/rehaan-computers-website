import {indiaDay,paymentDetails} from './payment-service.js?v=20261130-release-audit';
import {receiptImageBlob as receiptPNG} from '/admin-features.js?v=20261116-receipts-1';
import {monthLabel,dateLabel} from '/admin-feature-model.js?v=20261102-settings-1';
import {allocateTuition,feePaise,firstFeeMonthOptions,openFeeRows,projectTuition} from '/tuition-ledger.js';
import {saveAllocatedMonthlyPayment} from '/admin-feature-store.js?v=20261116-receipts-1';

const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=paise=>'₹'+(paise/100).toLocaleString('en-IN',{maximumFractionDigits:2});
export function createPaymentUI(services) {
 return function recordPayment(id,data) {
  services.requireAdmin();
  const asOf=indiaDay(),uid=services.uid(),receiptId=crypto.randomUUID().replaceAll('-','');
  const firstOptions=firstFeeMonthOptions(data);
  const modal=services.createModal('rcTuitionModal',`<div class="admin-modal-card rc-payment-modal payment-modern">
   <button type="button" class="admin-modal-close" aria-label="Close">×</button>
   <p class="rc-pay-eyebrow">REHAAN COMPUTERS · MONTHLY TUITION</p><h3>Record tuition payment</h3>
   <div class="payment-student"><span>${e(String(data.fullName||'?').charAt(0))}</span><div><strong>${e(data.fullName||'Student')}</strong><small>ADM ${e(data.admissionNumber)}</small></div></div>
   <div class="rc-pay-stats"><div><span>Monthly fee</span><strong>₹999</strong></div><div><span>Balance through ${e(monthLabel(asOf.slice(0,7)))}</span><strong id="rcCurrentBalance">—</strong></div></div>
   <p id="rcCurrentFeeMonth" class="rc-pay-help"></p>
   <form id="rcPaymentForm" class="rc-payment-form"><div class="payment-input-grid">
    ${firstOptions.length?`<label>First tuition month<select id="rcFirstFeeMonth">${firstOptions.map(m=>`<option value="${m}">${e(monthLabel(m))}</option>`).join('')}</select></label>`:''}
    <label class="payment-advance"><span><input id="rcFeeAdvance" type="checkbox"> Include next month for an advance payment</span></label>
    <label class="payment-amount-label">Receiving now (₹)<input id="rcPaymentAmount" type="number" min="0.01" step="0.01" required></label>
    <label>Payment method<select id="rcPaymentMethod" required><option value="">Choose method</option><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Manually recorded</option></select></label>
    <label>Received date<input id="rcPaymentDate" type="date" value="${asOf}" max="${asOf}" required></label>
    <label>Reference (optional)<input id="rcPaymentReference" maxlength="60" placeholder="UPI / bank reference or cash note"></label>
    <label class="payment-note-label">Receipt note (optional)<input id="rcPaymentNote" maxlength="90"></label></div>
    <div class="payment-review"><span>OLDEST FEES PAID FIRST</span><div id="rcFeeAllocations"></div>
    <div><small>Balance after payment</small><b id="rcPaymentBalance">—</b></div></div>
    <button class="admin-save-btn" type="submit">Confirm &amp; Record Payment</button><p class="admin-modal-msg" id="rcPaymentMessage" role="status" hidden></p></form>
    <p class="rc-pay-help">Enter the date the money was received and review which months it covers. Admission fees are recorded separately.</p></div>`);
  const $=selector=>modal.querySelector(selector),form=$('#rcPaymentForm'),submit=form.querySelector('[type=submit]'),status=$('#rcPaymentMessage'),amountField=$('#rcPaymentAmount');
  const fields=[...form.querySelectorAll('input,select')];
  let billing;
  function update(reset=false){
    const firstMonth=$('#rcFirstFeeMonth')?.value||'',advance=$('#rcFeeAdvance').checked;
    if (!billing || billing.firstMonth!==firstMonth || billing.advance!==advance) {
      const statement=projectTuition({id,data},asOf,{firstMonth,advance});
      const rows=openFeeRows(statement,advance);
      const limit=rows.reduce((total,row)=>total+row.balance,0);
      const month=statement.rows.find(row=>row.month===asOf.slice(0,7))||
        statement.rows.find(row=>row.month===statement.first);
      $('#rcCurrentBalance').textContent=statement.reliable?money(statement.totals.due):'Review required';
      $('#rcCurrentFeeMonth').textContent=month?
        monthLabel(month.month)+' tuition · '+money(month.paid)+' recorded'+
          (statement.reliable?' · '+(month.balance>0?money(month.balance)+' remaining':'Paid'):''):
        '';
      billing={firstMonth,advance,statement,rows,limit};
    }
    const {statement,rows,limit}=billing;
    amountField.max=String(limit/100);
    if(reset)amountField.value=rows[0]?String(rows[0].balance/100):'';
    const amount=feePaise(amountField.value)||0;
    const applied=amount>0&&amount<=limit?allocateTuition(rows,amount):[];
    $('#rcFeeAllocations').innerHTML=statement.reliable?(applied.length?applied.map(row=>`<div><small>${e(monthLabel(row.month))} · Due ${e(dateLabel(row.key))}</small><b>${money(row.applied)}</b></div>`).join(''):
      rows.length?'Enter an amount to preview the allocation.':'No open fee balance for the selected months.') : e(statement.warnings.join(' '));
    $('#rcPaymentBalance').textContent=statement.reliable?money(Math.max(0,limit-amount)):'—';
    submit.disabled=!statement.reliable || applied.length===0;
    return {applied,amount,firstMonth,advance};
  }
  $('#rcFirstFeeMonth')?.addEventListener('change',event=>{
    if(event.target.value>asOf.slice(0,7))$('#rcFeeAdvance').checked=true;
    update(true);
  });
  $('#rcFeeAdvance').addEventListener('change',()=>update(true));
  amountField.addEventListener('input',()=>update());
  update(true);
  if(!Number(amountField.max)&&$('#rcFirstFeeMonth')?.value>asOf.slice(0,7)){
    $('#rcFeeAdvance').checked=true;update(true);
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(form.dataset.saved==='true'||form.dataset.pending==='true')return;
    const plan=update();
    let details;
    try{
      if(!plan.applied.length)throw Error('Enter a payment within the balance shown.');
      details=paymentDetails({method:$('#rcPaymentMethod').value,date:$('#rcPaymentDate').value,reference:$('#rcPaymentReference').value,note:$('#rcPaymentNote').value});
    }catch(error){status.hidden=false;status.className='admin-modal-msg err';status.textContent=error.message;return;}
    const split=plan.applied.map(row=>monthLabel(row.month)+' '+money(row.applied)).join('\n');
    if(!confirm(`Record ${money(plan.amount)} received from ${data.fullName||'student'} on ${details.date}?\n${split}`))return;
    form.dataset.pending='true';submit.disabled=true;fields.forEach(input=>input.disabled=true);
    modal._canClose=false;modal.querySelector('.admin-modal-close').disabled=true;
    let receipt;
    try {
      receipt=await saveAllocatedMonthlyPayment({...plan,asOf,details,db:services.db,ref:services.doc(services.db,'applications',id),
        counterRef:services.doc(services.db,'receiptCounters','tuition'),runTransaction:services.runTransaction,
        assertSession:()=>{services.requireAdmin();if(services.uid()!==uid)throw Error('Your session changed. Sign in and refresh.');},
        actor:uid,id,expectedAdmission:data.admissionNumber,expectedJoined:data.admissionDate||data.approvedAt||'',receiptId,
        expected:plan.applied.map(({key,paid,ledgerPaid,applied})=>({key,paid,ledgerPaid,applied}))});
    }catch(error){
      status.hidden=false;status.className='admin-modal-msg err';status.textContent='Payment not confirmed: '+error.message;
      form.dataset.pending='false';submit.disabled=false;fields.forEach(input=>input.disabled=false);
      modal._canClose=true;modal.querySelector('.admin-modal-close').disabled=false;return;
    }
    form.dataset.saved='true';form.dataset.pending='false';modal._canClose=true;modal.querySelector('.admin-modal-close').disabled=false;
    if(services.uid()!==uid||!modal.isConnected)return;
    status.hidden=false;
    status.className='admin-modal-msg ok';
    status.textContent='Payment saved. Receipt '+receipt.number+' issued.';
    const actions=document.createElement('div');
    actions.className='payment-saved-actions';
    const open=document.createElement('button'),download=document.createElement('button');
    open.type=download.type='button';
    open.className='admin-save-btn';
    open.textContent='Print / WhatsApp receipt';
    download.textContent='↓ Receipt image';
    open.onclick=()=>{services.closeModal(modal);services.openReceipt(receipt);};
    download.onclick=async()=>{
      download.disabled=true;
      try {
        const blob=await receiptPNG(receipt),url=URL.createObjectURL(blob),link=document.createElement('a');
        link.href=url;link.download=receipt.number+'.png';document.body.append(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      } catch {
        status.textContent+=' Image unavailable. Open the saved receipt to print.';
      } finally {
        download.disabled=false;
      }
    };
    actions.append(open,download);
    form.append(actions);
    try{await services.refreshStudent(id,uid);}catch{status.textContent+=' Refresh the register to see updated balances.';}
  });
 };
}
