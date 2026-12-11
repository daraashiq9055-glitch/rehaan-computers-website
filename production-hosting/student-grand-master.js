const grandMaster = 'Grand Master';
export const grandMasterThreshold = 2000;

export function ownsGrandMaster(stats) {
 const points = stats?.points;
 return typeof points === 'number' && Number.isFinite(points) && points >= grandMasterThreshold;
}

export function grandMasterRow(row, stats) {
 return row?.badge === grandMaster || (row?.mine === true && ownsGrandMaster(stats));
}

export const grandMasterEmblem = '<span class="rc-grand-emblem" aria-hidden="true"></span>';
let artworkRequest;

async function loadArtwork() {
 const response = await fetch(new URL('./student-grand-master/reveal.html', import.meta.url));
 if (!response.ok) throw Error('Grand Master artwork could not be loaded.');
 const template = document.createElement('template');
 template.innerHTML = await response.text();
 const artwork = template.content.querySelector('.badge-spin');
 if (!artwork) throw Error('Grand Master artwork is missing.');
 CSS.registerProperty?.({name: '--rc-gm-azimuth', syntax: '<angle>', inherits: true, initialValue: '0deg'});
 CSS.registerProperty?.({name: '--rc-gm-border-angle', syntax: '<angle>', inherits: false, initialValue: '-70deg'});
 CSS.registerProperty?.({name: '--rc-gm-aperture', syntax: '<percentage>', inherits: false, initialValue: '0%'});
 CSS.registerProperty?.({name: '--rc-gm-enamel-angle', syntax: '<angle>', inherits: false, initialValue: '15deg'});
 CSS.registerProperty?.({name: '--rc-gm-prism-angle', syntax: '<angle>', inherits: false, initialValue: '-14deg'});
 CSS.registerProperty?.({name: '--rc-gm-sweep-angle', syntax: '<angle>', inherits: false, initialValue: '-18deg'});
 return artwork;
}

export async function mountGrandMasterArtwork(target) {
 if (!target) return;
 artworkRequest ??= loadArtwork().catch(error => {
  artworkRequest = undefined;
  throw error;
 });
 try {
  const source = await artworkRequest;
  if (!target.isConnected || target.shadowRoot) return;
  const artwork = source.cloneNode(true);
  const image = artwork.querySelector('img');
  image.src = new URL('./student-grand-master/badge.webp', import.meta.url);
  const styles = document.createElement('link');
  styles.rel = 'stylesheet';
  styles.href = new URL('./student-grand-master/gallery-art.css', import.meta.url);
  const ready = new Promise((resolve, reject) => {
   styles.addEventListener('load', resolve, {once: true});
   styles.addEventListener('error', reject, {once: true});
  });
  const main = document.createElement('main');
  main.hidden = true;
  main.append(artwork);
  target.attachShadow({mode:'open'}).append(styles,main);
  await Promise.all([ready,image.decode()]);
  if (!target.isConnected) return;
  target.classList.add('has-grand-artwork');
  main.classList.add('playing');
  main.hidden = false;
  const art = artwork.querySelector('.art');
  artwork.addEventListener('pointermove', event => {
   if(event.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('reduce-motion'))return;
   const bounds=artwork.getBoundingClientRect();
   const x=(event.clientX-bounds.left)/bounds.width;
   const y=(event.clientY-bounds.top)/bounds.height;
   art.style.setProperty('--reflection-x',(34+x*32)+'%');
   art.style.setProperty('--reflection-y',(20+y*42)+'%');
   art.style.setProperty('--card-pitch',((.5-y)*4)+'deg');
   art.style.setProperty('--card-yaw',((x-.5)*5)+'deg');
  });
  artwork.addEventListener('pointerleave',()=>{
   for(const name of ['--reflection-x','--reflection-y','--card-pitch','--card-yaw'])art.style.removeProperty(name);
  });
 } catch {
  // The circular emblem is already present as the loading and error fallback.
 }
}
