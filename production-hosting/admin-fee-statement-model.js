// Read-only monthly ledger projection. Amounts use integer paise; no persistence.
import {indiaDate,monthLabel,money} from './admin-feature-model.js?v=20261102-settings-1';
import {whatsappURL} from './admin-receipt-image.js?v=20261102-settings-1';
import {projectTuition,feePaise} from './tuition-ledger.js';
export function feeStatement(entry,asOf=indiaDate()){
    const data=entry.data||{},statement=projectTuition(entry,asOf);
    return {...statement,studentId:entry.id,rows:statement.rows.map(row=>({...row,label:monthLabel(row.month)})),
        oldest:statement.oldest?{...statement.oldest,label:monthLabel(statement.oldest.month)}:null,
        student:{name:String(data.fullName||'Unnamed student'),admission:String(data.admissionNumber||'Not assigned'),course:String(data.coursePreference||data.course||'Not recorded'),phone:String(data.phone||'')},
        admission:{status:String(data.payment?.status||'Not recorded'),amount:feePaise(data.payment?.amount)}};
}
export function statementWhatsApp(statement){
    if(!statement.reliable)return null;
    return whatsappURL(statement.student.phone,["*REHAAN COMPUTERS*","*MONTHLY FEE STATEMENT*","",'Student: '+statement.student.name,'Admission: '+statement.student.admission,'Statement date: '+statement.asOf,'','*TOTAL DUE: '+money(statement.totals.due)+'*',statement.oldest?'Oldest unpaid month: '+statement.oldest.label+' · '+money(statement.oldest.balance):'No unpaid fees are due as of this statement.',statement.totals.upcoming?'Upcoming fees (separate from total due): '+money(statement.totals.upcoming):'',...statement.rows.filter(row=>row.balance>0&&!row.upcoming).slice(0,12).map(row=>row.label+': '+money(row.balance)+' · due '+row.key),statement.rows.filter(row=>row.balance>0&&!row.upcoming).length>12?'More unpaid months are listed in the full statement.':'','','Based on recorded monthly payments. Admission fee is separate.','The full statement image shows every listed month.'].filter(line=>line!==null).join('\n'));
}
