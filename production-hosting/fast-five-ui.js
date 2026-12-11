import {parseFastFiveFile,fastFiveTemplate} from './fast-five-import.js?v=challenges-production-v1';
const path='/rewards/fast-five';
const adminPath='/admin/rewards/fast-five';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const ist=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
const dateLabel=value=>ist.format(new Date(value))+' IST';
const clockLabel=seconds=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
function roundClockLabel(seconds) {
  if(seconds<3600) return clockLabel(seconds);
  const hours=Math.floor(seconds/3600);
  const minutes=String(Math.floor(seconds/60)%60).padStart(2,'0');
  if(hours<24) return hours+':'+minutes+':'+String(seconds%60).padStart(2,'0');
  return Math.floor(hours/24)+'d '+hours%24+'h '+minutes+'m';
}
const clockMarkup=label=>`<div class="rc-fast-timing"><span>${label}</span><b data-fast-clock role="timer" aria-label="${label}">—</b></div>`;
const bolt='<span class="rc-fast-emblem" aria-hidden="true"><i></i></span>';
const formButton=(value,label)=>'<button type="submit" name="action" value="'+value+'">'+label+'</button>';

export function mountFastFive(host,{request,onPoints}) {
  host.querySelector('.rc-fast-five')?.remove();
  const card=document.createElement('article');
  card.className='rc-rewards-box rc-fast-five';
  card.innerHTML=`<header>${bolt}<div><h3>Fast Five</h3><p>5 questions · 5 minutes</p></div></header>
    <div data-fast-content><p role="status">Checking the round…</p></div><p data-fast-error role="status"></p>`;
  host.prepend(card);
  const content=card.querySelector('[data-fast-content]');
  const feedback=card.querySelector('[data-fast-error]');
  let state={},attempt=null,index=0,busy=false,reading=false,offset=Date.now()-performance.now(),refreshAt=0,timer,lastAward,advanceTimer;
  const serverTime=()=>performance.now()+offset;
  const roundBoundary=()=>state.open?.closesAt??state.next?.opensAt;

  function render(celebrate=false){
    if (!card.isConnected) return;
    card.classList.toggle('rc-fast-playing',Boolean(attempt&&!attempt.completed));
    if (attempt && !attempt.completed) {
      const q=attempt.questions[index];
      const chosen=attempt.choices[index];
      content.innerHTML=`<div class="rc-fast-meta"><span>Question ${index+1} of 5</span>${clockMarkup('Time left')}</div>
        <div class="rc-fast-progress" aria-label="Saved answers"><span style="width:${attempt.choices.filter(n=>n!==null).length*20}%"></span></div>
        <h4 data-fast-question tabindex="-1">${escape(q.question)}</h4>
        <div class="rc-fast-options">${q.options.map((option,i)=>`<button type="button" data-fast-answer="${i}" aria-pressed="${chosen===i}"><b>${'ABCD'[i]}</b><span>${escape(option)}</span></button>`).join('')}</div>
        <div data-fast-actions><button type="button" data-fast-step="-1" ${index===0?'disabled':''}>Previous</button>
        ${index===4?'<button type="button" data-fast-submit>Finish &amp; score</button>':'<button type="button" data-fast-step="1">Next</button>'}</div>`;
      tickClock();
      return;
    }
    const result=attempt?.completed?attempt:state.last;
    const review=result?.completed&&Array.isArray(result.questions)?`<details class="rc-fast-review" open><summary>Your answer review</summary>${result.questions.map((q,i)=>{
      const selected=result.choices?.[i],correct=q.answer;
      return `<article><h4>${i+1}. ${escape(q.question)}</h4><p>${selected===correct?'✓ Correct':'× '+(Number.isInteger(selected)?'Incorrect':'Unanswered')}</p><p>Your answer · ${Number.isInteger(selected)?escape(q.options[selected]):'No answer saved'}</p><p>Correct answer · ${escape(q.options[correct])}</p></article>`;
    }).join('')}</details>`:'';
    const open=state.open,next=state.next;
    content.innerHTML=`${result?`<div class="rc-fast-result rc-fast-award${celebrate?' rc-fast-award-celebrate':''}" data-fast-result${celebrate?' role="status"':''}>
      <span class="rc-fast-award-emblem" aria-hidden="true">✦</span>
      <div><strong>${escape(result.score)}/5 correct</strong><span>Fast Five result</span></div>
      <div class="rc-fast-award-points"><strong>+${escape(result.points)}</strong><span>points earned</span></div>
    </div>`:''}${review}
      ${open?`<p><b>${escape(open.title)}</b> · Join until ${escape(dateLabel(open.closesAt))}</p>
        ${clockMarkup('Time to join')}
        <button type="button" class="rc-fast-start rc-challenge-action" data-fast-start="${escape(open.id)}">Start my 5 minutes <i class="rc-action-arrow" aria-hidden="true">→</i></button>`:
        next?`<p><b>${escape(next.title)}</b> · ${escape(dateLabel(next.opensAt))}</p>${clockMarkup('Opens in')}`:'<p>No Fast Five round is open right now.</p>'}`;
    tickClock();
  }

  function observeServer(data){
    if (Number.isFinite(data.serverNow)) offset=data.serverNow-performance.now();
  }
  function showAttempt(next){
    const old=attempt;
    attempt=next;
    if (!old || old.id!==next.id) {
      const firstBlank=next.choices?.indexOf(null)??0;
      index=firstBlank<0?4:firstBlank;
      card.classList.add('rc-fast-enter');
    }
    const justFinished=next.completed && old?.id===next.id && !old.completed && lastAward!==next.id;
    if (justFinished) {
      lastAward=next.id;
      state={...state,open:null,last:next};
      card.classList.remove('rc-fast-enter');
      card.classList.add('rc-fast-finish');
      onPoints();
    }
    render(justFinished && Number(next.points)>0);
  }

  async function refresh(){
    if (!card.isConnected || document.hidden || busy || reading || attempt&&!attempt.completed) return;
    reading=true;
    try{
      const data=await request(path);
      if (!card.isConnected || busy || attempt&&!attempt.completed) return;
      observeServer(data);state=data;
      if (data.attempt) showAttempt(data.attempt);
      else {attempt=null;render();}
      feedback.textContent='';
    }catch(error){if(card.isConnected)feedback.textContent=error.message||'Could not check Fast Five.';}
    finally{reading=false;}
  }

  async function change(action,payload={}){
    if (busy) return;
    clearTimeout(advanceTimer);
    busy=true;content.inert=true;feedback.textContent='';
    try{
      const data=await request(path,{method:'POST',body:{action,id:attempt?.id,...payload}});
      if (!card.isConnected) return;
      observeServer(data);showAttempt(data.attempt);
      if (data.attempt.completed)refreshAt=0;
      return true;
    }catch(error){if(card.isConnected)feedback.textContent=error.message||'Fast Five could not save. Try again.';}
    finally{busy=false;content.inert=false;}
  }
  function tickClock(){
    const playing=attempt && !attempt.completed;
    const deadline=playing?attempt.deadline:roundBoundary();
    const out=content.querySelector('[data-fast-clock]');
    if (!out || !Number.isFinite(deadline)) return;
    const left=Math.max(0,Math.ceil((deadline-serverTime())/1000));
    const label=roundClockLabel(left);
    if (out.textContent!==label) out.textContent=label;
    out.classList.toggle('is-urgent',(playing||state.open) && left<=30);
    if (!left) {
      content.querySelectorAll('[data-fast-answer],[data-fast-start]').forEach(button=>{button.disabled=true;});
    }
    const mark=performance.now();
    if (playing && !left && !busy && mark>=refreshAt) {
      refreshAt=mark+5_000;
      void change('submit');
    }
  }

  content.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (!button||busy) return;
    clearTimeout(advanceTimer);
    if (button.dataset.fastStart) void change('start',{id:button.dataset.fastStart}).then(ok=>{if(ok)content.querySelector('[data-fast-question]')?.focus({preventScroll:true});});
    else if ('fastStep' in button.dataset){
      index+=Number(button.dataset.fastStep);render();
      content.querySelector('[data-fast-question]')?.focus({preventScroll:true});
    }else if('fastAnswer' in button.dataset){
      const choice=Number(button.dataset.fastAnswer);
      const answeredIndex=index,attemptId=attempt.id;
      content.querySelectorAll('[data-fast-answer]').forEach(option=>{
        option.setAttribute('aria-pressed',String(option===button));
      });
      void change('answer',{index:answeredIndex,choice}).then(ok=>{
        if(!ok){render();return;}
        if(attempt.completed||attempt.id!==attemptId||attempt.choices[answeredIndex]!==choice)return;
        feedback.textContent='Answer saved. Continuing in 1 second…';
        advanceTimer=setTimeout(()=>{
          if(!card.isConnected||busy||attempt.completed||attempt.id!==attemptId||index!==answeredIndex)return;
          if(index===4){
            // Finish only when every question has a saved answer.
            if(attempt.choices.every(Number.isInteger))void change('submit');
            else {feedback.textContent='Review your unanswered questions, then finish.';render();}
            return;
          }
          index++;feedback.textContent='';render();
          content.querySelector('[data-fast-question]')?.focus({preventScroll:true});
        },1000);
      });
    }else if ('fastSubmit' in button.dataset) void change('submit');
  });
  card.addEventListener('animationend',event=>{
    if(event.target===card){card.classList.remove('rc-fast-enter','rc-fast-finish');}
  });
  let lastRead=performance.now(),lastBoundary;
  timer=setInterval(()=>{
    if(!card.isConnected){clearInterval(timer);clearTimeout(advanceTimer);return;}
    tickClock();
    const mark=performance.now();
    const boundary=roundBoundary();
    const crossed=Number.isFinite(boundary)&&boundary!==lastBoundary&&serverTime()>=boundary;
    if (!document.hidden && !busy && !reading && (!attempt || attempt.completed) && (mark-lastRead>=45_000 || crossed)) {
      if(crossed) lastBoundary=boundary;
      lastRead=mark;void refresh();
    }
  },1000);
  void refresh();
}

export function mountFastFiveAdmin(host, request){
  const section=document.createElement('details');
  section.className='rc-rewards-box rc-fast-admin rc-admin-collapsible';
  section.innerHTML=`<summary>${bolt}<span><b>Fast Five</b><small>Open or schedule a timed round</small></span></summary>
    <form data-fast-form><div class="rc-fast-fields">
      <label>Round title <input name="title" required maxlength="100" placeholder="Friday Fast Five"></label>
      <label>Opens (IST) <input name="opensAt" type="datetime-local" step="60"></label>
      <label>Time to join (minutes) <input name="windowMinutes" type="number" required min="5" max="1440" value="60" aria-describedby="fast-join-help"></label>
    </div><p id="fast-join-help">This is how long students can start. Each student gets five minutes from their own start. For a 6 PM opening and 60 minutes to join, they can start until 7 PM IST.</p>
    <div class="rc-fast-upload"><button type="button" data-fast-upload>Upload questions</button>
      <input type="file" name="file" accept=".csv,.json,text/csv,application/json" hidden>
      <button type="button" data-fast-template>Download CSV template</button></div>
    <div class="rc-fast-builder">${Array.from({length:5},(_,i)=>`<details ${i===0?'open':''}>
      <summary>Question ${i+1}</summary><label>Question <textarea name="q${i}" rows="2" maxlength="500" required></textarea></label>
      <div class="rc-fast-fields">${Array.from('ABCD',(letter,j)=>`<label>Option ${letter}<input name="q${i}o${j}" required maxlength="200"></label>`).join('')}</div>
      <label>Correct answer <select name="q${i}a" required><option value="">Choose an answer</option>${Array.from('ABCD',(letter,j)=>`<option value="${j}">${letter}</option>`).join('')}</select></label>
    </details>`).join('')}</div>
    <div class="rc-reward-actions">${formButton('schedule','Schedule round')}${formButton('open','Open now')}</div>
    </form><p data-fast-admin-status role="status"></p><div data-fast-schedules></div>`;
  host.append(section);
  const form=section.querySelector('form');
  const status=section.querySelector('[data-fast-admin-status]');
  const schedules=section.querySelector('[data-fast-schedules]');
  let busy=false,id=crypto.randomUUID();

  async function refresh(){
    const {rounds,serverNow}=await request(adminPath);
    schedules.innerHTML=rounds.length?`<h4>Scheduled and recent rounds</h4><ul>${rounds.map(r=>{
      const future=r.opensAt>serverNow&&!r.cancelled;
      const state=r.cancelled?'Cancelled':future?'Scheduled':r.closesAt>serverNow?'Open':'Closed';
      return `<li><b>${escape(r.title)}</b><span>${state} · ${escape(dateLabel(r.opensAt))} · ${r.completed} finished</span>
        ${future?`<button type="button" data-fast-cancel="${escape(r.id)}">Cancel schedule</button>`:''}</li>`;
    }).join('')}</ul>`:'<p>No rounds have been scheduled.</p>';
  }
  async function task(fn){
    if (busy) return;
    busy=true;form.inert=true;schedules.inert=true;status.textContent='Working…';
    try{status.textContent=await fn();}
    catch(error){status.textContent=error.message;}
    finally{busy=false;form.inert=false;schedules.inert=false;}
  }
  section.addEventListener('toggle',event=>{
    if(event.target===section&&section.open)void task(async()=>{await refresh();return '';});
  });
  form.addEventListener('invalid',event=>{
    const details=event.target.closest('.rc-fast-builder > details');
    if(details)details.open=true;
  },true);
  const fileInput=form.elements.file;
  form.querySelector('[data-fast-upload]').onclick=()=>fileInput.click();
  form.querySelector('[data-fast-template]').onclick=()=>{
    const url=URL.createObjectURL(new Blob([fastFiveTemplate],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='fast-five-template.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  fileInput.addEventListener('change',()=>{
    const file=fileInput.files[0];
    fileInput.value='';
    if(!file)return;
    void task(async()=>{
      if(file.size>32_000)throw Error('Choose a CSV or JSON file under 32 KB.');
      const imported=parseFastFiveFile(file.name,await file.text());
      const fields=form.elements;
      if(imported.title)fields.title.value=imported.title;
      for(const [i,q] of imported.questions.entries()){
        fields['q'+i].value=q.question;
        q.options.forEach((option,j)=>{fields['q'+i+'o'+j].value=option;});
        fields['q'+i+'a'].value=String(q.answer);
      }
      id=crypto.randomUUID();
      form.querySelector('.rc-fast-builder > details').open=true;
      return 'Five questions loaded. Review them, then open or schedule the round.';
    });
  });
  form.addEventListener('input',()=>{if(!busy)id=crypto.randomUUID();});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const action=event.submitter?.value||'schedule';
    void task(async()=>{
      const fields=form.elements;
      const questions=Array.from({length:5},(_,i)=>({
        question:fields['q'+i].value,
        options:Array.from({length:4},(_,j)=>fields['q'+i+'o'+j].value),
        answer:Number(fields['q'+i+'a'].value),
      }));
      const result=await request(adminPath,{method:'POST',body:{
        id,action,title:fields.title.value,opensAt:fields.opensAt.value,
        windowMinutes:Number(fields.windowMinutes.value),questions,
      }});
      form.reset();id=crypto.randomUUID();
      await refresh();
      return action==='open'?'Fast Five is open. The student notice is queued.':
        'Fast Five scheduled for '+dateLabel(result.round.opensAt)+'.';
    });
  });
  schedules.addEventListener('click',event=>{
    const button=event.target.closest('[data-fast-cancel]');
    if(!button||!confirm('Cancel this upcoming Fast Five round?'))return;
    void task(async()=>{await request(adminPath,{method:'POST',body:{action:'cancel',id:button.dataset.fastCancel}});await refresh();return 'Schedule cancelled.';});
  });
  return ()=>{
    section.open=true;section.querySelector('summary').focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  };
}
