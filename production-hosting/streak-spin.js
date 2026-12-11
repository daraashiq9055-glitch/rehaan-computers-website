export async function showStreakSpin(host,points){
  const rewards=[2,5,7,10,15];
  const wedge=360/rewards.length;
  const index=rewards.indexOf(points);
  if(index<0)throw Error('The spin result could not be displayed.');
  host.innerHTML=`<div class="rc-spin-stage">
    <div class="rc-spin-dial" aria-hidden="true"><div class="rc-spin-face">
      ${rewards.map((value,i)=>`<span style="--turn:${i*wedge}deg"><b>+${value}</b></span>`).join('')}
    </div><i class="rc-spin-pointer"></i><i class="rc-spin-hub">✦</i></div>
    <p data-spin-result>Revealing your reward…</p></div>`;
  const face=host.querySelector('.rc-spin-face');
  const angle=1080-index*wedge;
  face.style.transform='rotate('+angle+'deg)';
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('reduce-motion')&&face.animate) {
    await face.animate([{transform:'rotate(-18deg)'},{transform:'rotate('+angle+'deg)'}],
      {duration:1450,easing:'cubic-bezier(.18,.75,.14,1)'}).finished.catch(()=>{});
  }
  const result=host.querySelector('[data-spin-result]');
  if(result)result.textContent='+'+points+' achievement points';
}
