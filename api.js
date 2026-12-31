// Conexión con Supabase: sesión y datos. Sin librerías.
import C from './config.js';
const LUGAR = 'faro-sesion';
export class SinSesion extends Error {}
export class SinRed extends Error {}
const leer = () => { try { return JSON.parse(localStorage.getItem(LUGAR)); } catch { return null; } };
const guardar = s => localStorage.setItem(LUGAR, JSON.stringify({ a: s.access_token, r: s.refresh_token, x: Date.now() + (+s.expires_in || 3600) * 1000 }));
const olvidar = () => localStorage.removeItem(LUGAR);
export const haySesion = () => !!leer();
export const miCuenta = () => { // «sub» del token; quien decide de verdad es la base de datos
  const p = leer().a.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(p)).sub;
};
async function pedir(ruta, { metodo = 'GET', cuerpo, archivo, token, extra } = {}) {
  let r;
  try {
    r = await fetch(C.url + ruta, { method: metodo, cache: 'no-store', body: archivo || (cuerpo && JSON.stringify(cuerpo)),
      headers: { apikey: C.clave, ...(cuerpo && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }), ...extra } });
  } catch { throw new SinRed(); }
  const t = await r.text(); let d = null; try { d = t && JSON.parse(t); } catch { /* no era JSON */ }
  if (!r.ok) { const e = new Error(d?.msg || d?.message || 'Error ' + r.status); e.estado = r.status; e.codigo = d?.error_code || d?.code; throw e; }
  return d;
}
// Un solo renovador a la vez, también entre pestañas: el permiso de renovar sirve una vez.
const turno = f => navigator.locks ? navigator.locks.request(LUGAR, f) : f();
async function token(vencido) {
  let s = leer(); if (!s) throw new SinSesion();
  if (s.a !== vencido && s.x - Date.now() > 60000) return s.a;
  return turno(async () => {
    s = leer(); if (!s) throw new SinSesion();
    if (s.a !== vencido && s.x - Date.now() > 60000) return s.a;
    try { guardar(await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', cuerpo: { refresh_token: s.r } })); }
    catch (e) { if (e.estado >= 400 && e.estado < 500 && e.estado !== 429) { olvidar(); throw new SinSesion(); } throw e; }
    return leer().a;
  });
}
async function conSesion(ruta, o) {
  const t = await token();
  try { return await pedir(ruta, { ...o, token: t }); }
  catch (e) { if (e.estado !== 401) throw e; return pedir(ruta, { ...o, token: await token(t) }); }
}
const datos = (ruta, o = {}) => conSesion('/rest/v1/' + ruta, o);
const DEVUELVE = { Prefer: 'return=representation' };
// Una regla que no deja cambiar algo responde «cero filas», no un error: aquí se vuelve error.
const alguna = d => { if (!d?.length) throw new Error('Sin permiso'); return d[0]; };
export const lista = (tabla, q = 'select=*') => datos(`${tabla}?${q}`);
// Supabase entrega hasta mil filas por pedido: aquí se piden todas.
export async function listaTodo(tabla, q) {
  const t = []; let r;
  do { r = await lista(tabla, `${q}&limit=1000&offset=${t.length}`); t.push(...r); } while (r.length === 1000);
  return t;
}
export const quitar = async (tabla, q) => alguna(await datos(`${tabla}?${q}`, { metodo: 'DELETE', extra: DEVUELVE }));
export const crear = async (tabla, x) => alguna(await datos(tabla, { metodo: 'POST', cuerpo: x, extra: DEVUELVE }));
export const cambiar = async (tabla, q, x) => alguna(await datos(`${tabla}?${q}`, { metodo: 'PATCH', cuerpo: x, extra: DEVUELVE }));
export const funcion = (f, x = {}) => datos('rpc/' + f, { metodo: 'POST', cuerpo: x });

// Archivos: almacén privado. Para abrir uno se pide un enlace que dura un minuto.
const ALMACEN = '/storage/v1/object/';
export const subirArchivo = (ruta, a, tipo) => conSesion(ALMACEN + 'archivos/' + ruta, { metodo: 'POST', archivo: a, extra: { 'Content-Type': tipo, 'x-upsert': 'false' } });
export const borrarArchivo = ruta => conSesion(ALMACEN + 'archivos', { metodo: 'DELETE', cuerpo: { prefixes: [ruta] } });
export async function enlaceArchivo(ruta, bajar) {
  const r = await conSesion(ALMACEN + 'sign/archivos/' + ruta, { metodo: 'POST', cuerpo: { expiresIn: 60 } });
  return C.url + '/storage/v1' + r.signedURL + (bajar ? '&download=' + encodeURIComponent(bajar) : '');
}

// Eventos públicos de la web de la iglesia. Son solo texto: se revisan uno por uno y nada de ahí se ejecuta. No se envía la sesión.
export async function deLaWeb() {
  const r = await fetch(C.calendario, { cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout?.(10000) }); if (!r.ok) throw new Error('web ' + r.status);
  const d = await r.json(), DIA = /^\d{4}-\d\d-\d\d$/, HORA = /^([01]\d|2[0-3]):[0-5]\d$/, t = x => typeof x === 'string' ? x.slice(0, 160) : '';
  return {
    servicios: d.servicios.filter(s => s.dia >= 0 && s.dia <= 6 && HORA.test(s.hora) && t(s.nombre)).slice(0, 20).map(s => ({ dia: +s.dia, hora: s.hora, es: t(s.nombre), en: t(s.nombre_en) || t(s.nombre) })),
    eventos: d.eventos.filter(e => DIA.test(e.fecha) && !isNaN(Date.parse(e.fecha)) && t(e.titulo)).slice(0, 500).map(e => ({ dia: e.fecha, fin: DIA.test(e.fin) && !isNaN(Date.parse(e.fin)) && e.fin > e.fecha ? e.fin : e.fecha, hora: HORA.test(e.hora) ? e.hora : '',
      es: t(e.titulo), en: t(e.titulo_en) || t(e.titulo), lugar: t(e.lugar), lugar_en: t(e.lugar_en) || t(e.lugar), cerrado: e.cerrado === true, tentativa: e.tentativa === true })),
  };
}
export const avisar = (que, cual) => conSesion('/functions/v1/avisar', { metodo: 'POST', cuerpo: { que, cual } });
export const enviarCodigo = correo => pedir('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { metodo: 'POST', cuerpo: { email: correo, create_user: true } });
export const usarCodigo = async (correo, codigo) => guardar(await pedir('/auth/v1/verify', { metodo: 'POST', cuerpo: { type: 'email', email: correo, token: codigo } }));
export async function salir() {
  const s = leer(); olvidar();
  if (s) try { await pedir('/auth/v1/logout?scope=local', { metodo: 'POST', token: s.a }); } catch { /* ya salió de este teléfono */ }
}
// Si el correo trae un enlace en vez de un código, la sesión llega en la dirección. Se guarda y se borra de ahí.
export function deEnlace() {
  const h = new URLSearchParams(location.hash.slice(1)); if (!h.has('access_token') && !h.has('error')) return null;
  history.replaceState(null, '', location.pathname);
  if (h.has('error')) return 'error';
  guardar(Object.fromEntries(h)); return 'ok';
}
