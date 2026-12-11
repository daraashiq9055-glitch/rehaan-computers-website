import {mountFastFive} from './fast-five-ui.js?v=quiz-fastfix-v1';
import {activeNotices,noticeExpiry,noticeTime} from './student-notice-expiry.js?v=1';
import {mountStudentRewards,applyEarnedStreak} from './quiz-rewards-ui.js?v=streak-honours-v1';
import {updatesConfig} from './updates-config.js';
import {showQuizCelebration,closeQuizCelebration} from './quiz-celebration.js?v=20261204-exams-production-v1';
import {feeMonthForDue} from './tuition-ledger.js';
function displayReceiptFeeMonth(due) {
 const month=feeMonthForDue(due);
 return month?new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z')):'';
}
import {reviewServiceConfig} from './student-review-service.js';
import {mayRequestBoysInvite} from './student-group-invite.js?v=20261130-release-audit';
import {hasQuizInvite,removeQuizInvite} from './student-quiz-link.js?v=20261130-journey-order';
import {linkedUpdateText,pinnedUpdates,safeUpdateLink} from './student-portal-updates.js';
import {rankPanel,standingsPanel,achievements,badgeUpgrade,celebrateBadge,achievementChip,bindAchievementGallery,rewardNameTags,studentBadgeName} from './student-competition.js?v=master-gallery-4';
import {grandMasterRow,ownsGrandMaster} from './student-grand-master.js?v=master-gallery-4';
import {studentPrograms,programLabel,isRetiredProgram,orderedJourneyRows} from './student-programs.js?v=20261130-journey-order';
import {stages,dailyQuestions,practiceQuestions} from './student-quiz.js';
import {learningGroups,sampleUpdates,updateFilters} from './student-portal-data.js';
import {quizRequest,quizServiceConfig,publicLeaderboard} from './student-quiz-service.js?v=quiz-fastfix-v1';

const $=selector=>document.querySelector(selector);
let pendingFastInvite=new URL(location.href).searchParams.get('join')==='fast-five';
let pendingQuizInvite=hasQuizInvite(location.href);

const silhouette='<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="16" r="9" fill="currentColor"/><path d="M7 44c0-13 7-19 17-19s17 6 17 19" fill="currentColor"/></svg>';
let readObserver=null;
const readsInFlight=new Set();
function quietPanel(name){
 const host=$('#demoContent'),x=scrollX,y=scrollY,details=[...host.querySelectorAll('details')].map(el=>el.open);
 if(name==='home'&&homeMode==='liveQuiz')return;
 host.classList.add('quiet-refresh');showPanel(name);host.querySelectorAll('details').forEach((el,i)=>{if(details[i]!==undefined)el.open=details[i];});window.scrollTo({left:x,top:y,behavior:'instant'});
}
function syncFeedItem(kind,id,fields){
 const attribute=kind==='message'?'messageId':'noticeId';
 for(const card of $('#demoContent').querySelectorAll(kind==='message'?'[data-message-id]':'[data-notice-id]')){
  if(card.dataset[attribute]!==id)continue;
  if(typeof fields.readByStudent==='boolean'){
   card.classList.toggle('is-read',fields.readByStudent);card.classList.toggle('is-unread',!fields.readByStudent);
  }
  if(typeof fields.savedByStudent==='boolean'){
   const button=card.querySelector('[data-live-save]');
   if(button){button.textContent=fields.savedByStudent?'Saved ✓':'Save';button.setAttribute('aria-pressed',String(fields.savedByStudent));}
  }
 }
}
async function setNoticeState(id,fields){
 const uid=liveUid;if(!uid)return;
 const current=liveUpdates.find(row=>row.id===id);
 if(current?.website){
  const saved=websiteNoticeState[id]||{};
  websiteNoticeState={...websiteNoticeState,[id]:{...saved,...fields}};
  const keep=Object.entries(websiteNoticeState).slice(-80);
  try{localStorage.setItem('rc-learn-website-notices:'+uid,JSON.stringify(Object.fromEntries(keep)));}catch{}
 }else{
  const auth=await import('./student-portal-auth.js?v=20261127-portal-9');await auth.setStudentUpdateState(uid,id,fields);
 }
 if(uid!==liveUid)return;const item=liveUpdates.find(row=>row.id===id);if(item)Object.assign(item,fields);
 syncFeedItem('notice',id,fields);refreshLiveBell();
 if(activeTab==='updates'&&updateFilter==='Saved'&&fields.savedByStudent===false)quietPanel('updates');
}
async function readNotice(id){
 const key=liveUid+'/notice/'+id, item=liveUpdates.find(row=>row.id===id);
 if(!item||item.readByStudent||readsInFlight.has(key))return;
 readsInFlight.add(key);try{await setNoticeState(id,{readByStudent:true});}catch(error){const status=$('#liveUpdateStatus');if(status)status.textContent='Read status could not sync. '+error.message;}finally{readsInFlight.delete(key);}
}
async function readConversationReply(id){
 const uid=liveUid,key=uid+'/message/'+id,item=liveMessages.find(row=>row.id===id&&row.sender==='admin');
 if(!uid||!item||item.readByStudent||readsInFlight.has(key))return;
 readsInFlight.add(key);
 try{
  const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
  await auth.markStudentMessageRead(uid,id);
  if(uid!==liveUid)return;
  const reply=liveMessages.find(row=>row.id===id&&row.sender==='admin');if(reply)reply.readByStudent=true;
  syncFeedItem('message',id,{readByStudent:true});refreshLiveBell();
 }catch(error){
  if(uid!==liveUid)return;
  const status=$('#studentMessageStatus')||$('#liveUpdateStatus');if(status)status.textContent='Message read status could not sync. '+error.message;
 }finally{readsInFlight.delete(key);}
}
function observeVisibleNotices(){
 readObserver?.disconnect();if(typeof IntersectionObserver==='undefined')return;
 const uid=liveUid;
 readObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting||document.hidden)continue;const {noticeId,messageId}=entry.target.dataset;setTimeout(()=>{if(uid!==liveUid||!entry.target.isConnected||document.hidden)return;const box=entry.target.getBoundingClientRect();if(box.bottom>0&&box.top<innerHeight){if(noticeId)void readNotice(noticeId);else if(messageId)void readConversationReply(messageId);}},900);}},{threshold:0.35});
 $('#demoContent').querySelectorAll('[data-notice-id],[data-message-id]').forEach(card=>readObserver.observe(card));
}
function openLiveNotice(id){
 const item=liveUpdates.find(row=>row.id===id);if(!item)return;
 const image=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(item.image||'')?item.image:'';
 $('#studentUpdateDetails').innerHTML=`<small>${escapeText(item.category)} · ${escapeText(updateDate(item.createdAt))}</small><h2>${escapeText(item.title)}</h2>${image?`<img src="${image}" alt="${escapeText(item.title)}"><a class="notice-details" href="${image}" download="RC-Learn-update.jpg">Download image ↓</a>`:''}<p>${linkedUpdateText(item.details||'')}</p>${updateResource(item)}<button class="notice-save" id="detailSave">${item.savedByStudent?'Saved ✓':'Save update'}</button><p id="detailStatus" role="status"></p>`;
 $('#detailSave').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{await setNoticeState(id,{savedByStudent:!item.savedByStudent});button.textContent=item.savedByStudent?'Saved ✓':'Save update';}catch(error){$('#detailStatus').textContent='Could not save: '+error.message;}finally{button.disabled=false;}};
 if(!$('#studentUpdateDialog').open)$('#studentUpdateDialog').showModal();void readNotice(id);
}
function openNotifications(){
 const dialog=$('#studentUpdateDialog');
 const streak=Number(liveStats?.streak)||0;
 const message=liveStats?.todaySubmitted?(streak===1?'Your streak started today.':'Day '+streak+' completed. Keep going tomorrow.'):(streak?'Keep your '+streak+'-day streak: submit today before 10 PM.':'Start a new streak: complete today’s quiz before 10 PM.');
 $('#studentUpdateDetails').innerHTML='<small>RC LEARN</small><h2 id="studentNotificationList">Notifications</h2><button class="notification-row" id="streakNotice"><b>✦ Your daily streak</b><span>'+escapeText(message)+'</span></button>'+liveUpdates.map(item=>`<button class="notification-row ${item.readByStudent?'':'is-unread'}" data-notification="${escapeText(item.id)}"><b>${escapeText(item.title)}</b><span>${escapeText(updateDate(item.createdAt))} · ${item.readByStudent?'Read':'New'}</span></button>`).join('')+liveMessages.filter(row=>row.sender==='admin').map(item=>`<button class="notification-row" data-notification-message><b>Centre reply</b><span>${escapeText(item.text?.slice(0,100)||'Open your conversation')}</span></button>`).join('');
 $('#studentUpdateDetails').querySelectorAll('[data-notification]').forEach(button=>button.onclick=()=>openLiveNotice(button.dataset.notification));
 $('#studentUpdateDetails').querySelectorAll('[data-notification-message]').forEach(button=>button.onclick=()=>{$('#studentUpdateDialog').close();navigate('account');$('#studentMessagesSection').open=true;$('#studentMessagesSection').scrollIntoView({block:'center'});});
 $('#streakNotice').onclick=()=>{$('#studentUpdateDialog').close();navigate('challenges');$('.rc-streak-card,.daily-streak')?.scrollIntoView({block:'center'});};
 if(!dialog.open)dialog.showModal();
}

const notificationAllowed=()=>typeof Notification!=='undefined'&&Notification.permission==='granted';
function updateResource(item){
 if(item.website)return '';
 if(item.id?.startsWith('centre-fast-five-')&&liveSession){
  return '<button class="account-action rc-fast-notice-link" type="button">Open Fast Five</button>';
 }
 try{const url=safeUpdateLink(item.link||'');return url?'<a class="account-action" href="'+escapeText(url)+'" target="_blank" rel="noopener noreferrer">Open resource</a>':'';}catch{return '';}}

const form=$('#studentLoginForm'),status=$('#loginStatus'),onboarding=$('#demoOnboarding'),interior=$('#demoInterior'),publicPage=$('.portal-dashboard');
// Move the actual controls, retaining their handlers and accessible names.
const compactHeader=matchMedia('(max-width: 600px)');
function placeStudentControls(){
 const top=$('.portal-header'),head=$('.demo-head'),bell=$('#studentBell'),badge=$('#studentHeaderBadge');
 if(!top||!head||!bell)return;
 let actions=$('#mobileStudentActions');
 if(!actions){actions=document.createElement('div');actions.id='mobileStudentActions';actions.className='mobile-student-actions';top.append(actions);}
 if(compactHeader.matches){if(badge)actions.append(badge);actions.append(bell);actions.hidden=interior.hidden;}
 else{if(badge)head.append(badge);head.append(bell);actions.hidden=true;}
}
compactHeader.addEventListener('change',placeStudentControls);
new MutationObserver(placeStudentControls).observe(interior,{attributes:true,attributeFilter:['hidden']});
placeStudentControls();
const notificationGuide=$('#studentNotificationGuide');
if(notificationGuide)$('[data-login-notification-help]')?.append(notificationGuide.content.cloneNode(true));
const storageKey='rehaan-student-demo-v2';
const today=new Date();
const dayOfWeek=today.getDay()||7;
const dateKey=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
const sample={name:'Aamir',admission:'RC-DEMO-001',rank:12,feeDue:499,feeMonth:today.toLocaleDateString('en-IN',{month:'long',year:'numeric'}),present:18,classes:20};
const escapeText=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function readState(){try{const value=JSON.parse(localStorage.getItem(storageKey)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}catch{return {};}}
let state=readState(),currentStage='',mainQuestions=[],practiceBank=[],practiceIndex=0,practiceAnswered=false,mainAnswered=false,homeMode='dashboard',activeTab='home',updateFilter='All';
let learnedRequests=null,stopLearnedRequests=null;
let midnightTimer,quizClockOffset=Date.now()-performance.now();
let statsRead=0,rankMoved=false,milestone='';
let quizStatusError='',quizStartError='',openingFor='';
let liveView=null,liveUid='',liveUpdates=[],liveMessages=[],liveSelection=null,selectionReady=false,liveQuiz=null,liveStats=null,liveQuizAnswers=[],liveQuizIndex=0,liveUpdateError='',liveMessageError='',liveSelectionError='',liveSession=false,stopLiveWatch=null,stopLiveUpdates=null,stopLiveMessages=null,stopLiveSelection=null,loginBusy=false;
function saveState(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{/* Preview still works without browser storage, but an attempt may not survive reload. */}}
function attempt(){const entry=state.attempts?.[dateKey];return entry?.stage===currentStage&&Array.isArray(entry.answers)?entry:null;}
function ensureAttempt(){if(!state.attempts||typeof state.attempts!=='object')state.attempts={};if(!attempt()){state.attempts[dateKey]={stage:currentStage,answers:[]};saveState();}return state.attempts[dateKey];}
function setActiveTab(name){const tab=$('[data-demo-tab=challenges]');if(tab)tab.hidden=!liveSession||!quizServiceConfig.competition;document.querySelectorAll('[data-demo-tab]').forEach(button=>{const active=button.dataset.demoTab===name;button.classList.toggle('active',active);button.setAttribute('aria-current',active?'page':'false');});}
function refreshBell(){const read=Array.isArray(state.readUpdates)?state.readUpdates:[];$('#studentBell i').hidden=sampleUpdates.every(item=>read.includes(item.id));}
function showFollowStep(){
 $('#onboardingTitle').textContent='Follow Rehaan Computers';
 $('#onboardingDescription').textContent='Get class and exam updates before entering your student space.';
 $('#onboardingStep').innerHTML='<button class="gold-button" type="button" id="demoFollow">Follow and continue</button><p>This preview simulates following. Real notifications require browser permission on the published website.</p>';
 $('#demoFollow').addEventListener('click',()=>{state.followed=true;saveState();chooseStage();});
}
function enterSetup(){publicPage.hidden=true;document.body.classList.add('demo-active');interior.hidden=true;showFollowStep();onboarding.hidden=false;window.scrollTo(0,0);}
function chooseStage(){
 $('#onboardingTitle').textContent='What are you learning now?';
 $('#onboardingDescription').textContent='Select your current subject. Earlier subjects are included in your learning journey.';
 const savedAttempt=state.attempts?.[dateKey],lockedStage=Array.isArray(savedAttempt?.answers)&&savedAttempt.answers.length&&stages.includes(savedAttempt.stage)?savedAttempt.stage:'';
 $('#onboardingStep').innerHTML=`<div class="stage-list">${stages.map((stage,index)=>`<button type="button" data-stage="${escapeText(stage)}" ${lockedStage&&lockedStage!==stage?'disabled':''}><span>${String(index+1).padStart(2,'0')}</span>${escapeText(stage)}<b>${lockedStage===stage?'Current':'→'}</b></button>`).join('')}</div><p>${lockedStage?`Today's scored attempt belongs to ${escapeText(lockedStage)}. You can choose another subject tomorrow.`:'Demo selection only. A secure student account is needed before this can update the live admin Student Journey.'}</p>`;
 $('#onboardingStep').querySelectorAll('[data-stage]').forEach(button=>button.addEventListener('click',()=>openAccount(button.dataset.stage)));
}
function openAccount(stage){
 currentStage=stage;state.stage=stage;saveState();
 mainQuestions=dailyQuestions(stage,dayOfWeek);practiceBank=practiceQuestions(stage,mainQuestions,dayOfWeek);
 publicPage.hidden=true;document.body.classList.add('demo-active');homeMode='dashboard';onboarding.hidden=true;interior.hidden=false;refreshBell();showPanel('home');history.pushState({portal:'home'},'','#student-home');window.scrollTo(0,0);
}
$('#togglePassword')?.addEventListener('click',event=>{const input=$('#studentPassword'),show=input.type==='password';input.type=show?'text':'password';event.currentTarget.setAttribute('aria-label',show?'Hide password':'Show password');});
form.addEventListener('submit',async event=>{
 event.preventDefault();if(loginBusy)return;
 const username=form.elements.studentId.value.trim(),password=form.elements.password.value;
 loginBusy=true;form.querySelector('[type=submit]').disabled=true;status.textContent='Checking your student account…';
 try{
  const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
  const session=await auth.signInStudent(username,password);
  await startLiveSession(session,auth);
 }catch(error){status.textContent=error?.code==='auth/invalid-credential'?'Student ID or password is incorrect.':error?.message||'Login is unavailable. Please try again.';}
 finally{loginBusy=false;form.querySelector('[type=submit]').disabled=false;form.elements.password.value='';}
});
let centreExams=null;
let websiteUpdates=[], privateUpdates=[], websiteNoticeState={}, staticPublicNotices=[], refreshWebsiteTask=null, noticeExpiryTimer;
let shownFastNotice='';
function showFastNotice(){
 if (!liveSession||interior.hidden||activeTab==='home'&&homeMode==='liveQuiz') return;
 const notice=liveUpdates.find(row=>row.id?.startsWith('centre-fast-five-')&&Number(row.fastFiveClosesAt)>Date.now()&&!row.readByStudent);
 if(!notice||shownFastNotice===notice.id)return;
 const key='rc-fast-notice:'+liveUid;
 try {
  if(localStorage.getItem(key)===notice.id)return;
  localStorage.setItem(key,notice.id);
 }catch{}
 shownFastNotice=notice.id;
 document.querySelector('.rc-fast-toast')?.remove();
 const toast=document.createElement('aside');
 toast.className='rc-fast-toast';
 toast.innerHTML='<div role="status"><b>Fast Five is open</b><small>Five minutes · up to 12 achievement points</small></div><button type="button" class="rc-fast-notice-link">View round</button><button type="button" data-close-fast-notice aria-label="Dismiss Fast Five notice">×</button>';
 interior.append(toast);
 toast.querySelector('[data-close-fast-notice]').onclick=()=>toast.remove();
 setTimeout(()=>toast.remove(),14_000);
}
document.addEventListener('click',event=>{
 const button=event.target.closest('.rc-fast-notice-link');
 if(!button||!liveSession)return;
 button.closest('.rc-fast-toast')?.remove();
 if($('#studentUpdateDialog').open)$('#studentUpdateDialog').close();
 navigate('challenges');
});
function rebuildLiveUpdates(){
 const rows=[...privateUpdates,...websiteUpdates.map(item=>({...item,...websiteNoticeState[item.id]}))];
 const prev=liveUpdates;
 liveUpdates=pinnedUpdates(activeNotices(rows).sort((a,b)=>noticeTime(b.createdAt)-noticeTime(a.createdAt)));
 if(prev.some((row,index)=>row.id!==liveUpdates[index]?.id)||prev.length!==liveUpdates.length){
  const detail=$('#studentUpdateDetails [data-open-notice]'),dialog=$('#studentUpdateDialog');
  if(dialog.open&&detail&&!liveUpdates.some(item=>item.id===detail.dataset.openNotice))dialog.close();
  if(dialog.open&&$('#studentNotificationList'))openNotifications();
 }
 scheduleNoticeExpiry();
 showFastNotice();
}
// Refresh at the next notice expiry and when returning to the tab.
function scheduleNoticeExpiry(){
 clearTimeout(noticeExpiryTimer);
 const now=Date.now();
 const next=activeNotices([...websiteUpdates,...staticPublicNotices,...privateUpdates],now)
  .reduce((soonest,row)=>Math.min(soonest,noticeExpiry(row)),Infinity);
 if(Number.isFinite(next))noticeExpiryTimer=setTimeout(refreshNoticeExpiry,next-now);
}
function refreshNoticeExpiry(){
 const previous=liveUpdates;
 if(liveSession)rebuildLiveUpdates();else scheduleNoticeExpiry();
 renderPublicCentreUpdates();
 if(!liveSession||previous.length===liveUpdates.length)return;
 refreshLiveBell();
 if(!interior.hidden&&homeMode!=='liveQuiz'&&['home','updates','journey'].includes(activeTab))quietPanel(activeTab);
}
async function openAssignedExams(trigger){
 const uid=liveUid, key=liveSessionKey;
 const current=()=>liveSession&&uid===liveUid&&key===liveSessionKey;
 if(!current())return;
 trigger.disabled=true;
 try{
  if(!centreExams){
   const [auth,{mountStudentExams}]=await Promise.all([import('./student-portal-auth.js?v=20261127-portal-9'),import('./exams/student.mjs?v=19')]);
   if(!current())return;
   centreExams=mountStudentExams({uid,idToken:()=>auth.studentIdToken(uid),current});
  }
  if(!centreExams)throw Error('Assigned exams are unavailable.');
  await centreExams.open(trigger);
 }catch(error){
  if(current()&&$('#liveUpdateStatus'))$('#liveUpdateStatus').textContent=error.message||'Could not open assigned exams.';
 }finally{trigger.disabled=false;}
}
async function logout(){
 closeQuizCelebration('student');
 liveSessionKey++;
 centreExams?.dispose(true);centreExams=null;privateUpdates=[];websiteNoticeState={};
 if(liveSession)try{const notifications=await import('./website-updates.js?v=20261204-exams-production-v1'),token=notifications.currentNotificationToken();if(token){const auth=await import('./student-portal-auth.js');await auth.studentPush('remove',token);}}catch{}

 stopLearnedRequests?.();stopLearnedRequests=null;learnedRequests=null;
 if(stopLiveWatch){stopLiveWatch();stopLiveWatch=null;}
 if(stopLiveUpdates){stopLiveUpdates();stopLiveUpdates=null;}
 if(stopLiveMessages){stopLiveMessages();stopLiveMessages=null;}
 if(stopLiveSelection){stopLiveSelection();stopLiveSelection=null;}
 $('.rc-master-celebration')?.close();
 clearTimeout(midnightTimer);const wasLive=liveSession;liveSession=false;statsRead++;rankMoved=false;milestone='';quizStatusError='';quizStartError='';openingFor='';liveView=null;liveUid='';liveUpdates=[];liveMessages=[];liveSelection=null;liveQuiz=null;liveStats=null;liveQuizAnswers=[];
 $('#studentImageDialog').close();$('#studentImageDialog img').removeAttribute('src');
 $('#studentUpdateDialog').close();$('#studentUpdateDetails').replaceChildren();
 $('#demoContent').replaceChildren();
 $('.demo-head .student-head-avatar').textContent='A';$('.demo-head small').textContent='RC LEARN · STUDENT DEMO';
 $('.demo-head h1').classList.remove('rc-grand-owner');
 $('.demo-head h1').textContent='Hello, Aamir';$('.demo-head p').textContent='ADM RC-DEMO-001 · Afternoon batch';
 interior.hidden=true;onboarding.hidden=true;document.body.classList.remove('demo-active');publicPage.hidden=false;form.hidden=true;loginEntry.hidden=false;entryStatus.textContent='';form.reset();status.textContent='Use the student username provided by your centre.';history.replaceState({portal:'login'},'','student.html#login');window.scrollTo(0,0);
 if(wasLive)void refreshLeaderboard();
 if(wasLive)try{const auth=await import('./student-portal-auth.js?v=20261127-portal-9');await auth.signOutStudent();}catch{status.textContent='Signed out of this screen. Check your connection before using another account.';}
}
let liveSessionKey=0;
async function startLiveSession(session,auth){
 closeQuizCelebration('public');
 const sessionKey=++liveSessionKey;
 stopLearnedRequests?.();stopLearnedRequests=null;learnedRequests=null;
 if(stopLiveWatch)stopLiveWatch();
 if(stopLiveUpdates)stopLiveUpdates();
 if(stopLiveMessages)stopLiveMessages();
 if(stopLiveSelection)stopLiveSelection();
 selectionReady=false;liveSession=true;liveUid=session.user.uid;liveView=session.view;liveUpdates=[];liveMessages=[];liveSelection=null;liveQuiz=null;liveStats=null;liveQuizAnswers=[];liveUpdateError='';liveMessageError='';liveSelectionError='';publicPage.hidden=true;onboarding.hidden=true;interior.hidden=true;document.body.classList.add('demo-active');
 onboarding.hidden=false;$('#onboardingTitle').textContent='Opening your student space';$('#onboardingDescription').textContent='Loading your saved learning program…';$('#onboardingStep').innerHTML='<div class="portal-skeleton" aria-label="Loading account"><span></span><span></span><span></span></div>';
 const uid=liveUid, current=()=>liveSession&&liveUid===uid&&liveSessionKey===sessionKey;
 centreExams?.dispose();centreExams=null;
 privateUpdates=[];websiteNoticeState={};
 try{websiteNoticeState=JSON.parse(localStorage.getItem('rc-learn-website-notices:'+uid)||'{}')||{};}catch{}
 rebuildLiveUpdates();
 const listen=async(start,save,onError)=>{
  try{
   const unsubscribe=await start();
   if(current())save(unsubscribe);else unsubscribe?.();
  }catch(error){if(current())onError(error);}
 };
 const viewError=()=>{if(current()){void logout();status.textContent='Student access changed or the connection failed. Please sign in again.';}};
 const updateError=error=>{if(!current())return;liveUpdateError=error?.message||'Updates could not load.';if(activeTab==='updates')showPanel('updates');};
 const messageError=error=>{if(!current())return;liveMessageError=error?.message||'Messages could not load.';if(activeTab==='account')showPanel('account');};
 const selectionError=error=>{if(!current())return;liveSelectionError=error?.message||'Learning selection could not load.';liveSetup();if(activeTab==='journey')showPanel('journey');};
 const requestError=error=>{if(current())liveSelectionError=error.message;};
 void listen(()=>auth.watchStudent(session.ref,view=>{if(!current()||JSON.stringify(liveView)===JSON.stringify(view))return;liveView=view;updateLiveHeader();if(homeMode!=='liveQuiz')quietPanel(activeTab);},viewError),off=>{stopLiveWatch=off;},viewError);
 void listen(()=>auth.watchStudentSelection(uid,selection=>{if(!current())return;liveSelection=selection;selectionReady=true;liveSelectionError='';liveSetup();if(activeTab==='journey'||activeTab==='home')showPanel(activeTab);},selectionError),off=>{stopLiveSelection=off;},selectionError);
 void listen(()=>auth.watchStudentUpdates(uid,rows=>{if(!current())return;const sorted=pinnedUpdates(rows);if(JSON.stringify(privateUpdates)===JSON.stringify(sorted))return;privateUpdates=sorted;rebuildLiveUpdates();liveUpdateError='';refreshLiveBell();if(homeMode!=='liveQuiz'&&['updates','home','journey'].includes(activeTab))quietPanel(activeTab);},updateError),off=>{stopLiveUpdates=off;},updateError);
 void listen(()=>auth.watchStudentMessages(uid,rows=>{if(!current()||JSON.stringify(liveMessages)===JSON.stringify(rows))return;liveMessages=rows;liveMessageError='';refreshLiveBell();if(activeTab==='account'||activeTab==='updates')showPanel(activeTab);},messageError),off=>{stopLiveMessages=off;},messageError);
 void listen(()=>auth.watchLearnedRequests(uid,value=>{if(!current())return;learnedRequests=value;if(activeTab==='journey')showPanel('journey');},requestError),off=>{stopLearnedRequests=off;},requestError);
 if(quizServiceConfig.enabled)void refreshLiveStats();
 updateLiveHeader();showPanel('home');history.replaceState({portal:'home'},'','#student-home');window.scrollTo(0,0);
 liveSetup();
 void connectStudentPush().catch(()=>{});
}
const learningReady=()=>selectionReady&&stages.includes(liveSelection?.program);

function liveSetup(){
 if(!liveSession)return;
 if(learningReady()){onboarding.hidden=true;interior.hidden=false;if(pendingFastInvite){pendingFastInvite=false;const url=new URL(location.href);url.searchParams.delete('join');history.replaceState(history.state,'',url);navigate('challenges');}else if(pendingQuizInvite){pendingQuizInvite=false;history.replaceState(history.state,'',removeQuizInvite(location.href));void startOfficialQuiz();}else showPersonalQuizResult();showFastNotice();return;}
 interior.hidden=true;onboarding.hidden=false;onboarding.querySelector('.eyebrow').textContent='STUDENT SETUP';
 const uid=liveUid;
 $('#onboardingTitle').textContent='What are you learning now?';$('#onboardingDescription').textContent='Choose your current software. Completed software can be submitted for teacher confirmation in Journey.';
 $('#onboardingStep').innerHTML=selectionReady?`<form id="setupLearning"><label for="setupProgram">Current program</label><select id="setupProgram" required><option value="">Choose your program</option>${studentPrograms.map(stage=>`<option>${escapeText(stage)}</option>`).join('')}</select><button class="gold-button" type="submit">Save and open my dashboard</button><p role="status"></p></form>`:`<p role="status">${escapeText(liveSelectionError||'Loading your saved learning program…')}</p><button type="button" id="setupLogout">Sign out and retry</button>`;
 $('#setupLogout')?.addEventListener('click',logout);
 $('#setupLearning')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('button');button.disabled=true;try{const auth=await import('./student-portal-auth.js?v=20261127-portal-9');if(liveUid!==uid)return;await auth.setStudentSelection(uid,$('#setupProgram').value);}catch(error){form.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}});
}
function acceptStats(stats){
 rankMoved=!!liveStats?.rank&&!!stats.rank&&liveStats.rank!==stats.rank;
 const newest=studentBadgeName(stats);
 if(liveUid){
  const key='rc-competition-badge:'+liveUid;
  const seenInSession=liveStats?studentBadgeName(liveStats):null;
  try{
   const previous=localStorage.getItem(key)||seenInSession;
   const upgrade=badgeUpgrade(previous,newest);
   if(upgrade)milestone=upgrade;
   if(!previous||upgrade)localStorage.setItem(key,newest);
  }catch{milestone=badgeUpgrade(seenInSession,newest)||milestone;}
 }
 liveStats=stats;
 $('.demo-head h1').classList.toggle('rc-grand-owner',ownsGrandMaster(stats));
}
function showMilestone(){
 if(!milestone)return;
 celebrateBadge(milestone,$('#demoContent'));milestone='';
}
const quizLocalDate = new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
const quizLocalTime = new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',timeStyle:'short'});
const quizNextOpening = stats => Number.isFinite(Date.parse(stats?.nextOpensAt)) ? quizLocalDate.format(new Date(stats.nextOpensAt)) + ' IST' : '';
function quizClosedNotice(availability){
 const nextOpening=quizNextOpening(availability);
 if(nextOpening)return 'Quiz closed. The next round opens '+nextOpening+'.';
 if(availability?.awaitingResults)return 'Quiz closed. The centre will publish the results.';
 return 'Quiz closed. The centre will announce the next opening time.';
}
function showPersonalQuizResult(replay=false){
 if(!liveSession||!liveUid||interior.hidden||activeTab!=='home')return;
 if(homeMode!=='dashboard'&&!(homeMode==='liveQuiz'&&liveQuiz?.completed))return;
 showQuizCelebration(liveStats?.finalResult,{student:liveUid,replay});
}
const quizClosing = stats => stats?.closesAt ? quizLocalTime.format(new Date(stats.closesAt)) + ' IST' : '10:00 PM IST';
const quizTime = () => performance.now()+quizClockOffset;
function homeQuizTiming(stats){
 const closing=stats.accepting&&!stats.todaySubmitted;
 const deadline=Date.parse(closing?stats.closesAt:stats.nextOpensAt);
 return Number.isFinite(deadline)?{deadline,closing,label:closing?'Closes in':stats.todaySubmitted?'Next round in':'Opens in'}:null;
}
function renderHomeQuizClock(){
 const timing=$('[data-home-quiz-clock]'),clock=timing?.querySelector('[data-round-countdown]');
 if(!clock||!liveStats)return;
 const round=homeQuizTiming(liveStats);
 if(!round)return;
 const seconds=Math.max(0,Math.ceil((round.deadline-quizTime())/1000));
 const days=Math.floor(seconds/86400);
 const digits=[Math.floor(seconds%86400/3600),Math.floor(seconds%3600/60),seconds%60]
  .map(value=>String(value).padStart(2,'0')).join(':');
 const value=days?days+'d '+digits:digits;
 if(clock.textContent!==value)clock.textContent=value;
 timing.toggleAttribute('data-urgent',round.closing&&seconds<=300);
}
async function refreshLiveStats(){
 if(!liveSession||!quizServiceConfig.enabled)return;
 const uid=liveUid,read=++statsRead;
 try{
  const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
  const stats=await quizRequest(quizServiceConfig.competition?'/competition/me':'/quiz/me',{token:await auth.studentIdToken(uid)});
  if(!liveSession||liveUid!==uid||read!==statsRead)return;
  const serverTime=Number.isFinite(stats.millisToMidnight)?Date.parse(stats.nextDayAt)-stats.millisToMidnight:NaN;
  if(Number.isFinite(serverTime))quizClockOffset=serverTime-performance.now();
  const beforeScheduledOpening=Date.parse(stats.competitionStartsAt)>quizTime();
  if(quizServiceConfig.competition&&!stats.publishedAt&&!stats.accepting&&!stats.awaitingResults&&!stats.students?.length&&(!stats.open||beforeScheduledOpening)){
   try{
    const final=await publicLeaderboard('weekly');
    if(final.published&&!final.live&&!final.availability?.accepting&&!final.availability?.awaitingResults&&final.students?.length){
     stats.previousPublishedPodium={week:final.week,students:final.students};
    }
   }catch{}
   if(!liveSession||liveUid!==uid||read!==statsRead)return;
  }
  const comparable=value=>JSON.stringify(value,(key,v)=>['millisToMidnight','serverNow','updatedAt'].includes(key)?undefined:v);
  const changed=comparable(stats)!==comparable(liveStats);quizStatusError='';acceptStats(stats);
  if(quizServiceConfig.competition){
   clearTimeout(midnightTimer);
   const untilChange=Date.parse(stats.nextChangeAt)-quizTime();
   if(untilChange>0)midnightTimer=setTimeout(refreshVisible,untilChange+200);
   if(liveQuiz&&liveQuiz.day!==stats.day&&homeMode==='liveQuiz'){liveQuiz=null;homeMode='dashboard';}
  }
  if(changed&&activeTab==='home'&&homeMode==='dashboard'){
   const expanded=$('.weekly-standings details')?.open,badgesExpanded=$('.badge-collection')?.open;
   quietPanel('home');if(badgesExpanded&&$('.badge-collection'))$('.badge-collection').open=true;if(expanded&&$('.weekly-standings details'))$('.weekly-standings details').open=true;
  }
  if(activeTab==='home'&&homeMode==='liveQuiz'&&liveQuiz?.completed){
   const panel=$('.my-week-rank'),board=$('.weekly-standings'),expanded=board?.querySelector('details')?.open;
   if(panel)panel.outerHTML=rankPanel(stats,rankMoved);
   if(board){board.outerHTML=standingsPanel(stats);const detail=$('.weekly-standings details');if(detail)detail.open=Boolean(expanded);}
   rankMoved=false;showMilestone();
  }
  showPersonalQuizResult();
 }catch(error){
  if(!liveSession||liveUid!==uid||read!==statsRead)return;
  quizStatusError=error.message||'Connection failed.';
  if(activeTab==='home'&&homeMode==='dashboard')showPanel('home');
 }
}
function refreshLiveBell(){const count=liveUpdates.filter(item=>item.readByStudent!==true).length+liveMessages.filter(item=>item.sender==='admin'&&item.readByStudent!==true).length;const badge=$('#studentBell i');badge.hidden=count===0;badge.textContent=count>99?'99+':String(count);$('#studentBell').setAttribute('aria-label',`Notifications, ${count} unread`);}

function updateLiveHeader(){
 const profile=liveView?.profile||{},name=profile.name||'Student';
 $('.demo-head .student-head-avatar').innerHTML=silhouette;
 $('.demo-head small').textContent='RC LEARN · STUDENT';
 $('.demo-head h1').textContent='Hello, '+name;
 $('.demo-head h1').classList.toggle('rc-grand-owner',ownsGrandMaster(liveStats));
 $('.demo-head p').textContent=`ADM ${profile.admissionNumber||'—'} · ${profile.batch||'Batch not assigned'}`;
 refreshLiveBell();
}
const loginEntry=$('#enterStudentPortal'),entryStatus=$('#entryStatus');
loginEntry.addEventListener('click',async()=>{
 if(loginBusy)return;
 loginBusy=true;loginEntry.disabled=true;entryStatus.textContent='Checking your session…';
 try{
  const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
  const session=await auth.restoreStudent();
  if(session){await startLiveSession(session,auth);return;}
  status.textContent='Enter the username and password from your centre.';
 }catch(error){status.textContent=error.message||'Please sign in again.';}
 finally{loginBusy=false;loginEntry.disabled=false;entryStatus.textContent='';}
 form.hidden=false;loginEntry.hidden=true;form.elements.studentId.focus();
});
$('#studentBell').addEventListener('click',()=>liveSession?openNotifications():navigate('updates'));

function showPanel(name){readObserver?.disconnect();$('#demoContent').style.minHeight='';const preserve=liveSession&&name==='account'&&activeTab==='account'&&$('#studentMessagesSection')?{opened:[...$('#demoContent').querySelectorAll('.account-section')].map(section=>section.open),draft:$('#studentMessageText')?.value||''}:null;activeTab=name;setActiveTab(name);if(liveSession){renderLivePanel(name);if(preserve){$('#demoContent').querySelectorAll('.account-section').forEach((section,index)=>{section.open=preserve.opened[index]||false;});if($('#studentMessageText'))$('#studentMessageText').value=preserve.draft;}return;}if(name==='home'){renderHome();return;}if(name==='account'){renderAccount();return;}if(name==='updates'){renderUpdates();return;}renderJourney();}
function navigate(name,push=true){if(liveSession&&!learningReady()){liveSetup();return;}if(!['home','account','updates','journey','challenges'].includes(name)||name==='challenges'&&(!liveSession||!quizServiceConfig.competition))return;
 const previous=activeTab;
if(name==='home')homeMode='dashboard';showPanel(name);
 if(name==='home')showPersonalQuizResult();
 if(previous!==name&&name!=='challenges'&&!document.body.classList.contains('reduce-motion')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const tabs=['home','journey','challenges','updates','account'],offset=tabs.indexOf(name)>tabs.indexOf(previous)?14:-14;
  $('#demoContent').animate([{opacity:.55,transform:'translateX('+offset+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});
 }
 if(push)history.pushState({portal:name},'',`#student-${name}`);requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'auto'}));}
window.addEventListener('popstate',event=>{const page=event.state?.portal;if(interior.hidden)return;if(page&&['home','account','updates','journey','challenges'].includes(page))navigate(page,false);else logout();});
function liveRows(items){return items.map(([label,value])=>`<div class="account-row"><span>${escapeText(label)}</span><b>${escapeText(value||'Not recorded')}</b></div>`).join('');}
function liveMoney(value){return `₹${Number(value||0).toLocaleString('en-IN',{maximumFractionDigits:2})}`;}
function requestLabel(program,topics){const topic=topics.find(item=>(item.program||item.title)===program);if(topic?.done)return 'Teacher confirmed';if(!(learnedRequests?.programs||[]).includes(program))return 'Not requested';const version=learnedRequests?.version||learnedRequests?.updatedAt?.toMillis?.()||learnedRequests?.updatedAt?.seconds*1000||0;return topic?.requestVersion===version&&topic?.requestStatus==='needs-practice'?'Needs more practice':'Awaiting teacher confirmation';}
function renderLivePanel(name){
 if(name==='challenges'){
  const uid=liveUid,session=liveSessionKey;
  $('#demoContent').innerHTML='<section class="rc-challenges" aria-labelledby="rc-challenges-title"><header class="rc-challenges-header"><h2 id="rc-challenges-title">Challenges</h2></header></section>';
  const request=async(path,options)=>{
   const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
   if(liveSessionKey!==session)throw Error('Sign in again to continue.');
   return quizRequest(path,{...options,token:await auth.studentIdToken(uid)});
  };
  const onPoints=()=>{if(liveSessionKey===session)void refreshLiveStats();};
  const host=$('.rc-challenges');
  mountStudentRewards(host,{uid,name:liveView?.profile?.name||'Student',request,onPoints});
  mountFastFive(host.querySelector('.rc-rewards-student'),{request,onPoints});
  return;
 }

 if(name==='home'&&homeMode==='liveQuiz'){renderLiveQuiz();return;}
 if(name==='home'&&homeMode==='livePractice'){renderPractice();return;}
 const view=liveView||{},profile=view.profile||{},fees=view.fees||{},attendance=Array.isArray(view.attendance)?view.attendance:[],journey=view.journey||{};
 const latest=attendance[0],periods=Array.isArray(fees.periods)?fees.periods:[],receipts=Array.isArray(fees.receipts)?fees.receipts:[],topics=orderedJourneyRows(journey.topics).map(row=>row.topic);
 const done=topics.filter(topic=>topic.done===true).length,progress=topics.length?Math.round(done/topics.length*100):0;
 const course=profile.course||'Course not recorded',batch=profile.batch||'Batch not assigned';
 if(name==='home'){
  const quizAvailable=quizServiceConfig.enabled;
  const classes=latest?.classes,attended=latest?.attended;
  const attendanceRate=Number.isFinite(classes)&&classes>0&&Number.isFinite(attended)&&attended>=0&&attended<=classes
   ? `${Math.round(attended/classes*100)}%` : '—';
  const previousGallery=$('#demoContent .badge-collection');
  const galleryState={
   open:Boolean(previousGallery?.open),
   selected:previousGallery?.dataset.selectedBadge,
   focused:previousGallery?.contains(document.activeElement)?document.activeElement.dataset.achievementTile:null
  };
  const verified=liveStats,earned=verified&&Array.isArray(liveStats.badges)?liveStats.badges:[];
  $('#demoContent').innerHTML=`<section class="student-home"><article class="learn-welcome"><span class="eyebrow">YOUR LEARNING SPACE</span><h2>Welcome back, ${escapeText((profile.name||'Student').split(' ')[0])}</h2><p>ADM ${escapeText(profile.admissionNumber||'—')} · ${escapeText(batch)}</p><div class="current-pill"><span>Currently learning</span><b>${escapeText(programLabel(isRetiredProgram(journey.currentProgram||liveSelection?.program)?course:(journey.currentProgram||liveSelection?.program||course)))}</b></div></article>${verified?`<div class="reward-strip"><article><small>STREAK</small><strong>${Number(liveStats.streak)||0} days</strong></article><article><small>POINTS</small><strong>${Number(liveStats.points)||0}</strong></article><article><small>LEAGUE RANK</small><strong>${liveStats.ranks?.weekly?.rank?Number(liveStats.ranks.weekly.rank):'—'}</strong></article></div>`:''}<article class="learn-badges"><div><small>ACHIEVEMENTS</small><span>${earned.length?'Verified achievements':'Locked until the official quiz opens'}</span></div><div class="badge-levels">${['Learner','Bronze','Silver','Gold','Platinum','Diamond'].map(level=>`<span class="badge-level ${earned.includes(level)?'earned':''}"><i aria-hidden="true">◇</i>${level}${earned.includes(level)?' ✓':''}</span>`).join('')}</div>${earned.filter(level=>!['Learner','Bronze','Silver','Gold','Platinum','Diamond'].includes(level)).map(level=>`<span class="verified-award">${escapeText(level)}</span>`).join('')}</article><article class="student-latest"><small>TODAY AT RC LEARN</small><strong>${escapeText(liveUpdates[0]?.title||'You are up to date')}</strong><p>${escapeText(liveUpdates[0]?.details?.slice(0,130)||'Your published class updates will appear here.')}</p><button type="button" id="openLatest">Open Updates →</button></article><div class="student-quick-grid learn-summary"><div><small>FEE PENDING</small><b>${fees.statement?liveMoney(fees.statement.due):'Awaiting review'}</b></div><div><small>ATTENDANCE</small><b>${latest?`${latest.attended} / ${latest.classes||'—'} classes`:'Not recorded'}</b></div><div class="attendance-rate"><small>ATTENDANCE RATE</small><b>${attendanceRate}</b></div></div><article class="student-quiz-entry demo-panel"><div class="student-quiz-icon" aria-hidden="true">✦</div><div><small>OFFICIAL WEEKLY QUIZ</small><h3>${quizAvailable?'Your next challenge':'Quiz will open after teacher approval'}</h3><p>${quizAvailable?'10 reviewed questions. One final submission.':'Your centre will announce the first reviewed weekly quiz.'}</p></div><button class="gold-button" type="button" id="liveQuizButton" ${quizAvailable?'':'disabled'}>${quizAvailable?'Participate in quiz':'Locked'}</button></article></section>`;
  const current=$('.current-pill'),learning=document.createElement('div');learning.className='learning-streak-row';current.before(learning);learning.append(current);learning.insertAdjacentHTML('beforeend',`<aside class="daily-streak streak-tier-${Math.min(4,Math.floor((liveStats?.streak||0)/3))}"><i aria-hidden="true">✦</i><small>DAY STREAK</small><strong>Day ${Number(liveStats?.streak)||0}</strong><span>${liveStats?.todaySubmitted?'Kept today':'Complete today’s round'}</span></aside>`);
  const quizCard=$('.student-quiz-entry');
  $('.learn-welcome').after(quizCard);
  if(quizServiceConfig.competition){
   const header=document.createElement('section');header.className='competition-pair';
   quizCard.before(header);header.append(quizCard);header.insertAdjacentHTML('beforeend',rankPanel(liveStats,rankMoved));rankMoved=false;
   header.insertAdjacentHTML('afterend',standingsPanel(liveStats));
   const round=liveStats&&homeQuizTiming(liveStats);
   if(liveStats&&(liveStats.open||round)){
    const banner=document.createElement('button');banner.type='button';banner.className='competition-live-banner';
    const nextOpening=quizNextOpening(liveStats);
    const urgency=liveStats.accepting&&!liveStats.todaySubmitted?'Closes at '+quizClosing(liveStats):nextOpening?'Next opening · '+nextOpening:'Final round';
    const title=liveStats.todaySubmitted?'Your round is complete':liveStats.accepting?'Today’s round is open':'Waiting for the next round';
    banner.innerHTML=`<span class="signal-dot" aria-hidden="true"></span><span class="home-quiz-banner-content"><small>DAILY QUIZ ROUND</small><strong>${title}</strong><span>${escapeText(urgency)}</span>${round?`
      <span class="home-quiz-clock" data-home-quiz-clock><i aria-hidden="true"></i><span class="home-quiz-clock-label">${round.label}</span><b data-round-countdown role="timer" aria-label="${round.label}"></b></span>`:''}</span><b aria-hidden="true" class="banner-arrow"></b>`;
    if(!liveStats.accepting&&!liveStats.todaySubmitted)banner.classList.add('round-waiting');
    banner.onclick=()=>startOfficialQuiz();header.before(banner);
    renderHomeQuizClock();
   }
   let headerBadge=$('#studentHeaderBadge');
   if(!headerBadge){headerBadge=document.createElement('button');headerBadge.id='studentHeaderBadge';headerBadge.type='button';$('#studentBell').before(headerBadge);}
   placeStudentControls();
   const badgeName=studentBadgeName(liveStats);
   headerBadge.innerHTML=achievementChip(badgeName);headerBadge.setAttribute('aria-label','Your '+badgeName+' badge. View progress');
   headerBadge.dataset.level=badgeName;headerBadge.onclick=()=>{const collection=$('.badge-collection');if(collection){collection.open=!collection.open;if(ownsGrandMaster(liveStats)&&collection.open){const tile=collection.querySelector('.rc-grand-tile button');if(tile?.getAttribute('aria-expanded')!=='true')tile?.click();}}$('.learn-badges')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});};
   const badgeBox=$('.learn-badges');
   if(badgeBox){
    badgeBox.innerHTML=achievements(liveStats);
    bindAchievementGallery(badgeBox,liveStats,galleryState);
   }
   $('.reward-strip')?.remove();showMilestone();
   if(liveStats?.history?.length){const history=document.createElement('details');history.className='quiz-progress-history';history.innerHTML='<summary>My quiz progress · latest 30 results</summary>'+liveStats.history.map(r=>'<article><strong>'+new Date(r.submittedAt).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})+' · '+r.score+'/'+(r.questionCount??10)+'</strong><p>'+Object.entries(r.subjects).map(([name,v])=>escapeText(name)+': '+v.correct+'/'+v.total).join(' · ')+'</p></article>').join('');$('.student-home').append(history);}

  }
  if(quizAvailable){
   const programme=liveSelection?.program;
   quizCard.querySelector('h3').textContent=quizServiceConfig.competition?'Official Quiz':programme?programLabel(programme)+' quiz':'Today’s quiz';
   const detail=quizCard.querySelector('p');
   detail.setAttribute('role','status');
   const submitted=quizServiceConfig.competition&&liveStats?.todaySubmitted;
   const closed=quizServiceConfig.competition&&(!liveStats?.open||!liveStats?.accepting)&&!submitted;
   detail.textContent=quizStartError||quizStatusError||(!liveStats?'Checking quiz availability…':submitted?
    'Your result is saved.'+(!liveStats.accepting?' '+quizClosedNotice(liveStats):''):
    !liveStats.accepting?quizClosedNotice(liveStats):
    (liveStats.questionCount??10)+' questions · Answers saved after each selection · Submit before '+quizClosing(liveStats)+'.');
   if(liveStats?.finalResult){
    const replay=document.createElement('button');replay.type='button';replay.className='quiz-award-replay';
    replay.textContent='View final rank';replay.onclick=()=>showPersonalQuizResult(true);quizCard.append(replay);
   }
   const start=$('#liveQuizButton');start.disabled=openingFor===liveUid||closed;
   start.textContent=closed?(liveStats?.publishedAt||liveStats?.competitionEnded?'Competition closed':liveStats?.open?'Round scheduled':'Awaiting opening'):start.disabled?'Opening quiz…':quizStartError?'Try again':submitted?'View result':'Start / resume round';

  }
  if(quizAvailable&&quizServiceConfig.competition){
   const shortcuts=document.createElement('div');
   shortcuts.className='rc-challenge-shortcuts';
   shortcuts.innerHTML='<button type="button" class="rc-challenges-link" data-boss-home><span class="rc-boss-mark" aria-hidden="true"><i></i></span><span><strong>Boss Question</strong><small>Sunday challenge</small></span><i class="rc-action-arrow" aria-hidden="true">→</i></button>'+
    '<button type="button" class="rc-challenges-link" data-fast-home><span class="rc-fast-emblem" aria-hidden="true"><i></i></span><span><strong>Fast Five</strong><small>5 questions · 5 minutes</small></span><i class="rc-action-arrow" aria-hidden="true">→</i></button>';
   shortcuts.querySelector('[data-boss-home]').onclick=()=>{
    navigate('challenges');
    if(activeTab==='challenges')requestAnimationFrame(()=>$('.rc-challenges [data-open-boss]')?.click());
   };
   shortcuts.querySelector('[data-fast-home]').onclick=()=>{
    navigate('challenges');
    if(activeTab==='challenges')requestAnimationFrame(()=>{
     const heading=$('.rc-fast-five h3');
     if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest'});}
    });
   };
   (quizCard.closest('.competition-pair')||quizCard).after(shortcuts);
  }
  const notice=pinnedUpdates(liveUpdates).find(item=>['Announcements','Holidays','Exams'].includes(item.category));
  const noticeCard=document.createElement('button');noticeCard.type='button';noticeCard.className='home-centre-notice';noticeCard.innerHTML=`<small>LATEST CENTRE NOTICE</small><strong>${escapeText(notice?.title||'No centre notice published yet')}</strong><span>View updates →</span>`;noticeCard.onclick=()=>navigate('updates');
  const liveBanner=$('.competition-live-banner');
  if(liveBanner){const row=document.createElement('section');row.className='competition-news-row';liveBanner.before(row);row.append(liveBanner,noticeCard);}
  else $('.student-quick-grid').after(noticeCard);
  $('#openLatest').onclick=()=>navigate('updates');$('#liveQuizButton').onclick=()=>{if(quizAvailable)void startOfficialQuiz();};return;
 }
 if(name==='account'){
  $('#demoContent').innerHTML=`<section class="student-section"><div class="student-section-title"><span class="eyebrow">MY ACCOUNT</span><h2>Your records</h2><p>Details published from your admission record.</p></div>
   <div class="student-account-grid"><article class="student-metric fee"><small>PENDING TUITION</small><strong>${fees.statement?liveMoney(fees.statement.due):'—'}</strong><span>${fees.statement?`As of ${escapeText(fees.statement.asOf)}`:'Fee statement needs centre review'}</span></article><article class="student-metric attendance"><small>LATEST ATTENDANCE</small><strong>${latest?`${Number(latest.attended)||0} / ${Number(latest.classes)||0}`:'—'}</strong><span>${latest?escapeText(latest.month):'No record published'}</span></article></div>
   <details class="account-section" open><summary>Personal & admission details <span>⌄</span></summary><div class="account-section-body">${liveRows([['Admission number',profile.admissionNumber],['Roll number',profile.rollNumber],['Date of birth',profile.dob],['Gender',profile.gender],['Email',profile.email],['Address',profile.address],['Qualification',profile.qualification],['Parent / guardian',profile.guardian],['Student phone',profile.studentPhone],['Guardian phone',profile.guardianPhone],['Course',course],['Batch',batch],['Joining date',profile.joined],['Account status',profile.status]])}</div></details>
   <details class="account-section"><summary>Fees & receipts <span>⌄</span></summary><div class="account-section-body">${liveRows([['Admission fee status',fees.admissionStatus],['Admission fee recorded',liveMoney(fees.admissionAmount)],['Monthly tuition',fees.statement?liveMoney(fees.statement.monthlyTuition):'Awaiting review'],['Total monthly received',fees.statement?liveMoney(fees.statement.received):'Awaiting review'],['Pending monthly amount',fees.statement?liveMoney(fees.statement.due):'Awaiting review']])}${periods.map(item=>liveRows([[item.due,`${liveMoney(item.received)} received · ${liveMoney(item.concession)} concession`]])).join('')||'<div class="account-empty"><b>No monthly fee periods recorded</b><p>Ask the centre if you expected a payment here.</p></div>'}${receipts.length?`<h3>Receipts</h3>${receipts.map(item=>liveRows([[item.number||item.id,`${liveMoney(item.amount)} · ${item.date||'Date not recorded'}${Array.isArray(item.allocations)&&item.allocations.length?' · '+item.allocations.map(part=>displayReceiptFeeMonth(part.due)+' '+liveMoney(part.amount)).join(' · '):''}`]])).join('')}`:'<div class="account-empty"><b>No receipts published</b></div>'}<p class="demo-disclosure">Pending amounts appear only when the admin fee ledger passes validation.</p></div></details>
   <details class="account-section"><summary>Attendance & timetable <span>⌄</span></summary><div class="account-section-body">${attendance.map(item=>liveRows([[item.month,`${Number(item.attended)||0} of ${Number(item.classes)||0} classes`]])).join('')||'<div class="account-empty"><b>No attendance recorded yet</b></div>'}${liveRows([['Batch',batch],['Timetable','Not published']])}</div></details>
   <details class="account-section" id="studentMessagesSection" ${liveMessages.some(item=>item.sender==='admin'&&!item.readByStudent)?'open':''}><summary>Messages ${liveMessages.some(item=>item.sender==='admin'&&!item.readByStudent)?'· New reply':''}<span>⌄</span></summary><div class="account-section-body"><div class="student-message-thread">${liveMessages.map(item=>`<article class="student-message ${item.sender==='student'?'mine':'from-centre'}"><small>${item.sender==='student'?'You':'Centre'} · ${item.createdAt?.seconds?new Date(item.createdAt.seconds*1000).toLocaleDateString('en-IN'):'Sending…'}</small><p>${escapeText(item.text||'')}</p></article>`).join('')||'<div class="account-empty"><b>No messages yet</b><p>Send a question to the centre below.</p></div>'}</div><form id="studentMessageForm"><label for="studentMessageText">Message the centre</label><textarea id="studentMessageText" maxlength="1500" rows="3" required placeholder="Write your question"></textarea><button class="account-action" type="submit">Send message</button></form><p id="studentMessageStatus" role="status">${escapeText(liveMessageError)}</p></div></details>
   <div id="studentGroupInvite">${mayRequestBoysInvite(profile.gender)?'<button class="account-action" type="button" id="requestBoysInvite">Show boys’ WhatsApp group link</button><p id="groupInviteStatus" role="status"></p>':''}</div><div class="account-empty"><b>Browser notifications</b><p>Optional. Centre updates are always available in the portal.</p><button class="account-action" id="enableStudentPush" type="button">Enable browser notifications</button><p id="pushEnableStatus" role="status">${notificationAllowed()?'Browser permission is allowed.':typeof Notification==='undefined'?'Browser notifications are unavailable on this device.':Notification.permission==='denied'?'Notifications are blocked in this browser’s site settings.':'Browser notifications are off.'}</p>${reviewServiceConfig.enabled?'<button class="account-action" id="testStudentPush" type="button">Test phone notification</button><p id="pushTestStatus" role="status"></p>':''}</div><button class="account-action logout" type="button" id="demoLogout">Logout</button></section>`;
  if(notificationGuide)$('#enableStudentPush')?.parentElement.append(notificationGuide.content.cloneNode(true));
  const messageSection=$('#studentMessagesSection');
  $('#requestBoysInvite')?.addEventListener('click',async event=>{
   const button=event.currentTarget,uid=liveUid,feedback=$('#groupInviteStatus');
   button.disabled=true;
   try{
    const auth=await import('./student-portal-auth.js?v=20261130-release-audit');
    const {url:invite}=await quizRequest('/account/whatsapp-group',{token:await auth.studentIdToken(uid)});
    if(liveUid!==uid||!button.isConnected)return;
    if(!invite){feedback.textContent='The centre hasn’t published a group link yet.';return;}
    const link=document.createElement('a');link.className='account-action whatsapp-group';link.href=invite;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Join boys’ WhatsApp group ↗';button.replaceWith(link);link.focus();
   }catch(error){if(liveUid===uid&&button.isConnected)feedback.textContent=error.message||'Could not load the group link. Try again.';}
   finally{button.disabled=false;}
  });
  $('#enableStudentPush')?.addEventListener('click',async event=>{
   const button=event.currentTarget,feedback=$('#pushEnableStatus');
   const uid=liveUid,sessionKey=liveSessionKey;
   const current=()=>liveSession&&liveUid===uid&&liveSessionKey===sessionKey&&feedback.isConnected;
   button.disabled=true;
   try{
    if(!('Notification' in window)||!('serviceWorker' in navigator))throw Error('This browser cannot receive notifications. You can still read centre updates here.');
    if(Notification.permission==='denied')throw Error('Notifications are blocked. To enable them, allow notifications in your browser’s site settings.');
    if(!notificationAllowed()&&await Notification.requestPermission()!=='granted'){
     if(current())feedback.textContent='Notifications are off. You can enable them later.';
     return;
    }
    if(!current())return;
    feedback.textContent='Connecting browser notifications…';
    const token=await connectStudentPush({subscribe:true});
    if(!token)throw Error('Could not connect notifications. You can still read centre updates here.');
    if(current())feedback.textContent='Browser notifications are enabled on this device.';
   }catch(error){
    if(current())feedback.textContent=error.message||'Could not connect notifications.';
   }finally{button.disabled=false;}
  });
  $('#testStudentPush')?.addEventListener('click',async event=>{
   const button=event.currentTarget,feedback=$('#pushTestStatus');
   const uid=liveUid,sessionKey=liveSessionKey;
   button.disabled=true;
   try{
    const token=await connectStudentPush();
    if(!token)throw Error('Select Enable browser notifications first.');
    const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
    if(liveUid!==uid||liveSessionKey!==sessionKey)return;
    const result=await auth.studentPush('test',token);
    if(!result.accepted)throw Error('This browser subscription has expired. Enable browser notifications again and retry.');
    feedback.textContent='Test sent. Check this device for the notification.';
   }catch(error){feedback.textContent=error.message;}
   finally{button.disabled=false;}
  });
  const markReplies=()=>{if(!messageSection.open)return;for(const item of liveMessages.filter(row=>row.sender==='admin'&&!row.readByStudent))void readConversationReply(item.id);};
  messageSection.addEventListener('toggle',markReplies);if(messageSection.open)markReplies();
  $('#studentMessageForm').addEventListener('submit',async event=>{event.preventDefault();const button=event.currentTarget.querySelector('button'),input=$('#studentMessageText');button.disabled=true;$('#studentMessageStatus').textContent='Sending…';try{const auth=await import('./student-portal-auth.js?v=20261127-portal-9');await auth.sendStudentMessage(liveUid,input.value);input.value='';$('#studentMessageStatus').textContent='Message sent.';}catch(error){$('#studentMessageStatus').textContent='Message was not sent: '+(error?.message||'Try again.');}finally{button.disabled=false;}});
  $('#demoLogout').addEventListener('click',logout);return;
 }
 if(name==='updates'){renderLiveUpdates();return;}
 const savedProgram=liveSelection?.program||'',selected=isRetiredProgram(savedProgram)?'':savedProgram,classNote=liveUpdates.find(item=>item.category==='Class notes');
 $('#demoContent').innerHTML=`<section class="student-section"><div class="student-section-title"><span class="eyebrow">YOUR LEARNING JOURNEY</span><h2>One skill at a time</h2><p>${escapeText(journey.course||course)}</p></div>
 <article class="demo-panel journey-class"><small>WHAT I AM LEARNING NOW</small><h3>${escapeText(selected||'Choose what you are learning')}</h3><form id="studentLearningForm"><label for="studentLearningProgram">Learning now</label><select id="studentLearningProgram" required><option value="">Select your program</option>${studentPrograms.map(stage=>`<option value="${escapeText(stage)}" ${stage===selected?'selected':''}>${escapeText(stage)}</option>`).join('')}</select><button class="account-action" type="submit">Save program</button></form><p id="studentLearningStatus" role="status">${escapeText(liveSelectionError|| (selected&&selected!==journey.currentProgram?'Selection saved. Awaiting the admin checklist sync.':''))}</p></article>

 <article class="demo-panel journey-class"><h3>What I have learned</h3><p>Choose completed software for teacher confirmation. Confirmed progress appears in your official checklist.</p><form id="learnedRequestForm"><div class="learned-choices">${studentPrograms.map(program=>`<label><input type="checkbox" name="learned" value="${escapeText(program)}" ${(learnedRequests?.programs||[]).includes(program)?'checked':''}><span>${escapeText(programLabel(program))}<small>${requestLabel(program,journey.topics||[])}</small></span></label>`).join('')}</div><button type="submit" class="account-action">Send for teacher confirmation</button><p role="status"></p></form></article><article class="journey-overview"><div><small>OFFICIAL LEARNING CHECKLIST</small><strong>${progress}%</strong><p>${done} of ${topics.length} topics completed</p></div><div class="journey-progress"><span style="width:${progress}%"></span></div></article><div class="journey-timeline">${topics.map((topic,index)=>`<div class="journey-step ${topic.done?'done':(topic.program||topic.title)===journey.currentProgram?'now':'later'}"><span>${topic.done?'✓':String(index+1).padStart(2,'0')}</span><div><b>${escapeText(topic.title)}</b><small>${topic.done?'Learned · teacher confirmed':(topic.program||topic.title)===journey.currentProgram?'Currently learning':topic.requestStatus==='requested'?'Student requested · awaiting teacher':topic.requestStatus==='needs-practice'?'Teacher review · needs practice':'Upcoming / not started'}</small></div></div>`).join('')||'<div class="account-empty"><b>No topics assessed yet</b><p>Your teacher can add them in the admin learning checklist.</p></div>'}</div><article class="demo-panel journey-class"><small>DAILY CLASS LEARNING</small><h3>${escapeText(classNote?.title||'Awaiting a class note')}</h3><p>${escapeText(classNote?.details||'Your teacher has not published a note or image.')}</p>${/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(classNote?.image||'')?`<button class="feed-image" type="button" id="journeyClassImage" aria-label="View class image"><img src="${escapeText(classNote.image)}" alt="${escapeText(classNote.title||'Class note')} image"></button>`:''}</article></section>`;
 const requestUid=liveUid;
 $('#learnedRequestForm').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('button');button.disabled=true;try{const auth=await import('./student-portal-auth.js?v=20261127-portal-9');await auth.saveLearnedRequests(requestUid,[...form.querySelectorAll('input:checked')].map(input=>input.value));form.querySelector('[role=status]').textContent='Awaiting teacher confirmation';}catch(error){form.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}};
 $('#studentLearningForm').addEventListener('submit',async event=>{event.preventDefault();const button=event.currentTarget.querySelector('button'),program=$('#studentLearningProgram').value;button.disabled=true;$('#studentLearningStatus').textContent='Saving learning program…';try{const auth=await import('./student-portal-auth.js?v=20261127-portal-9');await auth.setStudentSelection(liveUid,program);$('#studentLearningStatus').textContent='Learning program saved.';}catch(error){$('#studentLearningStatus').textContent='Could not save program: '+(error?.message||'Try again.');}finally{button.disabled=false;}});
 $('#journeyClassImage')?.addEventListener('click',()=>{const img=$('#studentImageDialog img');img.src=classNote.image;img.alt=classNote.title||'Class note';$('#studentImageDialog').showModal();});
}
const updateDate=value=>{const date=new Date(noticeTime(value));return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(date):'Recent';};
function renderLiveUpdates(){
 const uid=liveUid;
 const visible=liveUpdates.filter(item=>updateFilter==='All'||updateFilter==='Saved'&&item.savedByStudent===true||item.category===({Notes:'Class notes',Notices:'Announcements'}[updateFilter]||updateFilter)||updateFilter==='Notices'&&item.category==='Holidays');
 const safeImage=item=>/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(item.image||'')?item.image:'';
 $('#demoContent').innerHTML=`<section class="student-section"><div class="student-section-title"><span class="eyebrow">CENTRE UPDATES</span><h2>Notes & announcements</h2><p>Private updates and public centre announcements.</p></div><div class="update-filters" role="group" aria-label="Update categories">${['All','Notes','Homework','Notices','Exams','Results','Saved','Teacher messages'].map(filter=>`<button type="button" data-update-filter="${escapeText(filter)}" aria-pressed="${filter===updateFilter}">${escapeText(filter)}</button>`).join('')}</div><p role="status" id="liveUpdateStatus">${escapeText(liveUpdateError)}</p><div class="student-update-feed">${visible.map(item=>`<article data-notice-id="${escapeText(item.id)}" class="student-feed-card student-update-compact ${item.readByStudent?'is-read':'is-unread'}">
  <div class="feed-meta"><span>${escapeText(item.category||'Update')}</span><span>${escapeText(updateDate(item.createdAt))}</span></div>
  <div class="student-update-main">
    ${safeImage(item)?`<button class="feed-image" type="button" data-live-image="${escapeText(item.id)}" aria-label="View image for ${escapeText(item.title)}"><img src="${escapeText(item.image)}" loading="lazy" decoding="async" alt=""></button>`:''}
    <div class="feed-body">
      <h3>${item.pinned?'Pinned · ':''}${escapeText(item.title||'Update')}</h3>
      <p>${escapeText(item.details||'')}</p>
      ${updateResource(item)}${item.website?'':`<small>From ${escapeText(item.author||'Centre')}</small>`}
    </div>
  </div>
  <div class="feed-actions">
    <button class="notice-details" type="button" data-live-open="${escapeText(item.id)}">Read details →</button>
    <button class="notice-save" type="button" data-live-save="${escapeText(item.id)}" aria-pressed="${item.savedByStudent===true}">${item.savedByStudent?'Saved ✓':'Save'}</button>
  </div>
</article>`).join('')||`<div class="account-empty"><b>No ${escapeText(updateFilter==='All'?'updates':updateFilter.toLowerCase())} published yet</b><p>Check again after the centre posts an update.</p></div>`}</div></section>`;
 $('#demoContent').querySelectorAll('[data-update-filter]').forEach(button=>button.addEventListener('click',()=>{updateFilter=button.dataset.updateFilter;renderLiveUpdates();}));
 if(updateFilter==='Exams'){
  const entry=document.createElement('button');entry.type='button';entry.className='account-action';
  entry.textContent='Open assigned exams';entry.onclick=()=>void openAssignedExams(entry);
  $('#demoContent .student-update-feed').before(entry);
 }
 if(updateFilter==='Teacher messages'){
  const replies=liveMessages.filter(item=>item.sender==='admin').slice().reverse();
  $('#demoContent .student-update-feed').innerHTML=replies.map(item=>`<article data-message-id="${escapeText(item.id)}" class="student-feed-card ${item.readByStudent?'is-read':'is-unread'}"><div class="feed-meta"><span>CENTRE REPLY</span><span>${item.createdAt?.seconds?escapeText(new Date(item.createdAt.seconds*1000).toLocaleDateString('en-IN')):'Recent'}</span></div><div class="feed-body"><h3>Message from the centre</h3><p>${escapeText(item.text||'')}</p></div><div class="feed-actions"><button type="button" data-open-messages>Open conversation →</button></div></article>`).join('')||'<div class="account-empty"><b>No centre replies yet</b><p>Send a question from your Account tab.</p></div>';
  $('#demoContent').querySelectorAll('[data-open-messages]').forEach(button=>button.addEventListener('click',()=>{navigate('account');$('#studentMessagesSection').open=true;}));
 }
 const change=async(id,fields)=>{try{if(!liveSession||liveUid!==uid)return;await setNoticeState(id,fields);}catch(error){const status=$('#liveUpdateStatus');if(status&&liveUid===uid)status.textContent='Could not save this change: '+(error?.message||'Try again.');}};
 $('#demoContent').querySelectorAll('[data-live-read]').forEach(button=>button.onclick=()=>change(button.dataset.liveRead,{readByStudent:true}));
 $('#demoContent').querySelectorAll('[data-live-save]').forEach(button=>button.addEventListener('click',()=>{const item=liveUpdates.find(row=>row.id===button.dataset.liveSave);if(item)void change(item.id,{savedByStudent:!item.savedByStudent});}));
 $('#demoContent').querySelectorAll('[data-live-open]').forEach(button=>button.onclick=()=>openLiveNotice(button.dataset.liveOpen));
 $('#demoContent').querySelectorAll('[data-live-image]').forEach(button=>button.addEventListener('click',()=>{const item=liveUpdates.find(row=>row.id===button.dataset.liveImage);if(!item||!safeImage(item))return;const img=$('#studentImageDialog img');img.src=item.image;img.alt=item.title;$('#studentImageDialog').showModal();if(!item.readByStudent)void change(item.id,{readByStudent:true});}));
 observeVisibleNotices();
}
function draftKey(quiz){return 'rc-quiz-draft:'+liveUid+':'+quiz.day;}
function saveLocalChoices(){
 if(!quizServiceConfig.competition||!liveQuiz||liveQuiz.completed)return;
 try{sessionStorage.setItem(draftKey(liveQuiz),JSON.stringify({ids:liveQuiz.questions.map(q=>q.id),answers:liveQuizAnswers,index:liveQuizIndex}));}catch{}
}
function restoreLocalChoices(quiz){
 if(!quizServiceConfig.competition||quiz.completed)return;
 try{
  const draft=JSON.parse(sessionStorage.getItem(draftKey(quiz)));
  if(JSON.stringify(draft?.ids)!==JSON.stringify(quiz.questions.map(q=>q.id)))return;
  if(!Number.isInteger(draft.index)||draft.index<0||draft.index>=quiz.questions.length||!Array.isArray(draft.answers)||draft.answers.length>quiz.questions.length||!draft.answers.every(n=>n===null||(Number.isInteger(n)&&n>=0&&n<4)))return;
  liveQuizAnswers=draft.answers;liveQuizIndex=draft.index;
 }catch{}
}
async function startOfficialQuiz(){
 if(liveSession&&!learningReady()){liveSetup();return;}
 if(openingFor===liveUid)return;
 openingFor=liveUid;quizStartError='';
 const button=$('#liveQuizButton');if(button){button.disabled=true;button.textContent='Opening quiz…';}
 const uid=liveUid;
 try{
  const auth=await import('./student-portal-auth.js?v=20261127-portal-9'),token=await auth.studentIdToken(uid);
  const quiz=await quizRequest(quizServiceConfig.competition?'/competition/today':'/quiz/today',{token});
  if(!liveSession||liveUid!==uid||activeTab!=='home')return;
  const total=Array.isArray(quiz.questions)?quiz.questions.length:0;
  const timerIndex=quiz.timing?.index;
  const validTimer=!quiz.timing||(total===20&&Number.isInteger(timerIndex)&&timerIndex>=0&&timerIndex<total);
  if(![10,20].includes(total)||!validTimer||
   quiz.questions.some((item,index)=>quiz.timing&&index>timerIndex?item!==null:!Array.isArray(item?.options)||item.options.length!==4)){
   throw Error('The published quiz is incomplete. Contact the centre.');
  }
  liveQuiz=quiz;liveQuizAnswers=[];liveQuizIndex=0;restoreLocalChoices(quiz);
  if(Array.isArray(quiz.lockedAnswers)){
   liveQuizAnswers=quiz.lockedAnswers.map(r=>r.choice);
   liveQuizIndex=Math.min(liveQuizAnswers.length,total-1);
  }
  if(quiz.timing){
   liveQuizIndex=quiz.timing.index;
   stampOfficialClock(quiz);
  }
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  homeMode='liveQuiz';showPanel('home');history.pushState({portal:'home'},'','#student-quiz');window.scrollTo(0,0);
 }catch(error){
  if(!liveSession||liveUid!==uid)return;
  const programme=liveSelection?.program;
  const message=error?.message||'Quiz could not load.';
  const label=programme?programLabel(programme):'Your programme';
  quizStartError=message==='Private quiz attempts are disabled pending teacher approval and readiness.'?
   label+' is closed for this account. In Quiz Centre, open the quiz for '+label+'.':
   label+' · '+message;
 }finally{
  if(openingFor===uid)openingFor='';
  if(liveSession&&liveUid===uid&&activeTab==='home'&&homeMode==='dashboard')showPanel('home');
 }
}
// Show saved answer feedback briefly, then continue without requiring a second tap.
function scheduleOfficialAdvance(button,isCurrent,ready,advance){
 const started=performance.now();let timer;const cancel=()=>clearTimeout(timer);
 button.addEventListener('click',cancel,{once:true});
 function check(){
  if(!button.isConnected||!isCurrent())return;
  if(document.hidden){timer=setTimeout(check,250);return;}
  if(performance.now()-started<1000||!ready()){timer=setTimeout(check,100);return;}
  button.removeEventListener('click',cancel);advance();
 }
 timer=setTimeout(check,1000);
}
const officialClocks=new WeakMap();
const officialAnswerNotices=new WeakMap();
function stampOfficialClock(quiz){
 if(quiz.timing)officialClocks.set(quiz,performance.now());
}
function bindOfficialClock(quiz){
 const {index,opensAt,deadline,acceptUntil=deadline,serverNow}=quiz.timing;
 const uid=liveUid, root=$('.quiz-card'),meta=root.querySelector('.quiz-meta');
 const clock=document.createElement('div');
 clock.className='qt-clock';
 clock.setAttribute('role','timer');
 clock.setAttribute('aria-label','Time remaining');
 clock.innerHTML='<span class="qt-dial" aria-hidden="true"><i class="qt-hand"></i><i class="qt-orbit"></i></span><span class="qt-digits"></span>';
 meta.querySelector('strong').before(clock);
 const digit=clock.querySelector('.qt-digits');
 const feedback=root.querySelector('#officialFeedback'),next=root.querySelector('#officialNext');
 const buttons=[...root.querySelectorAll('[data-official-option]')];
 const skip=document.createElement('button');
 skip.type='button';skip.className='student-back';skip.textContent='✓ Skip · next question';next.after(skip);
 const base=officialClocks.get(quiz)??performance.now();
 const time=()=>serverNow+performance.now()-base;
 const duration=quiz.timing?.durationMs??(index<15?45000:60000);
 const current=()=>liveUid===uid&&liveQuiz===quiz&&root.isConnected;
 let intro, sending=false, waitUntil=0;
 const grade=quiz.lockedAnswers?.[index];
 const loadToken=()=>import('./student-portal-auth.js?v=20261127-portal-9').then(auth=>auth.studentIdToken(uid));
 const preparedToken=grade?null:loadToken().catch(()=>null);
 if(grade){
  buttons.forEach((button,i)=>{
   button.setAttribute('aria-pressed',String(i===grade.choice));
   if(i===grade.correct||i===grade.choice){
    const right=i===grade.correct,label=document.createElement('em');
    button.classList.add(right?'graded-right':'graded-wrong');
    label.className='answer-verdict';label.textContent=right?'✓ Correct':'× Your answer';button.append(label);
   }
  });
  const verdict=grade.choice===grade.correct?'Correct · +1 point.':'Incorrect · 0 points.';
  feedback.textContent=verdict+(grade.explanation?' '+grade.explanation:'');
 }else feedback.textContent=officialAnswerNotices.get(quiz)||'Tap an answer to lock it and see the correct choice.';
 async function send(kind,choice){
  if(sending||!current())return;
  sending=true;
  if(kind==='answer')feedback.textContent='Saving your answer…';
  try{
   const token=(await preparedToken)||await loadToken();
   const updated=await quizRequest('/competition/timed',{method:'POST',body:{day:quiz.day,index,kind,choice},token});
   if(!current())return;
   intro?.remove();
   if(kind==='answer'){
    const saved=updated.completed?updated.selectedAnswers?.[index]:updated.lockedAnswers?.[index]?.choice;
    if(saved!==choice){
     const label='Question '+(index+1)+' had already closed.';
     officialAnswerNotices.set(updated,label+(Number.isInteger(saved)
      ?' Your previous answer was kept.':' This answer was not saved.'));
    }
   }
   liveQuiz=updated;
   if(updated.timing){liveQuizIndex=updated.timing.index;stampOfficialClock(updated);}
   if(updated.stats){statsRead++;acceptStats(updated.stats);}
   if(updated.completed){applyEarnedStreak(uid,updated.reward);void refreshLiveStats();}
   liveQuizAnswers=updated.lockedAnswers?.map(r=>r.choice)||[];
   advanceQuizInPlace(renderLiveQuiz);
  }catch(error){
   if(current())feedback.textContent=error.message||'Connection lost. Reopen this quiz to resume.';
   waitUntil=performance.now()+1000;
  }finally{sending=false;}
 }
 buttons.forEach((button,i)=>button.onclick=()=>{
  const tappedAt=time();
  if(!grade&&tappedAt>=opensAt&&tappedAt<deadline)void send('answer',i);
 });
 skip.onclick=()=>void send('skip');
 next.onclick=()=>void send('next');
 if(grade)scheduleOfficialAdvance(next,current,()=>!sending&&time()>=opensAt,()=>void send('next'));
 function paint(){
  if(!current()){intro?.remove();return;}
  const now=time(), waiting=now<opensAt&&now<deadline, remaining=Math.max(0,Math.min(duration,deadline-Math.max(now,opensAt)));
  if(waiting&&!intro&&index===15){
   intro=document.createElement('div');
   intro.className='qt-intro';
   intro.innerHTML='<div class="qt-intro-card" role="status"><b>NOW '+Math.round(duration/1000)+' SECONDS PER MCQ!</b><span>Questions 16–20</span></div>';
   document.body.append(intro);
  }
  if(!waiting){intro?.remove();intro=undefined;}
  const seconds=Math.ceil(remaining/1000), digits=seconds===60?'01:00':'00:'+String(seconds).padStart(2,'0');
  if(digit.textContent!==digits)digit.textContent=digits;
  clock.style.setProperty('--qt-turn',360*remaining/duration+'deg');
  const phase=seconds<=5?'urgent':seconds<=30?'warning':'';
  if(phase)clock.dataset.phase=phase;else delete clock.dataset.phase;
  const disabled=sending||waiting||!remaining;
  buttons.forEach(button=>{button.disabled=disabled||!!grade;});
  next.disabled=disabled||!grade;
  skip.hidden=!!grade;
  skip.disabled=disabled;
  if(!remaining&&!sending&&now>=acceptUntil&&performance.now()>=waitUntil)void send('sync');
  requestAnimationFrame(paint);
 }
 paint();
}
function renderLiveQuiz(){
 if(!liveQuiz)return;
 const total=liveQuiz.questions.length,last=total-1;
 if(liveQuiz.completed){
  $('#demoContent').style.minHeight='';
  $('#demoContent').innerHTML=`<section class="student-section rc-official-screen"><button class="student-back" type="button" id="backHome">← Home</button><div class="quiz-finish demo-panel"><span class="eyebrow">VERIFIED DAILY QUIZ · COMPLETE</span><h2>${Number(liveQuiz.score)||0} / ${total} correct</h2><p>Your result is saved by the quiz service. Points earned: ${Number(liveQuiz.points)||0}.</p></div><div class="journey-timeline">${liveQuiz.questions.map((item,index)=>{const answer=liveQuiz.selectedAnswers?.[index],correct=liveQuiz.correctAnswers?.[index];const matched=Number.isInteger(answer)&&answer===correct;return `<article class="journey-step ${matched?'done':'later'}"><span>${String(index+1).padStart(2,'0')}</span><div><b>${escapeText(item.question)}</b><small>${matched?'Correct · +1 point':Number.isInteger(answer)?`Incorrect · 0 points · Your answer: ${escapeText(item.options?.[answer]||'—')}`:'Unanswered · 0 points'}</small><ol class="official-answer-review">${item.options.map((option,position)=>`<li class="${position===correct?'is-correct':position===answer?'is-wrong':''}"><span>${'ABCD'[position]}. ${escapeText(option)}</span>${position===correct?'<b>✓ Correct answer</b>':position===answer?'<b>✕ Your answer</b>':''}</li>`).join('')}</ol></div></article>`;}).join('')}</div></section>`;
  const notice=officialAnswerNotices.get(liveQuiz);
  if(notice){
   const status=document.createElement('p');
   status.setAttribute('role','status');status.textContent=notice;
   $('.quiz-finish').append(status);
  }
  if(quizServiceConfig.competition&&liveStats){
   $('.quiz-finish').insertAdjacentHTML('afterend',rankPanel(liveStats,rankMoved)+standingsPanel(liveStats));rankMoved=false;showMilestone();
   for(const [i,card] of [...document.querySelectorAll('.official-answer-review')].entries()){
    const reason=document.createElement('p');reason.textContent=liveQuiz.explanations?.[i]||'';card.after(reason);
   }
  }
  $('#backHome').addEventListener('click',backHome);return;
 }
 const index=liveQuizIndex,item=liveQuiz.questions[index];if(!item)return;
 const chosen=liveQuizAnswers[index];
 $('#demoContent').innerHTML=`<section class="student-section rc-official-screen"><button class="student-back" type="button" id="backHome">← Home</button><div class="quiz-card demo-panel"><div class="quiz-meta"><span>Question</span><strong>${index+1} / ${total}</strong></div><div class="quiz-track"><span style="width:${liveQuizAnswers.length*100/total}%"></span></div><p class="quiz-topic">${escapeText(item.program||liveQuiz.program)}${total===20&&index>=15?'<strong class="rc-quiz-challenge rc-challenge-stage"><span aria-hidden="true">✦</span><span>Challenge question</span></strong>':''}</p><h2>${escapeText(item.question)}</h2><div class="quiz-options">${item.options.map((option,position)=>`<button type="button" data-official-option="${position}" aria-pressed="${chosen===position}" class="${chosen===position?'selected':''}"><span>${'ABCD'[position]}</span><b>${escapeText(option)}</b></button>`).join('')}</div><p class="quiz-feedback" id="officialFeedback" role="status">${chosen===undefined?'Choose A, B, C or D. You can change your choice before continuing.':'Choice selected.'}</p><button class="quiz-next" type="button" id="officialNext" ${chosen===undefined?'disabled':''}>${index===last?'Submit final answers':'Next question'} →</button></div></section>`;
 $('#backHome').addEventListener('click',backHome);
 if(liveQuiz.timing){bindOfficialClock(liveQuiz);return;}
 const choices=[...$('#demoContent').querySelectorAll('[data-official-option]')];
 if(!quizServiceConfig.competition)choices.forEach((choice,position)=>choice.onclick=()=>{
  liveQuizAnswers[index]=position;saveLocalChoices();
  for(const option of choices){
   option.classList.toggle('selected',option===choice);
   option.setAttribute('aria-pressed',String(option===choice));
  }
  $('.quiz-track span').style.width=liveQuizAnswers.length*100/total+'%';
  $('#officialNext').disabled=false;
  $('#officialFeedback').textContent='✓ Selected '+ 'ABCD'[position]+': '+item.options[position]+' · '+liveQuizAnswers.length+' of '+total+' answered. '+(index===last?'Submit to see your score and correct answers.':'Tap another option to change, or Next question to continue.');
 });
 if(quizServiceConfig.competition){
  const next=$('#officialNext'),feedback=$('#officialFeedback'),quiz=liveQuiz,uid=liveUid;
  const saved=quiz.lockedAnswers?.[index];
  const skip=document.createElement('button');skip.type='button';skip.className='student-back';skip.textContent='✓ Skip · next question';next.after(skip);
  function showGrade(grade){
   liveQuizAnswers[index]=grade.choice;
   for(const [i,button] of choices.entries()){
    button.disabled=true;button.classList.remove('selected');button.setAttribute('aria-pressed',String(i===grade.choice));
    const right=i===grade.correct,wrong=i===grade.choice&&!right;
    button.classList.toggle('graded-right',right);button.classList.toggle('graded-wrong',wrong);
    if(right||wrong){const label=document.createElement('em');label.className='answer-verdict';label.textContent=right?'✓ Correct':'× Your answer';button.append(label);}
   }
   skip.hidden=true;next.disabled=false;feedback.textContent='Saved ✓ · '+(grade.choice===null?'Unanswered. ':grade.choice===grade.correct?'Correct. ':'Incorrect. ')+grade.explanation;
   $('.quiz-track span').style.width=(index+1)*100/total+'%';
  }
  async function check(choice){
   for(const button of choices)button.disabled=true;
   skip.disabled=true;next.disabled=true;feedback.textContent='Saving your answer…';
   if(choice!==null)choices[choice].classList.add('checking-choice');
   try{
    const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
    const grade=await quizRequest('/competition/answer',{method:'POST',body:{day:quiz.day,index,choice},token:await auth.studentIdToken(uid)});
    if(liveUid!==uid||liveQuiz!==quiz)return;
    (quiz.lockedAnswers??=[])[index]=grade;liveQuizAnswers[index]=grade.choice;
    if(next.isConnected)showGrade(grade);else if(activeTab==='home'&&homeMode==='liveQuiz'&&liveQuizIndex===index)renderLiveQuiz();
   }catch(error){if(!next.isConnected)return;choices.forEach(b=>b.disabled=false);skip.disabled=false;feedback.textContent='Save not confirmed. Your previous answers are safe. Retry the same option or reopen this round. '+error.message;}
   finally{choices.forEach(b=>b.classList.remove('checking-choice'));}
  }
  next.disabled=true;feedback.textContent='Tap an answer to lock it and see the correct choice.';
  choices.forEach((button,i)=>button.onclick=()=>check(i));skip.onclick=async()=>{await check(null);if(quiz.lockedAnswers?.[index]?.choice===null&&index<last&&next.isConnected)next.click();};
  if(saved)showGrade(saved);
 }
 $('#officialNext').addEventListener('click',async()=>{
  if(index<last){liveQuizIndex++;saveLocalChoices();advanceQuizInPlace(renderLiveQuiz);return;}
  const button=$('#officialNext');button.disabled=true;choices.forEach(choice=>choice.disabled=true);$('#officialFeedback').textContent='Submitting your final answers…';
  const uid=liveUid,quizDay=liveQuiz.day;
  try{
   const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
   const result=await quizRequest(quizServiceConfig.competition?'/competition/submit':'/quiz/submit',{method:'POST',body:{day:quizDay,answers:liveQuizAnswers},token:await auth.studentIdToken(uid)});
   if(!liveSession||liveUid!==uid)return;
   try{sessionStorage.removeItem(draftKey(liveQuiz));}catch{}
   liveQuiz=result;if(result.stats){statsRead++;acceptStats(result.stats);}
   applyEarnedStreak(uid,result.reward);
   if(activeTab==='home'&&homeMode==='liveQuiz')renderLiveQuiz();
   void refreshLiveStats();
  }
  catch(error){button.disabled=false;choices.forEach(choice=>choice.disabled=!!quizServiceConfig.competition);const feedback=$('#officialFeedback');if(liveSession&&liveUid===uid&&feedback)feedback.textContent='Submission failed. Your answers are still on this screen. '+(error?.message||'Try again.');}
 });
}
function renderHome(){
 if(homeMode==='main'){renderMain();return;}
 if(homeMode==='practice'){renderPractice();return;}
 const record=attempt(),done=record?.answers.length===10;
 $('#demoContent').innerHTML=`<section class="student-home">
  <div class="student-home-title"><span class="eyebrow">RC LEARN · YOUR DASHBOARD</span><h2>Ready to keep learning?</h2><p>${escapeText(currentStage)} · Afternoon batch</p></div>
  <div class="student-hero"><div><small>WHAT I AM LEARNING NOW</small><strong>${escapeText(currentStage)}</strong><p>Review today’s lesson, then take the weekly quiz.</p></div><span class="learning-motif" aria-hidden="true"><i class="laptop-screen"></i><i class="laptop-base"></i><i class="book book-one"></i><i class="book book-two"></i></span></div>
  <div class="student-quick-grid"><div><small>VISIT STREAK · DEMO</small><b>7 days</b></div><div><small>CURRENT BADGE · DEMO</small><b>Weekly learner</b></div><div><small>FEE DUE · DEMO</small><b>₹${sample.feeDue}</b></div><div><small>ATTENDANCE · DEMO</small><b>${Math.round(sample.present/sample.classes*100)}%</b></div></div>
  <article class="student-quiz-entry demo-panel"><div class="student-quiz-icon" aria-hidden="true">✦</div><div><small>WEEKLY QUIZ · DAY ${dayOfWeek} OF 7</small><h3>${escapeText(currentStage)} · Weekly Quiz</h3><p>10 scored questions. ${done?'Today’s attempt is complete.':'One attempt today.'} Six earlier skills and four current skills.</p></div><button class="gold-button" type="button" id="mainQuizButton">${done?'View result':record?'Continue quiz':'Participate in quiz'} <span aria-hidden="true">→</span></button></article>
  <article class="student-practice demo-panel"><div><small>EXTRA PRACTICE</small><h3>Questions for learning</h3><p>Practice does not affect your score or rank.</p></div><button type="button" id="practiceButton">Open practice →</button></article>
  <div class="student-home-pair"><article class="student-rank"><div><small>OVERALL LEADERBOARD · DEMO</small><strong>${sample.rank}</strong><p>Your sample rank · official results follow review.</p></div><span aria-hidden="true">♛</span></article><article class="student-latest"><small>LATEST TUITION UPDATE · SAMPLE</small><strong>Class practice</strong><p>Review ${escapeText(currentStage)} before the next session.</p><button type="button" id="openLatest">See updates →</button></article></div>
  <article class="student-today demo-panel"><small>TODAY’S CLASS · SAMPLE</small><h3>Continue your current topic</h3><p>The actual teacher note and class image will appear after admin uploads are connected.</p></article>
  <p class="demo-disclosure">Preview account: fee, attendance, streak, rank, badge and updates are sample values.</p>
 </section>`;
 $('#mainQuizButton').addEventListener('click',()=>{ensureAttempt();homeMode='main';renderMain();history.pushState({portal:'home'},'','#student-quiz');window.scrollTo({top:0,behavior:'smooth'});});
 $('#practiceButton').addEventListener('click',()=>{practiceIndex=0;homeMode='practice';renderPractice();history.pushState({portal:'home'},'','#student-practice');window.scrollTo({top:0,behavior:'smooth'});});
 $('#openLatest').addEventListener('click',()=>navigate('updates'));
}
function renderAccount(){
 const rows=items=>items.map(([label,value])=>`<div class="account-row"><span>${escapeText(label)}</span><b>${escapeText(value)}</b></div>`).join('');
 $('#demoContent').innerHTML=`<section class="student-section"><div class="student-section-title"><span class="eyebrow">MY ACCOUNT · DEMO</span><h2>Your records</h2><p>Personal details, payments, attendance and settings.</p></div>
 <div class="student-account-grid"><article class="student-metric fee"><small>PENDING TUITION · ${sample.feeMonth.toUpperCase()}</small><strong>₹${sample.feeDue}</strong><span>Sample balance</span></article><article class="student-metric attendance"><small>CLASS ATTENDANCE</small><strong>${sample.present} / ${sample.classes}</strong><span>${Math.round(sample.present/sample.classes*100)}% present · sample</span></article></div>
 <details class="account-section" open><summary>Personal details <span>⌄</span></summary><div class="account-section-body">${rows([['Admission number',sample.admission],['Date of birth','Not provided in demo'],['Parent or guardian','Not provided in demo'],['Contact','Not provided in demo'],['Course','Computer skills'],['Batch','Afternoon · sample'],['Joining date','Not provided in demo'],['Course validity','Not provided in demo'],['Account status','Preview account']])}</div></details>
 <details class="account-section"><summary>Fees & payment history <span>⌄</span></summary><div class="account-section-body">${rows([['Admission fee','₹100 · sample'],['Monthly tuition','₹999 · sample'],['Paid this month','₹500 · sample'],['Pending amount',`₹${sample.feeDue} · sample`],['Overdue amount','₹0 · sample']])}<div class="account-empty"><b>No real receipts connected</b><p>Receipt numbers, dates and payment history will come from the existing admin fee register after secure account linking.</p></div></div></details>
 <details class="account-section"><summary>Attendance & timetable <span>⌄</span></summary><div class="account-section-body">${rows([['Attendance',`${sample.present} of ${sample.classes} classes · sample`],['Batch timing','Not published'],['Timetable','Not published']])}<div class="account-empty"><b>Waiting for a published timetable</b><p>Class times and attendance records will be shown here when linked to this student.</p></div></div></details>
 <details class="account-section"><summary>Messages & groups <span>⌄</span></summary><div class="account-section-body"><div class="account-empty"><b>Teacher messaging is not connected yet</b><p>A verified teacher contact and your batch’s WhatsApp group link will appear here once the centre adds them.</p></div>${rows([['Teacher message','Not available in preview'],['Boys / girls group','Not assigned']])}</div></details>
 <details class="account-section"><summary>Settings & security <span>⌄</span></summary><div class="account-section-body"><div class="account-row"><span>Notification updates</span><b>${state.followed?'Following · demo':'Not followed'}</b></div><label class="setting-switch"><span>Reduce animations</span><input type="checkbox" id="reduceMotion" ${state.reduceMotion?'checked':''}></label><button class="account-action" type="button" id="changeSubject">Change current subject</button><button class="account-action logout" type="button" id="demoLogout">Sign out</button></div></details>
 <p class="demo-disclosure">Private details here are placeholders or clearly marked samples. The live admin ledger is not readable from this demo account.</p></section>`;
 $('#reduceMotion').addEventListener('change',event=>{state.reduceMotion=event.target.checked;document.body.classList.toggle('reduce-motion',state.reduceMotion);saveState();});
 $('#changeSubject').addEventListener('click',()=>{if(attempt()?.answers.length){alert('Finish today’s scored quiz before changing the learning subject in this demo.');return;}interior.hidden=true;onboarding.hidden=false;chooseStage();window.scrollTo(0,0);});
 $('#demoLogout').addEventListener('click',logout);
}
function renderUpdates(){
 const saved=Array.isArray(state.savedUpdates)?state.savedUpdates:[],read=Array.isArray(state.readUpdates)?state.readUpdates:[];
 const visible=sampleUpdates.filter(item=>updateFilter==='All'||updateFilter==='Saved'&&saved.includes(item.id)||item.category===updateFilter);
 $('#demoContent').innerHTML=`<section class="student-section"><div class="student-section-title"><span class="eyebrow">CENTRE UPDATES · DEMO</span><h2>Notes & announcements</h2><p>Filter notices, open details and save what matters.</p></div>
 <div class="update-filters" role="group" aria-label="Filter centre updates">${updateFilters.map(filter=>`<button type="button" data-update-filter="${escapeText(filter)}" aria-pressed="${filter===updateFilter}">${escapeText(filter)}</button>`).join('')}</div>
 <div class="student-update-feed">${visible.map(item=>`<article class="student-feed-card ${read.includes(item.id)?'is-read':'is-unread'}"><div class="feed-meta"><span>${escapeText(item.category)} · SAMPLE</span><span>${escapeText(item.date)}</span></div>${item.image?`<button class="feed-image" type="button" data-view-image="${escapeText(item.id)}" aria-label="View image for ${escapeText(item.title)}"><img src="${escapeText(item.image)}" alt="${escapeText(item.title)} update image"></button>`:''}<div class="feed-body"><h3>${escapeText(item.title)}</h3><p>${escapeText(item.details)}</p><small>From ${escapeText(item.author)}</small></div><div class="feed-actions"><button type="button" data-open-update="${escapeText(item.id)}">Read details →</button><button type="button" data-save-update="${escapeText(item.id)}" aria-pressed="${saved.includes(item.id)}">${saved.includes(item.id)?'Saved ✓':'Save'}</button></div></article>`).join('')||'<div class="account-empty"><b>No updates in this category</b><p>Choose another filter or wait for the centre to publish a new item.</p></div>'}</div>
 <p class="demo-disclosure">These are sample updates and images. Teacher uploads and private messages are not connected yet.</p></section>`;
 $('#demoContent').querySelectorAll('[data-update-filter]').forEach(button=>button.addEventListener('click',()=>{updateFilter=button.dataset.updateFilter;renderUpdates();}));
 $('#demoContent').querySelectorAll('[data-save-update]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.saveUpdate;state.savedUpdates=saved.includes(id)?saved.filter(value=>value!==id):[...saved,id];saveState();renderUpdates();}));
 $('#demoContent').querySelectorAll('[data-open-update]').forEach(button=>button.addEventListener('click',()=>{const item=sampleUpdates.find(value=>value.id===button.dataset.openUpdate);if(!item)return;state.readUpdates=[...new Set([...read,item.id])];saveState();refreshBell();$('#studentUpdateDetails').innerHTML=`<small>${escapeText(item.category)} · ${escapeText(item.date)} · ${escapeText(item.author)}</small><h2>${escapeText(item.title)}</h2>${item.image?`<img src="${escapeText(item.image)}" alt="${escapeText(item.title)}">`:''}<p>${linkedUpdateText(item.details)}</p>${updateResource(item)}`;$('#studentUpdateDialog').showModal();renderUpdates();}));
 $('#demoContent').querySelectorAll('[data-view-image]').forEach(button=>button.addEventListener('click',()=>{const item=sampleUpdates.find(value=>value.id===button.dataset.viewImage);if(!item?.image)return;const image=$('#studentImageDialog img');image.src=item.image;image.alt=item.title;$('#studentImageDialog').showModal();}));
}
$('#closeStudentImage').addEventListener('click',()=>$('#studentImageDialog').close());
$('#closeStudentUpdate').addEventListener('click',()=>$('#studentUpdateDialog').close());
function renderJourney(){
 const sequence=learningGroups.flatMap(group=>group.programs),index=sequence.indexOf(currentStage),completed=Math.max(0,index),percent=Math.round(completed/sequence.length*100);
 $('#demoContent').innerHTML=`<section class="student-section"><div class="student-section-title"><span class="eyebrow">YOUR LEARNING JOURNEY · DEMO</span><h2>One skill at a time</h2><p>Current program · ${escapeText(currentStage)}</p></div>
 <article class="journey-overview"><div><small>PROGRAM COMPLETION · SAMPLE PATH</small><strong>${percent}%</strong><p>${completed} earlier programs · ${sequence.length} in this learning map</p></div><div class="journey-progress"><span style="width:${percent}%"></span></div></article>
 <div class="journey-topic-grid"><article class="demo-panel"><small>COMPLETED TOPICS</small><h3>${completed} earlier programs</h3><p>Individual skills await teacher assessment.</p></article><article class="demo-panel"><small>CURRENT TOPIC</small><h3>${escapeText(currentStage)}</h3><p>Your teacher can publish the exact lesson here.</p></article><article class="demo-panel"><small>NEXT RECOMMENDED</small><h3>${escapeText(sequence[index+1]||'Keep practising')}</h3><p>Continue when your teacher marks this program ready.</p></article></div>
 <article class="demo-panel journey-class"><small>DAILY CLASS LEARNING</small><h3>No class note published yet</h3><p>Your teacher’s notes and class image will appear here when uploads are connected.</p></article>
 <div class="journey-timeline">${learningGroups.map(group=>`<section><h3>${escapeText(group.name)}</h3>${group.programs.map(program=>{const position=sequence.indexOf(program),status=position<index?'done':position===index?'now':'later';return `<div class="journey-step ${status}"><span>${status==='done'?'✓':String(position+1).padStart(2,'0')}</span><div><b>${escapeText(program)}</b><small>${status==='done'?'Earlier learning':status==='now'?'Learning now':'Upcoming'}</small></div></div>`;}).join('')}</section>`).join('')}</div>
 <article class="demo-panel journey-badges"><small>BADGES & ACHIEVEMENTS</small><h3>Weekly learner · demo</h3><p>Real achievements will follow published quiz and class results.</p></article>
 <p class="demo-disclosure">Earlier programs are inferred from the selected program for this preview. Admin progress remains the source of truth when secure linking is built.</p></section>`;
}
function resultScore(record){return record.answers.reduce((sum,answer,index)=>sum+(answer===mainQuestions[index].answer?1:0),0);}
function renderMain(){
 const record=ensureAttempt(),index=record.answers.length;
 if(index>=10){$('#demoContent').innerHTML=`<section class="student-section"><button class="student-back" type="button" id="backHome">← Home</button><div class="quiz-finish demo-panel"><span class="eyebrow">TODAY’S SCORED QUIZ · COMPLETE</span><h2>${resultScore(record)} / 10 correct</h2><p>Your scored attempt is saved in this browser for today. The weekly league is published after results are reviewed.</p><div class="quiz-result-split"><span>Previous subjects <b>6 questions</b></span><span>Current subject <b>4 questions</b></span></div><p>Want more practice? It is separate and never changes this result.</p><button class="gold-button" type="button" id="goPractice">Open practice →</button></div></section>`;$('#backHome').addEventListener('click',backHome);$('#goPractice').addEventListener('click',()=>{practiceIndex=0;homeMode='practice';renderPractice();});return;}
 renderQuestion(mainQuestions[index],index,'main');
}
function renderPractice(){if(!practiceBank.length){$('#demoContent').innerHTML='<div class="demo-panel"><h2>No extra practice questions are available today.</h2></div>';return;}if(practiceIndex>=practiceBank.length){$('#demoContent').innerHTML='<section class="student-section"><button class="student-back" type="button" id="backHome">← Home</button><div class="quiz-finish demo-panel"><span class="eyebrow">PRACTICE FINISHED</span><h2>Well done.</h2><p>Practice answers never count towards your weekly rank. Return tomorrow for another daily challenge.</p></div></section>';$('#backHome').addEventListener('click',backHome);return;}renderQuestion(practiceBank[practiceIndex],practiceIndex,'practice');}
function backHome(){$('#demoContent').style.minHeight='';navigate('home');}
// Keep question changes in place: no animated trip back to the page header.
function advanceQuizInPlace(render){
 const content=$('#demoContent'),x=window.scrollX,y=window.scrollY;
 content.style.minHeight=Math.max(content.getBoundingClientRect().height,parseFloat(content.style.minHeight)||0)+'px';
 render();
 window.scrollTo({left:x,top:y,behavior:'instant'});
 const heading=content.querySelector('.quiz-card h2');
 if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
}
function renderQuestion(item,index,mode){
 const isMain=mode==='main';if(isMain)mainAnswered=false;else practiceAnswered=false;
 $('#demoContent').innerHTML=`<section class="student-section"><button class="student-back" type="button" id="backHome">← Home</button><div class="quiz-card demo-panel" aria-label="${isMain?'Scored daily quiz':'Unscored practice'} question"><div class="quiz-meta"><span>${isMain?`SCORED · DAY ${dayOfWeek} OF 7`:'PRACTICE · NO POINTS'}</span><strong>${index+1} / ${isMain?10:practiceBank.length}</strong></div><div class="quiz-track"><span style="width:${index*(100/(isMain?10:practiceBank.length))}%"></span></div><p class="quiz-topic">${isMain?(index<6?'PREVIOUSLY LEARNED':'LEARNING NOW'):'EXTRA PRACTICE'} · ${escapeText(item.stage)}</p><h2>${escapeText(item.question)}</h2><div class="quiz-options">${item.options.map((option,optionIndex)=>`<button type="button" data-option="${optionIndex}"><span>${'ABCD'[optionIndex]}</span><b>${escapeText(option)}</b><i aria-hidden="true"></i></button>`).join('')}</div><p class="quiz-feedback" id="quizFeedback" role="status">Choose one answer.</p><button class="quiz-next" type="button" id="quizNext" hidden>${isMain&&index===9?'See result':!isMain&&index===practiceBank.length-1?'Finish practice':'Next question'} →</button></div></section>`;
 $('#backHome').addEventListener('click',backHome);
 $('#demoContent').querySelectorAll('[data-option]').forEach(button=>button.addEventListener('click',()=>{
  if(isMain?mainAnswered:practiceAnswered)return;
  if(isMain){mainAnswered=true;const record=ensureAttempt();if(record.answers.length!==index)return;record.answers.push(Number(button.dataset.option));saveState();}else practiceAnswered=true;
  const selected=Number(button.dataset.option),correct=item.answer;
  $('#demoContent').querySelectorAll('[data-option]').forEach(option=>{option.disabled=true;const optionIndex=Number(option.dataset.option);if(optionIndex===correct){option.classList.add('correct');option.querySelector('i').textContent='✓';}else if(optionIndex===selected){option.classList.add('incorrect');option.querySelector('i').textContent='×';}});
  $('#quizFeedback').textContent=selected===correct?'Correct answer.':`Correct answer: ${item.options[correct]}.`;
  $('#quizNext').hidden=false;
 }));
 $('#quizNext').addEventListener('click',()=>{advanceQuizInPlace(()=>{if(isMain)renderMain();else{practiceIndex++;renderPractice();}});});
}
document.querySelectorAll('[data-demo-tab]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.demoTab)));
document.body.classList.toggle('reduce-motion',Boolean(state.reduceMotion));

// Only an explicitly published public leaderboard replaces the sample results.
let leaguePeriod='weekly',leaderboardRequest=0,boardChoice=null,lastPublication;
function renderLeaderboardPodium(students){
 const podiums=document.querySelectorAll('.podium');
 for(const [index,position] of [1,0,2].entries()){
  const podium=podiums[index],row=students[position];
  if(!podium)continue;
  podium.classList.toggle('has-winner',Boolean(row));
  if(row&&!podium.querySelector('.rc-closed-top-three-lustre')){
   podium.insertAdjacentHTML('afterbegin','<span class="rc-closed-top-three-lustre" aria-hidden="true"></span>');
  }
  const name=podium.querySelector('small');
  name.textContent=row?.name||'—';
  name.classList.toggle('rc-grand-owner',Boolean(grandMasterRow(row)));
  podium.querySelector('.rc-podium-achievement')?.remove();
  const chip=achievementChip(row?.badge)+(row?rewardNameTags(row,{showStreak:false}):'');
  if(chip)name.insertAdjacentHTML('afterend',`<div class="rc-podium-achievement">${chip}</div>`);
  podium.querySelector('b').textContent=row?.display||'—';
  podium.querySelector('.avatar').innerHTML=row?silhouette:'✦';
 }
}
const renderPublicRank=(row,rank)=>  `<li><span>${rank}</span><b class="rc-achievement-person"><span${grandMasterRow(row)?' class="rc-grand-owner"':''}>${escapeText(row.name)}</span>${achievementChip(row.badge)}${rewardNameTags(row,{showStreak:false})}</b><strong>${escapeText(row.display)}</strong></li>`;
function renderPublicRanks(board,students) {
 const firstList=board.querySelector('.leaderboard-list .demo-ranks');
 const more=board.querySelector('.rc-more-ranks');
 const extra=students.slice(10);
 firstList.innerHTML=students.slice(3,10).map((row,index)=>renderPublicRank(row,index+4)).join('');
 const mode=board.dataset.boardMode || '';
 if (more.dataset.mode!==mode || !extra.length) more.open=false;
 more.dataset.mode=mode;
 more.hidden=extra.length===0;
 more.querySelector('summary').textContent='Show more ranks ('+extra.length+')';
 more.querySelector('.rc-extra-ranks').innerHTML=extra.map((row,index)=>renderPublicRank(row,index+11)).join('');
}
let closedTopThreeTimer;
async function refreshLeaderboard(){
 const request=++leaderboardRequest;
 try{
  let students=[],publication=null;
  if(quizServiceConfig.enabled){const official=await publicLeaderboard(leaguePeriod);if(request!==leaderboardRequest)return;publication=official;if(quizServiceConfig.competition){
   if(lastPublication!==undefined&&lastPublication!==(official.publishedAt||null))boardChoice=null;
   lastPublication=official.publishedAt||null;
   const mode=official.live?(boardChoice||official.featured||'live'):'results';
   const live=mode==='live',view=live?official.live:official;
   const section=$('.league-section');section.dataset.boardMode=mode;
   const availability=official.availability;
   const notice=section.querySelector('.quiz-availability');
   notice.hidden=availability?availability.accepting:Boolean(official.live);
   if(!notice.hidden)notice.textContent=quizClosedNotice(availability);
   const replay=section.querySelector('.quiz-award-replay');
   const hasPodium=official.published && official.students?.some(row=>[1,2,3].includes(row.rank));
   const showClosedTopThree=Boolean(hasPodium&&!official.live&&!availability?.accepting&&!availability?.awaitingResults);
   section.dataset.closedTopThree=String(showClosedTopThree);
   clearTimeout(closedTopThreeTimer);
   const opensIn=Date.parse(availability?.nextOpensAt)-Date.now();
   if(showClosedTopThree&&opensIn>0&&opensIn<2147483000){
    closedTopThreeTimer=setTimeout(()=>{
     section.dataset.closedTopThree='false';
     refreshVisible();
    },opensIn+50);
   }
   replay.hidden=!hasPodium||live;
   const quickView=options=>showQuizCelebration(official,{...options,onContinue:()=>{
    const heading=section.querySelector('h2');
    heading.tabIndex=-1;heading.focus({preventScroll:true});section.scrollIntoView({block:'start'});
   }});
   replay.onclick=hasPodium?()=>quickView({replay:true}):null;
   if(hasPodium&&!live&&!liveSession&&!publicPage.hidden&&form.hidden&&!loginBusy)quickView();
   section.querySelector('.podium-title').textContent=live?'LIVE TOP 10':official.published?'THE WEEKLY HONOURS':'THE HONOURS PODIUM';
   section.querySelector('.podium.first strong').textContent=!live&&official.published?'WEEKLY CHAMPION':'FIRST PLACE';
   section.querySelector('h2').textContent=live?'Live leaderboard':'Weekly results';
   section.querySelector('.eyebrow').textContent=live?'WEEKLY COMPETITION':'OFFICIAL STANDINGS';
   section.querySelector('.live-tag').textContent=live?(view?'Live':'Closed'):(official.published?'Final':'Upcoming');
   const buttons=section.querySelectorAll('[data-league-period]');
   buttons.forEach((b,i)=>{const active=live===(i===0);b.textContent=i===0?'Live standings':'Official results';b.disabled=i===0&&!official.live;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
   $('.league-footnote').textContent=live?(view?'Week of '+view.week+' · Updates every minute':'No competition is open right now.'):official.published?'Week of '+official.week+' · Published '+new Date(official.publishedAt).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}):'Results appear here when your centre publishes.';
   publication=view;students=[...(view?.students||[]),...(view?.extraStudents||[])].map(r=>({...r,display:r.score+' pts'}));
  }else if(official?.published)students=official.students.filter(row=>row&&typeof row.name==='string'&&Number.isFinite(Number(row.score))&&Number(row.score)>=0).slice(0,10).map(row=>({name:row.name,display:quizServiceConfig.competition||leaguePeriod==='overall'?`${Number(row.score)} pts`:`${(row.quizDays?Number(row.score)/(Number(row.quizDays)*10)*100:0).toFixed(1)}%`}));}

  const board=$('.league-section');
  if(!students.length){
   if(!board.hidden){
    renderLeaderboardPodium([]);
    renderPublicRanks(board,[]);
    if(!quizServiceConfig.competition)$('.league-footnote').textContent='No results published yet.';
   }
   return;
  }
  board.hidden=false;
  renderLeaderboardPodium(students);
  renderPublicRanks(board,students);
  if(quizServiceConfig.competition)return;
  $('.league-section .eyebrow').textContent=leaguePeriod==='weekly'?'WEEKLY RESULTS':'OVERALL POINTS';$('.league-section .live-tag').textContent='Reviewed standings';$('.league-footnote').textContent=publication?.week?'Week of '+publication.week+' · Published '+new Date(publication.publishedAt).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}):'Standings refresh automatically every minute while this page is open.';
 }catch{if(quizServiceConfig.competition) $('.league-footnote').textContent='Could not refresh the published standings. Retrying automatically.';}
}
document.querySelectorAll('[data-league-period]').forEach(button=>button.addEventListener('click',()=>{leaguePeriod=button.dataset.leaguePeriod;if(quizServiceConfig.competition)boardChoice=leaguePeriod==='weekly'?'live':'results';document.querySelectorAll('[data-league-period]').forEach(item=>{const active=item===button;item.classList.toggle('active',active);item.setAttribute('aria-pressed',String(active));});void refreshLeaderboard();}));
if(quizServiceConfig.competition){const tabs=document.querySelectorAll('[data-league-period]');tabs[0].textContent='Live standings';tabs[1].textContent='Official results';}
function refreshVisible(){if(document.hidden)return;if(liveSession)void refreshLiveStats();else void refreshLeaderboard();}
refreshVisible();setInterval(refreshVisible,60_000);document.addEventListener('visibilitychange',refreshVisible);window.addEventListener('pageshow',refreshVisible);

// Website announcements and private student notices have separate sources.
function renderPublicCentreUpdates(){
 const rows=pinnedUpdates(activeNotices([...websiteUpdates,...staticPublicNotices])).slice(0,10);
 if(!rows.length){
  $('#publicCentreUpdates').innerHTML='<article class="update-card"><div><small>CENTRE NOTICES</small><h3>No public updates yet</h3><p>Published centre notices will appear here. Sign in for your private class updates.</p></div></article>';
  return;
 }
 $('#publicCentreUpdates').innerHTML=rows.map(row=>{
  const details=String(row.details||'');
  const preview=details.replace(/\s+/g,' ').trim();
  const long=preview.length>150||details.length>190;
  return `<article class="update-card public-update-compact"><div>
   <small>${escapeText(row.category||'CENTRE NOTICE')}</small><h3>${row.pinned?'Pinned · ':''}${escapeText(row.title)}</h3>
   ${long?`<p class="public-update-preview">${escapeText(preview.slice(0,150))}${preview.length>150?'…':''}</p>
   <details><summary>Read full update</summary><p>${linkedUpdateText(details)}</p></details>`:`<p>${linkedUpdateText(details)}</p>`}
  </div></article>`;
 }).join('');
}
function refreshWebsiteUpdates(){
 if(document.hidden)return;
 if(refreshWebsiteTask)return refreshWebsiteTask;
 refreshWebsiteTask=(async()=>{
  try{
   const response=await fetch(updatesConfig.endpoint+'/public/updates',{cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!response.ok)return;
   const data=await response.json();
   if(!Array.isArray(data.updates))return;
   const next=data.updates.filter(row=>typeof row.id==='string'&&/^[A-Za-z0-9-]{16,80}$/.test(row.id)&&
     typeof row.title==='string'&&typeof row.details==='string'&&typeof row.path==='string'&&/^\/(?!\/)/.test(row.path))
     .slice(0,20).flatMap(row=>{
      const link=new URL(row.path,location.origin);
      return link.origin===location.origin?[{id:'website-'+row.id,category:'Announcements',title:row.title,
        details:row.details,author:'Website update',createdAt:row.createdAt,link:link.href,website:true}]:[];
     });
   if(JSON.stringify(websiteUpdates)===JSON.stringify(next))return;
   websiteUpdates=next;
   scheduleNoticeExpiry();
   renderPublicCentreUpdates();
   if(liveSession){
    rebuildLiveUpdates();refreshLiveBell();
    if((activeTab==='updates'||activeTab==='home')&&homeMode!=='liveQuiz')quietPanel(activeTab);
   }
  }catch{}finally{refreshWebsiteTask=null;}
 })();
 return refreshWebsiteTask;
}
void (async()=>{
 try{
  const response=await fetch('student-centre-updates.json',{cache:'no-store'});
  if(!response.ok)return;
  const data=await response.json();
  if(data.published!==true||!Array.isArray(data.updates))return;
  staticPublicNotices=data.updates.filter(row=>typeof row.title==='string'&&typeof row.details==='string').slice(0,10);
  scheduleNoticeExpiry();
  renderPublicCentreUpdates();
 }catch{}
})();
void refreshWebsiteUpdates();
setInterval(refreshWebsiteUpdates,60_000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshNoticeExpiry();void refreshWebsiteUpdates();}});
window.addEventListener('pageshow',refreshNoticeExpiry);
window.addEventListener('rc:website-update',refreshWebsiteUpdates);

setInterval(renderHomeQuizClock,1000);
// Short-lived presence is only sent while the student is visibly in an unfinished quiz.
let presenceBusy=false;
setInterval(async()=>{
 if(presenceBusy||interior.hidden||document.hidden||!liveSession||homeMode!=='liveQuiz'||liveQuiz?.completed||!liveQuiz?.day||!quizServiceConfig.competition)return;
 presenceBusy=true;
 try{const auth=await import('./student-portal-auth.js?v=20261127-portal-9');const status=await quizRequest('/competition/presence',{method:'POST',body:{day:liveQuiz.day},token:await auth.studentIdToken(liveUid)});if(!status.accepting){const feedback=$('#officialFeedback');if(feedback)feedback.textContent='This round has closed. Return Home for quiz availability.';}}
 catch{}finally{presenceBusy=false;}
},30000);
window.addEventListener('online',()=>{if(liveSession)void refreshLiveStats();});
window.addEventListener('offline',()=>{const feedback=$('#officialFeedback');if(feedback)feedback.textContent='Connection lost. Saved answers are safe. Reconnect, then retry your last selection.';});

window.addEventListener('focus',()=>{if(liveSession)liveSetup();});
if(pendingQuizInvite||pendingFastInvite)loginEntry.click();

async function connectStudentPush({subscribe=false}={}){
 const uid=liveUid, sessionKey=liveSessionKey;
 if(!liveSession||!notificationAllowed())return null;
 const notifications=await import('./website-updates.js?v=20261204-exams-production-v1');
 if(subscribe&&!notifications.currentNotificationToken())await notifications.ensureBrowserFollowing();
 const token=notifications.currentNotificationToken();
 if(!token)return null;
 await notifications.startStudentNotificationListener();
 const auth=await import('./student-portal-auth.js?v=20261127-portal-9');
 if(liveSession&&liveUid===uid&&liveSessionKey===sessionKey)await auth.studentPush('register',token);
 return token;
}
