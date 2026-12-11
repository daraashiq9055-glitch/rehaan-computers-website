// A narrow projection of an admin application for a future student-owned view.
// This module does not publish records or grant access to applications.
import {receiptAllocations} from './tuition-ledger.js';
import {feeStatement} from './admin-fee-statement-model.js';
const text=value=>typeof value==='string'?value.trim():'';
const money=value=>Number.isFinite(Number(value))&&Number(value)>=0?Math.round(Number(value)*100)/100:0;
const dateKey=value=>/^\d{4}-\d{2}(-\d{2})?$/.test(value||'')?value:'';

export function studentNumbers(data){
 return {admissionNumber:text(data.admissionNumber),rollNumber:text(data.rollNumber)};
}

export async function writeLinkedStudentNumbers({transaction,viewReference,applicationId,data,now}){
 const account=data.studentPortalAccount;
 if(!account?.uid)return;
 if(typeof account.uid!=='string'||!/^[A-Za-z0-9:_-]{8,128}$/.test(account.uid))throw Error('Review the linked student account before changing its numbers.');
 const reference=viewReference(account.uid);
 const snapshot=await transaction.get(reference);
 const enabled=account.enabled===true&&data.status==='Approved'&&data.enrolmentStatus!=='Cancelled';
 const numbers=studentNumbers(data);
 if(!snapshot.exists()){
  if(enabled)transaction.set(reference,{uid:account.uid,applicationId,enabled,...studentViewFromApplication(data,applicationId),updatedAt:now});
  return;
 }
 const view=snapshot.data();
 if(view.uid!==account.uid||view.applicationId!==applicationId)throw Error('The student portal link points to another record. Review the link before changing its numbers.');
 transaction.update(reference,{'profile.admissionNumber':numbers.admissionNumber,'profile.rollNumber':numbers.rollNumber,...(enabled?{}:{enabled:false}),updatedAt:now});
}

export function studentViewFromApplication(data,applicationId=''){
 if(!data||data.status!=='Approved'||!text(data.admissionNumber))throw Error('Only approved students with admission numbers can have a student view.');
 const feePeriods=Object.entries(data.monthlyFees||{}).filter(([due])=>/^\d{4}-\d{2}-\d{2}$/.test(due)).map(([due,settled])=>{
  const concession=data.feeConcessions?.[due],waived=money((Number(concession?.concession)||0)/100);
  return {due,received:Math.max(0,money(settled)-waived),concession:waived};
 }).sort((a,b)=>b.due.localeCompare(a.due));
 const deleted=new Set(Object.keys(data.feeReceiptDeletions||{}));
 const receipts=Object.entries(data.feeReceipts||{}).filter(([id])=>!deleted.has(id)).map(([id,receipt])=>({id,number:text(receipt.number),date:dateKey(receipt.date),due:dateKey(receipt.due),amount:money((Number(receipt.amount)||0)/100),...(receipt.allocations?{allocations:receiptAllocations(receipt).map(row=>({due:row.due,amount:row.amount/100}))}:{})})).sort((a,b)=>b.date.localeCompare(a.date));
 const attendance=Object.entries(data.monthlyAttendance||{}).filter(([month])=>/^\d{4}-\d{2}$/.test(month)).map(([month,value])=>({month,attended:Number(value.days)||0,classes:Number(value.totalDays)||0,note:text(value.note)})).sort((a,b)=>b.month.localeCompare(a.month));
 const course=text(data.coursePreference||data.course),byCourse=data.learningProgress?.byCourse||{},saved=byCourse[encodeURIComponent(course)]||{};
 const topics=Array.isArray(saved.topics)?saved.topics.filter(item=>item&&typeof item.title==='string').map(item=>({title:text(item.title),done:item.done===true,...(item.program?{program:text(item.program)}:{}),...(item.requestStatus?{requestStatus:text(item.requestStatus),requestVersion:item.requestVersion||0}:{})})):[];
 let statement=null;
 try{
  const calculated=feeStatement({id:applicationId,data});
  if(calculated.reliable)statement={asOf:calculated.asOf,billed:calculated.totals.billed/100,received:calculated.totals.received/100,due:calculated.totals.due/100,monthlyTuition:calculated.rows.find(row=>!row.historical)?.billed/100||999};
 }catch{/* A disputed or incomplete fee record must not publish an estimated balance. */}
 return {
  profile:{name:text(data.fullName),email:text(data.email),address:text(data.address),qualification:text(data.qualification),gender:text(data.gender),...studentNumbers(data),dob:dateKey(data.dob),guardian:text(data.parentName),studentPhone:text(data.phone),guardianPhone:text(data.guardianPhone),course,batch:text(data.batch),joined:dateKey(data.admissionDate||data.approvedAt),status:text(data.studentLifecycle?.stage||'Active')},
  fees:{admissionStatus:text(data.payment?.status),admissionAmount:money(data.payment?.amount),periods:feePeriods,receipts,statement},
  attendance,
  journey:{course,topics,...(saved.currentProgram?{currentProgram:text(saved.currentProgram)}:{})}
 };
}
