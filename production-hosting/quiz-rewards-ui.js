import {showStreakSpin} from './streak-spin.js?v=challenges-production-v1';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[c]);
const place = ['','1st','2nd','3rd'];
const dateIST = new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
const milestoneTitle = kind => kind==='monthly' ? 'Never Missed a Day' : kind==='streak-30' ? '30-day streak · Streak Master' : kind.slice(7)+'-day streak';
let studentPanel;
let lastMilestone;
const bossMark = '<span class="rc-boss-mark" aria-hidden="true"><i></i></span>';

export function bossSlayerBadge() {
  return '<span class="rc-boss-slayer">'+bossMark+'<strong>Boss Slayer</strong></span>';
}

const streakSeal = '<span class="rc-streak-seal" aria-hidden="true"></span>';
const allTimeMinimum = 21;

export function streakBadge(value) {
  const days=Number(value);
  if (!Number.isSafeInteger(days) || days<1) return '';
  const label=`${days}-day streak`;
  return `<span class="rc-streak-insignia" role="img" aria-label="${label}" title="${label}">${streakSeal}<span aria-hidden="true">${days}</span></span>`;
}

function streakRows(rows,minimum) {
  return (Array.isArray(rows)?rows:[]).filter(({days})=>Number.isSafeInteger(Number(days)) && Number(days)>=minimum);
}

function streakStandings(rows,empty) {
  if (!rows.length) return `<p class="rc-streak-board-empty">${empty}</p>`;
  return `<ol class="rc-streak-standings" role="list">${rows.map(({name,days},index)=>`
    <li>
      <span class="rc-streak-place"><span class="rc-streak-visually-hidden">Rank </span>${index+1}</span>
      <strong class="rc-streak-holder">${esc(name)}</strong>
      <span class="rc-streak-days">${streakSeal}<strong>${Number(days)}</strong> <small>${Number(days)===1?'day':'days'}</small></span>
    </li>`).join('')}</ol>`;
}

export function renderStreakRankings({current,best,fame}={}) {
  const active=streakRows(current,1), allTime=streakRows(best,allTimeMinimum);
  const awards=Array.isArray(fame)?fame:[];
  return `<div class="rc-streak-boards">
    <section class="rc-streak-board rc-streak-board-current">
      <h4>Current Streaks</h4>
      ${streakStandings(active,'No active streaks yet.')}
    </section>
    <section class="rc-streak-board rc-streak-board-best">
      <h4>All-time Best</h4>
      <p class="rc-streak-entry-rule">Opens at ${allTimeMinimum} consecutive quiz days.</p>
      ${streakStandings(allTime,'No student has reached this milestone yet.')}
    </section>
    <section class="rc-streak-board rc-streak-board-fame">
      <h4>Wall of Fame</h4>
      ${awards.length?`<ul class="rc-streak-fame" role="list">${awards.map(({name,kind,day})=>`<li>${streakSeal}
        <strong>${esc(name)}</strong><span>${esc(milestoneTitle(kind))}</span><time datetime="${esc(day)}">${esc(day)}</time>
      </li>`).join('')}</ul>`:'<p class="rc-streak-board-empty">No awards recorded yet.</p>'}
    </section>
  </div>`;
}

export function loadRewardsStyles() {
  if (document.querySelector('[data-rewards-styles]')) return;
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href=new URL('./quiz-rewards.css?v=streak-honours-v1',import.meta.url);
  link.dataset.rewardsStyles='';
  document.head.append(link);
}

function awardDialog(title,message,certificate=false,bossSlayer=false) {
  const dialog=document.createElement('dialog');
  dialog.className=certificate ? 'rc-certificate' : 'rc-reward-dialog';
  dialog.setAttribute('aria-label',title);
  if (!certificate) dialog.classList.add('rc-reward-celebration');
  if (bossSlayer) dialog.classList.add('rc-boss-unlock');
  dialog.innerHTML=`<article><small>RC LEARN · REHAAN COMPUTERS</small><h2>${esc(title)}</h2>${bossSlayer?'<div class="rc-boss-unlock-medal">'+bossMark+bossSlayerBadge()+'</div>':''}<p>${esc(message)}</p>
    ${certificate||bossSlayer?'':'<div class="rc-reward-confetti" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>'}
    <form method="dialog"><button>Close</button>${certificate?'<button type="button" data-print>Print / save as PDF</button>':''}</form></article>`;
  document.body.append(dialog);
  dialog.querySelector('[data-print]')?.addEventListener('click',()=>window.print());
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
}

function celebrateMilestone(uid,progress) {
    const freshest=progress?.log?.find(item=>item.day===progress.today);
    if (!freshest) return;
    const key='rc-reward-seen:'+uid+':'+freshest.id;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key,'1');
    } catch {
      if (lastMilestone===key) return;
    }
    lastMilestone=key;
    awardDialog(milestoneTitle(freshest.kind),freshest.delta?`You earned +${freshest.delta} achievement points.`:'Your certificate and Wall of Fame entry are ready.');
  }

function makeStudentPanel({uid,name,request,onPoints}) {
  const section=document.createElement('section');
  section.className='rc-rewards-student';
  section.innerHTML=`<article class="rc-rewards-box rc-boss-card">
    <header>${bossMark}<div><h3>Boss Question</h3><p>Sunday · 8 AM–10 PM IST</p></div></header>
    <p data-boss-state role="status">Checking the next challenge…</p>
    <div class="rc-boss-card-actions"><span data-boss-countdown></span><button type="button" class="rc-challenge-action" data-open-boss><span data-boss-action-label>Challenge rules</span><i class="rc-action-arrow" aria-hidden="true">→</i></button></div>
    <p data-boss-live hidden></p></article>
    <article class="rc-rewards-box rc-streak-card">
    <header><span class="rc-reward-emblem" aria-hidden="true">✦</span><h3>Never Miss a Day</h3></header>
    <div data-streak-content>Checking your streak…</div><div data-streak-feedback role="status"></div>
    <details data-board><summary>Streak rankings &amp; Wall of Fame</summary><div data-board-content></div></details>
    </article>`;
  const dialog=document.createElement('dialog');
  dialog.className='rc-boss-dialog';
  dialog.setAttribute('aria-labelledby','rc-boss-dialog-title');
  dialog.innerHTML=`<div class="rc-boss-shell">
    <button type="button" class="rc-boss-dismiss" data-close-boss aria-label="Close Boss Question">×</button>
    <header class="rc-boss-hero">
      <div class="rc-boss-insignia">${bossMark}</div>
      <h2 id="rc-boss-dialog-title">Boss Question</h2>
    </header>
    <div class="rc-boss-dialog-content">
      <section data-boss-rules>
        <p class="rc-boss-window">Sundays · 8 AM–10 PM IST</p>
        <div class="rc-boss-prizes" aria-label="Achievement points for the first three correct answers">
          <div><small>1st correct</small><strong>+30</strong></div>
          <div><small>2nd correct</small><strong>+20</strong></div>
          <div><small>3rd correct</small><strong>+10</strong></div>
        </div>
        <p class="rc-boss-badge-note">${bossSlayerBadge()} <span>First solver holds the badge for 72 hours.</span></p>
        <div class="rc-boss-risk"><strong>One attempt · Up to −5 points</strong><p>A wrong answer costs up to 5 achievement points, with a minimum balance of zero. Your answer locks when you submit. The round ends as soon as three students solve it.</p></div>
        <p data-boss-dialog-state></p>
        <div class="rc-boss-dialog-actions"><button type="button" data-boss-continue>Continue to question</button></div>
      </section>
      <section data-boss-attempt hidden>
        <div data-boss-question></div>
        <form data-boss-form hidden>
          <label data-boss-text>Your one answer <input name="answer" required maxlength="300" autocomplete="off"></label>
          <fieldset data-boss-choices hidden disabled><legend>Choose one answer</legend></fieldset>
          <button>Submit answer</button>
        </form>
        <p data-boss-feedback role="status"></p><ol data-boss-winners></ol>
        <button type="button" class="rc-boss-text-button" data-boss-back>Back to rules</button>
      </section>
    </div></div>`;
  const get=selector=>section.querySelector(selector) || dialog.querySelector(selector);
  const bossForm=get('[data-boss-form]');
  const bossStatus=get('[data-boss-state]');
  const bossFeedback=get('[data-boss-feedback]');
  const streakFeedback=get('[data-streak-feedback]');
  const question=get('[data-boss-question]');
  const openButton=get('[data-open-boss]');
  const continueButton=get('[data-boss-continue]');
  const bossRules=get('[data-boss-rules]');
  const bossAttempt=get('[data-boss-attempt]');

  const ready=()=>section.isConnected && !document.hidden;
  const state={boss:null,progress:null,fetchingBoss:false,clock:0,boardAt:0,boardMarkup:null,newest:'',round:'',questionKey:'',progressAt:0};
  let timer, nextProgressTimer, sending=false;
  const points=amount=>amount>0?'+'+amount:String(amount);

  function showBossView(view) {
    const rules=view==='rules';
    bossRules.hidden=!rules;
    bossAttempt.hidden=rules;
    syncBossControls();
  }
  function syncBossControls() {
    const data=state.boss;
    const available=data?.state==='open' || data?.state==='closed' || Boolean(data?.mine);
    const label=data?.state==='open'&&!data.mine ? 'Continue to question' : 'View result';
    continueButton.textContent=label;
    continueButton.hidden=!available;
    bossForm.hidden=bossAttempt.hidden || data?.state!=='open' || Boolean(data?.mine);
    get('[data-boss-dialog-state]').textContent=bossStatus.textContent;
    get('[data-boss-action-label]').textContent=data?.state==='open'&&!data.mine ? 'Open challenge' : data?.state==='closed'||data?.mine ? 'View challenge' : 'Challenge rules';
  }
  openButton.addEventListener('click',()=>{
    if (!dialog.isConnected) document.body.append(dialog);
    showBossView('rules');
    dialog.showModal();
    void fetchBoss();
  });
  get('[data-close-boss]').addEventListener('click',()=>dialog.close());
  get('[data-boss-back]').addEventListener('click',()=>{
    showBossView('rules');
    (continueButton.hidden ? get('[data-close-boss]') : continueButton).focus();
  });
  continueButton.addEventListener('click',()=>{
    if (continueButton.hidden) return;
    showBossView('attempt');
    if (bossForm.hidden) get('[data-boss-back]').focus();
    else (bossForm.querySelector('[name=choice]:not(:disabled)')||bossForm.elements.answer).focus();
  });
  function dismissBoss() {
    if (dialog.open) dialog.close();
    dialog.remove();
  }
  dialog.addEventListener('close',()=>{
    if (openButton.isConnected) openButton.focus();
  });

  function countdown() {
    const boss=state.boss;
    const target=boss?.state==='open' ? boss.closesAt : boss?.nextOpensAt;
    const field=get('[data-boss-countdown]');
    if (!target) {field.textContent='';return;}
    const seconds=Math.max(0,Math.ceil((Date.parse(target)-Date.now()-state.clock)/1000));
    const days=Math.floor(seconds/86400), hours=Math.floor(seconds/3600)%24, minutes=Math.floor(seconds/60)%60;
    field.textContent=`${boss.state==='open'?'Closes in':'Next opening in'} ${days?days+'d ':''}${hours}h ${minutes}m ${seconds%60}s`;
  }

  function renderBoss(data) {
    state.clock=Date.parse(data.serverNow)-Date.now();
    state.boss=data;
    const statuses={waiting:'Boss Question opens Sunday 8 AM IST',unscheduled:'There is no Boss Question scheduled for this Sunday.',cancelled:'This week’s Boss Question was cancelled.',open:'Open until 10 PM IST or three correct answers.',closed:'Boss Question closed'};
    bossStatus.textContent=statuses[data.state];
    const key=JSON.stringify([data.day,data.state,data.question,data.options]);
    if (key!==state.questionKey || data.image && !question.querySelector('img')) {
      state.questionKey=key;
      question.replaceChildren();
      const multiple=data.options?.length===4;
      const choices=get('[data-boss-choices]');
      choices.disabled=!multiple;choices.hidden=!multiple;
      bossForm.elements.answer.disabled=multiple;
      get('[data-boss-text]').hidden=multiple;
      choices.innerHTML='<legend>Choose one answer</legend>'+(multiple?data.options.map((option,index)=>
        `<label><input type="radio" name="choice" value="${index}" required><b>${'ABCD'[index]}</b><span>${esc(option)}</span></label>`).join(''):'');
      if (data.question) {
        const heading=document.createElement('h4');
        heading.textContent=data.question;
        question.append(heading);
      }
      if (data.image) {
        const img=document.createElement('img');
        img.src=data.image;
        img.alt='Image attached to the Boss Question';
        question.append(img);
      }
      if (data.answer!==undefined) {
        const line=document.createElement('p');
        line.textContent='Correct answer: '+data.answer;
        question.append(line);
      }
    }
    if (data.day!==state.round) {
      bossForm.reset();
      state.round=data.day;
      state.newest='';
      get('[data-boss-live]').hidden=true;
      if (dialog.open) showBossView('rules');
    }
    syncBossControls();
    if (data.mine) {
      bossFeedback.textContent=data.mine.correct
        ? `You solved the Boss Question! (${place[data.mine.place]}, ${points(data.mine.points)} points)`
        : `Answer locked. ${data.mine.points<0?data.mine.points+' points':'0 points deducted'}.`;
    } else if (!sending) bossFeedback.textContent='';
    const winners=data.winners??[];
    const list=get('[data-boss-winners]');
    list.innerHTML=winners.map(w=>`<li>${esc(w.name)} solved the Boss Question! (${place[w.place]}, ${points(w.points)})</li>`).join('');
    const winner=winners.at(-1);
    if (winner && state.newest!==data.day+'|'+winner.place) {
      state.newest=data.day+'|'+winner.place;
      const headline=get('[data-boss-live]');
      headline.textContent=`Latest solver: ${winner.name} · ${place[winner.place]} (${points(winner.points)})`;
      headline.hidden=false;
    }
    countdown();
  }

  async function fetchBoss() {
    if (!ready() || state.fetchingBoss || sending) return;
    state.fetchingBoss=true;
    try {
      const compact=state.boss?.state==='open' && question.querySelector('img');
      const previous=state.boss?.mine;
      const data=await request('/rewards/boss'+(compact?'?compact=1':''));
      if (!section.isConnected) return;
      if (compact && data.state==='closed' && data.question===state.boss?.question) data.image=question.querySelector('img')?.src;
      renderBoss(data);
      if (!previous && data.mine) onPoints();
    } catch {
      if (!state.boss) {
        bossStatus.textContent='Boss Question is temporarily unavailable.';
        syncBossControls();
      }
    } finally {state.fetchingBoss=false;}
  }

  function congratulateBoss(result) {
    if (result.mine?.correct) {
      awardDialog('You solved the Boss Question!',`${place[result.mine.place]} place · ${points(result.mine.points)} achievement points`,false,result.mine.place===1);
      bossStatus.classList.remove('rc-reward-spark');
      requestAnimationFrame(()=>bossStatus.classList.add('rc-reward-spark'));
    }
  }
  bossForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if (sending || bossForm.hidden || state.boss?.state!=='open') return;
    const button=bossForm.querySelector('button');
    sending=true; button.disabled=true;
    try {
      const answer=state.boss?.options?.length===4 ?
        {choice:Number(bossForm.elements.choice.value)} : {answer:bossForm.elements.answer.value};
      const result=await request('/rewards/boss',{method:'POST',body:{day:state.round,...answer}});
      if (!section.isConnected) return;
      renderBoss(result);
      congratulateBoss(result);
      onPoints();
    } catch(error) {
      if (section.isConnected) bossFeedback.textContent=error.message;
    } finally {sending=false; button.disabled=false;}
  });

  function renderProgress(progress) {
    const previous=state.progress;
    state.progress=progress;
    if (previous && (previous.current!==progress.current || previous.best!==progress.best)) {
      state.boardAt=0;
      void fetchBoard();
    }
    state.progressAt=Date.now();
    const holder=get('[data-streak-content]');
    const expanded=new Set([...holder.querySelectorAll('details[open]')].map(detail=>detail.dataset.streakSection));
    const freezeDate=holder.querySelector('[data-freeze] input')?.value;
    const freeze=progress.freeze;
    const earned=(progress.log??[]).map(item=>{
      const spin=['streak-7','streak-15','streak-30'].includes(item.kind);
      const certificate=['streak-60','streak-100','monthly'].includes(item.kind);
      const title=item.kind==='monthly' ? milestoneTitle(item.kind)+' · '+item.day.slice(0,7) : milestoneTitle(item.kind);
      return `<li><div><b>${esc(title)}</b>${item.delta?` <span>+${item.delta} points</span>`:''}</div>${spin?(item.spun?`<span>Spin earned +${item.spinPoints}</span>`:`<button type="button" data-spin="${esc(item.id)}">Spin reward wheel</button>`):''}${certificate?`<button type="button" data-certificate="${esc(item.id)}">Open certificate</button>`:''}</li>`;
    }).join('');
    const freezeText = freeze.state==='available' ? 'Available this month' : (freeze.state==='used'?'Used':'Reserved')+' for '+freeze.day;
    const active=progress.today>=progress.startsOn;
    holder.innerHTML=`${!active?`<p>Tracking starts ${esc(progress.startsOn)} IST.</p>`:''}
      ${progress.danger?'<p class="rc-streak-warning" role="alert">Streak in danger! Submit today’s Official Quiz before it closes.</p>':''}
      ${progress.holiday?`<p>Holiday · ${esc(progress.holiday)}</p>`:''}
      <dl class="rc-streak-numbers"><div><dt>Current</dt><dd>🔥 ${progress.current}</dd></div><div><dt>Personal best</dt><dd>${progress.best} days</dd></div><div><dt>Next milestone</dt><dd>${progress.nextMilestone ? progress.daysToMilestone+' days to '+progress.nextMilestone : 'All reached'}</dd></div></dl>
      ${progress.bossSlayerUntil?`<p class="rc-boss-badge-note">${bossSlayerBadge()} <span>Until ${esc(dateIST.format(new Date(progress.bossSlayerUntil)))} IST</span></p>`:''}
      ${active&&freeze.state==='available'?`<details data-streak-section="freeze"><summary>Streak Freeze <span>${esc(freezeText)}</span></summary><form data-freeze><label>Protect a date <input type="date" name="day" min="${progress.today}" max="${progress.today.slice(0,7)}-${new Date(Date.UTC(Number(progress.today.slice(0,4)),Number(progress.today.slice(5,7)),0)).getUTCDate()}" value="${progress.today}" required></label><button>Use Streak Freeze</button></form></details>`:`<p class="rc-freeze-summary"><strong>Streak Freeze</strong> · ${esc(freezeText)}</p>`}
      ${earned?`<details data-streak-section="earned"><summary>Earned rewards &amp; certificates</summary><ul class="rc-earned-list">${earned}</ul></details>`:''}`;
    for(const detail of holder.querySelectorAll('details')) detail.open=expanded.has(detail.dataset.streakSection);
    const dateField=holder.querySelector('[data-freeze] input');
    if(dateField&&freezeDate>=dateField.min&&freezeDate<=dateField.max) dateField.value=freezeDate;
    celebrateMilestone(uid,progress);
    clearTimeout(nextProgressTimer);
    const server=Date.parse(progress.serverNow);
    const deadline=[...['17:30','22:00'].map(time=>Date.parse(progress.today+'T'+time+':00+05:30')),Date.parse(progress.today+'T00:00:00+05:30')+86400000].find(value=>value>server);
    if (deadline) nextProgressTimer=setTimeout(()=>{if(ready())void fetchProgress(true);},deadline-server+300);
  }
  async function fetchProgress(force=false) {
    if (!ready() || !force && Date.now()-state.progressAt<60000 || state.fetchingProgress) return;
    state.fetchingProgress=true;
    try {
      const progress=await request('/rewards/me');
      if (section.isConnected) renderProgress(progress);
    } catch(error) {
      if (section.isConnected&&!state.progress) get('[data-streak-content]').textContent=error.message;
    } finally {state.fetchingProgress=false;}
  }
  section.addEventListener('submit',async event=>{
    if (!event.target.matches('[data-freeze]')) return;
    event.preventDefault();
    const button=event.target.querySelector('button');
    button.disabled=true;
    try {
      const updated=await request('/rewards/freeze',{method:'POST',body:{day:event.target.elements.day.value}});
      if (!section.isConnected) return;
      renderProgress(updated);
      streakFeedback.textContent='Freeze reserved. It is only used if you miss that day.';
    } catch(error) {if (section.isConnected) streakFeedback.textContent=error.message;}
    finally {button.disabled=false;}
  });
  section.addEventListener('click',async event=>{
    const button=event.target.closest('[data-spin],[data-certificate]');
    if (!button || button.disabled) return;
    const item=state.progress?.log.find(entry=>entry.id===(button.dataset.spin??button.dataset.certificate));
    if (!item) return;
    if (button.dataset.certificate) {
      awardDialog(milestoneTitle(item.kind),`Awarded to ${name} · ${item.kind==='monthly'?item.day.slice(0,7):item.day}`,true);
      return;
    }
    button.disabled=true;
    try {
      const result=await request('/rewards/spin',{method:'POST',body:{id:item.id}});
      if (!section.isConnected) return;
      await showStreakSpin(streakFeedback,result.points);
      onPoints();
      void fetchProgress(true);
    } catch(error) {if (section.isConnected) streakFeedback.textContent=error.message;}
    finally {button.disabled=false;}
  });

  const board=get('[data-board]');
  async function fetchBoard() {
    if (!board.open || !ready() || state.fetchingBoard || Date.now()-state.boardAt<30000) return;
    state.fetchingBoard=true;
    const content=get('[data-board-content]');
    if (state.boardMarkup===null) content.textContent='Loading standings…';
    try {
      const result=await request('/rewards/board');
      const markup=renderStreakRankings(result);
      if (section.isConnected && markup!==state.boardMarkup) {
        content.innerHTML=markup;
        state.boardMarkup=markup;
      }
      state.boardAt=Date.now();
    } catch(error) {
      if (section.isConnected && state.boardMarkup===null) content.textContent=error.message;
    } finally {state.fetchingBoard=false;}
  }
  board.addEventListener('toggle',()=>{void fetchBoard();});

  return {
    uid, section,
    mount(host) {
      host.append(section);
      void fetchBoard();
      if (timer) return;
      void fetchBoss();
      void fetchProgress();
      let ticks=0;
      timer=setInterval(()=>{
        if (!section.isConnected) {clearInterval(timer);timer=null;dismissBoss();return;}
        if (!ready()) return;
        ticks++;
        countdown();
        const b=state.boss;
        const interval=b?.state==='open'?12:60;
        const boundary=b?.state==='open' ? b.closesAt : b?.nextOpensAt;
        const atBoundary=boundary && Math.abs(Date.parse(boundary)-Date.now()-state.clock)<1100;
        if (ticks%interval===0 || atBoundary) void fetchBoss();
        const shown=state.progress?.today;
        if (ticks%60===0 && (!shown || Date.now()-state.progressAt>180000)) void fetchProgress();
      },1000);
    },
    accept(progress) {if (progress) renderProgress(progress);},
    dispose() {clearInterval(timer);clearTimeout(nextProgressTimer);dismissBoss();section.remove();},
  };
}

export function mountStudentRewards(host,options) {
  loadRewardsStyles();
  if (studentPanel?.uid!==options.uid) {
    studentPanel?.dispose();
    studentPanel=makeStudentPanel(options);
  }
  studentPanel.mount(host);
}
export function applyEarnedStreak(uid,progress) {
  if (studentPanel?.uid===uid && studentPanel.section.isConnected) studentPanel.accept(progress);
  else celebrateMilestone(uid,progress);
}
