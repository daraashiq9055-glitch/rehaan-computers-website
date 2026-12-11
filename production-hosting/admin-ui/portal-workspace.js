import {showAttachmentPreview} from '/student-portal-updates.js';
import {reviewServiceConfig} from '/student-review-service.js';
import {renderReviewQuiz,renderReviewPublishing,renderReviewStatus,renderGroupInvite} from './portal-review-ui.js?v=elite-master-v2';
import {renderBroadcast} from './portal-broadcast-ui.js?v=20261130-release-audit';
import {progressOf} from './journey-service.js?v=20261130-release-audit';
import {studentPrograms as programs,orderedJourneyRows} from '/student-programs.js?v=20261130-journey-order';
import {renderQuizWorkshop,clearQuizDrafts} from './portal-quiz-workshop.js?v=20261130-release-audit';
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>Number.isFinite(Number(value))?'₹'+Number(value).toLocaleString('en-IN'):'Not recorded';
const quick=[['create','Create Student Login'],['broadcast','Centre Update'],['updates','Private Student Update'],['journey','Learning Journey'],['messages','Messages'],['whatsapp','WhatsApp Group'],['fees','Fees & Receipts'],['attendance','Attendance'],['quiz','Quiz Centre']];
const productStyle=document.createElement('link');productStyle.rel='stylesheet';productStyle.href='/rc-learn-admin.css?v=20261204-exams-production-v1';document.head.append(productStyle);
const category={notice:'Announcements',homework:'Homework',notes:'Class notes',exam:'Exams',result:'Results'};
const official=data=>data.learningProgress?.byCourse?.[encodeURIComponent(data.coursePreference||data.course||'')];
const normalizeSearch=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').trim().toLowerCase();
function studentMatches(value){
 const needle=normalizeSearch(value);
 if(!needle)return ()=>true;
 const terms=needle.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 return ({data})=>{
  const name=normalizeSearch(data.fullName);
  return (terms.length>0&&terms.every(term=>name.includes(term)))
   ||normalizeSearch(data.admissionNumber).includes(needle)
   ||normalizeSearch(data.studentPortalAccount?.username).includes(needle);
 };
}
let activeDialog=null;
document.addEventListener('admin-session-cleared',()=>{activeDialog?.close();clearQuizDrafts();});
export function renderPortalWorkspace({host,app,query,setQuery,openAttendance}){
 const state=app.snapshot(),live=app.portalRows?.()||[],linked=state.records.filter(row=>row.data.studentPortalAccount?.uid);
 const eligible=state.records.filter(row=>row.data.studentPortalAccount?.uid||(row.data.status==='Approved'&&row.data.admissionNumber));
 const previousSearch=host.querySelector('#portalSearch');
 const selection=previousSearch===document.activeElement&&previousSearch
  ?[previousSearch.selectionStart,previousSearch.selectionEnd,previousSearch.selectionDirection]:null;
 const portalLoading=app.portalDataReady?.()===false;
 const liveById=new Map(live.map(row=>[row.id,row]));
 const liveFor=id=>liveById.get(id);
 const matches=linked.map(row=>{
  const current=liveFor(row.id),view=current?.view,attendance=view?.attendance?.[0];
  return {id:row.id,account:row.data.studentPortalAccount,enabled:(view?.enabled??row.data.studentPortalAccount.enabled)===true,
   unread:Number(current?.unread)||0,due:Number(view?.fees?.statement?.due)||0,attendance,
   confirmations:(official(row.data)?.topics||[]).filter(topic=>topic.requestStatus==='requested').length};
 });
 const scoped=(label,action,entries,empty,detail,total=entries.length)=>({
  label,action,value:total,empty,entries:new Map(entries.map(row=>[row.id,{detail:detail(row),month:row.attendance?.month}]))
 });
 const login=row=>(row.account.username||'Username unavailable')+' · '+(row.enabled?'Active':'Disabled');
 const unread=matches.filter(row=>row.unread>0),confirmations=matches.filter(row=>row.confirmations>0);
 const metrics=[
  scoped('Linked students','access',matches,'No students are linked to the portal.',login),
  scoped('Active accounts','access',matches.filter(row=>row.enabled),'No active portal accounts.',login),
  scoped('Unread messages','messages',unread,'No unread student messages.',row=>row.unread+' unread',unread.reduce((sum,row)=>sum+row.unread,0)),
  scoped('Fee attention','fees',matches.filter(row=>row.due>0),'No pending fees in the loaded portal records.',row=>money(row.due)+' pending'),
  scoped('Attendance attention','attendance',matches.filter(({attendance:a})=>a?.classes>0&&a.attended/a.classes<.75),
   'No students are below 75% in the latest recorded period.',({attendance:a})=>a.attended+' / '+a.classes+' classes · '+a.month),
  scoped('Teacher confirmations','journey',confirmations,'No teacher confirmations are pending.',
   row=>row.confirmations+' pending',confirmations.reduce((sum,row)=>sum+row.confirmations,0)),
  {label:'Quiz readiness',action:'quiz',value:reviewServiceConfig.enabled?'Check bank':'Locked'}
 ];
 host.innerHTML=`<div class="portal-workspace-head"><span class="records-kicker">RC LEARN · MANAGEMENT</span><h2>Student Portal</h2><p>Access, classwork and student support.</p></div><div class="portal-admin-stats">${metrics.map(({label,value},index)=>{const waiting=portalLoading&&[3,4,5].includes(index);return `<button type="button" data-portal-metric="${index}" aria-haspopup="dialog" ${waiting?'disabled':''}><small>${e(label)}</small><b>${waiting?'Loading…':e(value)}</b></button>`;}).join('')}</div><div class="portal-quick-actions" aria-label="Student Portal actions">${quick.map(([key,label])=>`<button type="button" data-portal-quick="${key}">${label}</button>`).join('')}</div><section class="portal-admin-notifications"><h3>Student messages</h3>${live.filter(row=>row.unread>0).map(row=>`<button type="button" data-portal-quick="messages" data-notification-student="${e(row.id)}">${e(state.records.find(item=>item.id===row.id)?.data.fullName||'Student')} · ${row.unread} unread</button>`).join('')||'<p>No unread student messages.</p>'}</section><div class="portal-toolbar"><label class="portal-search">Find a student<input id="portalSearch" type="search" placeholder="Name, admission number or username" value="${e(query)}"></label><span>Attendance attention: below 75% of recorded classes. Missing records are not counted as absent.</span></div><div class="portal-admin-list"></div><section class="portal-quiz-management"><span class="records-kicker">QUIZ CENTRE</span><h3>Quiz Centre</h3><p>Review questions and readiness before any weekly quiz opens. Public activation remains off.</p><div class="quiz-centre-actions"><button type="button" data-portal-quick="quiz">Question Bank</button><button type="button" data-portal-quick="quiz">Weekly Quiz Schedule</button><button type="button" data-portal-quick="quiz">Leaderboard &amp; Results</button></div></section>`;
 const search=host.querySelector('#portalSearch'),list=host.querySelector('.portal-admin-list');
 function updateResults(value){
  list.innerHTML=eligible.filter(studentMatches(value)).map(row=>{
 const data=row.data,account=data.studentPortalAccount,current=liveFor(row.id),view=current?.view,attendance=view?.attendance?.[0],enabled=(view?.enabled??account?.enabled)===true;
 return `<article class="portal-student-card" data-portal-student="${e(row.id)}"><header><span class="portal-initial">${e((data.fullName||'S').charAt(0))}</span><div><h3>${e(data.fullName)}</h3><small>ADM ${e(data.admissionNumber)} · ${e(account?.username||'No login yet')}</small></div><span class="portal-state ${enabled?'enabled':''}">${account?(enabled?'Active':'Disabled'):'Not linked'}</span></header><dl><div><dt>Currently learning</dt><dd>${e(official(data)?.currentProgram||'Not selected')}</dd></div><div><dt>Fee pending</dt><dd>${view?.fees?.statement?money(view.fees.statement.due):portalLoading?'Loading…':'Awaiting review'}</dd></div><div><dt>Attendance</dt><dd>${attendance?`${attendance.attended} / ${attendance.classes||'—'} · ${e(attendance.month)}`:portalLoading?'Loading…':'Not recorded'}</dd></div><div><dt>Unread messages</dt><dd>${current?.unread??'—'}</dd></div><div><dt>Last data update</dt><dd>${view?.updatedAt?e(new Date(view.updatedAt).toLocaleString('en-IN')):'Not synced'}</dd></div></dl>${current?.error?`<p role="alert">${e(current.error)}</p>`:''}<div class="portal-card-actions">${[['profile','Open profile'],['access','Login access'],['updates','Update / homework'],['fees','Fees / receipt'],['attendance','Attendance'],['journey','Journey'],['messages','Message'],...(account?[['toggle',enabled?'Disable':'Restore']]:[])].map(([key,label])=>`<button type="button" data-portal-action="${key}">${label}</button>`).join('')}</div></article>`;
  }).join('')||'<p>No students match your search.</p>';
 }
 search.oninput=()=>{
  setQuery(search.value);
  updateResults(search.value);
 };
 list.onclick=event=>{
  const button=event.target.closest('[data-portal-action]');
  if(button)openPortalDrawer(app,button.dataset.portalAction,button.closest('[data-portal-student]').dataset.portalStudent,'',{openAttendance});
 };
 updateResults(query);
 if(selection){
  search.focus({preventScroll:true});
  search.setSelectionRange(...selection);
 }
 host.querySelectorAll('.quiz-centre-actions button').forEach((button,index)=>button.dataset.quizRoute=['bank','schedule','results'][index]);
 const quizSummary=host.querySelector('.portal-quiz-management');host.querySelector('.portal-admin-notifications').before(quizSummary);
 host.querySelectorAll('[data-portal-quick]').forEach(button=>button.onclick=()=>openPortalDrawer(app,button.dataset.portalQuick,button.dataset.notificationStudent||'',button.dataset.quizRoute));
 host.querySelectorAll('[data-portal-metric]').forEach(button=>button.onclick=()=>{
  const metric=metrics[Number(button.dataset.portalMetric)];
  openPortalDrawer(app,metric.action,'',metric.action==='quiz'?'bank':'',{scope:metric.entries?metric:null,openAttendance});
 });
}
export function openPortalDrawer(app,action,id='',quizRoute='',{scope=null,openAttendance}={}){
 activeDialog?.close();const actor=app.identity()?.uid;if(!actor)return;
 if(action==='attendance'&&!scope){
  if(id&&openAttendance){openAttendance(id,app.portalRows?.().find(row=>row.id===id)?.view?.attendance?.[0]?.month);return;}
  document.querySelector('[data-section="attendance"]')?.click();return;
 }
 const dialog=document.createElement('dialog');activeDialog=dialog;dialog.className='portal-management-dialog';dialog.setAttribute('aria-labelledby','portalDrawerTitle');
 dialog.innerHTML=`<header><div><small>RC LEARN · ADMIN</small><h2 id="portalDrawerTitle">${e(scope?.label||quick.find(row=>row[0]===action)?.[1]||({profile:'Student profile',toggle:'Portal access',journey:'Learning checklist',fees:'Fees and receipts'}[action])||'Student Portal')}</h2></div><button type="button" data-close aria-label="Close management panel">×</button></header><div class="portal-drawer-body"><div class="portal-picker"></div><div class="portal-drawer-content"></div></div>`;
 document.body.append(dialog);let stop=null,busy=false,generation=0;
 const content=dialog.querySelector('.portal-drawer-content'),valid=()=>dialog.isConnected&&app.identity()?.uid===actor;
 const close=()=>{if(!busy)dialog.close();};dialog.querySelector('[data-close]').onclick=close;
 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});dialog.addEventListener('close',()=>{stop?.();dialog.querySelectorAll('input[type=password]').forEach(input=>input.value='');dialog.replaceChildren();dialog.remove();if(activeDialog===dialog)activeDialog=null;});dialog.showModal();
 if(action==='review'){renderReviewStatus(content,app);return;}
 if(action==='broadcast'){if(reviewServiceConfig.enabled)renderReviewPublishing(content,app);else renderBroadcast(content,app);return;}
 if(action==='quiz'){if(reviewServiceConfig.enabled)renderReviewQuiz(content,app);else renderQuizWorkshop(content);if(quizRoute)content.querySelector(`[data-review-route="${quizRoute}"],[data-workshop="${quizRoute}"]`)?.click();return;}
 if(action==='whatsapp'){renderGroupInvite(content,app);return;}
 const records=()=>app.snapshot().records.filter(row=>{
  if(scope)return scope.entries.has(row.id);
  const data=row.data;
  return action==='create'?data.status==='Approved'&&data.admissionNumber&&!data.studentPortalAccount?.uid&&data.enrolmentStatus!=='Cancelled':
   data.studentPortalAccount?.uid||data.status==='Approved'&&data.admissionNumber;
 });
 const picker=dialog.querySelector('.portal-picker');
 if(scope&&!records().length){picker.hidden=true;content.textContent=scope.empty;return;}
 picker.innerHTML='<label>Search student<input type="search" placeholder="Name or admission number"></label><label>Student<select aria-label="Choose student"></select></label>';
 const select=picker.querySelector('select'),search=picker.querySelector('input');
 const matchesSearch=()=>records().filter(studentMatches(search.value));
 function options(){
  select.innerHTML='<option value="">Select a student</option>'+matchesSearch().map(row=>`<option value="${e(row.id)}" ${row.id===id?'selected':''}>${e(row.data.fullName)} · ADM ${e(row.data.admissionNumber)}</option>`).join('');
 }
 function selectStudent(value){
  if(busy||!valid())return;
  if(value&&scope&&action==='attendance'&&openAttendance){
   dialog.close();openAttendance(value,scope.entries.get(value)?.month);return;
  }
  id=value;select.value=id;void draw();
 }
 search.oninput=()=>{if(busy)return;id='';options();void draw();};
 select.onchange=()=>selectStudent(select.value);
 options();
 async function task(callback,success,selector='.portal-action-status'){
  if(busy||!valid())return;busy=true;dialog.setAttribute('aria-busy','true');picker.inert=true;
  const fields=[...content.querySelectorAll('button:enabled,input:enabled,select:enabled,textarea:enabled')];
  fields.forEach(node=>node.disabled=true);const status=content.querySelector(selector);if(status)status.textContent='Saving…';const version=generation;
  try{await callback();if(valid()&&version===generation&&status)status.textContent=success;return true;}
  catch(error){if(valid()&&version===generation&&status)status.textContent=error.message||'Could not save. Please retry.';return false;}
  finally{busy=false;if(valid()){dialog.removeAttribute('aria-busy');picker.inert=false;fields.forEach(node=>node.disabled=false);}}
 }
 async function draw(){stop?.();stop=null;const version=++generation;const entry=records().find(row=>row.id===id);if(!entry&&scope){
  const rows=matchesSearch();
  content.innerHTML=rows.length?`<ul class="portal-metric-list">${rows.map(row=>`<li><button type="button" data-metric-student="${e(row.id)}">
   <strong>${e(row.data.fullName||'Student')}</strong><span>ADM ${e(row.data.admissionNumber||'—')} · ${e(scope.entries.get(row.id).detail)}</span>
  </button></li>`).join('')}</ul>`:'<p class="portal-empty">No students match your search.</p>';
  content.querySelectorAll('[data-metric-student]').forEach(button=>button.onclick=()=>selectStudent(button.dataset.metricStudent));
  return;
 }
 if(!entry){content.innerHTML=records().length?'<p class="portal-empty">Choose a student to continue.</p>':('<p class="portal-empty">'+(action==='create'?'No approved, numbered students are waiting for a login.':'No eligible students are available.')+'</p>');return;}
 const data=entry.data,account=data.studentPortalAccount,current=app.portalRows?.().find(row=>row.id===id),view=current?.view;
 const heading=`<div class="portal-selected-student"><strong>${e(data.fullName)}</strong><span>Admission ${e(data.admissionNumber)}</span></div>`;
 content.innerHTML=heading;const status='<p role="status" class="portal-action-status"></p>';
 if(action==='create'||action==='access'||action==='toggle'){
  if(!account){content.innerHTML+=`<form id="portalCreateLogin"><label>Student username<input name="username" autocomplete="off" minlength="4" maxlength="24" required></label><label>Temporary password<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></label><small>Password is cleared after entry and never shown in the student list.</small><button type="submit">Create linked student login</button>${status}</form>`;const form=content.querySelector('form');form.onsubmit=event=>{event.preventDefault();const username=form.elements.username.value,password=form.elements.password.value;void task(async()=>{try{await app.portalManage('create',id,{username,password});}finally{form.elements.password.value='';}},'Student login created and linked. You can now sign in with these credentials.');};}
  else{content.innerHTML+=`<dl><dt>Username</dt><dd>${e(account.username)}</dd><dt>Access</dt><dd>${(view?.enabled??account.enabled)?'Enabled':'Disabled'}</dd></dl><div class="portal-drawer-actions"><button type="button" id="portalToggleAccess">${(view?.enabled??account.enabled)?'Disable access':'Restore access'}</button><button type="button" id="portalRefreshData">Refresh student data</button></div><details class="portal-recovery"><summary>Reset username or password</summary><p>The student keeps their account and history. Share the new login privately.</p><form id="portalRecover"><label>Change<select name="kind"><option value="password">Password</option><option value="username">Username</option></select></label><label data-new-password>New password<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></label><label data-new-username hidden>New username<input name="username" autocomplete="off" minlength="4" maxlength="24" pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{3,23}"></label><button type="submit">Save new login</button></form></details>${status}`;
   const recovery=content.querySelector('#portalRecover');
   recovery.elements.kind.onchange=()=>{const password=recovery.elements.kind.value==='password';recovery.querySelector('[data-new-password]').hidden=!password;recovery.querySelector('[data-new-username]').hidden=password;recovery.elements.password.required=password;recovery.elements.username.required=!password;recovery.elements.password.value='';};
   recovery.onsubmit=event=>{event.preventDefault();const kind=recovery.elements.kind.value,value=recovery.elements[kind].value;void task(async()=>{try{await app.portalManage('recover',id,{kind,[kind]:value});}finally{recovery.elements.password.value='';}},'Login updated. Give the new credentials to the student privately.').then(async saved=>{if(saved&&valid()){await draw();const message=content.querySelector('[role=status]');if(message)message.textContent='Login updated. Give the new credentials to the student privately.';}});};
   content.querySelector('#portalToggleAccess').onclick=()=>{const enabled=!(app.portalRows?.().find(row=>row.id===id)?.view?.enabled??app.snapshot().records.find(row=>row.id===id)?.data.studentPortalAccount?.enabled);if(!confirm((enabled?'Restore':'Disable')+' portal access for '+data.fullName+'?'))return;void task(()=>app.portalManage('access',id,{enabled}),enabled?'Access restored.':'Access disabled.').then(async saved=>{if(saved&&valid()){await draw();const message=content.querySelector('.portal-action-status');if(message)message.textContent=enabled?'Access restored.':'Access disabled.';}});};content.querySelector('#portalRefreshData').onclick=()=>task(()=>app.portalManage('refresh',id),'Student data refreshed.');
  }return;
 }
 if(action==='attendance'){content.insertAdjacentHTML('beforeend',`<p>${e(scope?.entries.get(id)?.detail||'Attendance not recorded.')}</p>`);return;}
 if(action==='profile'){content.innerHTML+=`<dl class="portal-profile-grid">${[['Name',data.fullName],['Admission number',data.admissionNumber],['Course',data.coursePreference],['Batch',data.batch],['Guardian',data.parentName],['Phone',data.phone],['Email',data.email],['Address',data.address],['Date of birth',data.dob],['Portal username',account?.username]].map(([label,value])=>`<div><dt>${label}</dt><dd>${e(value||'Not recorded')}</dd></div>`).join('')}</dl>`;return;}
 if(action==='fees'){content.innerHTML+=`<div class="portal-inline-stats"><div><small>Pending tuition</small><strong>${view?.fees?.statement?money(view.fees.statement.due):'Awaiting review'}</strong></div><div><small>Received tuition</small><strong>${view?.fees?.statement?money(view.fees.statement.received):'Awaiting review'}</strong></div></div><div class="portal-drawer-actions"><button type="button" id="portalTakePayment">Record payment</button><button type="button" id="portalFeeStatement">Open fee statement</button></div><h3>Saved receipts</h3><div class="portal-receipts">${Object.entries(data.feeReceipts||{}).filter(([key])=>!data.feeReceiptDeletions?.[key]).map(([key,row])=>`<button type="button" data-receipt="${e(key)}">Receipt ${e(row.number||key)} · ${money(Number(row.amount)/100)} · ${e(row.date)}</button>`).join('')||'<p>No saved receipts.</p>'}</div>`;
  content.querySelector('#portalTakePayment').onclick=()=>{dialog.close();app.payment(id);};content.querySelector('#portalFeeStatement').onclick=()=>{dialog.close();app.statement(id);};content.querySelectorAll('[data-receipt]').forEach(button=>button.onclick=()=>{dialog.close();app.receipt(id,button.dataset.receipt);});return;
 }
 if(action==='journey'){
  let review=null;try{review=await app.portalManage('learnedRequests',id);}catch(error){if(valid()&&version===generation)content.innerHTML+='<p role="alert">Learning requests could not load. '+e(error.message)+'</p>';}if(!valid()||version!==generation)return;

  const course=data.coursePreference||data.course||'',progress=progressOf(data,course,app.topics(id)),topics=structuredClone(progress.topics);let expected=structuredClone(data.learningProgress??null);
  content.innerHTML+=`${review?.programs?.length?`<section class="request-review"><h3>Student completion requests</h3><p>Check the software you have verified. Unchecked requests will be marked Needs more practice.</p>${review.programs.map(program=>`<label><input type="checkbox" data-confirm-program value="${e(program)}" ${topics.some(topic=>(topic.program||topic.title)===program&&topic.done)?'checked':''}>${e(program)}</label>`).join('')}<button type="button" id="saveLearningReview">Save teacher review</button><p role="status" id="learningReviewStatus"></p></section>`:''}<p class="portal-empty">The same official checklist used in Student Journeys.</p><form id="portalJourney"><label>Current software<select name="program"><option value="">Not selected</option>${programs.map(program=>`<option ${progress.currentProgram===program?'selected':''}>${e(program)}</option>`).join('')}</select></label><div class="portal-checklist">${orderedJourneyRows(topics,{includeRetired:true}).map(({topic,index,retired})=>`<label><input type="checkbox" data-topic="${index}" ${topic.done?'checked':''}><span>${e(topic.title)}<small>${retired?'Archived software · ':''}${topic.done?'Completed':(topic.program||topic.title)===progress.currentProgram?'Currently learning':'Upcoming / not started'}</small></span></label>`).join('')}</div><button type="submit">Save checklist correction</button>${status}</form>`;
  content.querySelector('#saveLearningReview')?.addEventListener('click',()=>{void task(()=>app.portalManage('reviewLearning',id,{version:review.version,approved:[...content.querySelectorAll('[data-confirm-program]:checked')].map(node=>node.value)}),'Teacher review saved. Confirmed items are in the official checklist.','#learningReviewStatus').then(async saved=>{if(saved&&valid()){await draw();const status=content.querySelector('#learningReviewStatus');if(status)status.textContent='Teacher review saved. Official checklist updated.';}});});
  const form=content.querySelector('form');form.onsubmit=event=>{event.preventDefault();topics.forEach((topic,index)=>topic.done=content.querySelector(`[data-topic="${index}"]`).checked);const program=form.elements.program.value;void task(async()=>{await app.progress(id,{expected,course,topics});if(program&&program!==progress.currentProgram)await app.portalProgram(id,program);expected=structuredClone(app.snapshot().records.find(row=>row.id===id)?.data.learningProgress??null);},'Official checklist saved. Student progress uses this same record.');};return;
 }
 if(!account){content.innerHTML+='<p>Create a student login before publishing private content or messages.</p>';return;}
 if(action==='messages'){
  content.innerHTML+='<div class="portal-thread" aria-live="polite">Loading messages…</div><form id="portalReply"><label>Reply<textarea name="text" rows="3" maxlength="1500" required></textarea></label><button type="submit">Send private reply</button>'+status+'</form>';
  const form=content.querySelector('form');form.onsubmit=event=>{event.preventDefault();const text=form.elements.text.value;void task(async()=>{await app.portalManage('message',id,{text});form.reset();},'Reply sent.');};
  try{const unsubscribe=await app.portalThread(id,rows=>{if(!valid()||version!==generation)return;content.querySelector('.portal-thread').innerHTML=rows.sort((a,b)=>(a.createdAt?.seconds||0)-(b.createdAt?.seconds||0)).map(row=>`<article class="${row.sender==='admin'?'from-admin':''}"><small>${row.sender==='admin'?'Centre':'Student'}</small><p>${e(row.text)}</p></article>`).join('')||'<p>No messages yet.</p>';for(const row of rows.filter(row=>row.sender==='student'&&!row.readByAdmin))void app.portalManage('read',id,{messageId:row.id}).catch(()=>{});},error=>{if(valid()&&version===generation&&content.querySelector('[role=status]'))content.querySelector('[role=status]').textContent=error.message;});if(valid()&&generation===version)stop=unsubscribe;else unsubscribe();}catch(error){if(valid()&&version===generation&&content.querySelector('[role=status]'))content.querySelector('[role=status]').textContent=error.message;}return;
 }
 const selected=category[action]||'Class notes';content.innerHTML+=`<form id="portalPublish"><label>Category<select name="category">${['Class notes','Homework','Announcements','Exams','Results','Holidays'].map(value=>`<option ${value===selected?'selected':''}>${value}</option>`).join('')}</select></label><label>Title<input name="title" minlength="2" maxlength="120" required></label><label>Details<textarea name="details" rows="5" maxlength="5000" required></textarea></label><label>Teacher / author<input name="author" value="Rehaan Computers" minlength="2" maxlength="100" required></label><label>Private class image<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><button type="submit">Publish to this student</button>${status}</form><h3>Published updates</h3><div class="portal-published-list">Loading…</div>`;
 const form=content.querySelector('form');showAttachmentPreview(form.elements.image);const refresh=async()=>{const rows=await app.portalManage('updates',id);if(valid()&&generation===version)content.querySelector('.portal-published-list').innerHTML=rows.map(row=>`<article><small>${e(row.category)}</small><strong>${e(row.title)}</strong><p>${e(row.details)}</p></article>`).join('')||'<p>No updates published.</p>';};void refresh().catch(error=>{if(valid()&&version===generation&&content.querySelector('.portal-published-list'))content.querySelector('.portal-published-list').textContent=error.message;});form.onsubmit=event=>{event.preventDefault();const input=Object.fromEntries(new FormData(form));input.file=form.elements.image.files[0];void task(async()=>{await app.portalManage('publish',id,input);form.reset();await refresh();},'Private update published.');};
 }
 void draw();
}
