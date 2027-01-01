// Lee la primera hoja de un Excel (.xlsx) o un CSV, aquí en el teléfono. Sin librerías. Devuelve filas de textos.
export class HojaMala extends Error {}
const MAX = 30 * 1048576;
async function infla(trozo, metodo) {
  if (metodo === 0) return trozo;
  if (metodo !== 8) throw new HojaMala('formato');
  if (typeof DecompressionStream === 'undefined') throw new HojaMala('viejo');
  const r = new Blob([trozo]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), t = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX) { r.cancel().catch(() => {}); throw new HojaMala('grande'); } t.push(value); }
  return new Uint8Array(await new Blob(t).arrayBuffer());
}
// Un .xlsx es un ZIP: la lista de lo que trae está al final.
function abreZip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), u = new TextDecoder(); let i = b.length - 22;
  while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new HojaMala('formato');
  const m = new Map(); let p = v.getUint32(i + 16, true);
  for (let k = v.getUint16(i + 10, true); k > 0 && v.getUint32(p, true) === 0x02014b50; k--) {
    const a = v.getUint16(p + 28, true), d = v.getUint32(p + 42, true), x = { metodo: v.getUint16(p + 10, true), largo: v.getUint32(p + 20, true), d };
    m.set(u.decode(b.subarray(p + 46, p + 46 + a)), x); p += 46 + a + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async nombre => { const x = m.get(nombre); if (!x) return null; const c = x.d + 30 + v.getUint16(x.d + 26, true) + v.getUint16(x.d + 28, true); return u.decode(await infla(b.subarray(c, c + x.largo), x.metodo)); };
}
const todos = (n, t) => [...n.getElementsByTagNameNS('*', t)];
const xml = t => { const d = new DOMParser().parseFromString(t ?? '', 'application/xml'); if (todos(d, 'parsererror').length) throw new HojaMala('formato'); return d; };
const texto = n => todos(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
const columna = r => [...r.replace(/[^A-Z]/gi, '').toUpperCase()].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
async function deExcel(b) {
  const lee = abreZip(b), libro = await lee('xl/workbook.xml'); if (!libro) throw new HojaMala('formato');
  const hojas = todos(xml(libro), 'sheet'), h = hojas.find(x => !/hidden/i.test(x.getAttribute('state') || '')) || hojas[0]; if (!h) throw new HojaMala('formato');
  const id = [...h.attributes].find(a => a.localName === 'id' && a.name !== 'id')?.value, rel = todos(xml(await lee('xl/_rels/workbook.xml.rels')), 'Relationship').find(r => r.getAttribute('Id') === id)?.getAttribute('Target') || '';
  const hoja = await lee(rel.startsWith('/') ? rel.slice(1) : 'xl/' + rel), comunes = await lee('xl/sharedStrings.xml'); if (!hoja) throw new HojaMala('formato');
  const T = comunes ? todos(xml(comunes), 'si').map(texto) : [], filas = [];
  for (const r of todos(xml(hoja), 'row')) {
    const f = []; let i = -1;
    for (const c of todos(r, 'c')) {
      const ref = c.getAttribute('r'), t = c.getAttribute('t'), v = todos(c, 'v')[0]?.textContent ?? ''; i = ref ? columna(ref) : i + 1; if (i > 200) continue;
      f[i] = t === 's' ? T[+v] ?? '' : t === 'inlineStr' ? texto(c) : t === 'e' ? '' : !t || t === 'n' ? (v && isFinite(v) && Math.abs(v) < 1e15 ? String(+v) : v) : v;
    }
    filas.push({ n: +r.getAttribute('r') || (filas.at(-1)?.n || 0) + 1, c: Array.from(f, x => x ?? '') });
  }
  return filas;
}
function deCsv(b) {
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); }
  t = t.replace(/^\ufeff/, ''); const una = t.split(/\r?\n/).find(x => x.trim()) || '', sep = [',', ';', '\t'].sort((x, y) => una.split(y).length - una.split(x).length)[0];
  const filas = []; let f = [], c = '', dentro = false, n = 1, empieza = 1;
  const cierra = () => { f.push(c); filas.push({ n: empieza, c: f }); f = []; c = ''; };
  for (let i = 0; i < t.length; i++) {
    const l = t[i]; if (l === '\n') n++;
    if (dentro) { if (l !== '"') c += l; else if (t[i + 1] === '"') { c += '"'; i++; } else dentro = false; }
    else if (l === '"' && !c) dentro = true;
    else if (l === sep) { f.push(c); c = ''; }
    else if (l === '\n') { cierra(); empieza = n; }
    else if (l !== '\r') c += l;
  }
  if (c || f.length) cierra();
  return filas;
}
export async function leeHoja(archivo) {
  if (archivo.size > 5 * 1048576) throw new HojaMala('grande');
  const b = new Uint8Array(await archivo.arrayBuffer());
  try {
    if (b[0] === 0x50 && b[1] === 0x4b) return await deExcel(b);
    if (!/\.(csv|txt)$/i.test(archivo.name) || b.includes(0)) throw new HojaMala('formato');
    return deCsv(b);
  } catch (e) { throw e instanceof HojaMala ? e : new HojaMala('formato'); }
}
