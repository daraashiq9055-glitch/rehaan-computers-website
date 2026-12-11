const localHost=host=>['localhost','127.0.0.1','[::1]'].includes(host)||host.endsWith('.localhost');
export function defaultStudentPortal(adminPage){
 const url=new URL(adminPage);
 return url.protocol==='https:'&&!localHost(url.hostname)?new URL('./student.html',url).href:'';
}
export function createQuizInvite(value){
 let url;
 try{url=new URL(String(value??'').trim());}catch{throw Error('Enter the hosted HTTPS student portal URL first. A local preview cannot be opened from another phone.');}
 if(url.protocol!=='https:'||url.username||url.password||localHost(url.hostname)){
  throw Error('Use the hosted HTTPS student portal URL.');
 }
 url.searchParams.set('join','quiz');url.hash='';
 return url.href;
}
export const hasQuizInvite=url=>new URL(url).searchParams.get('join')==='quiz';
export function removeQuizInvite(value){
 const url=new URL(value);
 if(url.searchParams.get('join')==='quiz')url.searchParams.delete('join');
 return url.href;
}
