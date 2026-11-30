// Banco de pruebas del motor de Sobres, sin navegador.
// Extrae la clase del .html, le pone stubs de browser y la instancia, para poder
// correr engine()/aiParse()/getPlan() desde Node y hacer pruebas de regresión.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function makeApp(stateOverrides = {}, opts = {}) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/<script[^>]*data-dc-script[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no se encontró el bloque data-dc-script');

  // ── stubs mínimos de navegador ──
  const store = {};
  const localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
    key: i => Object.keys(store)[i] ?? null,
    get length() { return Object.keys(store).length; }
  };
  if (opts.dseed != null) store['sobres_dseed'] = String(opts.dseed);
  // Permite simular una recarga de página: se arranca con lo que quedó guardado.
  if (opts.storage) Object.assign(store, opts.storage);

  // Azar con SEMILLA: la app saca una semilla nueva por cada solicitud (guía
  // R20), pero una prueba tiene que poder repetirse exacta. opts.rseed la fija.
  let semilla = ((opts.rseed != null ? opts.rseed : (opts.dseed != null ? opts.dseed : 1)) >>> 0) || 1;
  const azar = () => { semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0; return semilla / 4294967296; };
  const MathS = Object.create(Math); MathS.random = azar;
  const cryptoS = { getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(azar() * 4294967296); return a; } };
  // opts.hoy ('AAAA-MM-DD'): fija el reloj de la app (mediodía en CDMX) para pruebas que dependen de la cartelera de un mes.
  const D0 = opts.hoy ? new Date(opts.hoy + 'T18:00:00Z').getTime() : null;
  const DateS = D0 ? class extends Date { constructor(...a) { if (a.length) super(...a); else super(D0); } static now() { return D0; } } : Date;
  const win = { innerWidth: opts.ancho || 1200, localStorage, crypto: cryptoS, addEventListener() {}, removeEventListener() {} };
  const doc = { hidden: false, addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [] };

  class DCLogic {
    constructor(props) { this.props = props || {}; }
    setState(upd, cb) {
      const patch = typeof upd === 'function' ? upd(this.state) : upd;
      Object.assign(this.state, patch);
      if (cb) cb();
    }
  }

  // sessionStorage PROPIO de cada app: Node 26 trae un sessionStorage global que
  // se comparte entre todas las apps de una corrida, y los "lugares vistos en
  // esta sesión" de una prueba se filtraban a la siguiente.
  const sstore = Object.assign({}, opts.session || {});   // opts.session: simula una sesión ya abierta
  const sessionStorage = {
    getItem: k => (k in sstore ? sstore[k] : null),
    setItem: (k, v) => { sstore[k] = String(v); },
    removeItem: k => { delete sstore[k]; },
    key: i => Object.keys(sstore)[i] ?? null,
    get length() { return Object.keys(sstore).length; }
  };
  win.sessionStorage = sessionStorage;
  const sandbox = {
    DCLogic, window: win, localStorage, sessionStorage, document: doc,
    // (24 nov 2026) La computadora ya abre la versión del celular; las pruebas que no dicen nada siguen probando la versión
    // de siempre (?v=clasica), salvo las que piden un ancho de pantalla, que ven lo que vería esa pantalla.
    location: { search: opts.search !== undefined ? opts.search : (opts.ancho ? '' : '?v=clasica'), origin: 'https://sitio.test', pathname: '/' }, setTimeout: (fn) => { try { fn(); } catch(e) {} return 0; }, clearTimeout: () => {},
    setInterval: () => 0, clearInterval: () => {}, fetch: () => Promise.reject(new Error('sin red')),
    console, Math: MathS, Date: DateS, JSON, URLSearchParams, crypto: cryptoS
  };

  // Cargar el catálogo real (define window.SOBRES_LUGARES)
  const datos = fs.readFileSync(path.join(ROOT, 'data', 'lugares.js'), 'utf8');
  new Function('window', datos)(win);
  // Capa de auditoría (define window.SOBRES_AUDITORIA)
  const aud = fs.readFileSync(path.join(ROOT, 'data', 'auditoria.js'), 'utf8');
  new Function('window', aud)(win);
  // Lugares del Excel de candidatos (define window.SOBRES_EXCEL)
  const xl = path.join(ROOT, 'data', 'excel.js');
  if (fs.existsSync(xl)) new Function('window', fs.readFileSync(xl, 'utf8'))(win);
  // Lugares nuevos del paquete del 3 nov 2026 (define window.SOBRES_PAQUETE)
  const pq = path.join(ROOT, 'data', 'paquete.js');
  if (fs.existsSync(pq)) new Function('window', fs.readFileSync(pq, 'utf8'))(win);
  // Lugares investigados a mano el 4 nov 2026 (define window.SOBRES_INVESTIGADOS)
  const iv = path.join(ROOT, 'data', 'investigados.js');
  if (fs.existsSync(iv)) new Function('window', fs.readFileSync(iv, 'utf8'))(win);
  // Lugares extra para simular un catálogo ampliado (p. ej. candidatos de OSM sin aprobar).
  if (opts.extra && opts.extra.length) { win.SOBRES_INVESTIGADOS = win.SOBRES_INVESTIGADOS || { lugares: [] };
    win.SOBRES_INVESTIGADOS = { version: 1, lugares: win.SOBRES_INVESTIGADOS.lugares.concat(opts.extra) }; }
  // Lugares de OpenStreetMap aprobados (define window.SOBRES_OSM)
  const osmp = path.join(ROOT, 'data', 'osm.js');
  if (fs.existsSync(osmp) && !opts.sinOsm) new Function('window', fs.readFileSync(osmp, 'utf8'))(win);
  // Eventos con fecha (define window.SOBRES_EVENTOS)
  const evp = path.join(ROOT, 'data', 'eventos.js');
  if (fs.existsSync(evp) && !opts.sinEventos) new Function('window', fs.readFileSync(evp, 'utf8'))(win);
  // Hotspots (define window.SOBRES_HOTSPOTS)
  const hsp = path.join(ROOT, 'data', 'hotspots.js');
  if (fs.existsSync(hsp) && !opts.sinHotspots) new Function('window', fs.readFileSync(hsp, 'utf8'))(win);
  // Revisión del catálogo del fundador, 9 nov 2026 (define window.SOBRES_REVISION)
  const rvp = path.join(ROOT, 'data', 'revision.js');
  if (fs.existsSync(rvp) && !opts.sinRevision) new Function('window', fs.readFileSync(rvp, 'utf8'))(win);
  if (opts.revision && win.SOBRES_REVISION) Object.assign(win.SOBRES_REVISION, opts.revision);
  // Verificados de la pasada profunda, 10 nov 2026 (define window.SOBRES_VERIFICADOS)
  const vfp = path.join(ROOT, 'data', 'verificados.js');
  if (fs.existsSync(vfp) && !opts.sinVerificados) new Function('window', fs.readFileSync(vfp, 'utf8'))(win);
  // opts.verificados: verificaciones extra para probar la reactivación de pausas.
  if (opts.verificados) { win.SOBRES_VERIFICADOS = win.SOBRES_VERIFICADOS || { items: {}, altas: [] }; win.SOBRES_VERIFICADOS = Object.assign({}, win.SOBRES_VERIFICADOS, { items: Object.assign({}, win.SOBRES_VERIFICADOS.items, opts.verificados) }); }
  // Recetas por ambiente (define window.SOBRES_RECETAS)
  const rc = path.join(ROOT, 'data', 'recetas.js');
  if (fs.existsSync(rc) && !opts.sinRecetas) new Function('window', fs.readFileSync(rc, 'utf8'))(win);

  const Component = new Function(...Object.keys(sandbox),
    m[1] + '\n;return Component;')(...Object.values(sandbox));

  const app = new Component({});

  // Replica de la carga de EXT que en el navegador ocurre en componentDidMount.
  const D = win.SOBRES_LUGARES;
  const F = D.fields;
  app.EXT = D.rows.map(r => {
    const o = {}; F.forEach((f, i) => o[f] = r[i]);
    return { id:o.id, n:o.n, cat:o.cat, z:o.zone, col:o.col, addr:o.addr, web:o.web, pp:o.pp,
      oh:[o.oh0,o.oh1], hrs:o.hrs, tags:o.tags, who:o.who, tm:o.tm, x:o.x, y:o.y, lat:o.lat,
      lng:o.lng, score:o.score, tier:o.tier, d:o.basis, src:o.src, rt:null,
      av: o.tier === 'A' ? 'Alta demanda · reserva directa' : 'Verificar disponibilidad', ext:true };
  });
  app.ZGEO = {}; (D.zones || []).forEach(z => { app.ZGEO[z[0]] = [z[2], z[3]]; });
  Object.keys(app.ZGEO_EXTRA || {}).forEach(k => { if (!app.ZGEO[k]) app.ZGEO[k] = app.ZGEO_EXTRA[k]; });

  // Misma aplicación de la auditoría que hace componentDidMount en el navegador.
  app.EXT = app.aplicarAuditoria(app.EXT);
  app.V = app.aplicarAuditoria(app.V);

  app.state.catLoaded = app.EXT.length;   // como tras cargar el catálogo en el navegador
  // TOPE ESTRICTO (10 nov 2026): en la app, con presupuesto elegido sólo entran lugares con
  // costo respaldado. Las pruebas de LÓGICA del motor anteriores a esa regla se escribieron con
  // la oferta completa (lugares con precio inferido o por confirmar): corren con
  // `aceptaSinPrecio`, que es el ajuste que la persona puede elegir en pantalla. Las pruebas
  // nuevas (test/pasada.test.js) usan { estricto: true }: el comportamiento por defecto.
  if (!opts.estricto && !('aceptaSinPrecio' in stateOverrides)) app.state.aceptaSinPrecio = true;
  Object.assign(app.state, stateOverrides);
  app._store = store;
  app._win = win; app._sstore = sstore;
  return app;
}

// ── mini-runner, sin dependencias ──
let pass = 0, fail = 0; const fails = [];
function test(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; fails.push(name); console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'falló'); }
function section(t) { console.log('\n' + t); }
function report() {
  console.log('\n' + (fail ? '✗' : '✓') + ` ${pass} pasaron, ${fail} fallaron`);
  if (fail) { console.log('  fallaron: ' + fails.join(' · ')); process.exitCode = 1; }
}
const names = p => (p.stops || []).map(v => v.n);
const sig = p => names(p).slice().sort().join(' | ');

module.exports = { makeApp, test, assert, section, report, names, sig };
