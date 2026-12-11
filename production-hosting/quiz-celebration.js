const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);

const honours = {
  1: {label:'Champion', tone:'gold', note:'You earned first place in the weekly quiz. Take that confidence into your next round.'},
  2: {label:'Second place', tone:'silver', note:'An excellent result. Build on what worked and aim for first place next time.'},
  3: {label:'Third place', tone:'bronze', note:'A well-earned podium finish. Keep practising and bring that momentum into the next quiz.'}
};
const seen = new Set();
let current = null;

const weekLabel = week => {
  const [date, round] = String(week ?? '').split(' · ');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
  const start = new Date(date+'T00:00:00Z');
  if (!Number.isFinite(start.getTime())) return '';
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  const label = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const dates = typeof label.formatRange === 'function' ? label.formatRange(start,end) : label.format(start)+' – '+label.format(end);
  return dates+(round?' · '+round:'');
};

function dismissed(key) {
  try { return seen.has(key) || localStorage.getItem(key) === '1'; }
  catch { return seen.has(key); }
}

function crown() {
  return '<span class="quiz-award-crown"><i class="quiz-award-crown-fan"></i><i class="quiz-award-crown-panel"></i>'+
    '<i class="quiz-award-crown-band"></i><i class="quiz-award-crown-ribbon"></i><i class="quiz-award-crown-stone"></i>'+
    '<i class="quiz-award-crown-stone quiz-award-side quiz-award-left"></i><i class="quiz-award-crown-stone quiz-award-side quiz-award-right"></i>'+
    '<i class="quiz-award-crown-finial quiz-award-center"></i><i class="quiz-award-crown-finial quiz-award-left-inner"></i><i class="quiz-award-crown-finial quiz-award-right-inner"></i>'+
    '<i class="quiz-award-crown-finial quiz-award-left-outer"></i><i class="quiz-award-crown-finial quiz-award-right-outer"></i><i class="quiz-award-crown-sheen"></i></span>';
}
function insignia(rank) {
  return '<span class="quiz-award-insignia" aria-hidden="true">'+(rank===1 ? crown() : '')+
    '<span class="quiz-award-crest"><b>'+rank+'</b><i class="quiz-award-glint"></i></span></span>';
}
function floatingLights(count) {
  let lights = '';
  for (let i=0; i<count; i++) {
    const left = i%2===0 ? 11+((i*13)%24) : 65+((i*7)%25);
    const top = 25+((i*17)%63);
    const duration = 4.8+(i%6)*.63;
    const delay = -.36-(i%7)*.68;
    lights += '<i style="--left:'+left+'%;--top:'+top+'%;--size:'+(i%3+2)+'px;--duration:'+duration+
      's;--delay:'+delay+'s;--drift:'+(i%2===0 ? 14 : -14)+'px"></i>';
  }
  return '<span class="quiz-award-embers" aria-hidden="true">'+lights+'</span>';
}
function wreath() {
  const curve = t => {
    const inv = 1-t;
    return [91*inv*inv*inv+3*24*t*inv*inv+3*8*t*t*inv+35*t*t*t,
      146*inv*inv*inv+3*137*t*inv*inv+3*56*t*t*inv+21*t*t*t];
  };
  const style = ([x,y], angle) => '--x:'+x.toFixed(2)+'px;--y:'+y.toFixed(2)+'px;--angle:'+angle.toFixed(2)+'deg';
  let branch = '';
  for (let i=0; i<24; i++) {
    const point=curve(i/24), next=curve((i+1)/24);
    const dx=next[0]-point[0], dy=next[1]-point[1];
    const angle=Math.atan2(dy,dx)*180/Math.PI;
    branch+='<i class="quiz-award-stem" style="'+style(point,angle)+';--length:'+(Math.hypot(dx,dy)+1.1)+'px"></i>';
  }
  for (let i=0; i<7; i++) {
    const t=.16+i*.115, point=curve(t), next=curve(t+.02);
    const angle=Math.atan2(next[1]-point[1],next[0]-point[0])*180/Math.PI;
    branch+='<i class="quiz-award-leaf" style="'+style(point,angle-40)+';--leaf-width:'+(17-i*.54)+'px"></i>';
    branch+='<i class="quiz-award-leaf quiz-award-inner" style="'+style(curve(t+.036),angle+43)+';--leaf-width:'+(12-i*.42)+'px"></i>';
  }
  return '<span class="quiz-award-wreath" aria-hidden="true"><span class="quiz-award-sprig">'+branch+'</span><span class="quiz-award-sprig quiz-award-right">'+branch+'</span></span>';
}
function particles(count, delay) {
  const scale = Math.min(345,window.innerWidth*.78);
  let pieces = '';
  for (let i=0; i<count; i++) {
    const angle = i*2.399963;
    const spread = .47+(i%7)*.075;
    const x = Math.round(Math.cos(angle)*scale*spread);
    const y = Math.round(Math.sin(angle)*scale*spread)+33;
    pieces += '<i style="--x:'+x+'px;--y:'+y+'px;--spin:'+(96+i*27)+'deg;--delay:'+(delay+(i%6)*.034)+'s"></i>';
  }
  return '<div class="quiz-award-particles" aria-hidden="true">'+pieces+'</div>';
}
export function closeQuizCelebration(scope) {
  if (current?.scope !== scope) return;
  current.remember = false;
  current.dialog.close();
}

export function showQuizCelebration(result, {student, replay = false, onContinue} = {}) {
  if (document.hidden || current || document.querySelector('dialog[open]') || typeof result?.publishedAt !== 'string') return false;
  const personal = Boolean(student);
  const scope = personal ? 'student' : 'public';
  const key = ['rc-quiz-result',student || scope,result.week,result.publishedAt].join(':');
  if (!replay && dismissed(key)) return false;
  const rank = Number(result.rank), medal = honours[rank];
  const podium = personal ? [] : [2,1,3].flatMap(place => {
    const winner = result.students?.find(row => row.rank === place);
    return winner && typeof winner.name === 'string' ? [{...winner,...honours[place]}] : [];
  });
  if (personal ? !Number.isInteger(rank) || rank < 1 || !Number.isFinite(result.score) : !podium.length) return false;

  const dialog = document.createElement('dialog');
  dialog.className = 'quiz-award '+(personal ? 'is-personal medal-'+(medal?.tone || 'complete') : 'is-public medal-gold');
  dialog.setAttribute('aria-labelledby','quizAwardTitle');

  const note = medal?.note || (rank > 43
    ? 'Focus on the upcoming quiz. Revisit the answers you missed and practise one topic at a time.'
    : 'Good work completing the quiz. Review your answers and bring what you learned into the next round.');
  const effects = personal
    ? floatingLights(rank===1 ? 20 : rank===2 ? 14 : rank===3 ? 10 : 5)
      +(medal ? particles(rank===1 ? 32 : rank===2 ? 16 : 10,.74) : '')
    : '<span class="quiz-award-halo" aria-hidden="true"></span>'+floatingLights(20)+particles(34,1.22);
  const rankMarkup = personal ? `<div class="quiz-award-stage" aria-hidden="true"><span class="quiz-award-halo"></span>
    ${medal ? wreath() : ''}${insignia(rank)}</div><p class="quiz-award-qualifier">Your weekly quiz result</p>
    <h2 class="quiz-award-title" id="quizAwardTitle">${medal?.label || 'Quiz completed'}</h2>
    <p class="quiz-award-note">${note}</p>
    <dl class="quiz-award-scores">
      <div><dt>Final rank</dt><dd>${rank}${Number.isInteger(result.entrants) ? ' of '+result.entrants : ''}</dd></div>
      <div><dt>Weekly score</dt><dd>${escape(result.score)} points</dd></div>
    </dl>` : `<h2 class="quiz-award-title" id="quizAwardTitle">Weekly quiz results</h2>
    <p class="quiz-award-note">Congratulations to this week’s ${podium.length === 3 ? 'top three' : podium.length === 1 ? 'quiz winner' : 'quiz leaders'}.</p>
    <ol class="quiz-award-podium" aria-label="Top three positions">
      ${podium.map(row=>`<li class="medal-${row.tone}" value="${row.rank}">${insignia(row.rank)}
      <small>${row.label}</small><strong>${escape(row.name)}</strong><span class="quiz-award-points">${escape(row.score)} points</span></li>`).join('')}
    </ol>`;
  dialog.innerHTML = `<div class="quiz-award-frame">${effects}
    <button class="quiz-award-close" type="button" aria-label="Close results">×</button>
    <div class="quiz-award-masthead"><span class="quiz-award-wordmark">RC Learn · Weekly Quiz</span>
      <span class="quiz-award-edition">${escape(weekLabel(result.week))}</span>
    </div>
    ${rankMarkup}
    <button class="quiz-award-finish" type="button">${personal ? 'Close result' : 'View leaderboard'}</button>
  </div>`;
  const focus = document.activeElement;
  const state = {scope,dialog,remember:true};
  let continued = false;
  dialog.addEventListener('close',()=>{
    if(state.remember){
      seen.add(key);
      try { localStorage.setItem(key,'1'); } catch { /* Session state still prevents replay. */ }
    }
    dialog.remove();
    if(current===state)current=null;
    if(continued && onContinue)onContinue();
    else if(focus instanceof HTMLElement && focus.isConnected)focus.focus({preventScroll:true});
  },{once:true});
  dialog.querySelector('.quiz-award-close').onclick=()=>dialog.close();
  dialog.querySelector('.quiz-award-finish').onclick=()=>{ continued = true; dialog.close(); };
  document.body.append(dialog);
  current = state;
  dialog.showModal();
  return true;
}
