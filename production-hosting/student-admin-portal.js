import {reviewServiceConfig} from './student-review-service.js';
import {syncLearningPath} from './student-learning-path.js';

export function watchPortalStudents({db,sdk,students,isCurrent,onChange,onInitialView}){
 let stopped=false;const stops=[],rows=new Map();
 const emit=()=>{if(!stopped&&isCurrent())onChange([...rows.values()]);};
 for(const student of students){
  const uid=student.data.studentPortalAccount?.uid;if(!uid)continue;
  rows.set(student.id,{id:student.id,uid,program:student.data.learningProgress?.byCourse?.[encodeURIComponent(student.data.coursePreference||student.data.course||'')]?.currentProgram||'',view:null,viewLoaded:false,error:''});
  const set=patch=>{if(stopped||!isCurrent())return;rows.set(student.id,{...rows.get(student.id),...patch});emit();};
  const fail=()=>set({error:'Could not load portal data. Refresh to retry.'});
  let confirmed=false;
  stops.push(sdk.onSnapshot(sdk.doc(db,'studentPortalViews',uid),{includeMetadataChanges:true},snap=>{
   if(stopped||!isCurrent())return;
   const view=snap.exists()?snap.data():null;
   const published=rows.get(student.id);
   if(!published.viewLoaded||!snap.metadata.fromCache)set({view,viewLoaded:true});
   if(!confirmed&&!snap.metadata.fromCache){
    confirmed=true;
    onInitialView?.(student.id,view);
   }
  },fail));
  stops.push(sdk.onSnapshot(sdk.doc(db,'studentPortalViews',uid,'learning','current'),snap=>{
   if(stopped||!isCurrent())return;
   const selected=snap.exists()?snap.data():null;
   set({program:selected?.program||''});
   if(!selected||reviewServiceConfig.enabled)return;
   const data=student.data,key=encodeURIComponent(data.coursePreference||data.course||''),current=data.learningProgress?.byCourse?.[key];
   const version=selected.updatedAt?.toMillis?.()||0;
   if(current?.confirmationVersion===1&&current.selectionAt===version&&current.currentProgram===selected.program)return;
   void syncLearningPath({db,sdk,applicationId:student.id,uid,assertAdmin:()=>{if(stopped||!isCurrent())throw Error('Admin session changed.');}}).then(learningProgress=>{if(learningProgress)set({learningProgress});}).catch(()=>set({error:'Learning projection could not sync. Refresh to retry.'}));
  },fail));
 }
 emit();return ()=>{stopped=true;stops.forEach(stop=>stop());rows.clear();};
}
