import {basicsExercises} from './weekly-bank.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function competitionDesk(host,api,onBank=()=>{}){
 const panel=document.createElement('section');
 panel.className='weekly-approval';
 panel.innerHTML='<header class="quiz-week"><h3>This week’s quiz</h3><p data-week></p></header><p role="status">Loading competition…</p><div class="competition-controls"></div>';
 host.prepend(panel);
 const controls=panel.lastElementChild,status=panel.querySelector('[role=status]');
 let busy=false,route='bank';
 function show(value){route=value;for(const group of controls.querySelectorAll('[data-panel]'))group.hidden=group.dataset.panel!==route;}
 async function task(fn){
  if(busy)return;
  busy=true;controls.inert=true;
  try{await fn();}catch(error){status.textContent=error.message;}finally{busy=false;controls.inert=false;}
 }
 const post=(path,body={})=>api(path,{method:'POST',body});
 async function render(){
  const [state,bank]=await Promise.all([api('/admin/competition'),api('/admin/questions')]);
  if(!panel.isConnected)return;
  onBank(bank.questions);
  const pending=program=>bank.questions.filter(q=>q.program===program&&['Draft','Review'].includes(q.status)&&
   (!['Notepad','WordPad','MS Word'].includes(program)||/shortcut|keystroke|ctrl\+|shift\+|alt\+/i.test(q.question)));
  panel.querySelector('[data-week]').textContent='Week of '+state.week+' · '+state.eligibleCount+' eligible students';
  status.textContent=state.published?'Results published':state.open?'Accepting submissions':'Week has not opened';
  const groups=state.subjects.flatMap(s=>pending(s.program));
  const short=state.subjects.filter(s=>s.missing>pending(s.program).length);
  const missing=state.subjects.reduce((total,s)=>total+s.missing,0);
  const guidance=state.published?'This week is closed. You can review its final standings or prepare questions for the next week.':
   state.open?'Students can take today’s quiz. Check Results to see their scores.':
   !state.eligibleCount?'A review student must sign in and choose their current software in Journey.':
   missing?'Prepare drafts, then open each subject to check the answers before approving them.':
   'Every subject has enough approved questions. Open the Week tab to start the competition.';
  controls.innerHTML=`<aside class="quiz-guidance">${guidance}</aside>
   <section data-panel="bank"><h4>Questions by subject</h4>
   ${short.length?'<button data-prepare-all>Prepare missing drafts for all subjects</button>':''}
   ${state.subjects.map(s=>`<details class="quiz-subject"><summary><strong>${esc(s.program)}</strong><span>${s.approved} approved · ${s.needed} required · ${s.missing?s.missing+' more needed':'Ready'}</span></summary>
   ${short.includes(s)?`<button data-prepare="${esc(s.program)}">Prepare missing drafts</button>`:''}
   ${pending(s.program).map(q=>`<article class="quiz-draft"><strong>${esc(q.question)}</strong><ol type="A">${q.options.map((o,i)=>`<li>${esc(o)}${i===q.answer?' ✓ Correct answer':''}</li>`).join('')}</ol><p>${esc(q.explanation)}</p></article>`).join('')}
   ${pending(s.program).length?`<button data-approve-subject="${esc(s.program)}">Approve these ${pending(s.program).length} reviewed drafts</button>`:'<p>No drafts waiting for approval.</p>'}</details>`).join('')}
   ${groups.length?`<button data-approve-all>Approve all reviewed drafts (${groups.length})</button>`:''}
   </section><section data-panel="schedule"><h4>Open the week</h4><p>Each eligible student gets 10 questions per day. The next paper opens at midnight IST during an open week.</p>
   <p>${missing?missing+' more approved questions needed':state.eligibleCount?'Question bank ready':'Waiting for eligible students'}</p>
   <button id="openCompetition" ${state.published||state.open||!state.eligibleCount||missing?'disabled':''}>${state.published?'Week closed':state.open?'Week is open':'Open weekly competition'}</button>
   </section><section data-panel="results"><h4>${state.published?'Final standings':'Live standings'}</h4>
   ${state.students.length?`<ol class="quiz-places">${state.students.map(r=>`<li><span>#${r.rank}</span><b>${esc(r.name)}</b><strong>${r.score} pts</strong></li>`).join('')}</ol>`:'<p>Scores appear after the first student submits.</p>'}
   ${(state.open&&state.students.length?[state.week,...state.completedWeeks]:state.completedWeeks).map(w=>`<button data-preview="${w}">Preview results for ${w}</button>`).join('')}
   <div id="finalPodium"></div></section>`;
  show(route);
  controls.querySelector('#openCompetition').onclick=()=>task(async()=>{await post('/admin/competition/open');await render();});
  async function prepareSubject(program){
   const generated=await api('/admin/competition-drafts?program='+encodeURIComponent(program));
   const seeds=generated.questions.length?generated.questions:(await api('/admin/questions/drafts')).questions.filter(q=>q.program===program);
   if(program==='Computer basics')seeds.push(...basicsExercises());
   const keys=new Set(bank.questions.map(q=>q.question.trim().toLowerCase())),ids=new Set(bank.questions.map(q=>q.id));
   const missing=state.subjects.find(s=>s.program===program).missing;
   const drafts=seeds.filter(q=>!keys.has(q.question.trim().toLowerCase())&&!ids.has(q.id)).slice(0,Math.max(0,missing-pending(program).length));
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
   await approve(pending(b.dataset.approveSubject));
  });
  async function approve(questions){
   const result=await post('/admin/questions/approve-group',{questions:questions.map(q=>({id:q.id,revision:q.revision}))});
   await render();status.textContent=result.approved+' questions approved. Open the Week tab to check readiness.';
  }
  const approveAll=controls.querySelector('[data-approve-all]');
  if(approveAll)approveAll.onclick=()=>task(()=>approve(groups));
  for(const b of controls.querySelectorAll('[data-preview]'))b.onclick=()=>task(async()=>{
   const week=b.dataset.preview,result=await post('/admin/competition/preview',{week});
   const podium=controls.querySelector('#finalPodium');podium.innerHTML='<h3>Podium · '+week+'</h3>'+result.students.slice(0,3).map(r=>'<p>#'+r.rank+' · '+esc(r.name)+' · '+r.score+' points</p>').join('')+(week===state.week?'<p>Publishing now closes this week immediately. Only submitted scores count. The official podium is featured for 24 hours.</p>':'')+'<button>'+ (week===state.week?'Close week and publish results':'Publish weekly results')+'</button>';
   podium.querySelector('button').onclick=()=>task(async()=>{await post('/admin/competition/publish',{week,closeEarly:week===state.week,submissions:result.submissions});await render();status.textContent='Published weekly results for '+week+'.';});
  });
 }
 void task(render);return {refresh:()=>task(render),show(value){show(value);void task(render);}};
}
