// El movimiento de Grupos: la foto que acompaña al deslizar, pasar de pestaña con el dedo y lo nuevo de cada grupo.
const K='faro-visto';
export default function vivo(a){
 const {$,pasa}=a; let ojo=null;
 const leer=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch{return {}}};
 // La primera vez en este teléfono no se marca todo lo viejo como nuevo.
 const visto=()=>{const v=leer();if(!v['*']){v['*']=Date.now();localStorage.setItem(K,JSON.stringify(v))}return v};
 const nuevos=g=>{const v=visto(),d=a.datos(),t=v[g.id]||v['*'];return d.avisos.filter(x=>x.grupo_id===g.id&&x.autor!==d.yo.id&&Date.parse(x.creado)>t).length};
 const mira=g=>{const v=visto(),t=a.datos().avisos.filter(x=>x.grupo_id===g.id).reduce((m,x)=>Math.max(m,Date.parse(x.creado)),Date.now());v[g.id]=t;localStorage.setItem(K,JSON.stringify(v))};
 const olvida=()=>localStorage.removeItem(K);
 const rueda=()=>{const h=document.querySelector('.heroe,.frente');if(!h)return;const s=$('v').scrollTop;h.firstElementChild.style.transform=`translateY(${Math.max(0,s)*.4}px)`;document.querySelector('.gbar')?.classList.toggle('fija',s>h.offsetHeight-150)};
 $('v').addEventListener('scroll',rueda,{passive:true});
 const sitio=i=>{const c=$('feed').children;return c[i]?c[i].offsetTop-c[0].offsetTop:0};
 const irA=i=>$('feed').scrollTo({top:sitio(i),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 // Después de dibujar la pantalla. y: por dónde iba la lista, si ya se estaba viendo.
 function tras(y){
  ojo?.disconnect();const l=$('feed');
  if(l){const c=[...l.children],h=[...$('hist').querySelectorAll('[data-v]')],u=c.findIndex(x=>x.dataset.v===a.estado().ult);l.scrollTop=y??sitio(Math.max(0,u));
   ojo=new IntersectionObserver(e=>e.forEach(x=>{const i=c.indexOf(x.target),si=x.intersectionRatio>.6;x.target.classList.toggle('ya',si);if(h[i]){h[i].classList.toggle('ya',si);if(si)$('hist').scrollLeft=h[i].offsetLeft-$('hist').clientWidth/2+36}}),{root:l,threshold:[0,.6,1]});
   c.forEach(x=>ojo.observe(x))}
  rueda();const t=document.querySelector('.gtabs'),b=t?.querySelector('[aria-selected=true]');if(b)t.scrollLeft=b.offsetLeft-t.clientWidth/2+b.offsetWidth/2}
 let x0=null,y0;
 $('v').addEventListener('touchstart',e=>{x0=e.touches.length>1||!e.target.closest('#pan,.mesa')||e.target.closest('input,textarea,select')?null:e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
 $('v').addEventListener('touchend',e=>{if(x0===null)return;const x=e.changedTouches[0].clientX-x0,y=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(x)>60&&Math.abs(x)>2*Math.abs(y))pasa(-Math.sign(x))},{passive:true});
 return {nuevos,mira,olvida,tras,irA}}
