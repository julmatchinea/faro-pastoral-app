// La foto de cada grupo: una propia, que se cambia desde el teléfono, o la que trae la App.
const K='faro-foto-',BUENA=/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/,ANCHO=900,ALTO=1200,TOPE=390000;
// Foto de fábrica y tres colores (vivo, fuerte y hondo; sobre los dos últimos el texto va en blanco), según el nombre del grupo.
const CARA=[[/discipul/i,'discipulado','#ff7a2e','#b84000','#7a2c02'],[/ujier/i,'ujieres','#00d3ac','#00705b','#02503f'],[/dama|mujer/i,'damas','#ff4d9d','#b3125c','#7a0d40'],[/caballero|hombre/i,'caballeros','#4d8dff','#1746c7','#0f2f8a'],[/niñ/i,'ninos','#ff8a73','#c8321f','#7d1a0e'],[/j[oó]ven(?!.*adult)|juvenil/i,'jovenes','#a67bff','#6730c4','#3d1a7a']];
// Los demás grupos: la foto de servidores y un color propio que no cambia, sacado de su número.
const OTROS=[['#ffb000','#8a5a00','#573800'],['#a67bff','#6730c4','#3d1a7a'],['#20c4e8','#00687f','#00404f'],['#ff6b6b','#b0202b','#6c0f17']];
const cara=g=>CARA.find(c=>c[0].test(g.nombre))||[0,'servidores',...OTROS[parseInt(g.id.slice(0,6),16)%OTROS.length]];
// Una dirección corta se dibuja mucho más rápido que la foto entera dentro del estilo.
const corta=f=>{const b=atob(f.slice(23)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return URL.createObjectURL(new Blob([u],{type:'image/jpeg'}))};

export default function fotos(a){
 const {api,$,esc,cab,msj,Aviso}=a,M=new Map(); let L=new Map(),vez=0,E=null; // M: fotos en este teléfono. L: las que hay en la iglesia. E: la que se está escogiendo.
 const llaves=()=>Object.keys(localStorage).filter(k=>k.startsWith(K));
 const pon=(g,c,f)=>{if(!BUENA.test(f))return;if(M.has(g))URL.revokeObjectURL(M.get(g).u);M.set(g,{c,u:corta(f)});try{localStorage.setItem(K+g,c+'|'+f)}catch{/* sin espacio: se queda solo en memoria */}};
 const suelta=g=>{if(M.has(g))URL.revokeObjectURL(M.get(g).u);M.delete(g);localStorage.removeItem(K+g)};
 for(const k of llaves()){const t=localStorage.getItem(k),i=t.indexOf('|'),f=t.slice(i+1);if(BUENA.test(f))M.set(k.slice(K.length),{c:t.slice(0,i),u:corta(f)})}
 const url=g=>L.has(g.id)&&M.get(g.id)?.u||`img/${cara(g)[1]}.jpg`;
 const tema=g=>{const c=cara(g);return `--v:${c[2]};--c:${c[3]};--n:${c[4]}`},estilo=g=>`data-foto="${g.id}" style="background-image:url(${url(g)});${tema(g)}"`;
 // Primero qué fotos hay; luego, sin hacer esperar a nadie, solo las que faltan o cambiaron.
 async function trae(){
  let r;try{r=await api.lista('fotos_grupo','select=grupo_id,cambiado')}catch(e){if(e instanceof api.SinSesion||e instanceof api.SinRed)throw e;return}
  L=new Map(r.map(x=>[x.grupo_id,x.cambiado]));for(const g of new Set([...M.keys(),...llaves().map(k=>k.slice(K.length))]))if(!L.has(g))suelta(g);
  baja(++vez)}
 async function baja(v){for(const [g,c] of L){if(M.get(g)?.c===c)continue;
   try{const [x]=await api.lista('fotos_grupo','select=foto,cambiado&grupo_id=eq.'+g);if(v!==vez)return;if(!x)continue;pon(g,x.cambiado,x.foto);L.set(g,x.cambiado)}catch{return}
   if(M.has(g))for(const e of document.querySelectorAll(`[data-foto="${g}"]`))e.style.backgroundImage=`url(${M.get(g).u})`}}
 const olvida=()=>{vez++;L=new Map();cierra();for(const g of [...M.keys()])suelta(g);for(const k of llaves())localStorage.removeItem(k)};
 const cierra=()=>{if(E?.u)URL.revokeObjectURL(E.u);E=null};
 const grupo=()=>a.D.grupos.find(g=>g.id===a.S.g);
 const lado=()=>E.i.naturalWidth/E.i.naturalHeight>ANCHO/ALTO; // true: sobra a los lados
 const sitio=()=>lado()?`${E.p}% 50%`:`50% ${E.p}%`;
 const P={foto:()=>{const g=grupo(),n=`<div class="tx"><h2>${esc(g.nombre)}</h2></div>`,entra=(t,i,c)=>`<label class="b b2 elige">${i}${t}<input type="file" accept="image/jpeg,image/png,image/webp" ${c} data-c="eligeFoto"></label>`;
  return `<div class="gp" style="${tema(g)}"><div class="gbar fija"><button class="red" data-a="grupo" data-v="${g.id}" aria-label="{{Volver}}">${a.ICO.volver}</button><strong>{{Foto del grupo}}</strong><i></i></div><section>
   <div class="carta muestra" style="${tema(g)}">${E?.i?`<div class="im" id="fm" style="background-image:url(${E.u});background-position:${sitio()}"></div>`:`<div class="im" ${estilo(g)}></div>`}${n}</div>
   ${E?.i?`<form data-f="foto"><label for="fp">{{Mueve la foto hasta que se vea bien}}</label><input type="range" id="fp" min="0" max="100" value="${E.p}"><div class="btns"><button class="b b1">{{Guardar la foto}}</button></div></form><p class="sep"><b>{{O elige otra}}</b></p>`:''}
   <div class="btns">${entra('{{Galería}}',a.ICO.galeria,'id="fa"')}${entra('{{Cámara}}',a.ICO.camara,'capture="environment"')}</div>
   <p class="nota sep">{{Las verticales se ven mejor. La ven las personas de este grupo, administración y los pastores. Usa fotos con permiso, y evita que se reconozca a menores.}}</p>
   ${L.has(g.id)?`<div class="btns"><button class="b b4" data-a="quitaFoto" data-v="${g.id}" data-seguro>{{Quitar esta foto}}</button></div><p class="nota sep">{{Vuelve la foto que trae la App.}}</p>`:''}</section></div>`}};
 const A={cambiaFoto:()=>{cierra();a.S.p='foto';return true},
  eligeFoto:async(v,b)=>{const x=b.files[0];if(!x)return;const u=URL.createObjectURL(x),i=new Image();i.src=u;
   try{await i.decode()}catch{URL.revokeObjectURL(u);b.value='';throw new Aviso('{{No pudimos abrir esa foto. Prueba con otra.}}')}
   if(Math.min(i.naturalWidth,i.naturalHeight*ANCHO/ALTO)<400){URL.revokeObjectURL(u);b.value='';throw new Aviso('{{Esa foto es muy pequeña y se vería borrosa. Prueba con otra.}}')}
   cierra();E={u,i,p:50};return true},
  quitaFoto:async v=>{await api.quitar('fotos_grupo','grupo_id=eq.'+v);vez++;L.delete(v);suelta(v);cierra();a.S.p='grupo';msj('{{Foto quitada}}');return true}};
 const F={foto:async()=>{if(!E?.i)return;const g=a.S.g,i=E.i,w=i.naturalWidth,h=i.naturalHeight,W=Math.min(w,h*ANCHO/ALTO),H=W*ALTO/ANCHO,c=document.createElement('canvas');c.width=ANCHO;c.height=ALTO;
   const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,ANCHO,ALTO);x.imageSmoothingQuality='high';x.drawImage(i,(w-W)*(lado()?E.p/100:.5),(h-H)*(lado()?.5:E.p/100),W,H,0,0,ANCHO,ALTO);
   let f;for(const q of [.8,.65,.5,.35]){f=c.toDataURL('image/jpeg',q);if(f.length<=TOPE)break}
   if(!BUENA.test(f)||f.length>TOPE)throw new Aviso('{{No pudimos abrir esa foto. Prueba con otra.}}');
   const pone=()=>api.crear('fotos_grupo',{grupo_id:g,foto:f}),cambia=()=>api.cambiar('fotos_grupo','grupo_id=eq.'+g,{foto:f});
   let r;if(L.has(g))r=await cambia();else try{r=await pone()}catch(e){if(e.codigo!=='23505')throw e;r=await cambia()}
   vez++;pon(g,r.cambiado,f);L.set(g,r.cambiado);cierra();a.S.p='grupo';msj('{{Foto guardada}}');return true}};
 document.addEventListener('input',e=>{if(e.target.id==='fp'&&E){E.p=+e.target.value;$('fm').style.backgroundPosition=sitio()}});
 return {P,A,F,estilo,tema,trae,olvida}}
