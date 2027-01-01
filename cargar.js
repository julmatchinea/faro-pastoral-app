// Cargar personas desde Excel: se lee el archivo en el teléfono, se enseña qué va a pasar y solo entonces se guarda.
import {leeHoja,HojaMala} from './hoja.js?v=1';
const MAX=1000;
const llano=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9@]+/g,' ').trim();
const limpio=s=>String(s??'').normalize('NFC').replace(/[\u0000-\u001f\u200b-\u200f\u2060\ufeff]/g,' ').replace(/\s+/g,' ').trim();
const digitos=t=>String(t??'').replace(/\D/g,'').slice(-10);
// Nombres de columna que se reconocen, en español e inglés (también los que escribe Breeze).
const COL={completo:['nombre y apellido','nombre y apellidos','nombres y apellidos','nombre completo','full name'],nombre:['nombre','nombres','name','first name','primer nombre'],apellido:['apellido','apellidos','last name'],
 correo:['correo','correo electronico','email','e mail','email address'],telefono:['telefono','celular','telefono celular','movil','phone','mobile','mobile phone','cell','cell phone','phone number'],grupo:['grupo','grupos','group','groups']};
const cual=t=>Object.keys(COL).find(k=>COL[k].includes(llano(t)));
export function columnas(filas){
 for(const [i,f] of filas.slice(0,15).entries()){const c={},sobra=[];f.c.forEach((t,j)=>{const k=cual(t);if(k&&!(k in c))c[k]=j;else if(limpio(t))sobra.push(limpio(t).slice(0,40))});
  if('completo' in c||'nombre' in c)return {c,sobra,filas:filas.slice(i+1)}}
 return null}
export const bienTelefono=t=>{t=limpio(t);return /^\d{10}$/.test(t)?`(${t.slice(0,3)}) ${t.slice(3,6)}-${t.slice(6)}`:t};
// Decide qué hacer con cada fila. tipo: nueva, ya (está en la lista), duda (mismo nombre, otros datos) o mal (no se carga).
export function revisa({c,filas},D,otras=new Set()){
 const v=(f,k)=>k in c?limpio(f.c[c[k]]):'',S=[],G=new Map(D.grupos.map(g=>[llano(g.nombre),g])),K=new Map(D.contactos.map(x=>[x.persona_id,x])),porCorreo=new Map(D.contactos.filter(x=>x.correo).map(x=>[x.correo,x.persona_id]));
 const P=new Map(D.personas.map(p=>[p.id,p])),porNombre=new Map();for(const p of D.personas)porNombre.set(llano(p.nombre),[...(porNombre.get(llano(p.nombre))||[]),p]);
 const tengo=new Set(D.membresias.map(m=>m.grupo_id+m.persona_id)),vistos=[],vCorreo=new Map(),vNombre=new Map();
 for(const f of filas){
  const nombre=limpio('completo' in c?v(f,'completo'):v(f,'nombre')+' '+v(f,'apellido')),correo=v(f,'correo').toLowerCase().replace(/^mailto:/,'')||null,telefono=bienTelefono(v(f,'telefono'))||null,gs=v(f,'grupo').split(';').map(limpio).filter(Boolean);
  if(!nombre&&!correo&&!telefono&&!gs.length)continue;
  const x={n:f.n,nombre,correo,telefono,grupos:[],tipo:'nueva',por:''},mal=(p,d='')=>{x.tipo='mal';x.por=p;x.dato=d};S.push(x);
  if(nombre.length<2){mal('{{Falta el nombre}}');continue}
  if(nombre.length>120){mal('{{El nombre es demasiado largo}}');continue}
  if(correo&&!/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(correo)){mal('{{El correo no está bien escrito:}}',correo);continue}
  if(telefono&&(telefono.length>30||digitos(telefono).length<7)){mal('{{El teléfono no está bien escrito:}}',telefono.slice(0,40));continue}
  const falta=gs.find(g=>!G.has(llano(g)));if(falta){mal('{{No hay un grupo abierto que se llame:}}',falta);continue}
  x.grupos=[...new Set(gs.map(g=>G.get(llano(g)).id))];
  const N=llano(nombre),igualTel=(a,b)=>!!digitos(a)&&digitos(a)===digitos(b);
  // La misma persona en dos filas del archivo (por ejemplo, en dos grupos): se juntan.
  const antes=(vNombre.get(N)||[]).find(y=>(correo&&y.correo===correo)||(igualTel(y.telefono,telefono)&&(!correo||!y.correo)));
  if(antes){antes.grupos=[...new Set([...antes.grupos,...x.grupos])];antes.correo??=correo;antes.telefono??=telefono;if(antes.correo)vCorreo.set(antes.correo,antes);S.pop();continue}
  if(correo&&vCorreo.has(correo)){mal('{{Ese correo está también en otra fila. Cada persona necesita el suyo:}}',correo);continue}
  const due=correo&&porCorreo.get(correo);
  if(due&&llano(P.get(due)?.nombre)!==N){mal('{{Ese correo ya lo tiene otra persona:}}',P.get(due)?.nombre||correo);continue}
  const mismos=porNombre.get(N)||[],es=due?P.get(due):mismos.find(p=>igualTel(K.get(p.id)?.telefono,telefono));
  if(es){x.tipo='ya';x.persona=es.id}
  else if(mismos.length||vNombre.has(N)){x.tipo='duda';x.por=mismos.length?'{{Ya hay alguien con ese nombre en la lista}}':'{{Ese nombre está también en otra fila}}';x.otra=otras.has(f.n)}
  if(correo)vCorreo.set(correo,x);vNombre.set(N,[...(vNombre.get(N)||[]),x]);
 }
 for(const x of S)if(x.tipo==='ya')x.faltan=x.grupos.filter(g=>!tengo.has(g+x.persona));
 return S}
export const aGuardar=l=>l.flatMap(x=>x.tipo==='nueva'||(x.tipo==='duda'&&x.otra)?[{nombre:x.nombre,correo:x.correo,telefono:x.telefono,grupos:x.grupos}]:x.tipo==='ya'&&x.faltan.length?[{persona:x.persona,grupos:x.faltan}]:[]);

export default function cargar(a){
 const {api,$,esc,cab,msj,Aviso,admin,refresca,trad}=a; let R=null,H=null,otras=new Set(),adultos=false;
 const D=()=>a.D,grupo=id=>D().grupos.find(g=>g.id===id)?.nombre||'';
 const lista=()=>revisa(R,D(),otras);
 const fila=(x,extra='')=>`<div class="fila"><div><b style="overflow-wrap:anywhere">${esc(x.nombre||'—')}</b><small style="overflow-wrap:anywhere">${[x.tipo==='mal'?'':esc(x.correo),x.tipo==='mal'?'':esc(x.telefono),...x.grupos.map(g=>esc(grupo(g)))].filter(Boolean).join(' · ')}${x.por?`${x.tipo==='mal'?'':'<br>'}<span class="porque">${x.por}${x.dato?' '+esc(x.dato):''}</span>`:''}</small>${extra}</div><small class="corto">{{Fila}} ${x.n}</small></div>`;
 const parte=(t,l,abre,nota='',extra=()=>'')=>l.length?`<details class="caja" ${abre?'open':''}><summary>${t}: ${l.length}</summary>${nota?`<p class="nota sep">${nota}</p>`:''}<div class="sep">${l.map(x=>fila(x,extra(x))).join('')}</div></details>`:'';
 const P={carga:()=>{
  const volver='<button class="enlace" data-a="ir" data-v="personas">{{‹ Todas las personas}}</button>';
  if(!admin())return cab('{{Cargar desde Excel}}')+`<section>${volver}</section>`;
  // Al terminar se enseña lo que pasó, no la lista otra vez: así nadie agrega dos veces a la misma persona.
  if(H)return `${cab('{{Listo}}',H.archivo)}<section><div class="caja"><h3>${H.n?`{{Personas agregadas:}} ${H.n}`:'{{Guardado}}'}</h3>${H.m?`<p>{{Puestas en sus grupos:}} ${H.m}</p>`:''}<p>${H.quedan.length?'{{Las de abajo no se agregaron.}}':'{{No quedó ninguna fila pendiente.}}'}</p><div class="btns"><button class="b b1" data-a="ir" data-v="personas">{{Ver la lista}}</button><button class="b b2" data-a="abreCarga">{{Cargar otro archivo}}</button></div></div>${parte('{{No se agregaron}}',H.quedan,true,'{{Corrige estas filas en tu archivo y vuelve a cargarlo. Las que ya se guardaron no se repiten.}}')}<p class="nota">{{Cuando termines, borra el archivo de tu equipo: tiene datos de personas.}}</p></section>`;
  if(!R)return `${cab('{{Cargar desde Excel}}','{{Muchas personas a la vez}}')}<section>${volver}<div class="caja"><h3>{{1. Llena la plantilla}}</h3><p>{{Una persona en cada fila. Solo el nombre es obligatorio. Con el correo, la persona puede entrar a la App.}}</p><div class="btns"><a class="b b2" href="plantilla-personas.xlsx?v=1" download="Plantilla personas.xlsx">{{Bajar la plantilla}}</a></div></div>
   <form class="caja" data-f="leeCarga"><h3>{{2. Elige tu archivo}}</h3><div class="campo"><label for="xl">{{Excel (.xlsx) o CSV}}</label><input type="file" id="xl" required accept=".xlsx,.csv"></div><div class="btns"><button class="b b1">{{Revisar el archivo}}</button></div><p class="nota sep">{{Todavía no se guarda nada: primero verás la lista para revisarla.}}</p></form>
   <p class="nota">{{Solo personas de 18 años o más. Los niños y jóvenes los registran sus padres en la App.}}</p></section>`;
  const l=lista(),q=t=>l.filter(x=>x.tipo===t),g=aGuardar(l),n=g.filter(x=>!x.persona).length,m=g.length-n,nuevas=q('nueva'),ya=q('ya');
  return `${cab('{{Revisa antes de guardar}}',R.archivo)}<section><button class="enlace" data-a="otroExcel">{{‹ Elegir otro archivo}}</button>
   ${parte('{{Personas nuevas}}',nuevas,nuevas.length<=12)}${parte('{{Por decidir}}',q('duda'),true,'{{No se agregan si no lo marcas. Márcalo solo si es otra persona con el mismo nombre.}}',x=>`<label class="acepto" style="margin:8px 0 0"><input type="checkbox" data-c="otraPersona" data-v="${x.n}" ${x.otra?'checked':''}><span>{{Es otra persona: agregarla}}</span></label>`)}
   ${parte('{{No se pueden cargar}}',q('mal'),true,'{{Corrige estas filas en tu archivo y vuelve a cargarlo. Las que ya se guardaron no se repiten.}}')}${parte('{{Ya están en la lista}}',ya,false,'{{Sus datos no se cambian. Si el archivo trae un grupo donde no están, se ponen en ese grupo.}}')}
   ${R.sobra.length?`<p class="nota" style="margin-bottom:12px">{{Columnas que no se usan y no se guardan:}} ${esc(R.sobra.join(', '))}</p>`:''}
   ${g.length?`<form class="caja" data-f="guardaCarga"><label class="acepto"><input type="checkbox" id="ad" required data-c="sonAdultos" ${adultos?'checked':''}><span>{{Todas estas personas tienen 18 años o más y saben que la iglesia guarda sus datos.}}</span></label><div class="btns"><button class="b b1">${n?`{{Agregar}} ${n} ${n===1?'{{persona}}':'{{personas}}'}`:`{{Poner en sus grupos:}} ${m}`}</button></div>${n&&m?`<p class="nota sep">{{También se ponen en sus grupos personas que ya están:}} ${m}</p>`:''}<p class="nota sep">{{No se envía ningún correo ni aviso. Cada persona entra con su correo cuando tú le des el enlace de la App.}}</p></form>`:'<div class="caja"><p>{{No hay nada nuevo que guardar en este archivo.}}</p></div>'}</section>`}};
 const olvida=()=>{R=H=null;otras=new Set();adultos=false};
 const A={abreCarga:()=>{olvida();a.S.p='carga';return true},otroExcel:()=>{olvida();return true},sonAdultos:(v,b)=>{adultos=b.checked},
  otraPersona:(v,b)=>{b.checked?otras.add(+v):otras.delete(+v)}};
 const F={leeCarga:async()=>{const x=$('xl').files[0];if(!x)return;let f;
   try{f=await leeHoja(x)}catch(e){if(!(e instanceof HojaMala))throw e;
    throw new Aviso({grande:'{{Ese archivo es demasiado grande.}}',viejo:'{{Este teléfono no puede abrir Excel. Actualízalo o usa una computadora.}}'}[e.message]||'{{No pudimos leer ese archivo. Guárdalo como Excel (.xlsx) y prueba otra vez.}}')}
   const c=columnas(f);if(!c)throw new Aviso('{{No encontramos la columna del nombre. Usa la plantilla.}}');
   const con=c.filas.filter(y=>y.c.some(t=>limpio(t)));if(!con.length)throw new Aviso('{{Ese archivo no tiene personas.}}');
   if(con.length>MAX)throw new Aviso('{{Son más de mil filas. Divide el archivo en partes.}}');
   olvida();R={...c,filas:con,archivo:x.name};return true},
  guardaCarga:async()=>{const l=lista(),g=aGuardar(l),antes=JSON.stringify(g);
   // Se lee otra vez la lista de la iglesia: si alguien la cambió, o si el intento anterior sí se guardó, no se repite nadie.
   await a.cargar();if(JSON.stringify(aGuardar(lista()))!==antes){otras=new Set();msj('{{La lista cambió. Revísala y toca otra vez.}}',5000);return true}
   let n;try{n=await api.funcion('cargar_personas',{filas:g})}catch(e){otras=new Set();if(e instanceof api.SinRed)throw new Aviso('{{Se cortó la conexión. Toca otra vez: si ya se guardó, no se repite a nadie.}}');throw e}
   const quedan=l.filter(x=>x.tipo==='mal'||(x.tipo==='duda'&&!x.otra)),archivo=R.archivo;olvida();H={n,m:g.length-n,quedan,archivo};await refresca();return true}};
 return {P,A,F}}
