import {mountFastFiveAdmin} from '../fast-five-ui.js?v=challenges-production-v1';
import {mountAdminQuizRewards} from './quiz-rewards-admin.js?v=challenges-production-v1';
import {createQuizInvite,defaultStudentPortal} from '/student-quiz-link.js?v=20261130-journey-order';
import {updatesConfig} from '/updates-config.js';
import {downloadFame} from './competition-poster.js?v=elite-master-v2';
import {basicsExercises} from './weekly-bank.js?v=20261130-release-audit';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const istDate = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
const inIST = value => istDate.format(new Date(value)) + ' IST';
const localInput = value => new Date(Date.parse(value) + 19800000).toISOString().slice(0,16);
export function competitionDesk(host,api,onBank=()=>{},getToken=null){
 const panel=document.createElement('section');
 panel.className='weekly-approval';
 panel.innerHTML='<header class="quiz-week"><h3>This week’s quiz</h3><p data-week></p><div class="rc-quiz-tools"><button type="button" data-boss-editor><span aria-hidden="true">♜</span> Boss Question</button><button type="button" data-fast-editor><span aria-hidden="true">ϟ</span> Fast Five</button></div></header><p role="status">Loading competition…</p><div class="competition-controls"></div>';
 host.prepend(panel);
 const openBossEditor=mountAdminQuizRewards(host,api);
 panel.querySelector('[data-boss-editor]').onclick=openBossEditor;
 panel.querySelector('[data-fast-editor]').onclick=mountFastFiveAdmin(host.querySelector('.rc-rewards-admin'),api);
 const controls=panel.lastElementChild,status=panel.querySelector('[role=status]');
 const monitor=document.createElement('section');monitor.className='quiz-monitor';monitor.innerHTML='<h4>Daily round monitor</h4><p>8:00 AM–10:00 PM IST · refreshes every 15 seconds</p><div data-live-monitor aria-live="polite">Loading activity…</div>';panel.append(monitor);
 const monitorContent=monitor.querySelector('[data-live-monitor]');
 let monitoring=false,activityMarkup="";
 async function refreshMonitor(){
  if(monitoring||!panel.isConnected||document.hidden)return;
  monitoring=true;
  try{const data=await api('/admin/competition/activity');if(!panel.isConnected)return;
   const markup=`<div class="quiz-monitor-counts">${[['playing','Playing'],['completed','Completed'],['not-started','Not started'],['paused','Paused / offline']].map(([key,label])=>`<span><b>${data.counts[key]}</b> ${label}</span>`).join('')}</div><details open><summary>Student activity</summary><ul>${data.students.map(r=>`<li><strong>${esc(r.name)}</strong><span>${esc(r.id||'')} · ${esc(r.status.replaceAll('-',' '))} · ${r.answered}/${r.questionCount??10} answered${r.score!==null?' · '+r.score+' pts':''}</span></li>`).join('')||'<li>No eligible students yet.</li>'}</ul></details><details><summary>Competition leaderboard · top 5</summary><ol>${data.leaderboard.map(r=>`<li><strong>${r.rank}. ${esc(r.name)}</strong><span>${r.score} pts</span></li>`).join('')||'<li>No submitted scores yet.</li>'}</ol></details><small>Playing means activity in the last 90 seconds. Not started includes eligible students only.</small>`;
   if(markup!==activityMarkup){
    const expanded=[...monitorContent.querySelectorAll('details')].map(detail=>detail.open);
    monitorContent.innerHTML='<p data-activity-time aria-live="off"></p>'+markup;
    monitorContent.querySelectorAll('details').forEach((detail,i)=>{if(expanded[i]!==undefined)detail.open=expanded[i];});
    activityMarkup=markup;
   }
   monitorContent.querySelector('[data-activity-time]').textContent=data.roundDate+' · '+
    (data.accepting?'Within playing hours':'Outside playing hours')+' · Updated '+
    new Date(data.updatedAt).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})+' IST';
  }catch{
   activityMarkup='';
   monitorContent.textContent='Activity could not refresh. Retrying in 15 seconds.';
  }finally{monitoring=false;}
 }
 const monitorTimer=setInterval(()=>{if(!panel.isConnected){clearInterval(monitorTimer);return;}void refreshMonitor();},15000);

 let busy=false,route='bank';
 function show(value){route=value;for(const group of controls.querySelectorAll('[data-panel]'))group.hidden=group.dataset.panel!==route;}
 async function task(fn){
  if(busy)return;
  busy=true;controls.inert=true;
  try{await fn();}catch(error){status.textContent=error.message;}finally{busy=false;controls.inert=false;}
 }
 const post=(path,body={})=>api(path,{method:'POST',body});
 async function announce(state){
  if(state.reviewOnly){status.textContent='Private quiz opened. Student portal notice queued. Public browser broadcasts are disabled for private review.';return;}
  if(!getToken)return;
  try{let result;const id=crypto.randomUUID();do{const response=await fetch(updatesConfig.endpoint+'/admin/send',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await getToken()},body:JSON.stringify({id,title:'RC Learn · Daily quiz',body:'Your quiz competition is open. Daily rounds run 8 AM–10 PM IST. Sign in to join.',path:'/student.html?join=quiz'}),signal:AbortSignal.timeout(20000)});result=await response.json();if(!response.ok)throw Error(result.error||'Notification service rejected the announcement.');}while(result.remaining>0);status.textContent='Competition opened. Announcement processed for website followers; device delivery depends on their browser.';}
  catch(error){status.textContent='Competition opened, but browser announcement failed: '+error.message+' Students can still see the portal notice and use the share link.';}
 }

 async function render(){
  const [state,bank]=await Promise.all([api('/admin/competition'),api('/admin/questions')]);
  if(!panel.isConnected)return;
  onBank(bank.questions);
  const pending=program=>bank.questions.filter(q=>q.program===program&&['Draft','Review'].includes(q.status)&&
   (!['Notepad','WordPad','MS Word'].includes(program)||/shortcut|keystroke|ctrl\+|shift\+|alt\+/i.test(q.question)));
  const readyDrafts=program=>pending(program).filter(q=>q.explanation?.trim().length>=5);
  const pendingStart=state.competitionStartsAt && Date.parse(state.competitionStartsAt)>Date.now();
  const canPublish=state.open&&!pendingStart;
  panel.querySelector('[data-week]').textContent='Week of '+state.week+' · '+state.eligibleCount+' eligible students';
  status.textContent=state.published?'Results published':state.competitionEnded?'Quiz closed. Results are ready to review.':
   state.open?(state.accepting?'Daily round open'+(state.closesAt?' · closes '+inIST(state.closesAt):''):
    state.nextOpensAt?'Next round opens '+inIST(state.nextOpensAt):'Outside playing hours'):'Competition has not opened';
  const groups=state.subjects.flatMap(s=>readyDrafts(s.program));
  const short=state.subjects.filter(s=>s.missing>0);
  const missing=state.subjects.reduce((total,s)=>total+s.missing,0);
  const guidance=state.published?'Results are saved. Open the Schedule tab to review the automatically prepared quiz and start it today.':
   state.open?'Check the Schedule tab for playing hours. The monitor below shows participation and results.':
   !state.eligibleCount?'An enrolled student must sign in and choose their current software in Journey.':
   missing?'Prepare drafts, then open each subject to check the answers before approving them.':
   'Every subject has enough approved questions. Open the Schedule tab to start the competition.';
  controls.innerHTML=`<aside class="quiz-guidance">${guidance}</aside>
   <section data-panel="bank"><h4>Questions by subject</h4>
   ${short.length?'<button data-prepare-all>Prepare missing drafts for all subjects</button>':''}
   ${state.subjects.map(s=>`<details class="quiz-subject"><summary><strong>${esc(s.program)}</strong><span>${s.standardApproved??s.approved}/${s.standardNeeded??s.needed} standard · ${s.challengeApproved??0}/${s.challengeNeeded??0} challenge · ${s.missing?s.missing+' more needed':'Ready'}</span></summary>
   ${['Notepad','WordPad','MS Word','PowerPoint','Tally Prime'].includes(s.program)?`<button data-shortcuts="${esc(s.program)}">Load shortcut drafts</button>`:''}
   ${short.includes(s)?`<button data-prepare="${esc(s.program)}">Prepare missing drafts</button>`:''}
   ${pending(s.program).map(q=>`<article class="quiz-draft"><strong>${esc(q.question)}</strong><ol type="A">${q.options.map((o,i)=>`<li>${esc(o)}${i===q.answer?' ✓ Correct answer':''}</li>`).join('')}</ol><p>${esc(q.explanation || 'Add a feedback explanation under Add, edit or import individual questions.')}</p></article>`).join('')}
   ${readyDrafts(s.program).length?`<button data-approve-subject="${esc(s.program)}">Approve these ${readyDrafts(s.program).length} reviewed drafts</button>`:'<p>No drafts ready for approval.</p>'}</details>`).join('')}
   ${groups.length?`<button data-approve-all>Approve all reviewed drafts (${groups.length})</button>`:''}
   </section><section data-panel="schedule"><h4>Manage this quiz</h4><label>Student quiz link<input data-quiz-share readonly></label><button type="button" data-copy-quiz>Copy quiz link</button><button type="button" data-share-quiz>Share quiz</button><p>Students sign in first. This link opens the current round during its playing hours.</p><p ${state.published||state.week.length>10?'hidden':''}>One personalized 10-question round each day, 8:00 AM–10:00 PM IST. A scheduled quiz can open later or close earlier.</p>
   ${!Array.isArray(state.futureSchedules) ? '<p role="status">Quiz scheduling is unavailable on the connected Quiz Worker. Update the production Quiz Worker and reload this page.</p>' : ''}
   ${state.canSetCurrentDeadline ? `<form data-current-quiz-close>
    <h4>Set closing time for the current quiz</h4>
    <p>The current round and its saved answers continue until the closing time you choose.</p>
    <label>Closes (IST)<input name="end" type="datetime-local" value="${state.competitionEndsAt ? localInput(state.competitionEndsAt) : ''}" required></label>
    <label><input name="autoPublish" type="checkbox" ${state.autoPublish ? 'checked' : ''}> Automatically publish results after this quiz closes</label>
    <button type="submit">Save current quiz closing time</button>
    <p data-current-deadline-feedback role="status"></p>
   </form>` : ''}
   ${Array.isArray(state.futureSchedules)?`<form data-quiz-schedule><h4>Schedule a weekly quiz</h4>
   <p>New schedules use 20 questions with the final five harder. You can cancel an unopened quiz in Upcoming schedules. Set the start and end in India time for the current or next Monday–Sunday week. Daily rounds run within 8:00 AM–10:00 PM IST.</p>
   <div class="portal-form-pair"><label>Starts (IST)<input name="start" type="datetime-local" required></label><label>Ends (IST)<input name="end" type="datetime-local" required></label></div>
   <label><input name="autoPublish" type="checkbox"> Automatically publish results after the quiz closes</label><input type="hidden" name="week"><button type="submit">Save quiz schedule</button><p data-schedule-feedback role="status"></p></form>
   ${state.competitionStartsAt?`<p>Current quiz schedule · ${inIST(state.competitionStartsAt)} to ${inIST(state.competitionEndsAt)}</p>`:''}
   ${state.futureSchedules.length?`<h4>Upcoming schedules</h4><ul>${state.futureSchedules.map(entry=>`<li>${inIST(entry.start)} to ${inIST(entry.end)} · ${entry.questionCount??"—"} questions · ${entry.autoPublish?'Automatic results':'Manual results'} <button type="button" data-edit-schedule="${esc(entry.week)}">Edit schedule</button> <button type="button" data-cancel-schedule="${esc(entry.week)}">Cancel schedule</button></li>`).join('')}</ul>`:''}`:''}
   <p ${state.published||state.week.length>10?'hidden':''}>${missing?missing+' more approved questions needed':state.eligibleCount?'Question bank ready':'Waiting for eligible students'}</p>
   <button id="openCompetition" ${state.published||state.open||!state.eligibleCount||missing?'disabled':''}>${state.published?'Week closed':state.open?(pendingStart?'Week is scheduled':state.competitionEnded?'Quiz ended':'Week is open'):'Open weekly competition'}</button>
   ${canPublish?`<button data-preview="${state.week}">${state.competitionEnded?'Review and publish results…':'Stop quiz early…'}</button><div class="round-preview"></div>`:''}
   ${state.published?`<h4>Start another quiz today</h4><p>Each student receives 20 questions. The final five are harder and come from their current software. Six of the first 15 cover confirmed earlier subjects, when available. One attempt per daily round, 8:00 AM–10:00 PM IST. Earlier results stay available.</p>
   <div data-round-review></div><button data-start-round disabled>Start personalized quiz</button>`:''}
   </section><section data-panel="results"><h4>${state.published?'Final standings':'Live standings'}</h4>
   ${state.students.length?`<ol class="quiz-places">${state.students.map(r=>`<li><span>#${r.rank}</span><b>${esc(r.name)}</b><strong>${r.score} pts</strong></li>`).join('')}</ol>`:'<p>Scores appear after the first student submits.</p>'}
   ${(canPublish?[state.week,...state.completedWeeks]:state.completedWeeks).map(w=>`<button data-preview="${w}">Preview results for ${w}</button>`).join('')}
   <div class="round-preview"></div>
   <aside class="quiz-guidance"><h4>Hall of Fame studio</h4><p>Download a portrait PNG, ready to share or print. Live scores are labelled provisional.</p><button data-fame >Download weekly top 3</button><label>Calendar month (IST) <input type="month" data-fame-month value="${state.week.slice(0,7)}"></label><button data-monthly-fame>Download monthly top 7</button><p>Monthly points include submitted quizzes and rounds in that month. Ties use earliest last submission, then account ID.</p></aside>
   ${(state.history||[]).length?`<details><summary>Published results this week</summary>${state.history.map(w=>`<button data-history="${esc(w)}">View ${esc(w)}</button>`).join('')}<div data-archive></div></details>`:''}</section>`;
  show(route);
  for(const button of controls.querySelectorAll('[data-cancel-schedule]'))button.onclick=()=>{
   const entry=state.futureSchedules.find(item=>item.week===button.dataset.cancelSchedule);
   const when=inIST(entry.start);
   if(!window.confirm('Cancel the quiz scheduled for '+when+'? It will no longer open at that time.'))return;
   void task(async()=>{
    try {
     await post('/admin/competition/upcoming/cancel',{week:entry.week,start:entry.start,end:entry.end,questionCount:entry.questionCount});
     await render();
     const response=controls.querySelector('[data-schedule-feedback]')||status;
     response.textContent='Quiz on '+when+' cancelled.';
    } catch(error) {
     const response=controls.querySelector('[data-schedule-feedback]')||status;
     response.textContent=error.message;
    }
   });
  };
  const currentDeadline=controls.querySelector('[data-current-quiz-close]');
  if(currentDeadline)currentDeadline.onsubmit=event=>{
   event.preventDefault();
   const fields=currentDeadline.elements;
   const message=currentDeadline.querySelector('[data-current-deadline-feedback]');
   void task(async()=>{
    try {
     const saved=await post('/admin/competition/current-deadline',{
      week:state.week,previousEnd:state.competitionEndsAt??null,end:fields.end.value,autoPublish:fields.autoPublish.checked
     });
     await render();
     const feedback=controls.querySelector('[data-current-deadline-feedback]')||status;
     feedback.textContent='Current quiz closes '+inIST(saved.end)+'. '+(saved.autoPublish?'Results will publish automatically.':'Publish results from Quiz Centre when ready.');
    } catch(error) {
     if(message.isConnected)message.textContent=error.message;
    }
   });
  };
  const form=controls.querySelector('[data-quiz-schedule]');
  if(form){
   for(const button of controls.querySelectorAll('[data-edit-schedule]'))button.onclick=()=>{
    const entry=state.futureSchedules.find(item=>item.week===button.dataset.editSchedule);
    form.elements.week.value=entry.week;
    form.elements.start.value=localInput(entry.start);
    form.elements.end.value=localInput(entry.end);
    form.elements.autoPublish.checked=Boolean(entry.autoPublish);
    form.elements.start.focus();
   };
   form.onsubmit=event=>{
    event.preventDefault();
    const {start,end}=form.elements;
    const message=form.querySelector('[data-schedule-feedback]');
    if(end.value<=start.value){message.textContent='Choose an end time after the start.';return;}
    void task(async()=>{
     try{
      const saved=await post('/admin/competition/schedule',{start:start.value,end:end.value,week:form.elements.week.value,autoPublish:form.elements.autoPublish.checked});
      await render();
      controls.querySelector('[data-schedule-feedback]').textContent='Saved. Opens '+inIST(saved.start)+' and closes '+inIST(saved.end)+'.';
     }catch(error){message.textContent=error.message;}
    });
   };
  }
  let portal=defaultStudentPortal(location.href);try{portal=localStorage.getItem('rc-hosted-student-url')||portal;}catch{}
  const field=controls.querySelector('[data-quiz-share]');field.readOnly=false;field.placeholder='https://your-hosted-portal/student.html';field.value=portal;
  function shareLink(){const url=createQuizInvite(field.value);try{localStorage.setItem('rc-hosted-student-url',url);}catch{}field.value=url;return url;}
  controls.querySelector('[data-copy-quiz]').onclick=()=>task(async()=>{const url=shareLink();await navigator.clipboard.writeText(url);status.textContent='Quiz link copied. The hosted portal must have this update installed.';});
  controls.querySelector('[data-share-quiz]').onclick=()=>task(async()=>{const url=shareLink();if(navigator.share){try{await navigator.share({title:'RC Learn daily quiz',text:'Daily quiz · 8 AM–10 PM IST',url});}catch(error){if(error.name!=='AbortError')throw error;}}else{await navigator.clipboard.writeText(url);status.textContent='Quiz link copied.';}});
  controls.querySelector('[data-fame]').onclick=()=>task(async()=>{const result=await post('/admin/competition/weekly',{week:state.week.slice(0,10)});await downloadFame({students:result.students,period:result.week,provisional:result.provisional,demo:!!state.demo});status.textContent='Weekly top three image downloaded.';});
  controls.querySelector('[data-monthly-fame]').onclick=()=>task(async()=>{const month=controls.querySelector('[data-fame-month]').value;const result=await post('/admin/competition/monthly',{month});await downloadFame({students:result.students,period:month,monthly:true,provisional:result.provisional,demo:!!state.demo});status.textContent='Monthly top seven image downloaded.';});
  controls.querySelector('#openCompetition').onclick=()=>task(async()=>{const opened=await post('/admin/competition/open');await render();await announce(opened);});
  async function prepareSubject(program){
   const generated=await api('/admin/competition-drafts?program='+encodeURIComponent(program));
   const seeds=generated.questions.length?generated.questions:(await api('/admin/questions/drafts')).questions.filter(q=>q.program===program);
   if(program==='Computer basics')seeds.push(...basicsExercises());
   const keys=new Set(bank.questions.map(q=>q.question.trim().toLowerCase())),ids=new Set(bank.questions.map(q=>q.id));
   const missing=state.subjects.find(s=>s.program===program).missing;
   const subject=state.subjects.find(s=>s.program===program),available=seeds.filter(q=>!keys.has(q.question.trim().toLowerCase())&&!ids.has(q.id));const drafts=['Foundation','Intermediate'].flatMap(level=>{const needed=level==='Foundation'?subject.standardNeeded-subject.standardApproved:subject.challengeNeeded-subject.challengeApproved;return available.filter(q=>q.difficulty===level).slice(0,Math.max(0,needed-pending(program).filter(q=>q.difficulty===level).length));});
   if(drafts.length)await post('/admin/questions/import',{questions:drafts});
   const remaining=Math.max(0,missing-pending(program).length-drafts.length);
   return program+' · '+drafts.length+' new drafts'+(remaining?' · add or import '+remaining+' more':'');
  }
  async function prepare(subjects){
   const messages=[];
   for(const subject of subjects){
    status.textContent='Preparing '+subject+' questions…';
    messages.push(await prepareSubject(subject));
   }
   await render();status.textContent=messages.join(' / ')+'. Expand each subject to review its questions, answers and explanations.';
  }
  const prepareAll=controls.querySelector('[data-prepare-all]');
  if(prepareAll)prepareAll.onclick=()=>task(()=>prepare(short.map(s=>s.program)));
  for(const b of controls.querySelectorAll('[data-prepare]'))b.onclick=()=>task(()=>prepare([b.dataset.prepare]));
  for(const b of controls.querySelectorAll('[data-approve-subject]'))b.onclick=()=>task(async()=>{
   await approve(readyDrafts(b.dataset.approveSubject));
  });
  for(const b of controls.querySelectorAll('[data-shortcuts]'))b.onclick=()=>task(async()=>{
   const generated=await api('/admin/competition-drafts?program='+encodeURIComponent(b.dataset.shortcuts));
   const ids=new Set(bank.questions.map(q=>q.id)),keys=new Set(bank.questions.map(q=>q.question.trim().toLowerCase()));
   const questions=generated.questions.filter(q=>q.id.startsWith('rc-shortcut-')&&!ids.has(q.id)&&!keys.has(q.question.trim().toLowerCase()));
   for(let i=0;i<questions.length;i+=100)await post('/admin/questions/import',{questions:questions.slice(i,i+100)});
   await render();status.textContent=questions.length?questions.length+' shortcut drafts loaded. Review and approve them below.':'Shortcut drafts already loaded. Review their approval status below.';
  });
  async function approve(questions){
   const result=await post('/admin/questions/approve-group',{questions:questions.map(q=>({id:q.id,revision:q.revision}))});
   await render();status.textContent=result.approved+' questions approved. Open the Schedule tab to check readiness.';
  }
  const approveAll=controls.querySelector('[data-approve-all]');
  if(approveAll)approveAll.onclick=()=>task(()=>approve(groups));
  const nextPaper=controls.querySelector('[data-round-review]');
  if(nextPaper){
   const start=controls.querySelector('[data-start-round]');
   const needs=Array.isArray(state.replacementSubjects)?state.replacementSubjects:[];
   nextPaper.innerHTML='<h4>Personalized round · approved bank</h4>'+needs.map(s=>`<p><strong>${esc(s.program)}</strong> · ${s.standardApproved}/${s.standardNeeded} standard · ${s.challengeApproved}/${s.challengeNeeded} harder${s.missing?' · '+s.missing+' more needed':''}</p>`).join('');
   start.disabled=!state.eligibleCount||!needs.length||needs.some(s=>s.missing>0);
   if(!Array.isArray(state.replacementSubjects))nextPaper.insertAdjacentHTML('beforeend','<p>Install the matching production Quiz Worker before starting a replacement round.</p>');
   else if(!state.eligibleCount)nextPaper.insertAdjacentHTML('beforeend','<p>An enrolled student must first sign in and choose a program in Journey.</p>');
   else if(start.disabled)nextPaper.insertAdjacentHTML('beforeend','<p>Open Questions and approve the missing questions at the difficulty shown above.</p>');
   start.onclick=()=>task(async()=>{const opened=await post('/admin/competition/replace',{previous:state.week,mode:'personalized'});await render();await announce(opened);});
  }
  for(const b of controls.querySelectorAll('[data-history]'))b.onclick=()=>task(async()=>{
   const data=await post('/admin/competition/preview',{week:b.dataset.history});
   controls.querySelector('[data-archive]').innerHTML='<h4>'+esc(data.week)+'</h4>'+ (data.students.map(r=>`<p>#${r.rank} · ${esc(r.name)} · ${r.score} points</p>`).join('')||'<p>No scores submitted.</p>');
  });
  for(const b of controls.querySelectorAll('[data-preview]'))b.onclick=()=>task(async()=>{
   const week=b.dataset.preview,result=await post('/admin/competition/preview',{week});
   const stoppingEarly=week===state.week&&!state.competitionEnded;
   const podium=b.closest('[data-panel]').querySelector('.round-preview');podium.innerHTML='<h3>Podium · '+week+'</h3>'+result.students.slice(0,3).map(r=>'<p>#'+r.rank+' · '+esc(r.name)+' · '+r.score+' points</p>').join('')+(stoppingEarly?'<p>Publishing stops this quiz immediately. You can then start a new quiz in the Schedule tab. Only submitted scores count. The official podium is featured for 24 hours.</p>':'')+'<button>'+ (stoppingEarly?'Stop quiz and publish results':'Publish weekly results')+'</button>';
   podium.querySelector('button').onclick=()=>task(async()=>{await post('/admin/competition/publish',{week,closeEarly:stoppingEarly,submissions:result.submissions});await render();status.textContent='Published weekly results for '+week+'.';});
  });
 }
 void task(render);void refreshMonitor();return {refresh:()=>task(render),show(value){show(value);void task(render);}};
}
