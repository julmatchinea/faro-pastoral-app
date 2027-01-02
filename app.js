import C from './config.js';
import * as api from './api.js?v=5';
import {EN,trad,lengua,ponLengua} from './idioma.js?v=12';
import familias from './familias.js?v=4';
import hacerCarga from './cargar.js?v=1';
import hacerFotos from './fotos.js?v=3';
import hacerVivo from './vivo.js?v=3';
import hacerResponde from './responde.js?v=2';
class Aviso extends Error{} // mensaje que se le enseña a la persona
const I={inicio:'<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>',grupos:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-5 3-7 7-7s7 2 7 7M16 4a4 4 0 0 1 0 8M18 14c3 1 4 3 4 7"/>',cal:'<path d="M3 5h18v16H3zM3 10h18M8 2v5M16 2v5"/>',seg:'<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2C10 21 3 14 3 5c0-1 1-2 2-2z"/>',yo:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>'};
const ico=d=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO={volver:ico('<path d="M15 4l-8 8 8 8"/>'),camara:ico('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>'),galeria:ico('<path d="M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4"/><circle cx="16" cy="9" r="1.5"/>'),cal:ico(I.cal),enviar:ico('<path d="M12 20V5M5 11l7-7 7 7"/>')};
const $=x=>document.getElementById(x);
const esc=s=>String(s??'').replace(/[&<>"'{]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;'}[c]));
const ini=n=>esc(n.trim().split(/\s+/).slice(0,2).map(x=>x[0].toUpperCase()).join(''));
const f=(d,o)=>new Intl.DateTimeFormat(lengua==='en'?'en-US':'es-US',{timeZone:C.zona,...o}).format(new Date(d));
const mayus=s=>s[0].toUpperCase()+s.slice(1);
const hora=d=>f(d,{hour:'numeric',minute:'2-digit'}), diaLargo=d=>mayus(f(d,{weekday:'long',day:'numeric',month:'long'}));
const fecha=d=>new Intl.DateTimeFormat('en-CA',{timeZone:C.zona}).format(new Date(d)), hoy=()=>fecha(Date.now());
const cuando=d=>`${fecha(d)===hoy()?'{{Hoy}}':fecha(d)===fecha(Date.now()-864e5)?'{{Ayer}}':f(d,{day:'numeric',month:'short'})}, ${hora(d)}`;

// De «fecha y hora de la iglesia» a hora universal, aunque el teléfono esté en otra zona o cambie el horario.
function aISO(dia,h){const quiero=Date.parse(`${dia}T${h}:00Z`);let t=quiero;
 for(let i=0;i<2;i++){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:C.zona,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));t+=quiero-Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`)}
 return new Date(t).toISOString()}
const masDias=(dia,n)=>new Date(Date.parse(dia+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);

let pintada='',S={p:'cargando',t:'avisos',g:null,correo:'',error:''}, D=null, ocupado=false, cargado=0;
const persona=id=>D.personas.find(p=>p.id===id), nombre=(id,otro)=>persona(id)?.nombre||trad(otro);
const grupo=id=>D.grupos.find(g=>g.id===id);
const miembros=g=>D.membresias.filter(m=>m.grupo_id===g), lideres=g=>miembros(g).filter(m=>m.rol==='lider').map(m=>nombre(m.persona_id,'')).filter(Boolean);
const dirijo=g=>D.membresias.some(m=>m.grupo_id===g&&m.persona_id===D.yo.id&&m.rol==='lider');
const pastor=()=>D.cargos.some(c=>c.persona_id===D.yo.id&&c.cargo==='pastor');
const admin=()=>pastor()||D.cargos.some(c=>c.persona_id===D.yo.id);
const enGrupo=g=>D.membresias.some(m=>m.grupo_id===g&&m.persona_id===D.yo.id);
const protegida=p=>D.cargos.some(c=>c.persona_id===p)||D.membresias.some(m=>m.persona_id===p&&m.rol==='lider');
const contacto=p=>D.contactos.find(c=>c.persona_id===p)||{};
const orden=l=>[...l].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
const soyLider=()=>D.membresias.some(m=>m.persona_id===D.yo.id&&m.rol==='lider');
const veoSeg=()=>pastor()||soyLider()||D.seguimientos.length>0;
const misGrupos=()=>D.membresias.filter(m=>m.persona_id===D.yo.id).map(m=>grupo(m.grupo_id)).filter(Boolean);
const porAtender=()=>D.seguimientos.filter(x=>!x.atendido), atendidosHoy=()=>D.seguimientos.filter(x=>x.atendido&&fecha(x.atendido)===hoy());

async function cargar(){
  const estado=await api.funcion('entrar'); if(estado!=='listo'){if(estado==='pendiente')avisa('acceso');D=null;S.p=estado;return}
  const ayer=new Date(Date.now()-864e5).toISOString(), mes=fecha(Date.now()-60*864e5), T={
    cargos:'select=*',grupos:'select=*&order=nombre',solicitudes_acceso:'select=*&order=creado',
    avisos:'select=*&order=creado.desc&limit=200',eventos:`select=*&empieza=gte.${ayer}&order=empieza&limit=200`,archivos:'select=*&order=creado.desc&limit=200',
    turnos:`select=*&empieza=gte.${ayer}&order=empieza&limit=500`,asistencia:`select=*&fecha=gte.${mes}&order=fecha.desc&limit=1000`,seguimientos:'select=*&order=creado.desc&limit=500'};
  const TODO={personas:'select=id,nombre,usuario,activa&order=id',contactos:'select=*&order=persona_id',membresias:'select=*&order=grupo_id,persona_id'};
  const r=await Promise.all([...Object.entries(T).map(async([t,q])=>[t,await api.lista(t,q)]),...Object.entries(TODO).map(async([t,q])=>[t,await api.listaTodo(t,q)])]);
  D=Object.fromEntries(r); D.cerrados=D.grupos.filter(g=>!g.activo); D.grupos=D.grupos.filter(g=>g.activo); const c=api.miCuenta(); D.yo=D.personas.find(p=>p.usuario===c); if(!cargado||AV==='no')await miraAvisos(); {const [x,,y]=await Promise.all([fam.trae(),fotos.trae(),resp.trae()]);D.fam=x;Object.assign(D,y)} cargado=Date.now(); traeWeb();
  if(['cargando','entrar','codigo','pendiente','inactiva','sinred'].includes(S.p)||(S.p==='grupo'&&!grupo(S.g)))S.p='inicio';
  if(!fam.ensaya())if((S.p==='clase'&&!D.fam?.clases.some(c=>c.id===S.c))||(S.p==='hijo'&&S.h&&!D.fam?.menores.some(m=>m.id===S.h)))S.p='inicio';
}
// Después de guardar algo en administración se vuelve a leer todo. Si falla la lectura, lo guardado ya está guardado.
async function refresca(t){try{await cargar()}catch(e){if(e instanceof api.SinSesion)throw e}if(t)msj(t)}
const avisa=(que,cual)=>{api.avisar(que,cual).catch(()=>{})};
let reloj;const msj=(t,ms=3200)=>{$('m').innerHTML=`<div class="msj">${esc(trad(t))}</div>`;clearTimeout(reloj);reloj=setTimeout(()=>$('m').innerHTML='',ms)};
// El motivo se guarda en español; aquí se enseña en el idioma de quien lee.
const motivo=m=>{const i=m.indexOf(': '),a=i<0?m:m.slice(0,i);return esc(trad('{{'+a+'}}')+m.slice(a.length))};
const cab=(h,p,tono='')=>`<header class="alto${tono?' tono':''}" style="${tono}"><div><h1>${esc(trad(h))}</h1>${p?`<p>${esc(trad(p))}</p>`:''}</div><img src="img/logo.png" alt="${esc(C.iglesia)}"></header>`;
// La ficha de alguien: su aro con las iniciales y, si hay teléfono, el botón de llamar.
const ficha=(n,p,x='')=>`<header class="alto"><i></i><img src="img/logo.png" alt="${esc(C.iglesia)}"></header><div class="quien"><b>${ini(n)}</b><h1>${esc(n)}</h1>${p?`<p>${esc(trad(p))}</p>`:''}${x}</div>`;
const llama=t=>t?`<a class="llama" href="tel:${esc(t.replace(/[^\d+]/g,''))}">${ico(I.seg)}<span>{{Llamar al}} ${esc(t)}</span></a>`:'';
const nada=t=>`<div class="caja"><p>${t}</p></div>`;
// La tarjeta grande de la lista de grupos.
const carta=g=>{const e=D.eventos.find(x=>x.grupo_id===g.id&&new Date(x.empieza)>Date.now()),n=vivo.nuevos(g),m=miembros(g.id),s=[...m].sort((a,b)=>(b.rol==='lider')-(a.rol==='lider')).map(x=>persona(x.persona_id)).filter(Boolean).slice(0,3);
 return `<button class="carta" data-a="grupo" data-v="${g.id}" style="${fotos.tema(g)}"><div class="im" ${fotos.estilo(g)}></div>${n?`<span class="num">${n} ${n===1?'{{nuevo}}':'{{nuevos}}'}</span>`:''}<div class="tx"><h2>${esc(g.nombre)}</h2>${e?`<p class="prox">${ICO.cal}${diaLargo(e.empieza)}, ${hora(e.empieza)}</p>`:g.descripcion?`<p class="prox">${esc(g.descripcion)}</p>`:''}<div class="pie"><div class="caras">${s.map(p=>`<b>${ini(p.nombre)}</b>`).join('')}<span>${m.length} ${m.length===1?'{{persona}}':'{{personas}}'}</span></div><span class="entra">{{Ver grupo}}</span></div></div></button>`};
const quita=(a,v,t='{{Quitar}}')=>`<button class="quita" data-a="${a}" data-v="${v}" data-seguro>${t}</button>`;
const puedeEvento=e=>pastor()||(e.grupo_id?dirijo(e.grupo_id):admin());
// Eventos de la web de la iglesia. Llegan aparte: si la web falla, la App sigue igual.
let W=null,webMal=false,webVez=0;
async function traeWeb(){
  if(!C.calendario||Date.now()-webVez<(webMal?15000:600000))return; webVez=Date.now();
  try{W=await api.deLaWeb();webMal=false}catch{webMal=true}
  if(D&&S.p==='cal'&&$('cl'))$('cl').innerHTML=trad(listaCal());
  if(D&&S.p==='inicio'&&$('viene'))$('viene').innerHTML=trad(viene());
}
const medio=d=>d+'T12:00:00Z', fd=(d,o)=>f(medio(d),{...o,timeZone:'UTC'}), horaDe=h=>f(`2000-01-01T${h}:00Z`,{hour:'numeric',minute:'2-digit',timeZone:'UTC'});
const deWeb=e=>{const en=lengua==='en',l=en?e.lugar_en:e.lugar,falta=/por confirmar$|TBA$/i.test(l),largo=e.fin!==e.dia,mes=d=>fd(d,{month:'short'}).replace('.','').toUpperCase();
 const dias=largo?`${fd(e.dia,{day:'numeric'})}–${fd(e.fin,{day:'numeric'})}`:fd(e.dia,{day:'numeric'}), que=e.cerrado?'':[!e.hora&&falta?'{{Hora y lugar por confirmar}}':e.hora?horaDe(e.hora):'{{Hora por confirmar}}',!e.hora&&falta?'':esc(l)].filter(Boolean).join(' · ');
 return `<div class="fila"><div class="dia${largo?' largo':''}">${dias}<small>${mes(e.dia)}${mes(e.fin)!==mes(e.dia)?'–'+mes(e.fin):''}</small></div><div><b>${esc(en?e.en:e.es)}</b><small>${mayus(fd(e.dia,{weekday:'long'}))}${largo?' {{a}} '+fd(e.fin,{weekday:'long'}):''}${que?(e.hora?', ':' · ')+que:''}${e.tentativa?' · {{Fecha tentativa}}':''}</small></div></div>`};
// Calendario: el mes en cuadritos y debajo sus fechas. Al tocar un día salen solo las de ese día, con los servicios de la semana.
const dias=n=>Array.from({length:n},(_,i)=>i), otroMes=(m,n)=>{const [a,b]=m.split('-').map(Number);return new Date(Date.UTC(a,b-1+n,1)).toISOString().slice(0,7)};
function listaCal(){
  const h=hoy(),mes=S.mes&&S.mes>=h.slice(0,7)?S.mes:h.slice(0,7),web=(W?.eventos||[]).filter(e=>e.fin>=h),[a,b]=mes.split('-').map(Number),largo=new Date(Date.UTC(a,b,0)).getUTCDate(),hueco=new Date(Date.UTC(a,b-1,1)).getUTCDay();
  const l=[...web.map(e=>({d:e.dia,fin:e.fin,h:e.hora||'99',x:e})),...D.eventos.map(e=>{const d=fecha(e.empieza);return {d,fin:d,h:hm(e.empieza),x:e,app:1,g:e.grupo_id&&grupo(e.grupo_id)}})].filter(y=>y.fin>=h).sort((p,q)=>(p.d+p.h).localeCompare(q.d+q.h));
  const del=d=>l.filter(y=>y.d<=d&&y.fin>=d),dia=S.dia?.slice(0,7)===mes?S.dia:'',ve=dia?del(dia):l.filter(y=>y.d<=`${mes}-31`&&y.fin>=`${mes}-01`);
  const fila=y=>`<div class="ev" ${y.g?`style="${fotos.tema(y.g)}"`:''}>${y.app?evento(y.x)+(y.g&&(pastor()||enGrupo(y.g.id))?resp.deFecha(y.x):''):deWeb(y.x)}</div>`;
  const sem=(W?.servicios||[]).filter(s=>!dia||new Date(medio(dia)).getUTCDay()===s.dia&&!del(dia).some(y=>y.x.cerrado)),semana=sem.length?`<h2>{{Cada semana}}</h2><div class="caja">${sem.map(s=>`<div class="fila"><div><b>${esc(lengua==='en'?s.en:s.es)}</b><small>${mayus(fd('2023-01-0'+(s.dia+1),{weekday:'long'}))}, ${horaDe(s.hora)}</small></div></div>`).join('')}</div>`:'';
  return `<div class="mesa"><div class="mes"><button class="red" data-a="mes" data-v="-1" aria-label="{{Mes anterior}}" ${mes<=h.slice(0,7)?'disabled':''}>${ICO.volver}</button><h2>${mayus(fd(mes+'-01',{month:'long',year:'numeric'}))}</h2><button class="red alreves" data-a="mes" data-v="1" aria-label="{{Mes siguiente}}" ${mes>=otroMes(h.slice(0,7),12)?'disabled':''}>${ICO.volver}</button></div>
   <div class="cuadros">${dias(7).map(i=>`<small>${fd('2023-01-0'+(i+1),{weekday:'narrow'})}</small>`).join('')}${dias(largo).map(i=>{const d=`${mes}-${String(i+1).padStart(2,'0')}`,e=d<h?[]:del(d);return `<button data-a="dia" data-v="${d}" ${i?'':`style="grid-column:${hueco+1}"`} ${d<h?'disabled':''} class="${d===h?'hoy':''}" aria-pressed="${d===dia}" aria-label="${esc(fd(d,{weekday:'long',day:'numeric',month:'long'}))}${e.length?`, ${e.length} ${e.length===1?'{{fecha}}':'{{fechas}}'}`:''}">${i+1}<span>${e.slice(0,3).map(y=>`<i ${y.g?`style="${fotos.tema(y.g)}"`:''}></i>`).join('')}</span></button>`}).join('')}</div></div>`
   +`<h2>${dia?mayus(fd(dia,{weekday:'long',day:'numeric',month:'long'})):'{{Este mes}}'}</h2>`+(dia?'<button class="enlace" data-a="dia" data-v="">{{Ver todo el mes}}</button>':'')
   +(ve.map(fila).join('')||(C.calendario&&!W&&!webMal?nada('{{Buscando los eventos de la iglesia…}}'):dia&&semana?'':nada(dia?'{{No hay nada ese día.}}':'{{No hay fechas este mes.}}')))
   +(webMal&&!W?'<p class="nota">{{No pudimos traer los eventos de la web de la iglesia. Inténtalo más tarde.}}</p>':'')+semana;
}
const evento=e=>`<div class="fila"><div class="dia">${f(e.empieza,{day:'numeric'})}<small>${f(e.empieza,{month:'short'}).replace('.','').toUpperCase()}</small></div><div><b>${esc(e.titulo)}</b><small>${mayus(f(e.empieza,{weekday:'long'}))}, ${hora(e.empieza)}${e.grupo_id&&S.p==='cal'?' · '+esc(grupo(e.grupo_id)?.nombre):''}${e.lugar?' · '+esc(e.lugar):''}</small></div>${puedeEvento(e)?quita('quitaEvento',e.id):''}</div>`;
const FOTOS='<div class="fotos"><i></i><i></i><i></i></div>';
const portada=x=>`<div class="gp casa entrada"><div class="frente">${FOTOS}<img src="img/logo.png" alt="${esc(C.iglesia)}"><div class="tx"><h1>{{Aquí nadie camina solo}}</h1><p>${esc(C.iglesia)}</p></div></div><section>${x}<div class="sep">${cambiaLengua()}</div></section></div>`;
const diaHora=(id)=>`<div class="dos campo"><div><label for="${id}d">{{Día}}</label><input type="date" id="${id}d" required min="${hoy()}"></div><div><label for="${id}h">{{Hora}}</label><input type="time" id="${id}h" required></div></div>`;
const nuevaFecha=t=>`<details class="caja"><summary>${t}</summary><form data-f="evento"><div class="campo"><label for="et">{{¿Qué es?}}</label><input type="text" id="et" required minlength="2" maxlength="160" placeholder="{{Reunión, ensayo, clase…}}"></div>${diaHora('e')}<div class="campo"><label for="el">{{Lugar (si hace falta)}}</label><input type="text" id="el" maxlength="160"></div><div class="campo"><label for="er">{{Repetir}}</label><select id="er"><option value="1">{{Solo ese día}}</option><option value="4">{{Cada semana, 4 semanas}}</option><option value="12">{{Cada semana, 12 semanas}}</option></select></div><div class="btns"><button class="b b1">{{Agregar fecha}}</button></div></form></details>`;
const filaPersona=(p,extra='')=>`<div class="fila" data-n="${esc(p.nombre.toLowerCase())}"><button class="fila" style="padding:0;border:0" data-a="persona" data-v="${p.id}"><div class="ini">${ini(p.nombre)}</div><div><b>${esc(p.nombre)}</b><small>${esc(trad(detalle(p)))}</small></div></button>${extra}</div>`;
const detalle=p=>[!p.activa&&'{{Acceso cerrado}}',D.cargos.some(c=>c.persona_id===p.id&&c.cargo==='pastor')?'{{Pastor}}':D.cargos.some(c=>c.persona_id===p.id)&&'{{Administración}}',D.membresias.filter(m=>m.persona_id===p.id&&grupo(m.grupo_id)).map(m=>grupo(m.grupo_id).nombre+(m.rol==='lider'?' {{(líder)}}':'')).join(', ')].filter(Boolean).join(' · ')||'{{Sin grupo}}';
// El mismo nombre, o uno más completo que el otro: «Ana Ruiz» y «Ana L. Ruiz».
const parecidos=n=>{const w=x=>llano(x).split(/[^a-z0-9]+/).filter(Boolean),a=w(n);return orden(D.personas.filter(p=>{const b=w(p.nombre),[c,l]=a.length<b.length?[a,b]:[b,a];return a.join()===b.join()||(c.length>1&&(c.every(x=>l.includes(x))||(c[0]===l[0]&&c.at(-1)===l.at(-1))))}))};
function iguales(){const {nombre:n,correo,telefono}=S.dup,l=parecidos(n);
 return `${cab('{{¿Es la misma persona?}}',n)}<section><button class="enlace" data-a="corrige">{{‹ Volver a los datos}}</button><p class="nota" style="margin-bottom:12px">{{Todavía no se guardó nada. Ya hay alguien con ese nombre o uno parecido:}}</p>
 ${l.map(p=>{const c=contacto(p.id),yo=p.id===D.yo.id,cam=[correo&&correo!==c.correo&&['{{Correo}}',c.correo,correo],telefono&&telefono!==c.telefono&&['{{Teléfono}}',c.telefono,telefono]].filter(Boolean),puede=!yo&&(pastor()||!protegida(p.id));
  return `<div class="caja"><h3>${esc(p.nombre)}</h3><p>${esc(trad(detalle(p)))}</p>${cam.map(x=>`<p class="sep" style="overflow-wrap:anywhere"><b>${x[0]}</b><br>{{Ahora:}} ${x[1]?esc(x[1]):'{{no tiene}}'}${puede?`<br>{{Quedaría:}} ${esc(x[2])}`:''}</p>`).join('')}${cam.length&&!puede?`<p class="nota sep">${yo?'{{Tu propio correo lo cambia otro pastor.}}':'{{Es líder o tiene un cargo: solo un pastor puede cambiar estos datos.}}'}</p>`:''}<div class="btns">${cam.length&&puede?`<button class="b b1" data-a="esLaMisma" data-v="${p.id}">{{Es la misma: cambiar sus datos}}</button>`:`<button class="b b1" data-a="persona" data-v="${p.id}">{{Es la misma: ver su ficha}}</button>`}</div></div>`}).join('')}
 <div class="caja"><h3>{{¿Es otra persona?}}</h3><p>{{Entonces quedarán dos en la lista.}}</p><div class="btns"><button class="b b2" data-a="esOtra">{{Es otra: agregarla}}</button></div></div></section>`}
const administrar=()=>admin()?`<section><h2>{{Administrar}}</h2><div class="caja"><button class="fila" data-a="ir" data-v="personas"><div class="ini">${D.personas.length}</div><div><b>{{Personas}}</b><small>${D.solicitudes_acceso.length?`${D.solicitudes_acceso.length} {{esperan que les den acceso}}`:'{{Agregar, corregir y dar acceso}}'}</small></div></button><button class="fila" data-a="ir" data-v="grupos"><div class="ini">${D.grupos.length}</div><div><b>{{Grupos}}</b><small>{{Crear grupos y poner a su gente}}</small></div></button></div></section>`:'';
// Archivos que se pueden subir. Los que el teléfono sabe enseñar se abren; los de Office se bajan.
const TIPOS={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'},SEVE=['pdf','jpg','jpeg','png','webp'],MEGAS=15;
const ext=n=>(/\.([^.\/]+)$/.exec(n)?.[1]||'').toLowerCase();
// Avisos al teléfono. «estado»: no (no se puede), iphone (falta ponerla en inicio), bloqueado, apagado, activo.
let AV='no'; const iPhone=/iPhone|iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const puedePush=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
async function miraAvisos(){try{if(!puedePush()){AV=iPhone?'iphone':'no';return}
 const r=await navigator.serviceWorker.register('sw.js'),s=await r.pushManager.getSubscription();AV=Notification.permission==='denied'?'bloqueado':s?'activo':'apagado';if(s)await apunta(s)}catch(e){if(e instanceof api.SinSesion)throw e}}
const apunta=s=>{const k=s.toJSON();return api.funcion('activar_avisos',{punto:k.endpoint,clave:k.keys.p256dh,secreto:k.keys.auth,lengua})};
async function apagaAvisos(){try{const s=await(await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();if(s){await s.unsubscribe();await api.funcion('quitar_avisos',{punto:s.endpoint})}}catch{/* el teléfono ya no recibe */}}
const cajaAvisos=ini=>{const q={activo:['{{Están activados. En la pantalla nunca salen nombres ni motivos.}}','<button class="b b2" data-a="apagaAvisos">{{Apagar en este teléfono}}</button>'],apagado:['{{Te avisamos cuando haya algo nuevo en tu grupo o te toque servir.}}',`<button class="b b1" data-a="activaAvisos">{{Activar avisos}}</button>${ini?'<button class="b b2" data-a="ahoraNo">{{Ahora no}}</button>':''}`],
 bloqueado:['{{Este teléfono tiene los avisos bloqueados. Ábrelos en los ajustes del teléfono, en Faro Pastoral o en tu navegador.}}'],iphone:['{{En iPhone hay que poner la App en la pantalla de inicio: abre esta página en Safari, toca Compartir y luego «Agregar a inicio». Abre la App desde ahí y vuelve aquí.}}'],no:['{{Este navegador no puede recibir avisos.}}']}[AV];
 return `<div class="caja"><h3>{{Avisos en este teléfono}}</h3><p>${q[0]}</p>${q[1]?`<div class="btns">${q[1]}</div>`:''}</div>`};
const invitaAvisos=()=>AV==='apagado'&&!localStorage.getItem('faro-ahora-no')?`<section>${cajaAvisos(true)}</section>`:'';
const cambiaLengua=()=>`<button class="enlace" data-a="lengua" data-v="${lengua==='en'?'es':'en'}">${lengua==='en'?'Español':'English'}</button>`;
const error=()=>S.error?`<p class="error" role="alert">${esc(trad(S.error))}</p>`:'';

// El próximo turno de quien mira, con sus botones. «si no» es lo que sale cuando no tiene.
const servicio=()=>{const t=D.turnos.find(x=>x.persona_id===D.yo.id&&new Date(x.empieza)>Date.now());return t?`<section><div class="toca"><p>{{Tu próximo servicio}}</p><h2>${diaLargo(t.empieza)}</h2><p>${hora(t.empieza)} · ${esc(t.tarea)} · ${esc(grupo(t.grupo_id)?.nombre)}</p>${t.respuesta?`<p class="ya">${t.respuesta==='confirmo'?'{{Confirmado. ¡Gracias por servir!}}':'{{Tu líder verá que no puedes.}}'}</p><div class="btns"><button class="b b2" data-a="voy" data-v="${t.id}" data-w="">{{Cambiar respuesta}}</button></div>`:`<div class="btns"><button class="b b1" data-a="voy" data-v="${t.id}" data-w="confirmo">{{Confirmo}}</button><button class="b b2" data-a="voy" data-v="${t.id}" data-w="no_puedo">{{No puedo}}</button></div>`}</div></section>`:''};
// Inicio: la portada, los grupos, lo que viene y lo último que se escribió.
const hm=d=>new Intl.DateTimeFormat('en-GB',{timeZone:C.zona,hour:'2-digit',minute:'2-digit'}).format(new Date(d));
const verGrupos=()=>{const m=misGrupos();return admin()?[...m,...D.grupos.filter(g=>!m.includes(g))]:m};
const saludo=()=>{const h=+hm(Date.now()).slice(0,2);return h<12?'{{Buenos días,}}':h<19?'{{Buenas tardes,}}':'{{Buenas noches,}}'};
const casa=(...x)=>`<div class="gp casa"><div class="frente">${FOTOS}<img src="img/logo.png" alt="${esc(C.iglesia)}"><div class="tx"><p>${mayus(f(Date.now(),{weekday:'long',day:'numeric',month:'long'}))}</p><h1>${saludo()}<br>${esc(D.yo.nombre.split(' ')[0])}</h1></div></div>${x.join('')}</div>`;
const redondos=(l=verGrupos())=>{return l.length?`<div class="hist">${l.map(g=>`<button data-a="grupo" data-v="${g.id}" class="${vivo.nuevos(g)?'hay':''}" style="${fotos.tema(g)}"><i ${fotos.estilo(g)}></i><span>${esc(g.nombre)}</span></button>`).join('')}</div>`:`<section>${nada('{{Todavía no estás en un grupo.}}')}</section>`};
// Las próximas fechas de quien mira: sus grupos, la iglesia y los servicios de cada semana.
function viene(){
  const h=hoy(),ya=hm(Date.now()),mios=new Set(misGrupos().map(g=>g.id)),web=(W?.eventos||[]).filter(e=>e.fin>=h),cerrado=d=>web.some(e=>e.cerrado&&e.dia<=d&&e.fin>=d),l=[];
  for(const e of D.eventos)if(Date.parse(e.empieza)>Date.now()&&(!e.grupo_id||mios.has(e.grupo_id)))l.push({d:fecha(e.empieza),h:hm(e.empieza),t:e.titulo,g:e.grupo_id&&grupo(e.grupo_id),v:resp.cuantos(e.id)});
  for(const e of web)if(!e.cerrado)l.push({d:e.dia<h?h:e.dia,h:e.hora,t:lengua==='en'?e.en:e.es});
  for(const s of W?.servicios||[])for(let i=0;i<8;i++){const d=masDias(h,i);if(new Date(medio(d)).getUTCDay()===s.dia&&(i||s.hora>ya)&&!cerrado(d)){l.push({d,h:s.hora,t:lengua==='en'?s.en:s.es});break}}
  l.sort((a,b)=>(a.d+(a.h||'99')).localeCompare(b.d+(b.h||'99')));
  return l.length?`<h2>{{Lo que viene}}</h2><div class="tira">${l.slice(0,8).map(x=>`<button class="carta" ${x.g?`data-a="fechasDe" data-v="${x.g.id}" style="${fotos.tema(x.g)}"`:'data-a="ir" data-v="cal"'}><div class="im" ${x.g?fotos.estilo(x.g):''}></div><div class="dia">${fd(x.d,{day:'numeric'})}<small>${fd(x.d,{month:'short'}).replace('.','').toUpperCase()}</small></div><div class="tx"><p>${x.g?esc(x.g.nombre):'{{Toda la iglesia}}'}</p><h3>${esc(x.t)}</h3><p>${x.d===h?'{{Hoy}}':x.d===masDias(h,1)?'{{Mañana}}':mayus(fd(x.d,{weekday:'long'}))}${x.h?', '+horaDe(x.h):''}${x.v?` · ${x.v} ${x.v===1?'{{va}}':'{{van}}'}`:''}</p></div></button>`).join('')}</div>`:''}
const novedades=()=>{const l=D.avisos.filter(a=>grupo(a.grupo_id)).slice(0,3);return l.length?`<section><h2>{{Lo último en los grupos}}</h2>${l.map(a=>{const g=grupo(a.grupo_id);return `<div class="nove" style="${fotos.tema(g)}"><button data-a="grupo" data-v="${g.id}"><i ${fotos.estilo(g)}></i><span><b>${esc(g.nombre)}</b><small>${esc(nombre(a.autor,'{{Equipo pastoral}}'))} · ${cuando(a.creado)}</small></span></button><p>${esc(a.texto)}</p>${resp.deAviso(a)}</div>`}).join('')}</section>`:''};
const P={
cargando:()=>portada('<p>{{Abriendo…}}</p>'),
sinred:()=>portada('<h2>{{No hay conexión}}</h2><p>{{Revisa tu internet e inténtalo otra vez.}}</p><div class="btns"><button class="b b1" data-a="otra">{{Intentar otra vez}}</button></div>'),
entrar:()=>portada(`<form data-f="correo"><label for="c">{{Tu correo}}</label><input type="email" id="c" required autocomplete="email" placeholder="{{nombre@correo.com}}" value="${esc(S.correo)}">${error()}<div class="btns"><button class="b b1">{{Enviarme un código}}</button></div></form><p class="nota sep">{{Sin contraseñas que recordar.}}</p>`),
codigo:()=>portada(`<form data-f="codigo"><label for="c">{{Escribe el código que te enviamos}}</label><input type="text" id="c" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" placeholder="{{8 números}}">${error()}<div class="btns"><button class="b b1">{{Entrar}}</button></div></form><p class="nota sep">{{Lo enviamos a}} ${esc(S.correo)}. {{Si no lo ves, mira en el correo no deseado.}}</p><button class="enlace" data-a="otroCorreo">{{Usar otro correo}}</button>`),
pendiente:()=>portada('<h2>{{Tu acceso está en revisión}}</h2><p>{{Todavía no encontramos tu correo en la lista de la iglesia. Ya avisamos a administración. Cuando te aprueben, vuelve a abrir la App.}}</p><div class="btns"><button class="b b1" data-a="otra">{{Revisar otra vez}}</button><button class="b b2" data-a="salir">{{Salir}}</button></div>'),
inactiva:()=>portada('<h2>{{Tu acceso está cerrado}}</h2><p>{{Habla con la oficina de la iglesia si crees que es un error.}}</p><div class="btns"><button class="b b2" data-a="salir">{{Salir}}</button></div>'),
inicio:()=>pastor()?panel():casa(redondos(),invitaAvisos(),servicio(),veoSeg()?`<section><button class="aten" data-a="ir" data-v="seg"><b>${porAtender().length}</b><span><strong>{{Personas por atender}}</strong>{{Toca para ver a quién llamar}}</span></button></section>`:'',`<div id="viene">${viene()}</div>`,novedades(),fam.inicio(),administrar()),
grupos:()=>{const a=admin(),l=verGrupos();
 return `<div class="gl"><div class="hist" id="hist">${l.map((g,i)=>`<button data-a="baja" data-v="${i}" class="${vivo.nuevos(g)?'hay':''}" style="${fotos.tema(g)}"><i ${fotos.estilo(g)}></i><span>${esc(g.nombre)}</span></button>`).join('')}${a?'<button data-a="ir" data-v="gnuevo" class="mas"><i>+</i><span>{{Nuevo}}</span></button>':''}</div>${l.length?`<div class="feed" id="feed">${l.map(carta).join('')}</div>`:`<section class="vacio"><h1>{{Grupos}}</h1><p>{{Todavía no hay grupos.}}</p></section>`}</div>`},
gnuevo:()=>`${cab('{{Nuevo grupo}}')}<section><button class="enlace" data-a="ir" data-v="grupos">{{‹ Todos los grupos}}</button><form class="caja" data-f="grupo"><div class="campo"><label for="gn">{{Nombre}}</label><input type="text" id="gn" required minlength="2" maxlength="120"></div><div class="campo"><label for="gd">{{Descripción corta}}</label><input type="text" id="gd" maxlength="160"></div><div class="btns"><button class="b b1">{{Crear grupo}}</button></div></form>${D.cerrados.length?`<h2>{{Grupos cerrados}}</h2><div class="caja">${D.cerrados.map(x=>`<div class="fila"><div><b>${esc(x.nombre)}</b></div><button class="enlace" data-a="abrirGrupo" data-v="${x.id}">{{Abrir otra vez}}</button></div>`).join('')}</div>`:''}</section>`,
personas:()=>`${cab('{{Personas}}',D.personas.length+' {{en la lista}}')}<section>${D.solicitudes_acceso.length?`<h2>{{Piden acceso}}</h2><div class="caja">${D.solicitudes_acceso.map(x=>`<div class="fila"><div><b style="overflow-wrap:anywhere">${esc(x.correo)}</b><small>${cuando(x.creado)}</small><br><button class="enlace" data-a="nueva" data-v="${esc(x.correo)}">{{Agregar a la lista}}</button></div>${quita('quitaSolicitud',x.usuario)}</div>`).join('')}</div><p class="nota" style="margin-bottom:14px">{{Agrega solo a quien conoces. Si ya está en la lista con otro correo, la App te pregunta antes de repetirla.}}</p>`:''}<div class="btns" style="margin:0 0 14px"><button class="b b3" data-a="nueva" data-v="">{{Agregar una persona}}</button><button class="b b2" data-a="abreCarga">{{Cargar desde Excel}}</button></div><label for="bu">{{Buscar}}</label><input type="search" id="bu" placeholder="{{Nombre}}" autocomplete="off"><div class="caja sep" id="lp">${orden(D.personas).map(p=>filaPersona(p)).join('')}</div></section>`,
persona:()=>{if(!S.per&&S.dup)return iguales();const p=persona(S.per),c=p?contacto(p.id):S.nuevo||{},pas=pastor(),yo=p?.id===D.yo.id,ed=!p||pas||!protegida(p.id),m=p?D.membresias.filter(x=>x.persona_id===p.id&&grupo(x.grupo_id)):[],libres=D.grupos.filter(g=>!m.some(x=>x.grupo_id===g.id)),cargo=p&&(D.cargos.filter(x=>x.persona_id===p.id).map(x=>x.cargo).sort().pop()||''),no=ed?'':'disabled';
 return `${p?ficha(p.nombre,detalle(p),yo?'':llama(c.telefono)):cab('{{Persona nueva}}')}<section><button class="enlace" data-a="ir" data-v="personas">{{‹ Todas las personas}}</button><form class="caja" data-f="persona"><label for="pn">{{Nombre y apellido}}</label><input type="text" id="pn" required minlength="2" maxlength="120" value="${esc(p?p.nombre:c.nombre)}" ${no}><div class="campo"><label for="pc">{{Correo}}</label><input type="email" id="pc" value="${esc(c.correo)}" ${yo?'disabled':no}><p class="nota">${yo?'{{Tu propio correo lo cambia otro pastor.}}':`{{Con este correo entra a la App. Sin correo, está en la lista pero no puede entrar.}}${p?' {{Si lo cambias, el anterior deja de servir.}}':''}`}</p></div><div class="campo"><label for="pt">{{Teléfono}}</label><input type="tel" id="pt" maxlength="30" value="${esc(c.telefono)}" ${no}></div>${ed?`<div class="btns"><button class="b b1">${p?'{{Guardar cambios}}':'{{Agregar persona}}'}</button></div>`:'<p class="nota sep">{{Es líder o tiene un cargo: solo un pastor puede cambiar estos datos.}}</p>'}</form>
 ${p?`<h2>{{Sus grupos}}</h2><div class="caja">${m.map(x=>{const g=grupo(x.grupo_id);return `<div class="fila"><div><b>${esc(g.nombre)}</b><small>${x.rol==='lider'?'{{Líder}}':'{{Miembro}}'}</small>${pas?`<br><button class="enlace" data-a="rol" data-v="${g.id}" data-w="${x.rol==='lider'?'miembro':'lider'}" ${x.rol==='lider'?'':'data-seguro'}>${x.rol==='lider'?'{{Pasar a miembro}}':'{{Nombrar líder}}'}</button>`:''}</div>${pas||x.rol!=='lider'?quita('saca',g.id+' '+p.id,'{{Sacar}}'):''}</div>`}).join('')||'<p>{{Todavía no está en un grupo.}}</p>'}${m.length?'<p class="nota sep">{{Al sacar a alguien se borran su asistencia y sus turnos de ese grupo.}}</p>':''}${libres.length?`<div class="campo"><label for="pg">{{Poner en un grupo}}</label><select id="pg" data-c="mete" data-v="${p.id}"><option value="">{{Elegir…}}</option>${libres.map(g=>`<option value="${g.id}">${esc(g.nombre)}</option>`).join('')}</select></div>`:''}</div>
 ${pas&&!yo?`<h2>{{Permisos}}</h2><div class="caja"><label for="pr">{{Cargo}}</label><select id="pr"><option value="">{{Ninguno}}</option><option value="admin" ${cargo==='admin'?'selected':''}>{{Administración: personas y grupos}}</option><option value="pastor" ${cargo==='pastor'?'selected':''}>{{Pastor: ve toda la iglesia}}</option></select><div class="btns"><button class="b b2" data-a="cargo" data-v="${p.id}" data-seguro>{{Guardar cargo}}</button></div></div>`:''}
 ${pas&&!yo&&p.activa?`<div class="btns"><button class="b b1" data-a="abrirSeg" data-v="${p.id}">{{Abrir un seguimiento}}</button></div>`:''}${ed&&!yo?`<div class="btns"><button class="b ${p.activa?'b4':'b2'}" data-a="acceso" data-v="${p.id}" ${p.activa?'data-seguro':''}>${p.activa?'{{Cerrar su acceso}}':'{{Abrir su acceso}}'}</button></div><p class="nota sep">${p.activa?'{{Cerrar el acceso no borra nada: solo deja de poder entrar.}}':'{{Ahora no puede entrar a la App.}}'}</p>`:''}`:''}</section>`},
grupo:()=>{const g=grupo(S.g),lid=pastor()||dirijo(g.id),l=lideres(g.id),dentro=pastor()||enGrupo(g.id),t=pestanas(g);if(!t.some(x=>x[0]===S.t))S.t=t[0][0];if(S.t==='avisos')vivo.mira(g);
 const c={
 avisos:()=>D.avisos.filter(a=>a.grupo_id===g.id).map(a=>{const q=nombre(a.autor,'{{Equipo pastoral}}');return `<div class="men"><div class="ini">${ini(q)}</div><div class="glo"><b>${esc(q)}</b> <small>${cuando(a.creado)}</small><p class="tx">${esc(a.texto)}</p><div class="bajo">${resp.deAviso(a)}${lid?quita('quitaAviso',a.id):''}</div></div></div>`}).join('')||nada('{{Todavía no hay avisos.}}'),
 fechas:()=>{const e=D.eventos.filter(x=>x.grupo_id===g.id),u=D.turnos.filter(x=>x.grupo_id===g.id);return (lid?nuevaFecha('{{Agregar una fecha}}'):'')+(e.length?e.map(x=>`<div class="caja">${evento(x)}${dentro?resp.deFecha(x):''}</div>`).join(''):nada('{{No hay fechas próximas.}}'))+(lid?`<details class="caja"><summary>{{Poner un turno}}</summary><form data-f="turno"><div class="campo"><label for="tp">{{¿Quién sirve?}}</label><select id="tp" required><option value="">{{Elegir…}}</option>${orden(miembros(g.id).map(m=>persona(m.persona_id)).filter(p=>p?.activa)).map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div><div class="campo"><label for="tt">{{¿En qué?}}</label><input type="text" id="tt" required minlength="2" maxlength="160" placeholder="{{Bienvenida, sonido, café…}}"></div>${diaHora('t')}<div class="btns"><button class="b b1">{{Poner turno}}</button></div></form></details>`:'')+(u.length?`<h2>{{Quién sirve}}</h2><div class="caja">${u.map(x=>`<div class="fila"><div class="ini">${ini(nombre(x.persona_id,'?'))}</div><div><b>${esc(nombre(x.persona_id,''))}</b><small>${esc(x.tarea)} · ${f(x.empieza,{day:'numeric',month:'short'})}, ${hora(x.empieza)}<br>${{confirmo:'{{Confirmó}}',no_puedo:'{{No puede: busca quién cubra}}'}[x.respuesta]||'{{Sin contestar}}'}</small></div>${lid?quita('quitaTurno',x.id):''}</div>`).join('')}</div>`:'')},
 gente:()=>{const equipo=[...miembros(g.id)].map(x=>({...x,p:persona(x.persona_id)})).filter(x=>x.p).sort((a,b)=>(b.rol==='lider')-(a.rol==='lider')||a.p.nombre.localeCompare(b.p.nombre,'es')),caras=equipo.length?`<div class="equipo">${equipo.map(x=>`<${admin()?`button data-a="persona" data-v="${x.p.id}"`:'div'} class="${x.rol==='lider'?'li':''}"><b>${ini(x.p.nombre)}</b><span>${esc(x.p.nombre)}</span>${x.rol==='lider'?'<small>{{Líder}}</small>':''}</${admin()?'button':'div'}>`).join('')}</div>`:nada('{{Todavía no hay nadie.}}');if(!admin())return caras;const m=miembros(g.id),d=new Set(m.map(x=>x.persona_id)),fuera=orden(D.personas.filter(p=>!d.has(p.id)&&p.activa));return `${caras}${fuera.length?`<div class="caja"><label for="ga">{{Agregar al grupo}}</label><select id="ga" data-c="meteAqui" data-v="${g.id}"><option value="">{{Elegir…}}</option>${fuera.map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div>`:''}<details class="caja"><summary>{{Sacar a alguien}}</summary>${orden(m.map(x=>persona(x.persona_id)).filter(Boolean)).map(p=>filaPersona(p,pastor()||m.find(x=>x.persona_id===p.id).rol!=='lider'?quita('saca',g.id+' '+p.id,'{{Sacar}}'):'')).join('')||'<p>{{Todavía no hay nadie.}}</p>'}${m.length?'<p class="nota sep">{{Al sacar a alguien se borran su asistencia y sus turnos de ese grupo.}}</p>':''}</details><details class="caja"><summary>{{Cambiar nombre o cerrar}}</summary><form data-f="grupo"><div class="campo"><label for="gn">{{Nombre}}</label><input type="text" id="gn" required minlength="2" maxlength="120" value="${esc(g.nombre)}"></div><div class="campo"><label for="gd">{{Descripción corta}}</label><input type="text" id="gd" maxlength="160" value="${esc(g.descripcion)}"></div><div class="btns"><button class="b b1">{{Guardar}}</button></div></form><div class="btns"><button class="b b4" data-a="cierraGrupo" data-v="${g.id}" data-seguro>{{Cerrar este grupo}}</button></div><p class="nota sep">{{Cerrar no borra nada. Se puede abrir otra vez.}}</p></details>`},
 archivos:()=>{const a=D.archivos.filter(x=>x.grupo_id===g.id);return (lid?`<form class="caja" data-f="archivo"><label for="ar">{{Subir un archivo}}</label><input type="file" id="ar" required accept="${Object.keys(TIPOS).map(x=>'.'+x).join(',')}"><div class="campo"><label for="an">{{Nombre para el grupo}}</label><input type="text" id="an" maxlength="160" placeholder="{{Guía del maestro, lección 3}}" autocomplete="off"></div><div class="btns"><button class="b b1">{{Subir archivo}}</button></div><p class="nota sep">{{PDF, fotos, Word, Excel o PowerPoint, hasta}} ${MEGAS} MB. {{Lo ven las personas de este grupo y los pastores.}}</p></form>`:'')+(a.length?`<div class="caja">${a.map(x=>`<div class="fila"><button class="fila" style="padding:0;border:0" data-a="abreArchivo" data-v="${x.id}"><div class="tipo">${esc(ext(x.ruta).slice(0,4).toUpperCase())}</div><div><b style="overflow-wrap:anywhere">${esc(x.nombre)}</b><small>${cuando(x.creado)} · ${SEVE.includes(ext(x.ruta))?'{{Toca para abrir}}':'{{Toca para bajar}}'}</small></div></button>${lid?quita('quitaArchivo',x.id):''}</div>`).join('')}</div>`:nada('{{Todavía no hay archivos.}}'))},
 asist:()=>{const m=miembros(g.id).filter(x=>persona(x.persona_id)).sort((a,b)=>nombre(a.persona_id).localeCompare(nombre(b.persona_id),'es')),r=p=>D.asistencia.find(a=>a.grupo_id===g.id&&a.persona_id===p&&a.fecha===hoy());
  return `<h2>{{¿Quién vino hoy?}}</h2><div class="caja">${m.map(x=>{const a=r(x.persona_id),n=nombre(x.persona_id);return `<div class="fila"><div class="ini">${ini(n)}</div><div><b>${esc(n)}</b></div><button class="marca" data-a="vino" data-v="${x.persona_id}" aria-pressed="${!!a?.vino}" aria-label="${esc(n)}: ${a?a.vino?'{{vino}}':'{{faltó}}':'{{sin marcar}}'}">${a?a.vino?'{{Vino}}':'{{Faltó}}':'{{Marcar}}'}</button></div>`}).join('')}</div><p class="nota">{{Vinieron}} ${m.filter(x=>r(x.persona_id)?.vino).length} {{de}} ${m.length}. {{Se guarda solo.}}</p>`}};
 const n=t.findIndex(x=>x[0]===S.t),dx=S.dx||0;
 return `<div class="gp ${S.ent?'ent':''}" style="${fotos.tema(g)}"><div class="gbar"><button class="red" data-a="ir" data-v="grupos" aria-label="{{Volver}}">${ICO.volver}</button><strong>${esc(g.nombre)}</strong>${lid||admin()?`<button class="red" data-a="cambiaFoto" aria-label="{{Cambiar la foto}}">${ICO.camara}</button>`:'<i></i>'}</div><div class="heroe"><div class="im" ${fotos.estilo(g)}></div><div class="tx"><h1>${esc(g.nombre)}</h1><p>${miembros(g.id).length} ${miembros(g.id).length===1?'{{persona}}':'{{personas}}'} · ${l.length?'{{Líder:}} '+esc(l.join(', ')):'{{Sin líder todavía}}'}</p></div></div>${fam.boton(g.id)}<div class="gtabs"><div role="tablist" style="--t:${n};--a:${n-dx}"><i class="${dx?'va':''}"></i>${t.map((x,i)=>`<button role="tab" style="grid-column:${i+1}" aria-selected="${n===i}" data-a="pest" data-v="${x[0]}">${x[1]}</button>`).join('')}</div></div><div id="pan" class="${dx?'mov':''}" style="--dx:${Math.sign(dx)}">${c[S.t]()}</div>${lid&&S.t==='avisos'?`<form class="escribe" data-f="aviso"><textarea id="av" rows="1" maxlength="2000" required placeholder="{{Escribe al grupo}}" aria-label="{{Escribir al grupo}}"></textarea><button class="b" aria-label="{{Publicar aviso}}">${ICO.enviar}</button></form>`:''}</div>`},
cal:()=>`<div class="gp casa calen"><header class="alto"><h1>{{Calendario}}</h1><img src="img/logo.png" alt="${esc(C.iglesia)}"></header><section>${admin()?nuevaFecha(C.calendario?'{{Agregar una fecha solo en la App}}':'{{Agregar una fecha de la iglesia}}'):''}<div id="cl">${listaCal()}</div></section></div>`,
abre:()=>{const gente=orden(D.personas.filter(p=>p.activa&&p.id!==D.yo.id&&(pastor()||susGrupos(p.id).length))),p=gente.find(x=>x.id===S.sp),g=p?susGrupos(p.id):[],n=S.sn||{},ya=p?porAtender().filter(x=>x.persona_id===p.id):[];
 if(p&&!(n.g===''&&pastor())&&!g.some(x=>x.id===n.g))n.g=g[0]?.id||'';
 const quien=p?candidatos({persona_id:p.id,grupo_id:n.g||null}):[],op=(v,t,s)=>`<option value="${esc(v)}" ${v===s?'selected':''}>${esc(trad(t))}</option>`;
 return `${cab('{{Abrir un seguimiento}}','{{Para que nadie camine solo}}')}<section><button class="enlace" data-a="ir" data-v="seg">{{‹ Volver a Seguimiento}}</button><form class="caja" data-f="abre"><label for="sp">{{¿A quién hay que atender?}}</label><select id="sp" required data-c="elige"><option value="">{{Elegir…}}</option>${gente.map(x=>op(x.id,x.nombre,S.sp)).join('')}</select>${p?`${ya.length?`<p class="motivo sep">{{Ya tiene uno abierto:}} ${ya.map(x=>motivo(x.motivo)).join('; ')}</p>`:''}<div class="campo"><label for="sm">{{Motivo}}</label><select id="sm" required><option value="">{{Elegir…}}</option>${[...MOTIVOS,'Otro'].map(x=>op(x,'{{'+x+'}}',n.m)).join('')}</select></div><div class="campo"><label for="sd">{{Detalle corto (si hace falta)}}</label><input type="text" id="sd" maxlength="200" value="${esc(n.d)}" autocomplete="off"><p class="nota">{{Escribe solo lo necesario. Lo íntimo o de salud se habla en persona, no se escribe aquí.}}</p></div><div class="campo"><label for="sg">{{¿Quién puede verlo?}}</label><select id="sg" data-c="elige">${g.map(x=>op(x.id,'{{Pastores y líder:}} '+x.nombre,n.g)).join('')}${pastor()?op('','{{Solo los pastores y quien lo atienda}}',n.g):''}</select></div><div class="campo"><label for="sr">{{¿Quién lo atiende?}}</label><select id="sr">${quien.map(x=>op(x.id,x.id===D.yo.id?'{{Yo}}':x.nombre,quien.some(y=>y.id===n.r)||n.r===''?n.r:D.yo.id)).join('')}${op('','{{Sin asignar todavía}}',n.r)}</select></div><div class="btns"><button class="b b1">{{Abrir seguimiento}}</button></div>`:''}</form></section>`},
seg:()=>{const v=porAtender(),h=atendidosHoy(),pas=pastor();return `${cab('{{Seguimiento}}',pas?'{{Toda la iglesia}}':'{{Solo lo que te toca}}')}<section>${abroSeg()?'<div class="btns" style="margin:0 0 18px"><button class="b b1" data-a="abrirSeg" data-v="">{{Abrir un seguimiento}}</button></div>':''}<h2>${v.length?'{{Por atender:}} '+v.length:'{{Todos atendidos}}'}</h2>${v.map(x=>{const tel=D.contactos.find(c=>c.persona_id===x.persona_id)?.telefono;
 const n=nombre(x.persona_id,'{{Persona de la iglesia}}');return `<div class="caja"><div class="fila suya"><div class="ini">${ini(trad(n))}</div><div><h3>${esc(n)}</h3><small>${esc(trad(x.grupo_id?grupo(x.grupo_id)?.nombre||'{{Grupo cerrado}}':'{{Sin grupo}}'))} · ${x.responsable?'{{Responsable:}} '+esc(nombre(x.responsable,'{{equipo pastoral}}')):'{{Sin asignar}}'}</small></div></div><p class="motivo">${motivo(x.motivo)}</p>${llama(tel)}${pas&&!x.responsable?`<div class="sep"><label for="r${x.id}">{{Asignar a}}</label><select id="r${x.id}" data-c="asignar" data-v="${x.id}"><option value="">{{Elegir…}}</option>${candidatos(x).map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div>`:''}<div class="btns"><button class="b b1" data-a="hecho" data-v="${x.id}" data-w="llamada">{{Ya llamé}}</button><button class="b b2" data-a="hecho" data-v="${x.id}" data-w="visita">{{Ya visité}}</button></div></div>`}).join('')}${h.length?`<h2 style="margin-top:22px">{{Atendidos hoy}}</h2><div class="caja">${h.map(x=>{const n=nombre(x.persona_id,'{{Persona de la iglesia}}');return `<div class="fila"><div class="ini" style="background:var(--ok);border-color:var(--ok);color:#fff">${ini(n)}</div><div><b>${esc(n)}</b><small>${motivo(x.motivo)} · ${hora(x.atendido)}</small></div></div>`}).join('')}</div>`:''}<p class="nota">{{Lo que se anota aquí solo lo ven el líder del grupo, la persona responsable y los pastores.}}</p></section>`},
yo:()=>{const g=misGrupos(),l=g.filter(x=>dirijo(x.id));return `<div class="gp casa cuenta"><div class="quien"><b>${ini(D.yo.nombre)}</b><h1>${esc(D.yo.nombre)}</h1><p>${pastor()?'{{Supervisión pastoral}}':l.length?'{{Líder de}} '+esc(l.map(x=>x.nombre).join(', ')):'{{Miembro}}'}</p></div>${g.length?`<section><h2>{{Mis grupos}}</h2></section>${redondos(g)}`:''}<section>${pastor()?'':`<form class="toca" data-f="pedir"><h2>{{¿Necesitas hablar con un pastor?}}</h2><p>{{Pide una llamada.}}</p><div class="sep"><label for="q">{{¿Quién puede verlo?}}</label><select id="q">${g.filter(x=>!dirijo(x.id)).map(x=>`<option value="${x.id}">{{Pastores y líder:}} ${esc(x.nombre)}</option>`).join('')}<option value="">{{Solo los pastores}}</option></select></div><div class="btns"><button class="b b1">{{Pedir una llamada}}</button></div></form>`}${cajaAvisos()}<div class="caja"><h3 id="il">{{Idioma}}</h3><div class="dos sep" role="group" aria-labelledby="il">${[['es','Español'],['en','English']].map(([v,t])=>`<button class="marca" data-a="lengua" data-v="${v}" aria-pressed="${lengua===v}">${t}</button>`).join('')}</div></div><div class="btns"><button class="b b2" data-a="salir">{{Salir}}</button></div></section></div>`}};
const candidatos=x=>{const s=new Set([...D.cargos.filter(c=>c.cargo==='pastor').map(c=>c.persona_id),...D.membresias.filter(m=>m.rol==='lider'&&(!x.grupo_id||m.grupo_id===x.grupo_id)).map(m=>m.persona_id)]);s.delete(x.persona_id);return orden([...s].map(persona).filter(p=>p?.activa))};
// Abrir un seguimiento a mano. El líder: gente de los grupos que dirige. El pastor: toda la iglesia.
const abroSeg=()=>pastor()||misGrupos().some(g=>dirijo(g.id));
const susGrupos=p=>D.grupos.filter(g=>(pastor()||dirijo(g.id))&&miembros(g.id).some(m=>m.persona_id===p));
const MOTIVOS=['Faltó y no sabemos por qué','Necesita una visita','Necesita una llamada','Necesita oración','Es nuevo en la iglesia','Pasa por un momento difícil'];
function panel(){const v=porAtender(),u=D.asistencia[0]?.fecha,a=D.asistencia.filter(x=>x.fecha===u);
 return casa(redondos(),invitaAvisos(),servicio(),`<section><h2>{{Panel pastoral}}</h2><div class="nums"><button style="background:var(--alerta)" data-a="ir" data-v="seg"><b>${v.length}</b><span>{{personas por atender}}</span></button><button style="background:var(--ok)" data-a="ir" data-v="seg"><b>${atendidosHoy().length}</b><span>{{atendidas hoy}}</span></button><button style="background:var(--azul)" data-a="ir" data-v="grupos"><b>${a.filter(x=>x.vino).length}/${a.length}</b><span>${u?'{{asistieron,}} '+f(u+'T12:00:00Z',{day:'numeric',month:'short'}):'{{sin asistencia todavía}}'}</span></button><button style="background:var(--vivo);color:var(--marca-os)" data-a="ir" data-v="seg"><b>${v.filter(x=>!x.responsable).length}</b><span>{{sin responsable}}</span></button></div></section><section><h2>{{Atender primero}}</h2>${v.length?`<div class="caja">${v.slice(0,3).map(x=>{const n=nombre(x.persona_id,'?');return `<button class="fila" data-a="ir" data-v="seg"><div class="ini">${ini(n)}</div><div><b>${esc(n)}</b><small>${motivo(x.motivo)} · ${esc(x.responsable?nombre(x.responsable,''):trad('{{Sin asignar}}'))}</small></div></button>`}).join('')}</div>`:nada('{{Todos están atendidos.}}')}</section>`,`<div id="viene">${viene()}</div>`,novedades(),fam.inicio(),administrar())}

// Imprimir: la hoja se arma aparte y solo se ve en el papel.
const imprime=h=>{$('imp').innerHTML=trad(h);setTimeout(()=>window.print(),80)};
const fam=familias({get D(){return D},get S(){return S},api,C,$,esc,ini,cab,nada,quita,msj,Aviso,orden,persona,nombre,contacto,pastor,admin,refresca,avisa,trad,hora,f,fecha,cuando,hoy,imprime,lengua:()=>lengua,grupo,dirijo,get fotos(){return fotos}});
const carga=hacerCarga({get D(){return D},get S(){return S},api,$,esc,cab,msj,Aviso,admin,refresca,trad,cargar});
const fotos=hacerFotos({ICO,get D(){return D},get S(){return S},api,$,esc,cab,msj,Aviso});
const NADA=Symbol(); // una acción que la devuelve deja la pantalla como está
const pintaCal=b=>{$('cl').innerHTML=trad(listaCal());if(b){$('cl').querySelector(`[data-a="${b.dataset.a}"][data-v="${b.dataset.v}"]`)?.focus({preventScroll:true})}return NADA};
const resp=hacerResponde({get D(){return D},api,esc,ini,trad,nombre,NADA,veNo:v=>pastor()||dirijo(D.eventos.find(e=>e.id===v)?.grupo_id)});
Object.assign(P,fam.P,carga.P,fotos.P);
const pestanas=g=>{const dentro=pastor()||enGrupo(g.id);return [...(dentro?[['avisos','{{Avisos}}']]:[]),['fechas','{{Fechas}}'],['gente','{{Equipo}}'],...(dentro?[['archivos','{{Archivos}}']]:[]),...(pastor()||dirijo(g.id)?[['asist','{{Asistencia}}']]:[])]};
const vivo=hacerVivo({$,datos:()=>D,estado:()=>S,pasa:d=>{if(S.p==='cal'){const b=document.querySelector(`[data-a="mes"][data-v="${d}"]`);if(b&&!b.disabled)haz(()=>A.mes(d,b),b);return}if(S.p!=='grupo')return;const t=pestanas(grupo(S.g)),x=t[t.findIndex(y=>y[0]===S.t)+d];if(x)haz(()=>A.pest(x[0]),$('pan'))}});
const ENGRUPOS=['grupos','grupo','foto','gnuevo'];
// Las pantallas que empiezan con un encabezado van en la hoja oscura, y su enlace de volver pasa a ser el botón redondo.
const viste=h=>{if(!h.startsWith('<header'))return h;let v='';h=h.replace(/<button class="enlace"([^>]*)>(\{\{‹ [^}]*\}\})<\/button>/,(_,x,t)=>{v=`<button class="red"${x} aria-label="${t}">${ICO.volver}</button>`;return ''});return `<div class="gp casa hoja">${h.replace(/<header[^>]*>/,x=>x+v)}</div>`};
function pinta(arriba){
  const y=S.p===pintada?$('feed')?.scrollTop:undefined;$('v').innerHTML=trad(viste(P[S.p]()));S.ent=S.dx=0;pintada=S.p; const dentro=D&&['inicio','grupos','grupo','cal','seg','yo','personas','persona','abre','carga','foto','gnuevo',...Object.keys(fam.P)].includes(S.p);
  $('n').style.display=dentro&&!['grupo','foto'].includes(S.p)?'':'none';
  if(dentro)$('n').innerHTML=trad([['inicio','{{Inicio}}'],['grupos','{{Grupos}}'],...(veoSeg()?[['seg','{{Seguimiento}}']]:[]),['cal','{{Calendario}}'],['yo','{{Cuenta}}']].map(x=>`<button data-a="ir" data-v="${x[0]}" ${S.p===x[0]||(ENGRUPOS.includes(S.p)&&x[0]==='grupos')||(S.p==='abre'&&x[0]==='seg')?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${I[x[0]]}</svg>${x[1]}</button>`).join(''));$('n').setAttribute('aria-label',trad('{{Menú}}'));
  if(arriba)$('v').scrollTop=0;
  vivo.tras(y);
}
const cambia=(t,x)=>{const i=D[t].findIndex(y=>y.id===x.id);D[t][i]=x};
const uno=(t,id)=>{D[t]=D[t].filter(x=>x.id!==id)};
const persGrupo=v=>{const [g,p]=v.split(' ');return `grupo_id=eq.${g}&persona_id=eq.${p}`};
// Acciones. Las que devuelven true vuelven arriba; NADA deja la pantalla como está.
const A={
ir:v=>{S.p=v;S.g=null;if(v==='cal'){S.mes=S.dia='';traeWeb()}return true},
// Mes y día cambian solo la lista: lo que se esté escribiendo arriba no se pierde.
mes:(v,b)=>{S.mes=otroMes(S.mes||hoy().slice(0,7),+v);S.dia='';return pintaCal(b)},dia:(v,b)=>{S.dia=v===S.dia?'':v;if($('ed')&&S.dia)$('ed').value=S.dia;return pintaCal(b)},
grupo:v=>{S.ent=S.p!=='foto';S.p='grupo';S.g=S.ult=v;S.t='avisos';return true},fechasDe:v=>{A.grupo(v);S.t='fechas';return true},baja:v=>{vivo.irA(+v);return NADA},pest:v=>{if(S.p!=='grupo'){S.t=v;return}const t=pestanas(grupo(S.g)).map(x=>x[0]);S.dx=t.indexOf(v)-t.indexOf(S.t);S.t=v},
otroCorreo:()=>{olvidaEspera();S.p='entrar';S.error='';return true},otra:async()=>{await cargar();return true},
lengua:async(v,b)=>{ponLengua(v||b.value);if(D&&AV==='activo')miraAvisos().catch(()=>{})},
ahoraNo:()=>{localStorage.setItem('faro-ahora-no','1')},
apagaAvisos:async()=>{await apagaAvisos();AV='apagado';localStorage.setItem('faro-ahora-no','1');msj('{{Avisos apagados en este teléfono}}')},
activaAvisos:async()=>{const p=await Notification.requestPermission();if(p!=='granted'){AV=p==='denied'?'bloqueado':'apagado';msj('{{No se activaron. Puedes intentarlo cuando quieras.}}');return}
 try{const r=await navigator.serviceWorker.ready,{publica}=await api.avisar('llave');await apunta(await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publica}));AV='activo';msj('{{Avisos activados}}')}
 catch(e){if(e instanceof api.SinSesion||e instanceof api.SinRed)throw e;await apagaAvisos();throw new Aviso('{{No se pudieron activar. Inténtalo más tarde.}}')}},
salir:async()=>{await apagaAvisos();cargado=0;D=null;fotos.olvida();vivo.olvida();S={p:'entrar',t:'avisos',g:null,correo:'',error:''};pinta(true);await api.salir();return true},
persona:v=>{S.p='persona';S.per=v;S.dup=null;return true},nueva:v=>{S.p='persona';S.per=null;S.dup=null;S.nuevo={correo:v};return true},
corrige:()=>{S.nuevo=S.dup;S.dup=null;return true},esOtra:async()=>{await agrega(S.dup);return true},
esLaMisma:async v=>{const {correo,telefono}=S.dup,c=contacto(v),k={correo:correo||c.correo||null,telefono:telefono||c.telefono||null};
 if(c.persona_id)await api.cambiar('contactos','persona_id=eq.'+v,k);else await api.crear('contactos',{persona_id:v,...k});S.per=v;S.dup=null;await refresca('{{Cambios guardados}}');return true},
quitaSolicitud:async v=>{await api.quitar('solicitudes_acceso','usuario=eq.'+v);await refresca('{{Pedido quitado}}')},
mete:async(v,b)=>{if(!b.value)return;await api.crear('membresias',{grupo_id:b.value,persona_id:v});await refresca('{{Agregado al grupo}}')},
meteAqui:async(v,b)=>{if(!b.value)return;await api.crear('membresias',{grupo_id:v,persona_id:b.value});await refresca('{{Agregado al grupo}}')},
saca:async v=>{await api.quitar('membresias',persGrupo(v));await refresca('{{Ya no está en el grupo}}')},
rol:async(v,b)=>{await api.cambiar('membresias',persGrupo(v+' '+S.per),{rol:b.dataset.w});await refresca('{{Guardado}}')},
cargo:async v=>{const n=$('pr').value,a=D.cargos.filter(c=>c.persona_id===v);if(n&&!a.some(c=>c.cargo===n))await api.crear('cargos',{persona_id:v,cargo:n});for(const c of a)if(c.cargo!==n)await api.quitar('cargos',`persona_id=eq.${v}&cargo=eq.${c.cargo}`);await refresca('{{Cargo guardado}}')},
acceso:async v=>{await api.cambiar('personas','id=eq.'+v,{activa:!persona(v).activa});await refresca('{{Guardado}}')},
abrirGrupo:async v=>{await api.cambiar('grupos','id=eq.'+v,{activo:true});await refresca('{{Grupo abierto}}')},
cierraGrupo:async v=>{await api.cambiar('grupos','id=eq.'+v,{activo:false});S.p='grupos';await refresca('{{Grupo cerrado.}}');return true},
abreArchivo:async v=>{const x=D.archivos.find(a=>a.id===v),ve=SEVE.includes(ext(x.ruta)),w=ve?window.open('','_blank'):null; // la ventana se abre con el toque; si espera, el teléfono la bloquea
 try{const u=await api.enlaceArchivo(x.ruta,ve?'':x.nombre.toLowerCase().endsWith('.'+ext(x.ruta))?x.nombre:x.nombre+'.'+ext(x.ruta));if(w){w.opener=null;w.location.replace(u)}else location.href=u}
 catch(e){w?.close();if(e.estado===400||e.estado===404)throw new Aviso('{{Ese archivo ya no está. Cierra y abre la App.}}');throw e}},
quitaArchivo:async v=>{const x=D.archivos.find(a=>a.id===v);await api.borrarArchivo(x.ruta);await api.quitar('archivos','id=eq.'+v);uno('archivos',v);msj('{{Archivo quitado}}')},
quitaAviso:async v=>{await api.quitar('avisos','id=eq.'+v);uno('avisos',v);msj('{{Aviso quitado}}')},
quitaEvento:async v=>{await api.quitar('eventos','id=eq.'+v);uno('eventos',v);msj('{{Fecha quitada}}')},
quitaTurno:async v=>{await api.quitar('turnos','id=eq.'+v);uno('turnos',v);msj('{{Turno quitado}}')},
voy:async(v,b)=>{cambia('turnos',await api.cambiar('turnos','id=eq.'+v,{respuesta:b.dataset.w||null}))},
vino:async v=>{const x={grupo_id:S.g,persona_id:v,fecha:hoy()},i=D.asistencia.findIndex(a=>a.grupo_id===x.grupo_id&&a.persona_id===v&&a.fecha===x.fecha);
 if(i<0)D.asistencia.unshift(await api.crear('asistencia',{...x,vino:true}));
 else D.asistencia[i]=await api.cambiar('asistencia',`grupo_id=eq.${x.grupo_id}&persona_id=eq.${v}&fecha=eq.${x.fecha}`,{vino:!D.asistencia[i].vino})},
hecho:async(v,b)=>{await api.crear('atenciones',{seguimiento_id:v,tipo:b.dataset.w,autor:D.yo.id});cambia('seguimientos',await api.cambiar('seguimientos','id=eq.'+v,{atendido:new Date().toISOString()}));msj('{{Anotado}}')},
abrirSeg:v=>{S.p='abre';S.sp=v;S.sn={};return true},
elige:()=>{S.sn=$('sm')?{m:$('sm').value,d:$('sd').value,g:$('sg').value,r:$('sr').value}:{};S.sp=$('sp').value},
asignar:async(v,b)=>{if(!b.value)return;cambia('seguimientos',await api.cambiar('seguimientos','id=eq.'+v,{responsable:b.value}));avisa('seguimiento',v);msj('{{Asignado}}')}};
// Si el teléfono cierra la App mientras se mira el correo, al volver sigue en la pantalla del código (vale una hora).
const ESPERA='faro-espera',olvidaEspera=()=>localStorage.removeItem(ESPERA);
const espera=()=>{try{const x=JSON.parse(localStorage.getItem(ESPERA)),t=Date.now()-x.t;return t>=0&&t<36e5&&x.c?x.c:null}catch{return null}};
async function agrega({nombre:n,...k}){const p=await api.crear('personas',{nombre:n});D.personas.push(p);S.per=p.id;S.dup=null;if(k.correo||k.telefono)await api.crear('contactos',{persona_id:p.id,...k});await refresca('{{Persona agregada}}')}
const F={
correo:async()=>{const c=$('c').value.trim().toLowerCase();S.correo=c;S.error='';
 try{await api.enviarCodigo(c);localStorage.setItem(ESPERA,JSON.stringify({c,t:Date.now()}));S.p='codigo';return true}catch(e){if(e instanceof api.SinRed)throw e;S.error=e.estado===429?'{{Espera un minuto antes de pedir otro código.}}':'{{No pudimos enviar el código. Revisa el correo e inténtalo otra vez.}}'}},
codigo:async()=>{S.error='';try{await api.usarCodigo(S.correo,$('c').value.replace(/\D/g,''))}catch(e){if(e instanceof api.SinRed)throw e;S.error=e.estado===429?'{{Demasiados intentos. Espera un minuto.}}':'{{Ese código no sirve o ya venció. Revísalo o pide otro.}}';return}olvidaEspera();await cargar();return true},
persona:async()=>{const n=$('pn').value.trim().replace(/\s+/g,' '),k={correo:$('pc').value.trim().toLowerCase()||null,telefono:$('pt').value.trim()||null};
 if(n.length<2)throw new Aviso('{{Escribe el nombre}}');
 if(k.correo&&D.contactos.some(c=>c.correo===k.correo&&c.persona_id!==S.per))throw new Aviso('{{Ese correo ya lo tiene otra persona}}');
 if(!S.per){const x={nombre:n,...k};if(parecidos(n).length){S.dup=x;return true}await agrega(x);return true}
 if(persona(S.per).nombre!==n)await api.cambiar('personas','id=eq.'+S.per,{nombre:n});
 const c=contacto(S.per);if(!c.persona_id){if(k.correo||k.telefono)await api.crear('contactos',{persona_id:S.per,...k})}else if(c.correo!==k.correo||c.telefono!==k.telefono)await api.cambiar('contactos','persona_id=eq.'+S.per,k);
 await refresca('{{Cambios guardados}}')},
grupo:async()=>{const x={nombre:$('gn').value.trim(),descripcion:$('gd').value.trim()},g=S.p==='grupo';if(x.nombre.length<2)throw new Aviso('{{Escribe el nombre}}');
 if([...D.grupos,...D.cerrados].some(y=>y.nombre===x.nombre&&!(g&&y.id===S.g)))throw new Aviso('{{Ya hay un grupo con ese nombre}}');
 if(g)await api.cambiar('grupos','id=eq.'+S.g,x);else{S.g=S.ult=(await api.crear('grupos',x)).id;S.p='grupo';S.t='gente'}
 await refresca(g?'{{Guardado}}':'{{Grupo creado}}');return !g},
evento:async()=>{const t=$('et').value.trim();if(t.length<2)throw new Aviso('{{Escribe qué es}}');const l=Array.from({length:+$('er').value},(_,i)=>({grupo_id:S.p==='grupo'?S.g:null,titulo:t,lugar:$('el').value.trim(),empieza:aISO(masDias($('ed').value,7*i),$('eh').value)}));
 await api.crear('eventos',l);await refresca(l.length>1?l.length+' {{fechas agregadas}}':'{{Fecha agregada}}')},
turno:async()=>{const t=$('tt').value.trim();if(t.length<2)throw new Aviso('{{Escribe en qué va a servir}}');avisa('turno',(await api.crear('turnos',{grupo_id:S.g,persona_id:$('tp').value,tarea:t,empieza:aISO($('td').value,$('th').value)})).id);await refresca('{{Turno puesto}}')},
aviso:async()=>{const t=$('av').value.trim();if(!t)return;D.avisos.unshift(await api.crear('avisos',{grupo_id:S.g,autor:D.yo.id,texto:t}));avisa('aviso',D.avisos[0].id);msj('{{Aviso publicado}}')},
abre:async()=>{const d=$('sd').value.trim().replace(/\s+/g,' '),m=$('sm').value;if(m==='Otro'&&d.length<2)throw new Aviso('{{Escribe el motivo en el detalle}}');
 D.seguimientos.unshift(await api.crear('seguimientos',{persona_id:S.sp,grupo_id:$('sg').value||null,motivo:m==='Otro'?d:m+(d?': '+d:''),responsable:$('sr').value||null}));avisa('seguimiento',D.seguimientos[0].id);S.p='seg';msj('{{Seguimiento abierto}}');return true},
archivo:async()=>{const a=$('ar').files[0],e=ext(a?.name||'');if(!a)return;
 if(!Object.hasOwn(TIPOS,e))throw new Aviso('{{Ese tipo de archivo no se puede subir. Usa PDF, foto, Word, Excel o PowerPoint.}}');
 if(a.size>MEGAS*1048576)throw new Aviso('{{Ese archivo pesa más de 15 MB. Busca uno más liviano.}}');
 if(!a.size)throw new Aviso('{{Ese archivo está vacío.}}');
 const g=S.g,n=($('an').value.trim()||a.name.slice(0,-e.length-1).trim()||trad('{{Archivo}}')).slice(0,160),ruta=`${g}/${crypto.randomUUID()}.${e}`;msj('{{Subiendo… No cierres la App.}}',120000);
 await api.subirArchivo(ruta,a,TIPOS[e]);
 try{D.archivos.unshift(await api.crear('archivos',{grupo_id:g,nombre:n,ruta,autor:D.yo.id}))}catch(x){api.borrarArchivo(ruta).catch(()=>{});throw x}
 msj('{{Archivo subido}}')},
pedir:async()=>{await api.funcion('pedir_llamada',{grupo:$('q').value||null});avisa('llamada');msj('{{Pedido enviado}}')}};
Object.assign(A,fam.A,carga.A,fotos.A,resp.A);Object.assign(F,fam.F,carga.F,fotos.F);
async function haz(accion,quien){
  if(ocupado)return; ocupado=true; const b=quien.matches('form')?quien.querySelector('.b'):quien; b.disabled=true;
  try{const r=await accion();if(r===NADA)b.disabled=false;else pinta(r)}
  catch(e){b.disabled=false;
    if(e instanceof api.SinSesion){apagaAvisos();cargado=0;D=null;fotos.olvida();vivo.olvida();S.p='entrar';S.error='{{Tu sesión terminó. Entra otra vez.}}';pinta(true)}
    else if(e instanceof api.SinRed){if(D||S.p==='entrar'||S.p==='codigo')msj('{{No hay conexión. No se guardó.}}');else{S.p='sinred';pinta(true)}}
    else if(e instanceof Aviso)msj(e.message);
    else if(e.codigo==='23505')msj('{{Eso ya existe. Cierra y abre la App para ver lo último.}}');
    else msj('{{No se pudo guardar. Inténtalo otra vez.}}')}
  finally{ocupado=false}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;
 if('seguro' in b.dataset&&!b.dataset.listo){const t=b.textContent;b.dataset.listo=1;b.textContent=trad('{{¿Seguro? Toca otra vez}}');setTimeout(()=>{delete b.dataset.listo;b.textContent=t},4000);return}
 haz(()=>A[b.dataset.a](b.dataset.v,b),b)});
document.addEventListener('change',e=>{const b=e.target.closest('[data-c]');if(b)haz(()=>A[b.dataset.c](b.dataset.v,b),b)});
const llano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
document.addEventListener('input',e=>{if(e.target.id==='bu')for(const x of $('lp').children)x.hidden=!llano(x.dataset.n).includes(llano(e.target.value.trim()))});
document.addEventListener('submit',e=>{e.preventDefault();haz(()=>F[e.target.dataset.f](e.target),e.target)});
// Al volver a la App se traen los cambios, sin borrar lo que se esté escribiendo.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&D&&!['abre','hijo','carga','foto'].includes(S.p)&&!$('ar')&&Date.now()-cargado>60000&&!['TEXTAREA','INPUT','SELECT'].includes(document.activeElement.tagName))haz(async()=>{await cargar()},$('n'))});

const ve=v=>{if(D&&['inicio','grupos','seg','familia','personas'].includes(v)&&(v!=='personas'||admin())&&(v!=='seg'||veoSeg())&&(v!=='familia'||D.fam))S.p=v};
const pide=/^#ver=(\w+)$/.exec(location.hash)?.[1];if(pide)history.replaceState(null,'',location.pathname);
navigator.serviceWorker?.addEventListener('message',e=>haz(async()=>{if(!D||['abre','hijo','carga','foto'].includes(S.p)||$('ar')?.files.length)return;await cargar();ve(e.data?.ver);return true},$('n')));
pinta(); const enlace=api.deEnlace();
if(enlace==='error')S.error='{{Ese enlace ya venció. Pide otro.}}';
if(api.haySesion()){olvidaEspera();haz(async()=>{await cargar();ve(pide);return true},$('v'))}else{const c=enlace==='error'?null:espera();if(c)S.correo=c;S.p=c?'codigo':'entrar';pinta()}
