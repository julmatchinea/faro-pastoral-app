// El ensayo de Niños y jóvenes: las mismas pantallas con familias inventadas. Todo vive en la memoria de este teléfono; aquí no hay red.
export default function ensayo({yo,correo,clases,textos,hoy,claseDe}){
 let n=0; const id=()=>'ensayo-'+(++n), ahora=()=>new Date().toISOString(), hace=(a,m=3)=>{const [y,x]=hoy.split('-').map(Number),d=new Date(Date.UTC(y-a,x-1-m,12));return d.toISOString().slice(0,10)};
 const personas=[{id:'ensayo-carmen',nombre:'Carmen Ejemplo',activa:true},{id:'ensayo-pedro',nombre:'Pedro Ejemplo',activa:true},{...yo,activa:true}];
 const contactos=[{persona_id:'ensayo-carmen',telefono:'239-555-0101'},{persona_id:'ensayo-pedro',telefono:'239-555-0102'}];
 const T={textos_autorizacion:textos,clases:clases.map(c=>({...c})),maestros:[],menores:[],tutores:[],recogen:[],autorizaciones:[],presencias:[],codigos:[],avisos_clase:[]};
 const pon=(nombre,nacimiento,alergias,p,parentesco,firmante,medio='app')=>{const t=textos[0]||{},m={id:id(),nombre,nacimiento,alergias};T.menores.push(m);T.tutores.push({menor_id:m.id,persona_id:p,parentesco});
  T.autorizaciones.push({id:id(),menor_id:m.id,menor_nombre:nombre,menor_nacimiento:nacimiento,persona_id:p,firmante,parentesco,correo:p===yo.id?correo:'',medio,version:t.version,lengua:t.lengua,firmada:ahora(),retirada:null});return m.id};
 const entra=m=>{const p={id:id(),menor_id:m,clase_id:claseDe(T.menores.find(x=>x.id===m))?.id,entro:ahora(),salio:null,mal:0};T.presencias.unshift(p);T.codigos.push({presencia_id:p.id,codigo:String(1000+Math.floor(Math.random()*9000))})};
 const sale=p=>{p.salio=ahora();T.codigos=T.codigos.filter(c=>c.presencia_id!==p.id);return 'bien'};
 const lucas=pon('Lucas Ejemplo',hace(8),'Maní',yo.id,'tutor',yo.nombre); T.recogen.push({id:id(),menor_id:lucas,nombre:'Abuela Rosa Ejemplo',telefono:'239-555-0103'});
 const sofia=pon('Sofía Ejemplo',hace(4),'','ensayo-carmen','madre','Carmen Ejemplo'); pon('Elena Ejemplo',hace(7),'','ensayo-carmen','madre','Carmen Ejemplo'); pon('Mateo Ejemplo',hace(1),'','ensayo-pedro','padre','Pedro Ejemplo','papel'); pon('Daniel Ejemplo',hace(12),'','ensayo-pedro','padre','Pedro Ejemplo'); entra(sofia);
 {const c=claseDe(T.menores[0]);if(c){T.maestros.push({clase_id:c.id,persona_id:'ensayo-pedro'});T.avisos_clase.push({id:id(),clase_id:c.id,autor:'ensayo-pedro',texto:'Este domingo traigan su Biblia. (Aviso de ejemplo)',creado:ahora()})}}
 const filtro=q=>{const f=q.split('&').map(x=>x.split('=eq.'));return x=>f.every(([c,v])=>String(x[c])===v)};
 const RPC={
  registrar_menor:x=>pon(x.el_nombre,x.naci,x.sus_alergias,x.tutor||yo.id,x.relacion,x.firma,x.tutor?'papel':'app'),
  entrada:x=>entra(x.menor),
  salida:x=>{const p=T.presencias.find(y=>y.id===x.presencia);if(p.mal>=5)return 'bloqueado';if(T.codigos.find(c=>c.presencia_id===p.id)?.codigo!==x.el_codigo){p.mal++;return 'mal'}return sale(p)},
  salida_con_identificacion:x=>sale(T.presencias.find(y=>y.id===x.presencia)),
  poner_clase:x=>{if(T.presencias.some(p=>p.menor_id===x.menor&&!p.salio))throw Object.assign(new Error(),{codigo:'55006'});const m=T.menores.find(y=>y.id===x.menor),c=T.clases.find(y=>y.id===x.clase);m.clase_fija=x.clase;m.adelantado=!!c&&(Date.parse(hoy)-Date.parse(m.nacimiento))/2629746e3<c.desde_meses},
  retirar_menor:x=>{if(T.presencias.some(p=>p.menor_id===x.menor&&!p.salio))throw Object.assign(new Error(),{codigo:'55006'});for(const t of ['tutores','recogen','presencias'])T[t]=T[t].filter(y=>y.menor_id!==x.menor);T.menores=T.menores.filter(y=>y.id!==x.menor);for(const a of T.autorizaciones)if(a.menor_id===x.menor){a.menor_id=null;a.retirada=ahora()}}};
 const api={lista:async()=>[{texto:(textos[0]||{}).texto}],funcion:async(f,x)=>RPC[f](x),
  crear:async(t,x)=>{const l=[].concat(x).map(y=>({id:id(),creado:ahora(),activa:true,...y}));t==='avisos_clase'?T[t].unshift(...l):T[t].push(...l);return l[0]},
  cambiar:async(t,q,x)=>{const y=T[t].find(filtro(q));return Object.assign(y,x)},quitar:async(t,q)=>{const f=filtro(q),y=T[t].find(f);T[t]=T[t].filter(x=>!f(x));return y}};
 return {T,api,personas,contactos,de:yo.id};
}
