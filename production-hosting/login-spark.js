// A small tactile welcome accent, unrelated to points or achievements.
export function installLoginSpark(host){
 if(!host||host.querySelector('.login-spark'))return;
 const button=document.createElement('button');button.type='button';button.className='login-spark';button.setAttribute('aria-label','Light up your learning space');
 button.innerHTML='<svg class="spark-constellation" viewBox="0 0 600 55" preserveAspectRatio="none" aria-hidden="true"><path d="M15 38L64 13L110 35L160 10M440 40L490 14L538 36L585 10"/><g><circle cx="15" cy="38" r="1.5"/><circle cx="64" cy="13" r="2"/><circle cx="110" cy="35" r="1.5"/><circle cx="160" cy="10" r="1"/><circle cx="440" cy="40" r="1"/><circle cx="490" cy="14" r="1.5"/><circle cx="538" cy="36" r="2"/><circle cx="585" cy="10" r="1.5"/></g></svg><span class="spark-lines" aria-hidden="true"><i></i><i></i><i></i><b>✧</b></span><span class="spark-copy"><b>One spark. Endless possibilities.</b><small>Touch to trace your constellation</small></span><span class="spark-orbit" aria-hidden="true"></span>';
 button.onpointermove=e=>{const rect=button.getBoundingClientRect();button.style.setProperty('--spark-x',((e.clientX-rect.left)/rect.width*100)+'%');};button.onpointerleave=()=>button.style.removeProperty('--spark-x');
 let timer;button.onclick=()=>{clearTimeout(timer);button.classList.remove('is-lit');requestAnimationFrame(()=>{button.classList.add('is-lit');button.querySelector('.spark-copy b').textContent='Your next discovery starts here.';});timer=setTimeout(()=>{button.classList.remove('is-lit');button.querySelector('.spark-copy b').textContent='One spark. Endless possibilities.';},3200);};host.prepend(button);
}
installLoginSpark(document.querySelector('#login'));

const signature=document.querySelector('button.portal-credit');
if(signature){let finish;signature.addEventListener('click',()=>{clearTimeout(finish);signature.classList.remove('is-revealed');requestAnimationFrame(()=>signature.classList.add('is-revealed'));finish=setTimeout(()=>signature.classList.remove('is-revealed'),4200);});}
