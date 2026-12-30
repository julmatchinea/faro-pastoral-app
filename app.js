import C from './config.js';
import * as api from './api.js?v=3';
class Aviso extends Error{} // mensaje que se le enseña a la persona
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

// De «fecha y hora de la iglesia» a hora universal, aunque el teléfono esté en otra zona o cambie el horario.
function aISO(dia,h){const quiero=Date.parse(`${dia}T${h}:00Z`);let t=quiero;
 for(let i=0;i<2;i++){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:C.zona,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));t+=quiero-Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`)}
 return new Date(t).toISOString()}
const masDias=(dia,n)=>new Date(Date.parse(dia+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);

let S={p:'cargando',t:'avisos',g:null,correo:'',error:''}, D=null, ocupado=false, cargado=0;
const persona=id=>D.personas.find(p=>p.id===id), nombre=(id,otro)=>persona(id)?.nombre||otro;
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
  const estado=await api.funcion('entrar'); if(estado!=='listo'){D=null;S.p=estado;return}
  const ayer=new Date(Date.now()-864e5).toISOString(), mes=fecha(Date.now()-60*864e5), T={
    cargos:'select=*',grupos:'select=*&order=nombre',solicitudes_acceso:'select=*&order=creado',
    avisos:'select=*&order=creado.desc&limit=200',eventos:`select=*&empieza=gte.${ayer}&order=empieza&limit=200`,archivos:'select=*&order=creado.desc&limit=200',
    turnos:`select=*&empieza=gte.${ayer}&order=empieza&limit=500`,asistencia:`select=*&fecha=gte.${mes}&order=fecha.desc&limit=1000`,seguimientos:'select=*&order=creado.desc&limit=500'};
  const TODO={personas:'select=id,nombre,usuario,activa&order=id',contactos:'select=*&order=persona_id',membresias:'select=*&order=grupo_id,persona_id'};
  const r=await Promise.all([...Object.entries(T).map(async([t,q])=>[t,await api.lista(t,q)]),...Object.entries(TODO).map(async([t,q])=>[t,await api.listaTodo(t,q)])]);
  D=Object.fromEntries(r); D.cerrados=D.grupos.filter(g=>!g.activo); D.grupos=D.grupos.filter(g=>g.activo); const c=api.miCuenta(); D.yo=D.personas.find(p=>p.usuario===c); cargado=Date.now();
  if(['cargando','entrar','codigo','pendiente','inactiva','sinred'].includes(S.p)||(S.p==='grupo'&&!grupo(S.g)))S.p='inicio';
}
// Después de guardar algo en administración se vuelve a leer todo. Si falla la lectura, lo guardado ya está guardado.
async function refresca(t){try{await cargar()}catch(e){if(e instanceof api.SinSesion)throw e}if(t)msj(t)}
let reloj;const msj=(t,ms=3200)=>{$('m').innerHTML=`<div class="msj">${esc(t)}</div>`;clearTimeout(reloj);reloj=setTimeout(()=>$('m').innerHTML='',ms)};
const cab=(h,p)=>`<header class="cab"><div><h1>${esc(h)}</h1>${p?`<p>${esc(p)}</p>`:''}</div><img src="img/logo.png" alt="${esc(C.iglesia)}"></header>`;
const nada=t=>`<div class="caja"><p>${t}</p></div>`;
const tarj=g=>{const e=D.eventos.find(x=>x.grupo_id===g.id&&new Date(x.empieza)>Date.now());return `<button class="grupo" data-a="grupo" data-v="${g.id}" style="background-image:url(img/${foto(g)})"><span><b>${esc(g.nombre)}</b>${e?`${diaLargo(e.empieza)}, ${hora(e.empieza)}`:esc(g.descripcion)}</span></button>`};
const quita=(a,v,t='Quitar')=>`<button class="quita" data-a="${a}" data-v="${v}" data-seguro>${t}</button>`;
const puedeEvento=e=>pastor()||(e.grupo_id?dirijo(e.grupo_id):admin());
const evento=e=>`<div class="fila"><div class="dia">${f(e.empieza,{day:'numeric'})}<small>${f(e.empieza,{month:'short'}).replace('.','').toUpperCase()}</small></div><div><b>${esc(e.titulo)}</b><small>${mayus(f(e.empieza,{weekday:'long'}))}, ${hora(e.empieza)}${e.grupo_id&&S.p==='cal'?' · '+esc(grupo(e.grupo_id)?.nombre):''}${e.lugar?' · '+esc(e.lugar):''}</small></div>${puedeEvento(e)?quita('quitaEvento',e.id):''}</div>`;
const portada=x=>`<div class="foto" style="height:330px;background-image:url(img/abrazo.jpg)"><div><h1>Aquí nadie camina solo</h1><p>${esc(C.iglesia)}</p></div></div><section>${x}</section>`;
const diaHora=(id)=>`<div class="dos campo"><div><label for="${id}d">Día</label><input type="date" id="${id}d" required min="${hoy()}"></div><div><label for="${id}h">Hora</label><input type="time" id="${id}h" required></div></div>`;
const nuevaFecha=t=>`<details class="caja"><summary>${t}</summary><form data-f="evento"><div class="campo"><label for="et">¿Qué es?</label><input type="text" id="et" required minlength="2" maxlength="160" placeholder="Reunión, ensayo, clase…"></div>${diaHora('e')}<div class="campo"><label for="el">Lugar (si hace falta)</label><input type="text" id="el" maxlength="160"></div><div class="campo"><label for="er">Repetir</label><select id="er"><option value="1">Solo ese día</option><option value="4">Cada semana, 4 semanas</option><option value="12">Cada semana, 12 semanas</option></select></div><div class="btns"><button class="b b1">Agregar fecha</button></div></form></details>`;
const filaPersona=(p,extra='')=>`<div class="fila" data-n="${esc(p.nombre.toLowerCase())}"><button class="fila" style="padding:0;border:0" data-a="persona" data-v="${p.id}"><div class="ini">${ini(p.nombre)}</div><div><b>${esc(p.nombre)}</b><small>${esc(detalle(p))}</small></div></button>${extra}</div>`;
const detalle=p=>[!p.activa&&'Acceso cerrado',D.cargos.some(c=>c.persona_id===p.id&&c.cargo==='pastor')?'Pastor':D.cargos.some(c=>c.persona_id===p.id)&&'Administración',D.membresias.filter(m=>m.persona_id===p.id&&grupo(m.grupo_id)).map(m=>grupo(m.grupo_id).nombre+(m.rol==='lider'?' (líder)':'')).join(', ')].filter(Boolean).join(' · ')||'Sin grupo';
const administrar=()=>admin()?`<section><h2>Administrar</h2><div class="caja"><button class="fila" data-a="ir" data-v="personas"><div class="ini">${D.personas.length}</div><div><b>Personas</b><small>${D.solicitudes_acceso.length?`${D.solicitudes_acceso.length} esperan que les den acceso`:'Agregar, corregir y dar acceso'}</small></div></button><button class="fila" data-a="ir" data-v="grupos"><div class="ini">${D.grupos.length}</div><div><b>Grupos</b><small>Crear grupos y poner a su gente</small></div></button></div></section>`:'';
// Archivos que se pueden subir. Los que el teléfono sabe enseñar se abren; los de Office se bajan.
const TIPOS={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'},SEVE=['pdf','jpg','jpeg','png','webp'],MEGAS=15;
const ext=n=>(/\.([^.\/]+)$/.exec(n)?.[1]||'').toLowerCase();
const error=()=>S.error?`<p class="error" role="alert">${esc(S.error)}</p>`:'';

const P={
cargando:()=>portada('<p>Abriendo…</p>'),
sinred:()=>portada('<h2>No hay conexión</h2><p>Revisa tu internet e inténtalo otra vez.</p><div class="btns"><button class="b b1" data-a="otra">Intentar otra vez</button></div>'),
entrar:()=>portada(`<form data-f="correo"><label for="c">Tu correo</label><input type="email" id="c" required autocomplete="email" placeholder="nombre@correo.com" value="${esc(S.correo)}">${error()}<div class="btns"><button class="b b1">Enviarme un código</button></div></form><p class="nota sep">Sin contraseñas que recordar.</p>`),
codigo:()=>portada(`<form data-f="codigo"><label for="c">Escribe el código que te enviamos</label><input type="text" id="c" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" placeholder="8 números">${error()}<div class="btns"><button class="b b1">Entrar</button></div></form><p class="nota sep">Lo enviamos a ${esc(S.correo)}. Si no lo ves, mira en el correo no deseado.</p><button class="enlace" data-a="otroCorreo">Usar otro correo</button>`),
pendiente:()=>portada('<h2>Tu acceso está en revisión</h2><p>Todavía no encontramos tu correo en la lista de la iglesia. Ya avisamos a administración. Cuando te aprueben, vuelve a abrir la App.</p><div class="btns"><button class="b b1" data-a="otra">Revisar otra vez</button><button class="b b2" data-a="salir">Salir</button></div>'),
inactiva:()=>portada('<h2>Tu acceso está cerrado</h2><p>Habla con la oficina de la iglesia si crees que es un error.</p><div class="btns"><button class="b b2" data-a="salir">Salir</button></div>'),
inicio:()=>{if(pastor())return panel();const t=D.turnos.find(x=>x.persona_id===D.yo.id&&new Date(x.empieza)>Date.now()),g=misGrupos();
 return `${cab('Hola, '+D.yo.nombre.split(' ')[0],C.iglesia)}<section><h2>Tu próximo servicio</h2>${t?`<div class="caja"><h3>${diaLargo(t.empieza)}</h3><p>${esc(t.tarea)}, ${hora(t.empieza)} · ${esc(grupo(t.grupo_id)?.nombre)}</p>${t.respuesta?`<p class="hecho">${t.respuesta==='confirmo'?'Confirmado. ¡Gracias por servir!':'Tu líder verá que no puedes.'}</p><div class="btns"><button class="b b2" data-a="voy" data-v="${t.id}" data-w="">Cambiar respuesta</button></div>`:`<div class="btns"><button class="b b1" data-a="voy" data-v="${t.id}" data-w="confirmo">Confirmo</button><button class="b b2" data-a="voy" data-v="${t.id}" data-w="no_puedo">No puedo</button></div>`}</div>`:nada('Por ahora no tienes turnos.')}</section>${veoSeg()?`<section><h2>Personas por atender</h2><button class="caja" style="width:100%;display:block" data-a="ir" data-v="seg"><h3>${porAtender().length}</h3><p>Toca para ver a quién llamar</p></button></section>`:''}<section><h2>Mis grupos</h2>${g.map(tarj).join('')||nada('Todavía no estás en un grupo.')}</section>${administrar()}`},
grupos:()=>{const a=admin(),g=a?D.grupos:misGrupos();return `${cab(a?'Todos los grupos':'Mis grupos')}<section>${a?`<details class="caja"><summary>Crear un grupo</summary><form data-f="grupo"><div class="campo"><label for="gn">Nombre</label><input type="text" id="gn" required minlength="2" maxlength="120"></div><div class="campo"><label for="gd">Descripción corta</label><input type="text" id="gd" maxlength="160"></div><div class="btns"><button class="b b1">Crear grupo</button></div></form></details>`:''}${g.map(tarj).join('')||nada('Todavía no hay grupos.')}${a&&D.cerrados.length?`<h2>Grupos cerrados</h2><div class="caja">${D.cerrados.map(x=>`<div class="fila"><div><b>${esc(x.nombre)}</b></div><button class="enlace" data-a="abrirGrupo" data-v="${x.id}">Abrir otra vez</button></div>`).join('')}</div>`:''}</section>`},
personas:()=>`${cab('Personas',D.personas.length+' en la lista')}<section>${D.solicitudes_acceso.length?`<h2>Piden acceso</h2><div class="caja">${D.solicitudes_acceso.map(x=>`<div class="fila"><div><b style="overflow-wrap:anywhere">${esc(x.correo)}</b><small>${cuando(x.creado)}</small><br><button class="enlace" data-a="nueva" data-v="${esc(x.correo)}">Agregar a la lista</button></div>${quita('quitaSolicitud',x.usuario)}</div>`).join('')}</div><p class="nota" style="margin-bottom:14px">Agrega solo a quien conoces. Si la persona ya está en la lista, ábrela y corrige su correo.</p>`:''}<div class="btns" style="margin:0 0 14px"><button class="b b3" data-a="nueva" data-v="">Agregar una persona</button></div><label for="bu">Buscar</label><input type="search" id="bu" placeholder="Nombre" autocomplete="off"><div class="caja sep" id="lp">${orden(D.personas).map(p=>filaPersona(p)).join('')}</div></section>`,
persona:()=>{const p=persona(S.per),c=p?contacto(p.id):{correo:S.nuevoCorreo},pas=pastor(),yo=p?.id===D.yo.id,ed=!p||pas||!protegida(p.id),m=p?D.membresias.filter(x=>x.persona_id===p.id&&grupo(x.grupo_id)):[],libres=D.grupos.filter(g=>!m.some(x=>x.grupo_id===g.id)),cargo=p&&(D.cargos.filter(x=>x.persona_id===p.id).map(x=>x.cargo).sort().pop()||''),no=ed?'':'disabled';
 return `${cab(p?p.nombre:'Persona nueva')}<section><button class="enlace" data-a="ir" data-v="personas">‹ Todas las personas</button><form class="caja" data-f="persona"><label for="pn">Nombre y apellido</label><input type="text" id="pn" required minlength="2" maxlength="120" value="${esc(p?.nombre)}" ${no}><div class="campo"><label for="pc">Correo</label><input type="email" id="pc" value="${esc(c.correo)}" ${no}><p class="nota">Con este correo entra a la App. Sin correo, está en la lista pero no puede entrar.</p></div><div class="campo"><label for="pt">Teléfono</label><input type="tel" id="pt" maxlength="30" value="${esc(c.telefono)}" ${no}></div>${ed?`<div class="btns"><button class="b b1">${p?'Guardar cambios':'Agregar persona'}</button></div>`:'<p class="nota sep">Es líder o tiene un cargo: solo un pastor puede cambiar estos datos.</p>'}</form>
 ${p?`<h2>Sus grupos</h2><div class="caja">${m.map(x=>{const g=grupo(x.grupo_id);return `<div class="fila"><div><b>${esc(g.nombre)}</b><small>${x.rol==='lider'?'Líder':'Miembro'}</small>${pas?`<br><button class="enlace" data-a="rol" data-v="${g.id}" data-w="${x.rol==='lider'?'miembro':'lider'}" ${x.rol==='lider'?'':'data-seguro'}>${x.rol==='lider'?'Pasar a miembro':'Nombrar líder'}</button>`:''}</div>${pas||x.rol!=='lider'?quita('saca',g.id+' '+p.id,'Sacar'):''}</div>`}).join('')||'<p>Todavía no está en un grupo.</p>'}${m.length?'<p class="nota sep">Al sacar a alguien se borran su asistencia y sus turnos de ese grupo.</p>':''}${libres.length?`<div class="campo"><label for="pg">Poner en un grupo</label><select id="pg" data-c="mete" data-v="${p.id}"><option value="">Elegir…</option>${libres.map(g=>`<option value="${g.id}">${esc(g.nombre)}</option>`).join('')}</select></div>`:''}</div>
 ${pas&&!yo?`<h2>Permisos</h2><div class="caja"><label for="pr">Cargo</label><select id="pr"><option value="">Ninguno</option><option value="admin" ${cargo==='admin'?'selected':''}>Administración: personas y grupos</option><option value="pastor" ${cargo==='pastor'?'selected':''}>Pastor: ve toda la iglesia</option></select><div class="btns"><button class="b b2" data-a="cargo" data-v="${p.id}" data-seguro>Guardar cargo</button></div></div>`:''}
 ${pas&&!yo&&p.activa?`<div class="btns"><button class="b b1" data-a="abrirSeg" data-v="${p.id}">Abrir un seguimiento</button></div>`:''}${ed&&!yo?`<div class="btns"><button class="b ${p.activa?'b4':'b2'}" data-a="acceso" data-v="${p.id}" ${p.activa?'data-seguro':''}>${p.activa?'Cerrar su acceso':'Abrir su acceso'}</button></div><p class="nota sep">${p.activa?'Cerrar el acceso no borra nada: solo deja de poder entrar.':'Ahora no puede entrar a la App.'}</p>`:''}`:''}</section>`},
grupo:()=>{const g=grupo(S.g),lid=pastor()||dirijo(g.id),l=lideres(g.id),dentro=pastor()||enGrupo(g.id),t=[...(dentro?[['avisos','Avisos']]:[]),['fechas','Fechas'],...(dentro?[['archivos','Archivos']]:[]),...(lid?[['asist','Asistencia']]:[]),...(admin()?[['gente','Personas']]:[])];if(!t.some(x=>x[0]===S.t))S.t=t[0][0];
 const c={
 avisos:()=>(lid?`<form class="caja" data-f="aviso"><label for="av">Escribir al grupo</label><textarea id="av" rows="2" maxlength="2000" required placeholder="Tu aviso"></textarea><div class="btns"><button class="b b3">Publicar aviso</button></div></form>`:'')+(D.avisos.filter(a=>a.grupo_id===g.id).map(a=>`<div class="caja"><b>${esc(nombre(a.autor,'Equipo pastoral'))}</b> <span class="nota">${cuando(a.creado)}</span><p class="tx">${esc(a.texto)}</p>${lid?quita('quitaAviso',a.id):''}</div>`).join('')||nada('Todavía no hay avisos.')),
 fechas:()=>{const e=D.eventos.filter(x=>x.grupo_id===g.id),u=D.turnos.filter(x=>x.grupo_id===g.id);return (lid?nuevaFecha('Agregar una fecha'):'')+(e.length?`<div class="caja">${e.map(evento).join('')}</div>`:nada('No hay fechas próximas.'))+(lid?`<details class="caja"><summary>Poner un turno</summary><form data-f="turno"><div class="campo"><label for="tp">¿Quién sirve?</label><select id="tp" required><option value="">Elegir…</option>${orden(miembros(g.id).map(m=>persona(m.persona_id)).filter(p=>p?.activa)).map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div><div class="campo"><label for="tt">¿En qué?</label><input type="text" id="tt" required minlength="2" maxlength="160" placeholder="Bienvenida, sonido, café…"></div>${diaHora('t')}<div class="btns"><button class="b b1">Poner turno</button></div></form></details>`:'')+(u.length?`<h2>Quién sirve</h2><div class="caja">${u.map(x=>`<div class="fila"><div class="ini">${ini(nombre(x.persona_id,'?'))}</div><div><b>${esc(nombre(x.persona_id,''))}</b><small>${esc(x.tarea)} · ${f(x.empieza,{day:'numeric',month:'short'})}, ${hora(x.empieza)}<br>${{confirmo:'Confirmó',no_puedo:'No puede: busca quién cubra'}[x.respuesta]||'Sin contestar'}</small></div>${lid?quita('quitaTurno',x.id):''}</div>`).join('')}</div>`:'')},
 gente:()=>{const m=miembros(g.id),d=new Set(m.map(x=>x.persona_id)),fuera=orden(D.personas.filter(p=>!d.has(p.id)&&p.activa));return `<div class="caja">${orden(m.map(x=>persona(x.persona_id)).filter(Boolean)).map(p=>filaPersona(p,pastor()||m.find(x=>x.persona_id===p.id).rol!=='lider'?quita('saca',g.id+' '+p.id,'Sacar'):'')).join('')||'<p>Todavía no hay nadie.</p>'}${m.length?'<p class="nota sep">Al sacar a alguien se borran su asistencia y sus turnos de ese grupo.</p>':''}${fuera.length?`<div class="campo"><label for="ga">Agregar al grupo</label><select id="ga" data-c="meteAqui" data-v="${g.id}"><option value="">Elegir…</option>${fuera.map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div>`:''}</div><details class="caja"><summary>Cambiar nombre o cerrar</summary><form data-f="grupo"><div class="campo"><label for="gn">Nombre</label><input type="text" id="gn" required minlength="2" maxlength="120" value="${esc(g.nombre)}"></div><div class="campo"><label for="gd">Descripción corta</label><input type="text" id="gd" maxlength="160" value="${esc(g.descripcion)}"></div><div class="btns"><button class="b b1">Guardar</button></div></form><div class="btns"><button class="b b4" data-a="cierraGrupo" data-v="${g.id}" data-seguro>Cerrar este grupo</button></div><p class="nota sep">Cerrar no borra nada. Se puede abrir otra vez.</p></details>`},
 archivos:()=>{const a=D.archivos.filter(x=>x.grupo_id===g.id);return (lid?`<form class="caja" data-f="archivo"><label for="ar">Subir un archivo</label><input type="file" id="ar" required accept="${Object.keys(TIPOS).map(x=>'.'+x).join(',')}"><div class="campo"><label for="an">Nombre para el grupo</label><input type="text" id="an" maxlength="160" placeholder="Guía del maestro, lección 3" autocomplete="off"></div><div class="btns"><button class="b b1">Subir archivo</button></div><p class="nota sep">PDF, fotos, Word, Excel o PowerPoint, hasta ${MEGAS} MB. Lo ven las personas de este grupo y los pastores.</p></form>`:'')+(a.length?`<div class="caja">${a.map(x=>`<div class="fila"><button class="fila" style="padding:0;border:0" data-a="abreArchivo" data-v="${x.id}"><div class="tipo">${esc(ext(x.ruta).slice(0,4).toUpperCase())}</div><div><b style="overflow-wrap:anywhere">${esc(x.nombre)}</b><small>${cuando(x.creado)} · ${SEVE.includes(ext(x.ruta))?'Toca para abrir':'Toca para bajar'}</small></div></button>${lid?quita('quitaArchivo',x.id):''}</div>`).join('')}</div>`:nada('Todavía no hay archivos.'))},
 asist:()=>{const m=miembros(g.id).filter(x=>persona(x.persona_id)).sort((a,b)=>nombre(a.persona_id).localeCompare(nombre(b.persona_id),'es')),r=p=>D.asistencia.find(a=>a.grupo_id===g.id&&a.persona_id===p&&a.fecha===hoy());
  return `<h2>¿Quién vino hoy?</h2><div class="caja">${m.map(x=>{const a=r(x.persona_id),n=nombre(x.persona_id);return `<div class="fila"><div class="ini">${ini(n)}</div><div><b>${esc(n)}</b></div><button class="marca" data-a="vino" data-v="${x.persona_id}" aria-pressed="${!!a?.vino}" aria-label="${esc(n)}: ${a?a.vino?'vino':'faltó':'sin marcar'}">${a?a.vino?'Vino':'Faltó':'Marcar'}</button></div>`}).join('')}</div><p class="nota">Vinieron ${m.filter(x=>r(x.persona_id)?.vino).length} de ${m.length}. Se guarda solo.</p>`}};
 return `<div class="foto" style="background-image:url(img/${foto(g)})"><button class="volver" data-a="ir" data-v="grupos">Volver</button><div><h1>${esc(g.nombre)}</h1><p>${l.length?'Líder: '+esc(l.join(', ')):'Sin líder todavía'}</p></div></div><div class="pest" role="tablist">${t.map(x=>`<button role="tab" aria-selected="${S.t===x[0]}" data-a="pest" data-v="${x[0]}">${x[1]}</button>`).join('')}</div><section>${c[S.t]()}</section>`},
cal:()=>`${cab('Calendario',mayus(f(Date.now(),{month:'long',year:'numeric'})))}<section>${admin()?nuevaFecha('Agregar una fecha de la iglesia'):''}${D.eventos.length?`<div class="caja">${D.eventos.map(evento).join('')}</div>`:nada('No hay fechas próximas.')}</section>`,
abre:()=>{const gente=orden(D.personas.filter(p=>p.activa&&p.id!==D.yo.id&&(pastor()||susGrupos(p.id).length))),p=gente.find(x=>x.id===S.sp),g=p?susGrupos(p.id):[],n=S.sn||{},ya=p?porAtender().filter(x=>x.persona_id===p.id):[];
 if(p&&!(n.g===''&&pastor())&&!g.some(x=>x.id===n.g))n.g=g[0]?.id||'';
 const quien=p?candidatos({persona_id:p.id,grupo_id:n.g||null}):[],op=(v,t,s)=>`<option value="${esc(v)}" ${v===s?'selected':''}>${esc(t)}</option>`;
 return `${cab('Abrir un seguimiento','Para que nadie camine solo')}<section><button class="enlace" data-a="ir" data-v="seg">‹ Volver a Seguimiento</button><form class="caja" data-f="abre"><label for="sp">¿A quién hay que atender?</label><select id="sp" required data-c="elige"><option value="">Elegir…</option>${gente.map(x=>op(x.id,x.nombre,S.sp)).join('')}</select>${p?`${ya.length?`<p class="motivo sep">Ya tiene uno abierto: ${esc(ya.map(x=>x.motivo).join('; '))}</p>`:''}<div class="campo"><label for="sm">Motivo</label><select id="sm" required><option value="">Elegir…</option>${[...MOTIVOS,'Otro'].map(x=>op(x,x,n.m)).join('')}</select></div><div class="campo"><label for="sd">Detalle corto (si hace falta)</label><input type="text" id="sd" maxlength="200" value="${esc(n.d)}" autocomplete="off"><p class="nota">Escribe solo lo necesario. Lo íntimo o de salud se habla en persona, no se escribe aquí.</p></div><div class="campo"><label for="sg">¿Quién puede verlo?</label><select id="sg" data-c="elige">${g.map(x=>op(x.id,'Pastores y líder: '+x.nombre,n.g)).join('')}${pastor()?op('','Solo los pastores y quien lo atienda',n.g):''}</select></div><div class="campo"><label for="sr">¿Quién lo atiende?</label><select id="sr">${quien.map(x=>op(x.id,x.id===D.yo.id?'Yo':x.nombre,quien.some(y=>y.id===n.r)||n.r===''?n.r:D.yo.id)).join('')}${op('','Sin asignar todavía',n.r)}</select></div><div class="btns"><button class="b b1">Abrir seguimiento</button></div>`:''}</form></section>`},
seg:()=>{const v=porAtender(),h=atendidosHoy(),pas=pastor();return `${cab('Seguimiento',pas?'Toda la iglesia':'Solo lo que te toca')}<section>${abroSeg()?'<div class="btns" style="margin:0 0 18px"><button class="b b1" data-a="abrirSeg" data-v="">Abrir un seguimiento</button></div>':''}<h2>${v.length?'Por atender: '+v.length:'Todos atendidos'}</h2>${v.map(x=>{const tel=D.contactos.find(c=>c.persona_id===x.persona_id)?.telefono;
 return `<div class="caja"><h3>${esc(nombre(x.persona_id,'Persona de la iglesia'))}</h3><p class="motivo">${esc(x.motivo)}</p><p>${esc(x.grupo_id?grupo(x.grupo_id)?.nombre||'Grupo cerrado':'Sin grupo')} · ${x.responsable?'Responsable: '+esc(nombre(x.responsable,'equipo pastoral')):'Sin asignar'}</p>${tel?`<p><a href="tel:${esc(tel.replace(/[^\d+]/g,''))}">Llamar al ${esc(tel)}</a></p>`:''}${pas&&!x.responsable?`<div class="sep"><label for="r${x.id}">Asignar a</label><select id="r${x.id}" data-c="asignar" data-v="${x.id}"><option value="">Elegir…</option>${candidatos(x).map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div>`:''}<div class="btns"><button class="b b1" data-a="hecho" data-v="${x.id}" data-w="llamada">Ya llamé</button><button class="b b2" data-a="hecho" data-v="${x.id}" data-w="visita">Ya visité</button></div></div>`}).join('')}${h.length?`<h2 style="margin-top:22px">Atendidos hoy</h2><div class="caja">${h.map(x=>{const n=nombre(x.persona_id,'Persona de la iglesia');return `<div class="fila"><div class="ini" style="background:var(--ok)">${ini(n)}</div><div><b>${esc(n)}</b><small>${esc(x.motivo)} · ${hora(x.atendido)}</small></div></div>`}).join('')}</div>`:''}<p class="nota">Lo que se anota aquí solo lo ven el líder del grupo, la persona responsable y los pastores.</p></section>`},
yo:()=>{const g=misGrupos();return `${cab('Mi cuenta')}<section><div class="caja"><div class="fila"><div class="ini">${ini(D.yo.nombre)}</div><div><b>${esc(D.yo.nombre)}</b><small>${pastor()?'Supervisión pastoral':soyLider()?'Líder de '+esc(g.filter(x=>dirijo(x.id)).map(x=>x.nombre).join(', ')):'Miembro'}</small></div></div></div>${pastor()?'':`<form class="caja" data-f="pedir"><h3>¿Necesitas hablar con un pastor?</h3><p>Pide una llamada.</p><div class="sep"><label for="q">¿Quién puede verlo?</label><select id="q">${g.filter(x=>!dirijo(x.id)).map(x=>`<option value="${x.id}">Pastores y líder: ${esc(x.nombre)}</option>`).join('')}<option value="">Solo los pastores</option></select></div><div class="btns"><button class="b b3">Pedir una llamada</button></div></form>`}<div class="btns"><button class="b b2" data-a="salir">Salir</button></div></section>`}};
const candidatos=x=>{const s=new Set([...D.cargos.filter(c=>c.cargo==='pastor').map(c=>c.persona_id),...D.membresias.filter(m=>m.rol==='lider'&&(!x.grupo_id||m.grupo_id===x.grupo_id)).map(m=>m.persona_id)]);s.delete(x.persona_id);return orden([...s].map(persona).filter(p=>p?.activa))};
// Abrir un seguimiento a mano. El líder: gente de los grupos que dirige. El pastor: toda la iglesia.
const abroSeg=()=>pastor()||misGrupos().some(g=>dirijo(g.id));
const susGrupos=p=>D.grupos.filter(g=>(pastor()||dirijo(g.id))&&miembros(g.id).some(m=>m.persona_id===p));
const MOTIVOS=['Faltó y no sabemos por qué','Necesita una visita','Necesita una llamada','Necesita oración','Es nuevo en la iglesia','Pasa por un momento difícil'];
function panel(){const v=porAtender(),u=D.asistencia[0]?.fecha,a=D.asistencia.filter(x=>x.fecha===u);
 return `${cab('Panel pastoral',C.iglesia)}<section><div class="nums"><button style="background:var(--alerta)" data-a="ir" data-v="seg"><b>${v.length}</b><span>personas por atender</span></button><button style="background:var(--ok)" data-a="ir" data-v="seg"><b>${atendidosHoy().length}</b><span>atendidas hoy</span></button><button style="background:var(--azul)" data-a="ir" data-v="grupos"><b>${a.filter(x=>x.vino).length}/${a.length}</b><span>${u?'asistieron, '+f(u+'T12:00:00Z',{day:'numeric',month:'short'}):'sin asistencia todavía'}</span></button><button style="background:var(--vivo);color:var(--marca-os)" data-a="ir" data-v="seg"><b>${v.filter(x=>!x.responsable).length}</b><span>sin responsable</span></button></div></section><section><h2>Atender primero</h2>${v.length?`<div class="caja">${v.slice(0,3).map(x=>{const n=nombre(x.persona_id,'?');return `<button class="fila" data-a="ir" data-v="seg"><div class="ini">${ini(n)}</div><div><b>${esc(n)}</b><small>${esc(x.motivo)} · ${esc(x.responsable?nombre(x.responsable,''):'Sin asignar')}</small></div></button>`}).join('')}</div>`:nada('Todos están atendidos.')}</section>${administrar()}`}

function pinta(arriba){
  $('v').innerHTML=P[S.p](); const dentro=D&&['inicio','grupos','grupo','cal','seg','yo','personas','persona','abre'].includes(S.p);
  $('n').style.display=dentro?'':'none';
  if(dentro)$('n').innerHTML=[['inicio','Inicio'],['grupos','Grupos'],...(veoSeg()?[['seg','Seguimiento']]:[]),['cal','Calendario'],['yo','Yo']].map(x=>`<button data-a="ir" data-v="${x[0]}" ${S.p===x[0]||(S.p==='grupo'&&x[0]==='grupos')||(S.p==='abre'&&x[0]==='seg')?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${I[x[0]]}</svg>${x[1]}</button>`).join('');
  if(arriba)$('v').scrollTop=0;
}
const cambia=(t,x)=>{const i=D[t].findIndex(y=>y.id===x.id);D[t][i]=x};
const uno=(t,id)=>{D[t]=D[t].filter(x=>x.id!==id)};
const persGrupo=v=>{const [g,p]=v.split(' ');return `grupo_id=eq.${g}&persona_id=eq.${p}`};
// Acciones. Las que devuelven true vuelven arriba.
const A={
ir:v=>{S.p=v;S.g=null;return true},grupo:v=>{S.p='grupo';S.g=v;S.t='avisos';return true},pest:v=>{S.t=v},
otroCorreo:()=>{S.p='entrar';S.error='';return true},otra:async()=>{await cargar();return true},
salir:async()=>{D=null;S={p:'entrar',t:'avisos',g:null,correo:'',error:''};pinta(true);await api.salir();return true},
persona:v=>{S.p='persona';S.per=v;return true},nueva:v=>{S.p='persona';S.per=null;S.nuevoCorreo=v;return true},
quitaSolicitud:async v=>{await api.quitar('solicitudes_acceso','usuario=eq.'+v);await refresca('Pedido quitado')},
mete:async(v,b)=>{if(!b.value)return;await api.crear('membresias',{grupo_id:b.value,persona_id:v});await refresca('Agregado al grupo')},
meteAqui:async(v,b)=>{if(!b.value)return;await api.crear('membresias',{grupo_id:v,persona_id:b.value});await refresca('Agregado al grupo')},
saca:async v=>{await api.quitar('membresias',persGrupo(v));await refresca('Ya no está en el grupo')},
rol:async(v,b)=>{await api.cambiar('membresias',persGrupo(v+' '+S.per),{rol:b.dataset.w});await refresca('Guardado')},
cargo:async v=>{const n=$('pr').value,a=D.cargos.filter(c=>c.persona_id===v);if(n&&!a.some(c=>c.cargo===n))await api.crear('cargos',{persona_id:v,cargo:n});for(const c of a)if(c.cargo!==n)await api.quitar('cargos',`persona_id=eq.${v}&cargo=eq.${c.cargo}`);await refresca('Cargo guardado')},
acceso:async v=>{await api.cambiar('personas','id=eq.'+v,{activa:!persona(v).activa});await refresca('Guardado')},
abrirGrupo:async v=>{await api.cambiar('grupos','id=eq.'+v,{activo:true});await refresca('Grupo abierto')},
cierraGrupo:async v=>{await api.cambiar('grupos','id=eq.'+v,{activo:false});S.p='grupos';await refresca('Grupo cerrado');return true},
abreArchivo:async v=>{const x=D.archivos.find(a=>a.id===v),ve=SEVE.includes(ext(x.ruta)),w=ve?window.open('','_blank'):null; // la ventana se abre con el toque; si espera, el teléfono la bloquea
 try{const u=await api.enlaceArchivo(x.ruta,ve?'':x.nombre.toLowerCase().endsWith('.'+ext(x.ruta))?x.nombre:x.nombre+'.'+ext(x.ruta));if(w){w.opener=null;w.location.replace(u)}else location.href=u}
 catch(e){w?.close();if(e.estado===400||e.estado===404)throw new Aviso('Ese archivo ya no está. Cierra y abre la App.');throw e}},
quitaArchivo:async v=>{const x=D.archivos.find(a=>a.id===v);await api.borrarArchivo(x.ruta);await api.quitar('archivos','id=eq.'+v);uno('archivos',v);msj('Archivo quitado')},
quitaAviso:async v=>{await api.quitar('avisos','id=eq.'+v);uno('avisos',v);msj('Aviso quitado')},
quitaEvento:async v=>{await api.quitar('eventos','id=eq.'+v);uno('eventos',v);msj('Fecha quitada')},
quitaTurno:async v=>{await api.quitar('turnos','id=eq.'+v);uno('turnos',v);msj('Turno quitado')},
voy:async(v,b)=>{cambia('turnos',await api.cambiar('turnos','id=eq.'+v,{respuesta:b.dataset.w||null}))},
vino:async v=>{const x={grupo_id:S.g,persona_id:v,fecha:hoy()},i=D.asistencia.findIndex(a=>a.grupo_id===x.grupo_id&&a.persona_id===v&&a.fecha===x.fecha);
 if(i<0)D.asistencia.unshift(await api.crear('asistencia',{...x,vino:true}));
 else D.asistencia[i]=await api.cambiar('asistencia',`grupo_id=eq.${x.grupo_id}&persona_id=eq.${v}&fecha=eq.${x.fecha}`,{vino:!D.asistencia[i].vino})},
hecho:async(v,b)=>{await api.crear('atenciones',{seguimiento_id:v,tipo:b.dataset.w,autor:D.yo.id});cambia('seguimientos',await api.cambiar('seguimientos','id=eq.'+v,{atendido:new Date().toISOString()}));msj('Anotado')},
abrirSeg:v=>{S.p='abre';S.sp=v;S.sn={};return true},
elige:()=>{S.sn=$('sm')?{m:$('sm').value,d:$('sd').value,g:$('sg').value,r:$('sr').value}:{};S.sp=$('sp').value},
asignar:async(v,b)=>{if(!b.value)return;cambia('seguimientos',await api.cambiar('seguimientos','id=eq.'+v,{responsable:b.value}));msj('Asignado')}};
const F={
correo:async()=>{const c=$('c').value.trim().toLowerCase();S.correo=c;S.error='';
 try{await api.enviarCodigo(c);S.p='codigo';return true}catch(e){if(e instanceof api.SinRed)throw e;S.error=e.estado===429?'Espera un minuto antes de pedir otro código.':'No pudimos enviar el código. Revisa el correo e inténtalo otra vez.'}},
codigo:async()=>{S.error='';try{await api.usarCodigo(S.correo,$('c').value.replace(/\D/g,''))}catch(e){if(e instanceof api.SinRed)throw e;S.error=e.estado===429?'Demasiados intentos. Espera un minuto.':'Ese código no sirve o ya venció. Revísalo o pide otro.';return}await cargar();return true},
persona:async()=>{const n=$('pn').value.trim().replace(/\s+/g,' '),k={correo:$('pc').value.trim().toLowerCase()||null,telefono:$('pt').value.trim()||null};
 if(n.length<2)throw new Aviso('Escribe el nombre');
 if(k.correo&&D.contactos.some(c=>c.correo===k.correo&&c.persona_id!==S.per))throw new Aviso('Ese correo ya lo tiene otra persona');
 const nueva=!S.per;if(nueva){const p=await api.crear('personas',{nombre:n});D.personas.push(p);S.per=p.id}else if(persona(S.per).nombre!==n)await api.cambiar('personas','id=eq.'+S.per,{nombre:n});
 const c=contacto(S.per);if(!c.persona_id){if(k.correo||k.telefono)await api.crear('contactos',{persona_id:S.per,...k})}else if(c.correo!==k.correo||c.telefono!==k.telefono)await api.cambiar('contactos','persona_id=eq.'+S.per,k);
 await refresca(nueva?'Persona agregada':'Cambios guardados');return nueva},
grupo:async()=>{const x={nombre:$('gn').value.trim(),descripcion:$('gd').value.trim()},g=S.p==='grupo';if(x.nombre.length<2)throw new Aviso('Escribe el nombre');
 if([...D.grupos,...D.cerrados].some(y=>y.nombre===x.nombre&&!(g&&y.id===S.g)))throw new Aviso('Ya hay un grupo con ese nombre');
 if(g)await api.cambiar('grupos','id=eq.'+S.g,x);else{S.g=(await api.crear('grupos',x)).id;S.p='grupo';S.t='gente'}
 await refresca(g?'Guardado':'Grupo creado');return !g},
evento:async()=>{const t=$('et').value.trim();if(t.length<2)throw new Aviso('Escribe qué es');const l=Array.from({length:+$('er').value},(_,i)=>({grupo_id:S.p==='grupo'?S.g:null,titulo:t,lugar:$('el').value.trim(),empieza:aISO(masDias($('ed').value,7*i),$('eh').value)}));
 await api.crear('eventos',l);await refresca(l.length>1?l.length+' fechas agregadas':'Fecha agregada')},
turno:async()=>{const t=$('tt').value.trim();if(t.length<2)throw new Aviso('Escribe en qué va a servir');await api.crear('turnos',{grupo_id:S.g,persona_id:$('tp').value,tarea:t,empieza:aISO($('td').value,$('th').value)});await refresca('Turno puesto')},
aviso:async()=>{const t=$('av').value.trim();if(!t)return;D.avisos.unshift(await api.crear('avisos',{grupo_id:S.g,autor:D.yo.id,texto:t}));msj('Aviso publicado')},
abre:async()=>{const d=$('sd').value.trim().replace(/\s+/g,' '),m=$('sm').value;if(m==='Otro'&&d.length<2)throw new Aviso('Escribe el motivo en el detalle');
 D.seguimientos.unshift(await api.crear('seguimientos',{persona_id:S.sp,grupo_id:$('sg').value||null,motivo:m==='Otro'?d:m+(d?': '+d:''),responsable:$('sr').value||null}));S.p='seg';msj('Seguimiento abierto');return true},
archivo:async()=>{const a=$('ar').files[0],e=ext(a?.name||'');if(!a)return;
 if(!Object.hasOwn(TIPOS,e))throw new Aviso('Ese tipo de archivo no se puede subir. Usa PDF, foto, Word, Excel o PowerPoint.');
 if(a.size>MEGAS*1048576)throw new Aviso(`Ese archivo pesa más de ${MEGAS} MB. Busca uno más liviano.`);
 if(!a.size)throw new Aviso('Ese archivo está vacío.');
 const g=S.g,n=($('an').value.trim()||a.name.slice(0,-e.length-1).trim()||'Archivo').slice(0,160),ruta=`${g}/${crypto.randomUUID()}.${e}`;msj('Subiendo… No cierres la App.',120000);
 await api.subirArchivo(ruta,a,TIPOS[e]);
 try{D.archivos.unshift(await api.crear('archivos',{grupo_id:g,nombre:n,ruta,autor:D.yo.id}))}catch(x){api.borrarArchivo(ruta).catch(()=>{});throw x}
 msj('Archivo subido')},
pedir:async()=>{await api.funcion('pedir_llamada',{grupo:$('q').value||null});msj('Pedido enviado')}};
async function haz(accion,quien){
  if(ocupado)return; ocupado=true; const b=quien.matches('form')?quien.querySelector('.b'):quien; b.disabled=true;
  try{pinta(await accion())}
  catch(e){b.disabled=false;
    if(e instanceof api.SinSesion){D=null;S.p='entrar';S.error='Tu sesión terminó. Entra otra vez.';pinta(true)}
    else if(e instanceof api.SinRed){if(D||S.p==='entrar'||S.p==='codigo')msj('No hay conexión. No se guardó.');else{S.p='sinred';pinta(true)}}
    else if(e instanceof Aviso)msj(e.message);
    else if(e.codigo==='23505')msj('Eso ya existe. Cierra y abre la App para ver lo último.');
    else msj('No se pudo guardar. Inténtalo otra vez.')}
  finally{ocupado=false}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;
 if('seguro' in b.dataset&&!b.dataset.listo){const t=b.textContent;b.dataset.listo=1;b.textContent='¿Seguro? Toca otra vez';setTimeout(()=>{delete b.dataset.listo;b.textContent=t},4000);return}
 haz(()=>A[b.dataset.a](b.dataset.v,b),b)});
document.addEventListener('change',e=>{const b=e.target.closest('[data-c]');if(b)haz(()=>A[b.dataset.c](b.dataset.v,b),b)});
const llano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
document.addEventListener('input',e=>{if(e.target.id==='bu')for(const x of $('lp').children)x.hidden=!llano(x.dataset.n).includes(llano(e.target.value.trim()))});
document.addEventListener('submit',e=>{e.preventDefault();haz(()=>F[e.target.dataset.f](),e.target)});
// Al volver a la App se traen los cambios, sin borrar lo que se esté escribiendo.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&D&&S.p!=='abre'&&!$('ar')&&Date.now()-cargado>60000&&!['TEXTAREA','INPUT','SELECT'].includes(document.activeElement.tagName))haz(async()=>{await cargar()},$('n'))});

pinta(); const enlace=api.deEnlace();
if(enlace==='error')S.error='Ese enlace ya venció. Pide otro.';
if(api.haySesion())haz(async()=>{await cargar();return true},$('v'));else{S.p='entrar';pinta()}
