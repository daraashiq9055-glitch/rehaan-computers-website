import {loadRewardsStyles} from '../quiz-rewards-ui.js?v=challenges-production-v1';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const IST=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'});

async function readImage(file) {
  if (!file) return null;
  if (file.size>175000 || !['image/png','image/jpeg','image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP under 175 KB.');
  }
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
}
async function readBossQuestion(file) {
  if (file.size > 16000 || !file.name.toLowerCase().endsWith('.json')) {
    throw new Error('Choose a Boss Question JSON file under 16 KB.');
  }
  let data;
  try { data = JSON.parse(await file.text()); }
  catch { throw new Error('This file is not valid JSON. Use the example as a template.'); }
  const valid = (value,limit) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= limit;
  if (!valid(data?.question,850)) throw new Error('Include a question of up to 850 characters.');
  if (data.options!==undefined) {
    const correctChoice=typeof data.correctChoice==='string'&&/^[A-D]$/i.test(data.correctChoice)
      ? 'ABCD'.indexOf(data.correctChoice.toUpperCase()) : data.correctChoice;
    if (!Array.isArray(data.options)||data.options.length!==4||!data.options.every(option=>valid(option,300))||
      !Number.isInteger(correctChoice)||correctChoice<0||correctChoice>3) {
      throw new Error('Include four options and a correctChoice from A to D.');
    }
    return {question:data.question.trim(),options:data.options.map(option=>option.trim()),correctChoice};
  }
  const aliases = data.aliases ?? [];
  if (!valid(data.answer,300)||!Array.isArray(aliases)||aliases.length>10||
    !aliases.every(value=>valid(value,300))) {
    throw new Error('Include the short answer and up to ten optional aliases.');
  }
  return {question:data.question.trim(),answer:data.answer.trim(),aliases:aliases.map(value=>value.trim())};
}
export function mountAdminQuizRewards(host,api) {
  loadRewardsStyles();
  const panel=document.createElement('section');
  panel.className='rc-rewards-admin';
  panel.innerHTML=`<details data-admin-boss class="rc-rewards-box rc-admin-collapsible"><summary><span class="rc-boss-mark" aria-hidden="true"><i></i></span><span><b>Boss Question</b><small>Upload, edit and view results</small></span></summary>
    <p>Sunday 8 AM–10 PM IST. Edit before opening. Cancel before the first attempt.</p>
    <form data-boss-admin inert><label>Sunday date <input name="day" type="date" required></label>
      <button type="button" data-load-boss>Load question and results</button>
      <details class="rc-admin-boss-upload"><summary>Upload a question file</summary>
        <label>Question JSON <input type="file" name="questionFile" accept=".json,application/json"></label>
        <p>Review the imported question before saving. Choose its Sunday above.</p>
        <button type="button" data-example-boss>Download JSON template</button>
      </details>
      <label>Question <textarea name="question" required maxlength="850" rows="3"></textarea></label>
      <label>Answer type <select name="answerType"><option value="short">Short answer</option><option value="mcq">Four options</option></select></label>
      <fieldset data-boss-short><legend>Short answer</legend><label>Correct answer <input name="answer" required maxlength="300"></label>
        <label>Other accepted spellings, one per line <textarea name="aliases" maxlength="3010" rows="2"></textarea></label></fieldset>
      <fieldset data-boss-options hidden disabled><legend>Answer options</legend><div class="rc-fast-fields">
        ${Array.from('ABCD',(letter,index)=>`<label>Option ${letter} <input name="option${index}" maxlength="300" required></label>`).join('')}</div>
        <label>Correct option <select name="correctChoice" required><option value="">Choose an option</option>
          ${Array.from('ABCD',(letter,index)=>`<option value="${index}">${letter}</option>`).join('')}</select></label></fieldset>
      <label>Optional question image (JPEG, PNG or WebP under 175 KB) <input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>
      <label class="rc-remove-image" hidden><input name="removeImage" type="checkbox"> Remove saved image</label>
      <div class="rc-reward-actions"><button>Save Boss Question</button><button type="button" data-cancel-boss>Cancel for this Sunday</button></div>
    </form><p data-admin-boss-status role="status"></p><div data-admin-boss-results></div></details>
    <details data-admin-streak class="rc-rewards-box"><summary>Streaks &amp; adjustments</summary>
      <p data-streak-start></p><form data-admin-correction inert>
        <label>Action <select name="action" aria-label="Action"><option value="holiday">Mark a holiday</option><option value="working">Remove a holiday</option><option value="credit">Credit a missed submission</option><option value="absent">Remove submission credit</option><option value="restore">Clear manual correction</option><option value="points">Adjust achievement points</option></select></label>
        <label data-student-pick hidden>Student <select name="uid" aria-label="Student"></select></label>
        <label data-correction-day>Date <input name="day" type="date" required></label>
        <label data-points-input hidden>Achievement point adjustment <input name="points" type="number" min="-1000" max="1000" step="1"></label>
        <label>Reason <input name="reason" maxlength="240" required></label>
        <button>Save adjustment</button>
      </form><p data-admin-streak-status role="status"></p><div data-admin-streak-results></div></details>`;
  host.append(panel);
  const get=selector=>panel.querySelector(selector);
  const form=get('[data-boss-admin]');
  const bossStatus=get('[data-admin-boss-status]');
  const streakStatus=get('[data-admin-streak-status]');
  const correction=get('[data-admin-correction]');
  let image='',dateLoaded='',bossBusy=false,streakBusy=false,correctionId=null;
  const post=(path,body)=>api(path,{method:'POST',body});

  function updateAnswerType(){
    const multiple=form.elements.answerType.value==='mcq';
    for(const [selector,hidden] of [['[data-boss-short]',multiple],['[data-boss-options]',!multiple]]){
      const group=form.querySelector(selector);
      group.hidden=hidden;group.disabled=hidden;
    }
  }
  form.elements.answerType.addEventListener('change',updateAnswerType);

  async function loadBoss(day) {
    const result=await api('/admin/rewards/boss'+(day?'?day='+encodeURIComponent(day):''));
    form.reset();
    form.elements.day.value=result.day;
    dateLoaded=result.day;
    const q=result.question;
    form.elements.question.value=q?.question||'';
    form.elements.answerType.value=q?.options?.length?'mcq':'short';
    form.elements.answer.value=q?.options?.length?'':q?.answer||'';
    for(let i=0;i<4;i++)form.elements['option'+i].value=q?.options?.[i]||'';
    form.elements.correctChoice.value=q?.correctChoice??'';
    updateAnswerType();
    const aliases=q?.accepted?JSON.parse(q.accepted):[];
    form.elements.aliases.value=aliases.slice(1).join('\n');
    image=q?.image||'';
    form.querySelector('.rc-remove-image').hidden=!image;
    get('[data-cancel-boss]').disabled=!q||q.cancelled||Boolean(result.results.length);
    get('[data-admin-boss-results]').innerHTML=result.results.length
      ? `<div class="rc-reward-table"><table><thead><tr><th>Student</th><th>Result</th><th>Time (IST)</th><th>Points</th></tr></thead><tbody>${result.results.map(row=>`<tr><td>${esc(row.name)}</td><td>${row.correct?'Correct · '+row.place:'Wrong'}</td><td>${esc(IST.format(new Date(row.time)))}</td><td>${row.points}</td></tr>`).join('')}</tbody></table></div>`
      : '<p>No submissions for this date.</p>';
    return q;
  }
  async function bossTask(fn) {
    if (bossBusy) return;
    bossBusy=true;form.inert=true;bossStatus.textContent='Working…';
    try {bossStatus.textContent=await fn();}
    catch(error){bossStatus.textContent=error.message;}
    finally {bossBusy=false;form.inert=false;}
  }
  get('[data-admin-boss]').addEventListener('toggle',event=>{
    if (event.target.open && !dateLoaded) void bossTask(async()=>{const q=await loadBoss();return q?.cancelled?'This Sunday is cancelled.':'';});
  });
  get('[data-load-boss]').onclick=()=>bossTask(async()=>{
    const result=await loadBoss(form.elements.day.value);
    return result?.cancelled?'This Sunday is cancelled.':'Results refreshed.';
  });
  form.onsubmit=event=>{
    event.preventDefault();
    void bossTask(async()=>{
      const fields=form.elements, day=fields.day.value;
      const uploaded=await readImage(fields.image.files[0]);
      const answer=fields.answerType.value==='mcq' ?
        {options:Array.from({length:4},(_,i)=>fields['option'+i].value),correctChoice:Number(fields.correctChoice.value)} :
        {answer:fields.answer.value,aliases:fields.aliases.value.split('\n').map(value=>value.trim()).filter(Boolean)};
      await post('/admin/rewards/boss',{action:'save',day,question:fields.question.value,...answer,
        image:uploaded ?? (day===dateLoaded && !fields.removeImage.checked ? image : '')});
      await loadBoss(day);
      return 'Boss Question saved for '+day+'.';
    });
  };
  form.elements.questionFile.addEventListener('change',event=>{
    const file=event.target.files[0];
    if (!file) return;
    void bossTask(async()=>{
      const imported=await readBossQuestion(file);
      form.elements.question.value=imported.question;
      form.elements.answerType.value=imported.options?'mcq':'short';
      form.elements.answer.value=imported.answer||'';
      form.elements.aliases.value=imported.aliases?.join('\n')||'';
      for(let i=0;i<4;i++)form.elements['option'+i].value=imported.options?.[i]||'';
      form.elements.correctChoice.value=imported.correctChoice??'';
      updateAnswerType();
      form.elements.questionFile.value='';
      return 'Question loaded. Review the fields and choose Save Boss Question.';
    });
  });
  get('[data-example-boss]').onclick=()=>{
    const template={question:'Which key opens Help in most Windows programs?',options:['F1','F2','F5','F12'],correctChoice:'A'};
    const blob=new Blob([JSON.stringify(template,null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='boss-question-template.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  get('[data-cancel-boss]').onclick=()=>bossTask(async()=>{
    if (form.elements.day.value!==dateLoaded) throw new Error('Load the chosen date before cancelling.');
    await post('/admin/rewards/boss',{action:'cancel',day:dateLoaded});
    await loadBoss(dateLoaded);
    return 'Boss Question cancelled for '+dateLoaded+'.';
  });

  async function loadStreaks() {
    const result=await api('/admin/rewards/streak');
    const choice=correction.elements.uid.value;
    correction.elements.uid.innerHTML='<option value="">Choose a student</option>'+result.students.map(row=>`<option value="${esc(row.uid)}">${esc(row.name)}</option>`).join('');
    correction.elements.uid.value=choice;
    correction.elements.day.value ||= result.day;
    get('[data-streak-start]').textContent='Tracking starts '+result.startsOn+' IST. Every day counts except Admin-marked holidays.';
    get('[data-admin-streak-results]').innerHTML=`<h4>Holiday calendar</h4>${result.holidays.length?`<ul>${result.holidays.map(row=>`<li>${esc(row.day)} · ${esc(row.label)}</li>`).join('')}</ul>`:'<p>No holidays marked.</p>'}
      <div class="rc-reward-table"><table><thead><tr><th>Student</th><th>Current days</th><th>Personal best</th></tr></thead><tbody>${result.students.map(row=>`<tr><td>${esc(row.name)}</td><td>${row.current}</td><td>${row.best}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function selectAction() {
    const action=correction.elements.action.value;
    const student=!['holiday','working'].includes(action);
    get('[data-student-pick]').hidden=!student;
    correction.elements.uid.required=student;
    get('[data-correction-day]').hidden=action==='points';
    correction.elements.day.required=action!=='points';
    get('[data-points-input]').hidden=action!=='points';
    correction.elements.points.required=action==='points';
  }
  selectAction();
  correction.addEventListener('input',()=>{correctionId=null;selectAction();});
  async function streakTask(fn) {
    if (streakBusy) return;
    streakBusy=true;correction.inert=true;streakStatus.textContent='Working…';
    try{streakStatus.textContent=await fn();}
    catch(error){streakStatus.textContent=error.message;}
    finally {streakBusy=false;correction.inert=false;}
  }
  get('[data-admin-streak]').addEventListener('toggle',event=>{
    if (event.target.open) void streakTask(async()=>{await loadStreaks();return '';});
  });
  correction.onsubmit=event=>{
    event.preventDefault();
    void streakTask(async()=>{
      const value=Object.fromEntries(new FormData(correction));
      correctionId ||= crypto.randomUUID();
      await post('/admin/rewards/streak',{...value,id:correctionId});
      correctionId=null;
      correction.elements.reason.value='';
      await loadStreaks();
      return 'Adjustment saved.';
    });
  };
  return function openBossEditor(){
    const section=get('[data-admin-boss]');
    section.open=true;
    section.querySelector('summary').focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  };
}
