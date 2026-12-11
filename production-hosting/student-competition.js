import {bossSlayerBadge,streakBadge} from './quiz-rewards-ui.js?v=streak-honours-v1';
import {grandMasterEmblem, grandMasterRow, mountGrandMasterArtwork, grandMasterThreshold, ownsGrandMaster} from './student-grand-master.js?v=master-gallery-4';

import {achievementLevels as levels, achievementIcon, eliteMedallion} from './achievement-icons.js?v=student-polish-v1';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grandMasterLevel={name:'Grand Master',threshold:grandMasterThreshold,color:'#d7e4ff'};
const galleryLevels=[...levels,grandMasterLevel];
const levelIcon = level => level===grandMasterLevel?grandMasterEmblem:achievementIcon(level.name);

function crestStage(){
 const stars=[[16,24,12,.1],[24,11,8,1],[75,12,10,.7],[86,30,14,1.2],[13,66,9,1.7],[88,70,8,.2],[74,88,12,1.5],[24,88,10,.9]];
 return `<span class="rc-elite-stage" aria-hidden="true">${eliteMedallion()}${stars.map(([x,y,size,delay])=>
  `<i style="--x:${x}%;--y:${y}%;--size:${size}px;--delay:${delay}s"></i>`
 ).join('')}</span>`;
}

export function achievementChip(name){
 if(name===grandMasterLevel.name)return `<span class="rc-achievement-chip rc-grand-chip">${grandMasterEmblem}<span>Grand Master</span></span>`;
 const index=levels.findIndex(level=>level.name===name);
 if(index===-1)return '';
 const level=levels[index];
 return `<span class="rc-achievement-chip rc-achievement-level-${index}"><span class="rc-achievement-glyph" aria-hidden="true">${levelIcon(level)}</span><span>${level.name}</span></span>`;
}

function hasAchievement(stats,level){
 if(level===grandMasterLevel)return ownsGrandMaster(stats);
 return stats?.badges?.includes(level.name) || (level.name==='Elite Master' && typeof stats?.points==='number' && Number.isFinite(stats.points) && stats.points>=level.threshold);
}

export function studentBadgeName(stats){
 return galleryLevels.findLast(level=>hasAchievement(stats,level))?.name||'Learner';
}

export function rewardNameTags(row,{showStreak=true}={}){
 const tags=[
  showStreak?streakBadge(row.streak):'',
  row.bossSlayer?bossSlayerBadge():'',
  row.streakMaster?'<b>Streak Master</b>':'',
  row.neverMissed?'<b>Never Missed a Day</b>':''
 ].join('');
 return tags?`<small class="rc-reward-tags">${tags}</small>`:'';
}

function placeMark(rank){
 const place=Number(rank);
 if(!Number.isInteger(place)||place<1)return '—';
 return `<span class="place-mark place-mark-${place<=3?place:'other'}" aria-label="Rank ${place}">${place<=3?'<i class="rank-crown" aria-hidden="true">♛</i>':''}<b>${place}</b></span>`;
}
export function rankPanel(stats,moved){
 return `<aside data-place="${Number(stats?.rank)||0}" class="my-week-rank${moved?' rank-moved':''}"><small>My Weekly Rank</small>
  <strong>${placeMark(stats?.rank)}</strong><span>${stats?.rank?stats.weeklyTotal+' weekly points':'Awaiting first score'}</span>
  ${stats?.open?'<small class="rank-live">● Live</small>':stats?.publishedAt?'<small class="rank-live">Final standing</small>':''}</aside>`;
}
export function standingsPanel(stats){
 const final=stats?.previousPublishedPodium;
 const rows=final?.students||stats?.students||[];
 const week=final?.week||stats?.week;
 const remaining=rows.slice(3);
 const closed=Boolean(!stats?.accepting&&!stats?.awaitingResults&&(final||stats?.publishedAt&&!stats?.open));
 const row=(r,top=false)=>`<li class="metal-place-${r.rank} ${r.mine?'my-place':''}${top?' rc-closed-place':''}">${top?'<span class="rc-closed-top-three-lustre" aria-hidden="true"></span>':''}${placeMark(r.rank)}<span class="rc-achievement-person"><span${grandMasterRow(r,stats)?' class="rc-grand-owner"':''}>${esc(r.name)}${r.mine?' · You':''}</span>${achievementChip(grandMasterRow(r,stats)?grandMasterLevel.name:r.badge)}${rewardNameTags(r)}</span><strong>${r.score} pts</strong></li>`;
 return `<section class="weekly-standings" data-live="${!!stats?.open&&!final}" data-closed-top-three="${closed}"><header><h3>Competition leaderboard</h3><small>${week?'Week of '+esc(week):''}</small></header>
  <ol>${rows.slice(0,3).map(r=>row(r,true)).join('')}</ol>${!rows.length?'<p>Awaiting the first score.</p>':''}
  ${remaining.length?`<details><summary>Full standings · ${rows.length} participants</summary><p>Equal scores are ordered by earliest last submission, then account ID.</p><ol start="4">${remaining.map(r=>row(r)).join('')}</ol></details>`:''}</section>`;
}
export function achievements(stats){
 if(!stats)return '';
 const points=Number(stats.points)||0;
 const grandMaster=ownsGrandMaster(stats);
 const current=levels.filter(level=>hasAchievement(stats,level)).at(-1)||levels[0];
 const elite=!grandMaster&&current.name==='Elite Master';

 const nextLevel=galleryLevels.find(level=>points<level.threshold);
 const next=nextLevel?{...nextLevel,remaining:nextLevel.threshold-points}:null;
 function badgeTile(level,i){
  const {name,threshold}=level;
  const earned=hasAchievement(stats,level),active=grandMaster?level===grandMasterLevel:current===level;
  return `<li class="award-tile award-level-${i}${level===grandMasterLevel?' rc-grand-tile':''}${earned?' is-earned':''}${active?' is-current':''}"><button class="rc-badge-button" type="button" data-achievement-tile="${i}" aria-controls="achievement-badge-reveal" aria-expanded="false">
   <span class="rc-badge-tile-icon" aria-hidden="true">${levelIcon(level)}</span><b>${name}</b><small>${active?'Current badge':earned?'Earned':'Locked'} · ${threshold.toLocaleString('en-IN')} pts</small>
  </button></li>`;
 }
 return `<section class="quiz-awards"><div class="award-overview"><div class="award-identity"><h3>My achievements</h3><div class="current-award${elite?' rc-elite-current':''}">${grandMaster?grandMasterEmblem:`<span class="award-emblem" aria-hidden="true">${levelIcon(current)}</span>`}<div><small>CURRENT BADGE</small><strong>${grandMaster?'Grand Master':current.name}</strong></div></div></div><div class="award-copy"><p>Each correct answer earns 1 point. Your points add up across quizzes.</p>

 ${next?`<label class="award-progress">${next.remaining} more ${next.remaining===1?'point':'points'} to ${esc(next.name)}<progress aria-label="Points toward ${esc(next.name)}" max="${Number(next.threshold)}" value="${points}"></progress></label>`:'<p class="award-complete">Grand Master earned · Highest level reached</p>'}</div><div class="award-balance"><strong>${points}</strong><span>total points</span></div></div>
 <details class="badge-collection"><summary>Explore all ${levels.length+1} badges <span aria-hidden="true">⌄</span></summary><ul class="award-grid">${galleryLevels.slice(0,6).map(badgeTile).join('')}</ul><ul class="rc-master-pair" aria-label="Master badges">${galleryLevels.slice(6).map((level,i)=>badgeTile(level,i+6)).join('')}</ul><div class="rc-badge-reveal" id="achievement-badge-reveal" hidden></div></details>
 <details class="podium-history"><summary>Podium & results history <span aria-hidden="true">⌄</span></summary><h4>Weekly history</h4>${(stats.weeklyHistory||stats.podium||[]).map(p=>`<p class="award-finish">${placeMark(p.rank)} <span>Week ${Math.floor((Number(p.week.slice(8,10))-1)/7)+1} of ${new Date(p.week.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})}<br>Starts ${esc(p.week.slice(0,10))}${p.week.length>10?' · Replacement round':''} · ${p.points??'—'} pts · ${p.rank<=3?'Podium finish':'Final rank '+p.rank}</span></p>`).join('')||'<p>Your completed weekly results will appear here.</p>'}<h4>Monthly history</h4>${(stats.monthlyHistory||[]).map(p=>`<p class="award-finish">${placeMark(p.rank)}<span>${new Date(p.month+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})} · ${p.points} pts<br>${p.provisional?'Live month · still updating':'Completed month'} · ${p.rank<=3?'Podium finish':'Rank '+p.rank}</span></p>`).join('')||'<p>No monthly results yet.</p>'}</details></section>`;
}

function badgeReveal(level,index,stats){
 const earned=hasAchievement(stats,level);
 const remaining=Math.max(0,level.threshold-(Number(stats.points)||0));
 const threshold=level.threshold.toLocaleString('en-IN');
 const elite=level.name==='Elite Master';
 if(level===grandMasterLevel)return `<div class="rc-badge-display rc-master-detail rc-grand-detail" style="--badge-color:${level.color}">
  <button type="button" class="rc-badge-dismiss" aria-label="Close badge preview">×</button>
  <div class="rc-master-art" data-grand-art aria-hidden="true">${grandMasterEmblem}</div>
  <div class="rc-badge-caption"><h4>Grand <em>Master</em></h4><p>${threshold} quiz points · ${earned?'Earned':`${remaining.toLocaleString('en-IN')} points to unlock`}</p></div>
 </div>`;
 return `<div class="rc-badge-display rc-badge-display-${index}${elite?' rc-master-detail':''}" style="--badge-color:${level.color}">
  <button type="button" class="rc-badge-dismiss" aria-label="Close badge preview">×</button>
  <div class="rc-badge-scene" aria-hidden="true">
   <span class="rc-badge-orbit"></span>${index>=3?'<span class="rc-badge-orbit rc-badge-orbit-inner"></span>':''}
   ${elite?crestStage():`<span class="rc-badge-large-symbol">${levelIcon(level)}</span>`}
   ${index>0?`<span class="rc-badge-stars">${Array.from({length:index+2},(_,star)=>
    `<i style="--star-angle:${star*360/(index+2)}deg;--star-delay:${star*.23}s"></i>`).join('')}</span>`:''}
  </div>
  <div class="rc-badge-caption">
   <h4>${elite?'Elite <em>Master</em>':level.name}</h4>
   <p>${threshold} quiz points · ${earned?'Earned':remaining>0?`${remaining.toLocaleString('en-IN')} ${remaining===1?'point':'points'} to unlock`:'Progress pending'}</p>
  </div></div>`;
}

export function bindAchievementGallery(host,stats,state={}){
 const gallery=host.querySelector('.badge-collection');
 if(!gallery||!stats)return;
 const reveal=gallery.querySelector('.rc-badge-reveal');
 const buttons=[...gallery.querySelectorAll('[data-achievement-tile]')];

 function select(index){
  const button=buttons[index];
  buttons.forEach(el=>el.setAttribute('aria-expanded',String(el===button)));
  gallery.dataset.selectedBadge=button?String(index):'';
  reveal.hidden=!button;
  reveal.innerHTML=button?badgeReveal(galleryLevels[index],index,stats):'';
  if(button){
   reveal.setAttribute('role','region');
   void mountGrandMasterArtwork(reveal.querySelector('[data-grand-art]'));
   reveal.setAttribute('aria-label',galleryLevels[index].name+' badge preview');
  }else{
   reveal.removeAttribute('role');
   reveal.removeAttribute('aria-label');
  }
 }

 gallery.addEventListener('click',event=>{
  const tile=event.target.closest('[data-achievement-tile]');
  if(tile){
   const index=Number(tile.dataset.achievementTile);
   const alreadySelected=tile.getAttribute('aria-expanded')==='true';
   select(alreadySelected?-1:index);
   if(!alreadySelected&&reveal.getBoundingClientRect().bottom>window.innerHeight){
    const reduce=document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
    reveal.scrollIntoView({block:'nearest',behavior:reduce?'instant':'smooth'});
   }
  }else if(event.target.closest('.rc-badge-dismiss')){
   const active=gallery.dataset.selectedBadge;
   select(-1);
   buttons[active]?.focus({preventScroll:true});
  }
 });
 gallery.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||reveal.hidden)return;
  event.stopPropagation();
  const active=gallery.dataset.selectedBadge;
  select(-1);
  buttons[active]?.focus({preventScroll:true});
 });
 gallery.addEventListener('toggle',()=>{if(!gallery.open)select(-1);});
 if(state.open){
  gallery.open=true;
  if(state.selected)select(Number(state.selected));
  if(state.focused!=null)buttons[state.focused]?.focus({preventScroll:true});
 }
}

export const badgeNames=galleryLevels.map(({name})=>name);
export function badgeUpgrade(previous,current){return badgeNames.includes(previous)&&badgeNames.indexOf(current)>badgeNames.indexOf(previous)?current:null;}
export function celebrateBadge(level,host=document.body){
 const index=badgeNames.indexOf(level);if(index<1)return;
 if(galleryLevels[index]===grandMasterLevel||level==='Elite Master'){
  celebrateMaster(galleryLevels[index]);
  return;
 }
 document.querySelector('.badge-celebration')?.remove();
 const messages=['','Your first milestone. Every answer is building something.','Your consistency is showing. Keep your curiosity growing.','You have earned your moment. Knowledge looks good on you.','An exceptional milestone. Your dedication sets a new standard.','A rare milestone. Your record reflects real dedication.','One thousand points. You’ve earned the Elite Master distinction.'];
 const panel=document.createElement('section');panel.className='badge-celebration tier-'+index;panel.setAttribute('role','status');
 panel.innerHTML=`<button type="button" aria-label="Dismiss congratulations">×</button><div class="celebration-particles" aria-hidden="true">${Array.from({length:6+index*3},(_,i)=>`<i style="--n:${i};--count:${6+index*3}"></i>`).join('')}</div><small>NEW DISTINCTION · LEVEL ${index+1}</small><span class="celebration-medal" aria-hidden="true">${levelIcon(levels[index])}</span><h2>Congratulations!</h2><h3>${level} unlocked</h3><p>${messages[index]}</p><span class="celebration-note">Earned through your quiz points</span>`;
 panel.querySelector('button').onclick=()=>panel.remove();host.prepend(panel);setTimeout(()=>panel.classList.add('is-settled'),8500);
}

function celebrateMaster(level){
 const grand=level===grandMasterLevel;
 document.querySelector('.rc-master-celebration')?.remove();
 const opener=document.activeElement;
 const dialog=document.createElement('dialog');
 dialog.className=`rc-master-celebration ${grand?'rc-grand-celebration':'rc-elite-celebration'}`;
 dialog.setAttribute('aria-labelledby','rc-master-earned-title');
 dialog.setAttribute('aria-describedby','rc-master-earned-description');
 const sparks=Array.from({length:12},(_,i)=>`<i style="--at:${i*30}deg;--spark-delay:${i*.095}s"></i>`).join('');
 dialog.innerHTML=`<div class="rc-master-celebration-frame">
  <div class="rc-master-celebration-rays" aria-hidden="true"></div>
  <div class="rc-master-celebration-sparks" aria-hidden="true">${sparks}</div>
  <div class="rc-master-celebration-medal" aria-hidden="true">${grand?`<div class="rc-master-art" data-grand-art>${grandMasterEmblem}</div>`:crestStage()}</div>
  <div class="rc-master-celebration-copy"><h2 id="rc-master-earned-title">Congratulations!</h2>
  <p id="rc-master-earned-description">You achieved <strong>${level.name}</strong>.</p>
  <p>${level.threshold.toLocaleString('en-IN')} verified achievement points</p>
  <button type="button" autofocus>Continue</button></div>
 </div>`;
 dialog.querySelector('button').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{
  dialog.remove();
  if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true});
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
 void mountGrandMasterArtwork(dialog.querySelector('[data-grand-art]'));
}
