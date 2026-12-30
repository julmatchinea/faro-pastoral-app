import C from './config.js';
import * as api from './api.js';
const I={inicio:'<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>',grupos:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-5 3-7 7-7s7 2 7 7M16 4a4 4 0 0 1 0 8M18 14c3 1 4 3 4 7"/>',cal:'<path d="M3 5h18v16H3zM3 10h18M8 2v5M16 2v5"/>',seg:'<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2C10 21 3 14 3 5c0-1 1-2 2-2z"/>',yo:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>'};
const $=x=>document.getElementById(x);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ini=n=>esc(n.trim().split(/\s+/).slice(0,2).map(x=>x[0].toUpperCase()).join(''));
const f=(d,o)=>new Intl.DateTimeFormat('es-US',{timeZone:C.zona,...o}).format(new Date(d));
const mayus=s=>s[0].toUpperCase()+s.slice(1);
const hora=d=>f(d,{hour:'numeric',minute:'2-digit'}), diaLargo=d=>mayus(f(d,{weekday:'long',day:'numeric',month:'long'}));
const fecha=d=>new Intl.DateTimeFormat('en-CA',{timeZone:C.zona}).format(new Date(d)), hoy=()=>fecha(Date.now());
const cuando=d=>`${fecha(d)===hoy()?'Hoy':fecha(d)===fecha(Date.now()-864e5)?'Ayer':f(d,{day:'numeric',month:'short'})}, ${hora(d)}`;
const foto=g=>/discipul/i.test(g.nombre)?'discipulado.jpg':'servidores.jpg';

let S={p:'cargando',t:'avisos',g:null,correo:'',error:''}, D=null, ocupado=false, cargado=0;
const persona=id=>D.personas.find(p=>p.id===id), nombre=(id,otro)=>persona(id)?.nombre||otro;
const grupo=id=>D.grupos.find(g=>g.id===id);
const miembros=g=>D.membresias.filter(m=>m.grupo_id===g), lideres=g=>miembros(g).filter(m=>m.rol==='lider').map(m=>nombre(m.persona_id,'')).filter(Boolean);
const dirijo=g=>D.membresias.some(m=>m.grupo_id===g&&m.persona_id===D.yo.id&&m.rol==='lider');
const pastor=()=>D.cargos.some(c=>c.persona_id===D.yo.id&&c.cargo==='pastor');
const soyLider=()=>D.membresias.some(m=>m.persona_id===D.yo.id&&m.rol==='lider');
const veoSeg=()=>pastor()||soyLider()||D.seguimientos.length>0;
const misGrupos=()=>D.membresias.filter(m=>m.persona_id===D.yo.id).map(m=>grupo(m.grupo_id)).filter(Boolean);
const porAtender=()=>D.seguimientos.filter(x=>!x.atendido), atendidosHoy=()=>D.seguimientos.filter(x=>x.atendido&&fecha(x.atendido)===hoy());

async function cargar(){
  const estado=await api.funcion('entrar'); if(estado!=='listo'){D=null;S.p=estado;return}
  const ayer=new Date(Date.now()-864e5).toISOString(), mes=fecha(Date.now()-60*864e5), T={
    personas:'select=id,nombre,usuario',contactos:'select=persona_id,telefono',cargos:'select=*',grupos:'select=*&activo=eq.true&order=nombre',membresias:'select=*',
    avisos:'select=*&order=creado.desc&limit=200',eventos:`select=*&empieza=gte.${ayer}&order=empieza&limit=200`,archivos:'select=*&order=creado.desc&limit=200',
    turnos:`select=*&empieza=gte.${ayer}&order=empieza&limit=500`,asistencia:`select=*&fecha=gte.${mes}&order=fecha.desc&limit=1000`,seguimientos:'select=*&order=creado.desc&limit=500'};
  const r=await Promise.all(Object.entries(T).map(async([t,q])=>[t,await api.lista(t,q)]));
  D=Object.fromEntries(r); const c=api.miCuenta(); D.yo=D.personas.find(p=>p.usuario===c); cargado=Date.now();
  if(['cargando','entrar','codigo','pendiente','inactiva','sinred'].includes(S.p)||(S.p==='grupo'&&!grupo(S.g)))S.p='inicio';
}
let reloj;const msj=t=>{$('m').innerHTML=`<div class="msj">${esc(t)}</div>`;clearTimeout(reloj);reloj=setTimeout(()=>$('m').innerHTML='',3200)};
const cab=(h,p)=>`<header class="cab"><div><h1>${esc(h)}</h1>${p?`<p>${esc(p)}</p>`:''}</div><img src="img/logo.png" alt="${esc(C.iglesia)}"></header>`;
const nada=t=>`<div class="caja"><p>${t}</p></div>`;
const tarj=g=>{const e=D.eventos.find(x=>x.grupo_id===g.id&&new Date(x.empieza)>Date.now());return `<button class="grupo" data-a="grupo" data-v="${g.id}" style="background-image:url(img/${foto(g)})"><span><b>${esc(g.nombre)}</b>${e?`${diaLargo(e.empieza)}, ${hora(e.empieza)}`:esc(g.descripcion)}</span></button>`};
const evento=e=>`<div class="fila"><div class="dia">${f(e.empieza,{day:'numeric'})}<small>${f(e.empieza,{month:'short'}).replace('.','').toUpperCase()}</small></div><div><b>${esc(e.titulo)}</b><small>${mayus(f(e.empieza,{weekday:'long'}))}, ${hora(e.empieza)}${e.grupo_id&&S.p==='cal'?' · '+esc(grupo(e.grupo_id)?.nombre):''}${e.lugar?' · '+esc(e.lugar):''}</small></div></div>`;
const portada=x=>`<div class="foto" style="height:330px;background-image:url(img/abrazo.jpg)"><div><h1>Aquí nadie camina solo</h1><p>${esc(C.iglesia)}</p></div></div><section>${x}</section>`;
const error=()=>S.error?`<p class="error" role="alert">${esc(S.error)}</p>`:'';

const P={
cargando:()=>portada('<p>Abriendo…</p>'),
sinred:()=>portada('<h2>No hay conexión</h2><p>Revisa tu internet e inténtalo otra vez.</p><div class="btns"><button class="b b1" data-a="otra">Intentar otra vez</button></div>'),
entrar:()=>portada(`<form data-f="correo"><label for="c">Tu correo</label><input type="email" id="c" required autocomplete="email" placeholder="nombre@correo.com" value="${esc(S.correo)}">${error()}<div class="btns"><button class="b b1">Enviarme un código</button></div></form><p class="nota sep">Sin contraseñas que recordar.</p>`),
codigo:()=>portada(`<form data-f="codigo"><label for="c">Escribe el código que te enviamos</label><input type="text" id="c" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" placeholder="6 números">${error()}<div class="btns"><button class="b b1">Entrar</button></div></form><p class="nota sep">Lo enviamos a ${esc(S.correo)}. Si no lo ves, mira en el correo no deseado.</p><button class="enlace" data-a="otroCorreo">Usar otro correo</button>`),
pendiente:()=>portada('<h2>Tu acceso está en revisión</h2><p>Todavía no encontramos tu correo en la lista de la iglesia. Ya avisamos a administración. Cuando te aprueben, vuelve a abrir la App.</p><div class="btns"><button class="b b1" data-a="otra">Revisar otra vez</button><button class="b b2" data-a="salir">Salir</button></div>'),
inactiva:()=>portada('<h2>Tu acceso está cerrado</h2><p>Habla con la oficina de la iglesia si crees que es un error.</p><div class="btns"><button class="b b2" data-a="salir">Salir</button></div>'),
inicio:()=>{if(pastor())return panel();const t=D.turnos.find(x=>x.persona_id===D.yo.id&&new Date(x.empieza)>Date.now()),g=misGrupos();
 return `${cab('Hola, '+D.yo.nombre.split(' ')[0],C.iglesia)}<section><h2>Tu próximo servicio</h2>${t?`<div class="caja"><h3>${diaLargo(t.empieza)}</h3><p>${esc(t.tarea)}, ${hora(t.empieza)} · ${esc(grupo(t.grupo_id)?.nombre)}</p>${t.respuesta?`<p class="hecho">${t.respuesta==='confirmo'?'Confirmado. ¡Gracias por servir!':'Tu líder verá que no puedes.'}</p><div class="btns"><button class="b b2" data-a="voy" data-v="${t.id}" data-w="">Cambiar respuesta</button></div>`:`<div class="btns"><button class="b b1" data-a="voy" data-v="${t.id}" data-w="confirmo">Confirmo</button><button class="b b2" data-a="voy" data-v="${t.id}" data-w="no_puedo">No puedo</button></div>`}</div>`:nada('Por ahora no tienes turnos.')}</section>${veoSeg()?`<section><h2>Personas por atender</h2><button class="caja" style="width:100%;display:block" data-a="ir" data-v="seg"><h3>${porAtender().length}</h3><p>Toca para ver a quién llamar</p></button></section>`:''}<section><h2>Mis grupos</h2>${g.map(tarj).join('')||nada('Todavía no estás en un grupo.')}</section>`},
grupos:()=>{const g=pastor()?D.grupos:misGrupos();return `${cab(pastor()?'Todos los grupos':'Mis grupos')}<section>${g.map(tarj).join('')||nada('Todavía no hay grupos.')}</section>`},
grupo:()=>{const g=grupo(S.g),lid=pastor()||dirijo(g.id),l=lideres(g.id),t=[['avisos','Avisos'],['fechas','Fechas'],['archivos','Archivos'],...(lid?[['asist','Asistencia']]:[])];
 const c={
 avisos:()=>(lid?`<form class="caja" data-f="aviso"><label for="av">Escribir al grupo</label><textarea id="av" rows="2" maxlength="2000" required placeholder="Tu aviso"></textarea><div class="btns"><button class="b b3">Publicar aviso</button></div></form>`:'')+(D.avisos.filter(a=>a.grupo_id===g.id).map(a=>`<div class="caja"><b>${esc(nombre(a.autor,'Equipo pastoral'))}</b> <span class="nota">${cuando(a.creado)}</span><p class="tx">${esc(a.texto)}</p></div>`).join('')||nada('Todavía no hay avisos.')),
 fechas:()=>{const e=D.eventos.filter(x=>x.grupo_id===g.id),u=D.turnos.filter(x=>x.grupo_id===g.id);return (e.length?`<div class="caja">${e.map(evento).join('')}</div>`:nada('No hay fechas próximas.'))+(u.length?`<h2>Quién sirve</h2><div class="caja">${u.map(x=>`<div class="fila"><div class="ini">${ini(nombre(x.persona_id,'?'))}</div><div><b>${esc(nombre(x.persona_id,''))}</b><small>${esc(x.tarea)} · ${f(x.empieza,{day:'numeric',month:'short'})}, ${hora(x.empieza)}<br>${{confirmo:'Confirmó',no_puedo:'No puede: busca quién cubra'}[x.respuesta]||'Sin contestar'}</small></div></div>`).join('')}</div>`:'')},
 archivos:()=>{const a=D.archivos.filter(x=>x.grupo_id===g.id);return a.length?`<div class="caja">${a.map(x=>`<div class="fila"><div class="tipo">${esc((x.ruta.split('.').pop()||'').slice(0,4).toUpperCase())}</div><div><b>${esc(x.nombre)}</b><small>${cuando(x.creado)}</small></div></div>`).join('')}</div>`:nada('Todavía no hay archivos.')},
 asist:()=>{const m=miembros(g.id).filter(x=>persona(x.persona_id)).sort((a,b)=>nombre(a.persona_id).localeCompare(nombre(b.persona_id),'es')),r=p=>D.asistencia.find(a=>a.grupo_id===g.id&&a.persona_id===p&&a.fecha===hoy());
  return `<h2>¿Quién vino hoy?</h2><div class="caja">${m.map(x=>{const a=r(x.persona_id),n=nombre(x.persona_id);return `<div class="fila"><div class="ini">${ini(n)}</div><div><b>${esc(n)}</b></div><button class="marca" data-a="vino" data-v="${x.persona_id}" aria-pressed="${!!a?.vino}" aria-label="${esc(n)}: ${a?a.vino?'vino':'faltó':'sin marcar'}">${a?a.vino?'Vino':'Faltó':'Marcar'}</button></div>`}).join('')}</div><p class="nota">Vinieron ${m.filter(x=>r(x.persona_id)?.vino).length} de ${m.length}. Se guarda solo.</p>`}};
 return `<div class="foto" style="background-image:url(img/${foto(g)})"><button class="volver" data-a="ir" data-v="grupos">Volver</button><div><h1>${esc(g.nombre)}</h1><p>${l.length?'Líder: '+esc(l.join(', ')):'Sin líder todavía'}</p></div></div><div class="pest" role="tablist">${t.map(x=>`<button role="tab" aria-selected="${S.t===x[0]}" data-a="pest" data-v="${x[0]}">${x[1]}</button>`).join('')}</div><section>${c[S.t]()}</section>`},
cal:()=>`${cab('Calendario',mayus(f(Date.now(),{month:'long',year:'numeric'})))}<section>${D.eventos.length?`<div class="caja">${D.eventos.map(evento).join('')}</div>`:nada('No hay fechas próximas.')}</section>`,
seg:()=>{const v=porAtender(),h=atendidosHoy(),pas=pastor();return `${cab('Seguimiento',pas?'Toda la iglesia':'Solo lo que te toca')}<section><h2>${v.length?'Por atender: '+v.length:'Todos atendidos'}</h2>${v.map(x=>{const tel=D.contactos.find(c=>c.persona_id===x.persona_id)?.telefono;
 return `<div class="caja"><h3>${esc(nombre(x.persona_id,'Persona de la iglesia'))}</h3><p class="motivo">${esc(x.motivo)}</p><p>${esc(x.grupo_id?grupo(x.grupo_id)?.nombre||'Grupo cerrado':'Sin grupo')} · ${x.responsable?'Responsable: '+esc(nombre(x.responsable,'equipo pastoral')):'Sin asignar'}</p>${tel?`<p><a href="tel:${esc(tel.replace(/[^\d+]/g,''))}">Llamar al ${esc(tel)}</a></p>`:''}${pas&&!x.responsable?`<div class="sep"><label for="r${x.id}">Asignar a</label><select id="r${x.id}" data-c="asignar" data-v="${x.id}"><option value="">Elegir…</option>${candidatos(x).map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div>`:''}<div class="btns"><button class="b b1" data-a="hecho" data-v="${x.id}" data-w="llamada">Ya llamé</button><button class="b b2" data-a="hecho" data-v="${x.id}" data-w="visita">Ya visité</button></div></div>`}).join('')}${h.length?`<h2 style="margin-top:22px">Atendidos hoy</h2><div class="caja">${h.map(x=>{const n=nombre(x.persona_id,'Persona de la iglesia');return `<div class="fila"><div class="ini" style="background:var(--ok)">${ini(n)}</div><div><b>${esc(n)}</b><small>${esc(x.motivo)} · ${hora(x.atendido)}</small></div></div>`}).join('')}</div>`:''}<p class="nota">Lo que se anota aquí solo lo ven el líder del grupo, la persona responsable y los pastores.</p></section>`},
yo:()=>{const g=misGrupos();return `${cab('Mi cuenta')}<section><div class="caja"><div class="fila"><div class="ini">${ini(D.yo.nombre)}</div><div><b>${esc(D.yo.nombre)}</b><small>${pastor()?'Supervisión pastoral':soyLider()?'Líder de '+esc(g.filter(x=>dirijo(x.id)).map(x=>x.nombre).join(', ')):'Miembro'}</small></div></div></div>${pastor()?'':`<form class="caja" data-f="pedir"><h3>¿Necesitas hablar con un pastor?</h3><p>Pide una llamada.</p><div class="sep"><label for="q">¿Quién puede verlo?</label><select id="q">${g.filter(x=>!dirijo(x.id)).map(x=>`<option value="${x.id}">Pastores y líder: ${esc(x.nombre)}</option>`).join('')}<option value="">Solo los pastores</option></select></div><div class="btns"><button class="b b3">Pedir una llamada</button></div></form>`}<div class="btns"><button class="b b2" data-a="salir">Salir</button></div></section>`}};
const candidatos=x=>{const s=new Set([...D.cargos.filter(c=>c.cargo==='pastor').map(c=>c.persona_id),...D.membresias.filter(m=>m.rol==='lider'&&(!x.grupo_id||m.grupo_id===x.grupo_id)).map(m=>m.persona_id)]);s.delete(x.persona_id);return [...s].map(persona).filter(Boolean)};
function panel(){const v=porAtender(),u=D.asistencia[0]?.fecha,a=D.asistencia.filter(x=>x.fecha===u);
 return `${cab('Panel pastoral',C.iglesia)}<section><div class="nums"><button style="background:var(--alerta)" data-a="ir" data-v="seg"><b>${v.length}</b><span>personas por atender</span></button><button style="background:var(--ok)" data-a="ir" data-v="seg"><b>${atendidosHoy().length}</b><span>atendidas hoy</span></button><button style="background:var(--marca)" data-a="ir" data-v="grupos"><b>${a.filter(x=>x.vino).length}/${a.length}</b><span>${u?'asistieron, '+f(u+'T12:00:00Z',{day:'numeric',month:'short'}):'sin asistencia todavía'}</span></button><button style="background:var(--vivo);color:var(--marca-os)" data-a="ir" data-v="seg"><b>${v.filter(x=>!x.responsable).length}</b><span>sin responsable</span></button></div></section><section><h2>Atender primero</h2>${v.length?`<div class="caja">${v.slice(0,3).map(x=>{const n=nombre(x.persona_id,'?');return `<button class="fila" data-a="ir" data-v="seg"><div class="ini">${ini(n)}</div><div><b>${esc(n)}</b><small>${esc(x.motivo)} · ${esc(x.responsable?nombre(x.responsable,''):'Sin asignar')}</small></div></button>`}).join('')}</div>`:nada('Todos están atendidos.')}</section>`}

function pinta(arriba){
  $('v').innerHTML=P[S.p](); const dentro=D&&['inicio','grupos','grupo','cal','seg','yo'].includes(S.p);
  $('n').style.display=dentro?'':'none';
  if(dentro)$('n').innerHTML=[['inicio','Inicio'],['grupos','Grupos'],...(veoSeg()?[['seg','Seguimiento']]:[]),['cal','Calendario'],['yo','Yo']].map(x=>`<button data-a="ir" data-v="${x[0]}" ${S.p===x[0]||(S.p==='grupo'&&x[0]==='grupos')?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${I[x[0]]}</svg>${x[1]}</button>`).join('');
  if(arriba)$('v').scrollTop=0;
}
const cambia=(t,x)=>{const i=D[t].findIndex(y=>y.id===x.id);D[t][i]=x};
// Acciones. Las que devuelven true vuelven arriba.
const A={
ir:v=>{S.p=v;return true},grupo:v=>{S.p='grupo';S.g=v;S.t='avisos';return true},pest:v=>{S.t=v},
otroCorreo:()=>{S.p='entrar';S.error='';return true},otra:async()=>{await cargar();return true},
salir:async()=>{D=null;S={p:'entrar',t:'avisos',g:null,correo:'',error:''};pinta(true);await api.salir();return true},
voy:async(v,b)=>{cambia('turnos',await api.cambiar('turnos','id=eq.'+v,{respuesta:b.dataset.w||null}))},
vino:async v=>{const x={grupo_id:S.g,persona_id:v,fecha:hoy()},i=D.asistencia.findIndex(a=>a.grupo_id===x.grupo_id&&a.persona_id===v&&a.fecha===x.fecha);
 if(i<0)D.asistencia.unshift(await api.crear('asistencia',{...x,vino:true}));
 else D.asistencia[i]=await api.cambiar('asistencia',`grupo_id=eq.${x.grupo_id}&persona_id=eq.${v}&fecha=eq.${x.fecha}`,{vino:!D.asistencia[i].vino})},
hecho:async(v,b)=>{await api.crear('atenciones',{seguimiento_id:v,tipo:b.dataset.w,autor:D.yo.id});cambia('seguimientos',await api.cambiar('seguimientos','id=eq.'+v,{atendido:new Date().toISOString()}));msj('Anotado')},
asignar:async(v,b)=>{if(!b.value)return;cambia('seguimientos',await api.cambiar('seguimientos','id=eq.'+v,{responsable:b.value}));msj('Asignado')}};
const F={
correo:async()=>{const c=$('c').value.trim().toLowerCase();S.correo=c;S.error='';
 try{await api.enviarCodigo(c);S.p='codigo';return true}catch(e){if(e instanceof api.SinRed)throw e;S.error=e.estado===429?'Espera un minuto antes de pedir otro código.':'No pudimos enviar el código. Revisa el correo e inténtalo otra vez.'}},
codigo:async()=>{S.error='';try{await api.usarCodigo(S.correo,$('c').value.replace(/\D/g,''))}catch(e){if(e instanceof api.SinRed)throw e;S.error=e.estado===429?'Demasiados intentos. Espera un minuto.':'Ese código no sirve o ya venció. Revísalo o pide otro.';return}await cargar();return true},
aviso:async()=>{const t=$('av').value.trim();if(!t)return;D.avisos.unshift(await api.crear('avisos',{grupo_id:S.g,autor:D.yo.id,texto:t}));msj('Aviso publicado')},
pedir:async()=>{await api.funcion('pedir_llamada',{grupo:$('q').value||null});msj('Pedido enviado')}};
async function haz(accion,quien){
  if(ocupado)return; ocupado=true; const b=quien.matches('form')?quien.querySelector('.b'):quien; b.disabled=true;
  try{pinta(await accion())}
  catch(e){b.disabled=false;
    if(e instanceof api.SinSesion){D=null;S.p='entrar';S.error='Tu sesión terminó. Entra otra vez.';pinta(true)}
    else if(e instanceof api.SinRed){if(D||S.p==='entrar'||S.p==='codigo')msj('No hay conexión. No se guardó.');else{S.p='sinred';pinta(true)}}
    else msj('No se pudo guardar. Inténtalo otra vez.')}
  finally{ocupado=false}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)haz(()=>A[b.dataset.a](b.dataset.v,b),b)});
document.addEventListener('change',e=>{const b=e.target.closest('[data-c]');if(b)haz(()=>A[b.dataset.c](b.dataset.v,b),b)});
document.addEventListener('submit',e=>{e.preventDefault();haz(()=>F[e.target.dataset.f](),e.target)});
// Al volver a la App se traen los cambios, sin borrar lo que se esté escribiendo.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&D&&Date.now()-cargado>60000&&!['TEXTAREA','INPUT','SELECT'].includes(document.activeElement.tagName))haz(async()=>{await cargar()},$('n'))});

pinta(); const enlace=api.deEnlace();
if(enlace==='error')S.error='Ese enlace ya venció. Pide otro.';
if(api.haySesion())haz(async()=>{await cargar();return true},$('v'));else{S.p='entrar';pinta()}
