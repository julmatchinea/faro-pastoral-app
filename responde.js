// Reacciones a los avisos y «Voy a ir» en las fechas del grupo.
// Cada toque cambia solo su pedacito de pantalla: así no se pierde lo que alguien esté escribiendo.
const DIAS=90, desde=n=>'select=*&creado=gte.'+new Date(Date.now()-n*864e5).toISOString();
const CUAL={oro:['🙏','{{Oro por esto}}'],amor:['❤️','{{Me gusta}}']};
export default function responde(a){
 const {api,esc,ini,trad,nombre}=a, yo=()=>a.D.yo.id, quien=x=>nombre(x.persona_id,'{{Equipo pastoral}}');
 async function trae(){const [r,v]=await Promise.all([api.listaTodo('reacciones',desde(DIAS)+'&order=aviso_id,persona_id,cual'),api.listaTodo('respuestas',desde(180)+'&order=evento_id,persona_id')]);return {reacciones:r,respuestas:v}}
 const reac=v=>{const l=a.D.reacciones.filter(x=>x.aviso_id===v);return `<div class="reac">${Object.entries(CUAL).map(([c,[e,t]])=>{const n=l.filter(x=>x.cual===c).length,mia=l.some(x=>x.cual===c&&x.persona_id===yo());return `<button data-a="reacciona" data-v="${v}" data-w="${c}" aria-pressed="${mia}" aria-label="${t}${n?': '+n:''}"><span>${e}</span>${n||''}</button>`}).join('')}</div>`};
 const deAviso=x=>Date.parse(x.creado)>Date.now()-DIAS*864e5?reac(x.id):'';
 const voy=v=>{const l=a.D.respuestas.filter(x=>x.evento_id===v).sort((x,y)=>quien(x).localeCompare(quien(y),'es')),si=l.filter(x=>x.va),no=l.filter(x=>!x.va&&a.veNo(v)),mia=l.find(x=>x.persona_id===yo())?.va;
  const b=(va,t)=>`<button class="marca" data-a="asiste" data-v="${v}" data-w="${va?1:''}" aria-pressed="${mia===va}">${t}</button>`;
  return `<div class="voy"><div class="dos">${b(true,'{{Voy a ir}}')}${b(false,'{{No puedo}}')}</div>${si.length||no.length?`<details><summary><span class="caras">${si.slice(0,4).map(x=>`<b>${ini(quien(x))}</b>`).join('')}<span>${si.length} ${si.length===1?'{{va}}':'{{van}}'}${no.length?` · ${no.length} ${no.length===1?'{{no puede}}':'{{no pueden}}'}`:''}</span></span></summary>${si.length?`<p><strong>{{Van:}}</strong> ${esc(si.map(quien).join(', '))}</p>`:''}${no.length?`<p><strong>{{No pueden:}}</strong> ${esc(no.map(quien).join(', '))}</p>`:''}</details>`:mia===false?'':'<p>{{Todavía nadie ha dicho que va.}}</p>'}${mia===false&&!a.veNo(v)?'<p>{{Tu líder verá que no puedes.}}</p>':''}</div>`};
 const deFecha=e=>e.grupo_id&&Date.parse(e.empieza)>Date.now()?voy(e.id):'';
 // Cambia solo ese pedacito, y deja el foco y la lista abierta como estaban.
 const pon=(b,caja,h)=>{const c=b.closest(caja),ab=c.querySelector('details')?.open,t=document.createElement('template');t.innerHTML=trad(h);const n=t.content.firstElementChild;c.replaceWith(n);if(ab&&n.querySelector('details'))n.querySelector('details').open=true;const z=n.querySelector(`[data-w="${b.dataset.w}"]`);z.focus({preventScroll:true});if(z.getAttribute('aria-pressed')==='true')z.classList.add('salta');return a.NADA};
 const A={
 reacciona:async(v,b)=>{const c=b.dataset.w,mia=x=>x.aviso_id===v&&x.cual===c&&x.persona_id===yo();
  if(a.D.reacciones.some(mia)){await api.quitar('reacciones',`aviso_id=eq.${v}&persona_id=eq.${yo()}&cual=eq.${c}`);a.D.reacciones=a.D.reacciones.filter(x=>!mia(x))}
  else a.D.reacciones.push(await api.crear('reacciones',{aviso_id:v,persona_id:yo(),cual:c}));
  return pon(b,'.reac',reac(v))},
 asiste:async(v,b)=>{const va=!!b.dataset.w,mia=x=>x.evento_id===v&&x.persona_id===yo(),ya=a.D.respuestas.find(mia),q=`evento_id=eq.${v}&persona_id=eq.${yo()}`;
  const n=!ya?await api.crear('respuestas',{evento_id:v,persona_id:yo(),va}):ya.va===va?(await api.quitar('respuestas',q),null):await api.cambiar('respuestas',q,{va});
  a.D.respuestas=a.D.respuestas.filter(x=>!mia(x));if(n)a.D.respuestas.push(n);
  return pon(b,'.voy',voy(v))}};
 const cuantos=v=>a.D.respuestas.filter(x=>x.evento_id===v&&x.va).length;
 return {cuantos,trae,deAviso,deFecha,A}}
