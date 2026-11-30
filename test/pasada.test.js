// Pasada profunda (10 nov 2026). Corre con el MISMO catálogo que la preview (revisión del
// fundador incluida) y con el comportamiento por defecto de la app: tope de presupuesto ESTRICTO.
const { makeApp, test, assert, section, report } = require('./harness.js');

const nueva = (st, opts) => { const a = makeApp({}, Object.assign({ search: '?v=facil', dseed: 1, rseed: 3, estricto: true }, opts || {})); a.ev = () => {};
  st = Object.assign({}, st);
  if (st.zonas) { st.zonesSel = st.zonas === 'all' ? [] : a.conGrupos(st.zonas); st.zone = st.zonas === 'all' ? 'all' : st.zonesSel[0]; delete st.zonas; }
  a.setState(st); return a; };
const busca = (st, opts) => { const a = nueva(st, opts); const r = a.runSearch({ nueva: true }); return { a, r, ps: (r && r.plans) || [] }; };
const txt = p => p.stops.map(v => v.n).join(' → ');
const NOCHE = { who: 'amigos', groupSize: 4, vibes: ['nightlife'], facilOpcion: 'fiesta', budget: 'b1000', zonas: ['roma'] };
const DATE = { who: 'date', groupSize: 2, vibes: ['romántico'], facilOpcion: 'romantico', budget: 'b600', zonas: ['roma', 'juarez'] };

section('42 · Pasada profunda F1: planes con sentido y costo defendible');

test('42.1 · un estadio, arena o foro sólo sale con un evento concreto (antes: cita en el Estadio GNP sin función)', () => {
  const a = nueva({}, { hoy: '2026-11-20' }); const C = a.cat();   // (30 nov 2026) la cartelera cargada es de noviembre
  ['Estadio GNP Seguros', 'Palacio de los Deportes', 'Estadio Azteca'].forEach(n => { const v = C.find(x => x.n === n); if (v) assert(a.esSede(v) && !a.esRecomendable(v), n + ' se propone sin función'); });
  const ev = C.find(v => v.evento && /Estadio GNP|Palacio de los Deportes|Auditorio Nacional/.test(v.n)); assert(ev && !a.esSede(ev), 'el evento en la sede debe poder salir');
  [1, 2, 3, 4].forEach(sd => { const { ps } = busca(Object.assign({}, DATE, { aceptaSinPrecio: true }), { dseed: sd, rseed: sd * 3 });
    ps.forEach(p => p.stops.forEach(v => assert(!a.esSede(v), 'semilla ' + sd + ': recinto sin función en una cita: ' + txt(p)))); });
});

test('42.2 · dos fichas de la misma sede cuentan como el mismo lugar; dos conciertos en la sede son dos actividades', () => {
  const a = nueva({}, { hoy: '2026-11-20' }); const C = a.cat();   // (30 nov 2026) la cartelera cargada es de noviembre
  const sede = C.find(v => v.n === 'Auditorio Nacional'), evs = C.filter(v => v.evento && / · Auditorio Nacional$/.test(v.n));
  assert(sede && evs.length >= 2, 'faltan fichas del Auditorio');
  evs.forEach(e => assert(a.sedeDe(e) === a.sedeDe(sede) && a.mismoLugar(e, sede), e.n + ' no comparte sede'));
  assert(a.actKey(evs[0]) !== a.actKey(evs[1]), 'dos conciertos distintos se contaron como la misma actividad');
  const m = C.find(v => v.n === 'Museo Franz Mayer'), l = C.find(v => v.n === 'Librería del Museo Franz Mayer');
  if (m && l) assert(a.sedeDe(m) === a.sedeDe(l), 'el museo y su librería son la misma sede');
  // La plaza es contenedor, no "el mismo lugar" que sus locales; y dos sucursales lejanas no son la misma sede.
  const k = C.find(v => /^Karting Perisur/.test(v.n)), cp = C.find(v => v.n === 'Cinépolis Perisur');
  if (k && cp) assert(a.sedeDe(k) !== a.sedeDe(cp) && a.plazaDe(k) === 'Perisur' && a.plazaDe(cp) === 'Perisur', 'Perisur: sede/plaza mal');
  const s1 = C.find(v => v.n === 'Museo Soumaya · Plaza Carso'), s2 = C.find(v => v.n === 'Museo Soumaya · Plaza Loreto');
  assert(a.sedeDe(s1) !== a.sedeDe(s2), 'dos sucursales lejanas quedaron como la misma sede');
  [1, 2, 3].forEach(sd => { const { a: b, ps } = busca({ who: 'amigos', groupSize: 4, vibes: ['cultural'], budget: 'any', zonas: ['polanco', 'juarez'], planFrom: 11, planTo: 19 }, { dseed: sd, rseed: sd });
    ps.forEach(p => { const ks = p.stops.map(v => b.sedeDe(v)); assert(new Set(ks).size === ks.length, 'misma sede dos veces en un plan: ' + txt(p)); }); });
});

test('42.3 · tope estricto: con presupuesto, cada gasto obligatorio tiene respaldo y el total (con propina y traslado) cabe', () => {
  let n = 0;
  [DATE, NOCHE, { who: 'familia', groupSize: 4, vibes: ['familiar'], budget: 'b600', zonas: ['polanco'], planFrom: 13, planTo: 19 },
   { who: 'solo', groupSize: 1, vibes: ['cultural'], budget: 'b600', zonas: ['juarez'], planFrom: 11, planTo: 18 }].forEach(st => [1, 2, 3].forEach(sd => {
    const { a, ps } = busca(st, { dseed: sd, rseed: sd * 5 }); const tope = a.budgetMax();
    ps.forEach(p => { n++; const c = a.costoPlan(p.stops, p.times);
      p.stops.forEach(v => assert(['firme', 'estimado', 'libre'].indexOf(a.respaldoDe(v)) >= 0, v.n + ' entró con tope sin costo respaldado (' + a.respaldoDe(v) + '): ' + txt(p)));
      assert(c.total === c.consumo + c.propina + c.transporte, 'el total no desglosa consumo + propina + traslado');
      assert(c.total <= tope, 'se pasa del tope: $' + c.total + ' > $' + tope + ' · ' + txt(p));
      assert(!p.stops.some(v => a.coverPendiente(v)), 'cover pendiente dentro de un tope: ' + txt(p)); }); }));
  assert(n >= 12, 'muy pocas opciones para probar: ' + n);
  // Sin presupuesto (o si la persona acepta "precio por confirmar") lo sin precio sí entra.
  const libre = nueva({ budget: 'any' }); const sinP = libre.cat().find(v => v.ppUnknown && v.cat === 'Restaurante' && libre.esRecomendable(v));
  assert(libre.budgetOk(sinP), 'sin presupuesto debe entrar lo que no tiene precio');
  const tope = nueva({ budget: 'b600' }); assert(!tope.budgetOk(tope.cat().find(v => v.id === sinP.id)), 'con tope entró un restaurante sin precio');
  tope.state.aceptaSinPrecio = true; assert(tope.budgetOk(tope.cat().find(v => v.id === sinP.id)), 'el ajuste "precio por confirmar" no lo dejó entrar');
});

test('42.4 · traslado en el desglose: a pie $0, público $6 por viaje, en app con taxímetro oficial y dividido una vez', () => {
  const a = nueva({ groupSize: 4, who: 'amigos' }); const C = a.cat();
  const x = C.find(v => v.n === 'Castacán'), y = C.find(v => v.n === 'Bar Latosa'); assert(x && y, 'faltan lugares de prueba');
  a.state.transporte = 'caminando'; assert(a.costoTraslado([x, y]).porPersona === 0, 'a pie debe ser $0');
  a.state.transporte = 'metro'; const m = a.costoTraslado([x, y, x]); assert(m.porPersona === 12 && m.respaldo === 'firme' && /^https:/.test(m.fuente.url), 'público: ' + JSON.stringify(m).slice(0, 160));
  a.state.transporte = 'propio'; assert(a.costoTraslado([x, y]).porPersona === 0 && /estacionamiento/.test(a.costoTraslado([x, y]).nota), 'coche propio');
  a.state.transporte = 'servicio'; const t = a.costoTraslado([x, y], [20, 22]);
  assert(t.porPersona > 0 && t.respaldo === 'estimado' && t.fuente.banderazo === 8.74 && t.fuente.fecha, 'app: ' + JSON.stringify(t).slice(0, 200));
  assert(t.porPersona <= Math.ceil(t.porAuto / 4 / 5) * 5, 'no se dividió entre los 4: $' + t.porPersona + ' de $' + t.porAuto + ' por auto');
  const noche = a.costoTraslado([x, y], [23, 25]); assert(noche.porAuto > t.porAuto, 'sin recargo nocturno saliendo después de las 11 pm');
  a.state.groupSize = 6; assert(a.costoTraslado([x, y], [20, 22]).autos === 2, '6 personas van en 2 autos');
});

test('42.5 · las paradas aportan: sin "Compras" de relleno, sin dos lugares del mismo tipo, 3 por salida (4 si el horario es largo)', () => {
  const casos = [{ who: 'familia', groupSize: 4, vibes: ['familiar'], budget: 'b600', zonas: ['coyoacan'], planFrom: 14, planTo: 20 },
    { who: 'familia', groupSize: 4, vibes: ['familiar'], budget: 'b1000', zonas: ['polanco'], planFrom: 13, planTo: 19, aceptaSinPrecio: true },
    { who: 'solo', groupSize: 1, vibes: ['chill'], budget: 'b600', zonas: ['roma'], planFrom: 11, planTo: 18 },
    { who: 'amigos', groupSize: 4, vibes: ['social'], budget: 'b1000', zonas: ['delvalle'], planFrom: 13, planTo: 19, aceptaSinPrecio: true }];
  casos.forEach((st, i) => [1, 2, 3].forEach(sd => { const { a, ps } = busca(st, { dseed: sd, rseed: sd * 7 }); const [f, t] = a.range();
    ps.forEach(p => { assert(p.plaza || !p.stops.some(v => v.cat === 'Centro comercial'), 'caso ' + i + ': "Compras" de relleno: ' + txt(p));
      assert(p.stops.length <= (t - f >= 7 ? 4 : 3), 'caso ' + i + ': demasiadas paradas (' + p.stops.length + '): ' + txt(p));
      const cs = p.stops.filter(v => a.DRINK.indexOf(v.cat) < 0).map(v => v.cat); assert(new Set(cs).size === cs.length, 'caso ' + i + ': dos lugares del mismo tipo: ' + txt(p)); }); }));
  const a = nueva({}); const C = a.cat(); const res = C.find(v => v.cat === 'Restaurante' && v.lat), par = C.find(v => v.cat === 'Parque' && v.lat && a.legKm(res, v) > 3);
  assert(!a.sigueBien(res, 'comida', par, 'paseo'), 'un parque a más de 3 km no es "caminar por un parque cercano"');
  assert(!a.sigueBien(res, 'comida', C.find(v => v.cat === 'Centro comercial'), 'compras'), '"compras" entró como parada');
});

test('42.6 · último acceso y cierre de cocina mandan sobre la hora de cierre', () => {
  const a = nueva({});
  const museo = { id: 't-m', n: 'Museo de prueba', cat: 'Museo', oh: [10, 18], ultimoAcceso: 17, tags: [], who: [], tm: [] };
  assert(a.atHour(museo, 16.5) && !a.atHour(museo, 17.25), 'último acceso 5 pm: no se entra a las 5:15');
  const rest = { id: 't-r', n: 'Restaurante de prueba', cat: 'Restaurante', oh: [13, 26], cocinaCierra: 23, tags: [], who: [], tm: [], act: ['cena'] };
  assert(a.atHour(rest, 22.5) && !a.atHour(rest, 22.75) && !a.atHour(rest, 24.5), 'la cocina cierra a las 11: se llega a más tardar 10:30');
  const taq = { id: 't-t', n: 'Taquería de prueba', cat: 'Taquería', oh: [13, 27], cocinaCierra: 26.5, tags: [], who: [], tm: [], act: ['cena'] };
  assert(a.atHour(taq, 25.5) && a.atHour(taq, 1.5) && !a.atHour(taq, 26.25), 'tacos de madrugada con cocina hasta las 2:30');
});

test('42.7 · reloj de CDMX y día de servicio: a la 1 am "hoy en la noche" sigue siendo la noche anterior', () => {
  const a = nueva({ when: 'noche', planDate: '' });
  a.ahoraCDMX = () => ({ iso: '2026-11-14', hora: 1.25 });   // sábado 1:15 am
  assert(a.diaServicioISO() === '2026-11-13' && a.fechaPlanISO() === '2026-11-13', 'a la 1:15 am del sábado el plan de "hoy" es del viernes: ' + a.fechaPlanISO());
  assert(a.fechaDe('manana') === '2026-11-14' && a.fechaDe('finde') === '2026-11-14', 'mañana/finde: ' + a.fechaDe('manana') + ' ' + a.fechaDe('finde'));
  a.state.when = 'ahora'; const r = a.rangeDefault(); assert(r[0] >= 25 && r[0] <= 26 && r[1] > r[0], '"ahora" a la 1:15 am debe empezar ~1:30 am: ' + r);
  a.ahoraCDMX = () => ({ iso: '2026-11-14', hora: 18 }); a.state.when = 'noche';
  assert(a.fechaPlanISO() === '2026-11-14' && a.fechaDe('libre') === '', 'a las 6 pm el plan es de hoy; sin fecha no hay fecha');
});

test('42.8 · en familia, una opción es la tarde completa en UNA plaza (actividad, comer ahí mismo, postre)', () => {
  let con = 0;
  [['santafe'], ['coyoacan'], ['polanco']].forEach(z => [1, 2].forEach(sd => { const { a, ps } = busca({ who: 'familia', groupSize: 4, vibes: ['familiar'], facilOpcion: 'familia', budget: 'b1000', zonas: z, planFrom: 13, planTo: 20, aceptaSinPrecio: true }, { dseed: sd, rseed: sd * 3 });
    const pl = ps.filter(p => p.plaza); assert(pl.length <= 1, 'más de una opción de plaza');
    pl.forEach(p => { con++; assert(p.stops.length >= 2 && p.stops.every(v => a.plazaDe(v) === p.plaza && v.cat !== 'Centro comercial'), 'la tarde en ' + p.plaza + ' se sale de la plaza: ' + txt(p));
      assert(p.stops.some(v => a.sirveComida(v)), 'plaza sin dónde comer: ' + txt(p)); }); }));
  assert(con >= 3, 'casi nunca salió una opción de plaza: ' + con);
});

test('42.9 · noche que pasa de las 2 am: los tacos de madrugada son el remate, después del antro y con la taquería abierta', () => {
  let remate = 0;
  [1, 2, 3, 4].forEach(sd => { const { a, ps } = busca(Object.assign({}, NOCHE, { planFrom: 22, planTo: 28, aceptaSinPrecio: true }), { dseed: sd, rseed: sd * 3 });
    ps.forEach(p => { const i = p.stops.findIndex(v => a.esAntro(v)), j = p.stops.findIndex((v, k) => v.cat === 'Taquería' && k > i);
      if (i >= 0 && j > i) { remate++; assert(j === p.stops.length - 1 && p.times[j] >= 24.5, 'los tacos de remate no cierran la noche: ' + txt(p));
        assert(a.atHour(p.stops[j], p.times[j]), p.stops[j].n + ' está cerrada a las ' + a.time12(p.times[j])); assert(a.cierraBailando(p.stops), 'no cuenta como noche de baile'); }
      p.stops.forEach((v, k) => assert(a.atHour(v, p.times[k]) || a.funcionSinConfirmar(v), v.n + ' cerrado a las ' + a.time12(p.times[k]))); }); });
  assert(remate >= 2, 'en 4 tandas casi nunca salió antro + tacos de madrugada: ' + remate);
});

test('42.10 · «No quiero antros» es filtro duro al generar y regenerar; el ajuste ofrece quitarlo', () => {
  const a = nueva(Object.assign({}, NOCHE, { planFrom: 22, planTo: 28, noQuiero: ['antro'], aceptaSinPrecio: true }));
  a.runSearch({ nueva: true });
  for (let i = 0; i < 4; i++) { (a.state.results.plans || []).forEach(p => p.stops.forEach(v => assert(!a.esAntro(v), 'tanda ' + i + ': salió un antro o salón: ' + txt(p)))); a.regenerate(); }
  assert(a.exclSet().has(a.cat().find(v => v.cat === 'Antro').id), 'el antro no está en las exclusiones');
  a.toggleNoQuiero('antro'); assert(!(a.state.noQuiero || []).length && !a.exclSet().has(a.cat().find(v => v.cat === 'Antro').id), 'no se pudo quitar');
  const b = nueva({ who: 'amigos', groupSize: 4, vibes: ['cultural'], budget: 'b600', zonas: ['xochimilco'], noQuiero: ['museo'], planFrom: 11, planTo: 17 }); const r = b.runSearch({ nueva: true });
  (r.plans || []).forEach(p => p.stops.forEach(v => assert(['Museo', 'Galería', 'Centro cultural'].indexOf(v.cat) < 0, 'salió un museo: ' + v.n)));
  if ((r.plans || []).filter(p => b.planCompleto(p)).length < 3) assert((r.ajustes || []).every(x => x.gana > 0 && x.txt && x.patch), 'ajuste sin efecto');
});

test('42.11 · con menos de tres salidas completas no amplía la zona sola: ofrece ajustes que sí dan más', () => {
  const { a, r, ps } = busca(DATE);
  ps.forEach(p => p.stops.forEach(v => assert(a.zoneList().indexOf(v.z) >= 0, 'se salió de la zona sin preguntar: ' + v.n + ' (' + v.z + ')')));
  if (ps.filter(p => a.planCompleto(p)).length < 3) { const aj = r.ajustes || [];
    assert(aj.length >= 1 && aj.length <= 4, 'sin ajustes concretos: ' + aj.length);
    aj.forEach(x => assert(['zona', 'ciudad', 'presupuesto', 'precio', 'horario', 'noquiero'].indexOf(x.k) >= 0 && x.gana > 0, 'ajuste raro: ' + JSON.stringify(x))); }
  // El ajuste de zona, una vez elegido, sí suma las vecinas y lo dice.
  const c = busca({ who: 'amigos', groupSize: 6, vibes: ['nightlife'], budget: 'b1000', zonas: ['coyoacan'], planFrom: 21, planTo: 27, aceptaSinPrecio: true, ampliarZonas: true });
  if (c.ps.some(p => p.stops.some(v => c.a.zoneList().indexOf(v.z) < 0))) assert(/zonas vecinas/.test(c.r.expandNote || ''), 'sumó zonas sin decirlo');
});

test('42.12 · disponibilidad condicionada: taller con sesión por reservar sí sale (avisando); teatro sin cartelera no', () => {
  const a = nueva({}); const C = a.cat();
  const t = C.find(v => /^Contorno/.test(v.n)); assert(t && t.condicion && a.esRecomendable(t) && /reserva tu sesión/.test(a.condicionDe(t)), 'Contorno debe salir condicionado: ' + (t && t.pNotaLugar));
  const teatros = C.filter(v => v.cat === 'Teatro' && /Seleccionar función/.test(v.pausa || '')); assert(teatros.length > 50 && teatros.every(v => !a.esRecomendable(v)), 'teatros sin cartelera reactivados');
  C.filter(v => v.pausa).forEach(v => assert(!a.esRecomendable(v), v.n + ' está en pausa y sale'));
  const ev = C.find(v => v.evento && v.fechas && a.vigenteDesde(v, a.todayISO()));
  if (ev) assert(/elige la función/.test(a.condicionDe(ev)), 'sin fecha, un evento debe pedir elegir función');
  const { a: b, ps } = busca({ who: 'amigos', groupSize: 4, vibes: ['creativo'], budget: 'b1000', zonas: 'all', planFrom: 11, planTo: 20 });
  ps.forEach(p => { const cond = b.condicionesPlan(p.stops); if (p.stops.some(v => v.condicion)) assert(cond.length >= 1, 'plan con sesión por reservar sin aviso: ' + txt(p)); });
});

section('43 · Pasada profunda F2: «Dame otros 3» de raíz');

const prinDe = (a, p) => a.actKey(p.stops.find(v => v.id === p.ancla) || p.stops.find(v => v.id === a.anclaDe(p.stops, p.acts)) || p.stops[0]);

test('43.1 · cinco regeneraciones con buena cobertura: ninguna actividad principal ni lugar repetido, por sede', () => {
  const a = nueva(Object.assign({}, NOCHE, { budget: 'any' })); a.runSearch({ nueva: true });
  const prin = new Set(), lugares = new Set(); let tandas = 0, rep = 0, repPrin = 0;
  for (let i = 0; i <= 5; i++) { if (i) a.regenerate(); if (a.state.agotado && a.state.agotado.nuevas === 0) break; tandas++;
    (a.state.results.plans || []).forEach(p => { const k = prinDe(a, p); if (prin.has(k)) repPrin++; prin.add(k);
      p.stops.forEach(v => { const s = a.actKey(v); if (lugares.has(s)) rep++; lugares.add(s); }); }); }
  assert(tandas === 6, 'se agotó demasiado pronto: ' + tandas + ' tandas');
  assert(repPrin === 0, repPrin + ' actividades principales repetidas');
  assert(rep === 0, rep + ' lugares repetidos habiendo cobertura de sobra');
  assert(prin.size >= 16, 'pocas actividades principales nuevas: ' + prin.size);
});

test('43.2 · al agotarse no recicla en silencio: conserva la última tanda útil, dice qué limita y ofrece ajustes o volver a empezar', () => {
  const a = nueva(NOCHE); a.runSearch({ nueva: true }); const vistos = new Set(); let ultima = null, agotado = null;
  const lug = new Set();
  for (let i = 0; i < 25 && !agotado; i++) { if (ultima !== a.state.results) { const ag = a.state.agotado; let rep = 0;
      (a.state.results.plans || []).forEach(p => { if (vistos.has(prinDe(a, p))) rep++;
        if (i) assert(p.stops.some(v => !lug.has(a.actKey(v))), 'tanda ' + i + ': volvió un plan hecho sólo de lugares ya vistos: ' + txt(p)); });
      // Repetir la actividad principal sólo se vale cuando ya no hay nuevas, y se avisa cuántas.
      // (14 nov 2026) El aviso cuenta también la actividad principal que antes salió como parada secundaria: puede avisar de más, nunca de menos.
      assert(rep <= ((ag && ag.repitePrincipal) || 0), 'tanda ' + i + ': repitió ' + rep + ' actividades principales sin avisar');
      (a.state.results.plans || []).forEach(p => { vistos.add(prinDe(a, p)); p.stops.forEach(v => lug.add(a.actKey(v))); }); }
    ultima = a.state.results; a.regenerate(); if (a.state.agotado && a.state.agotado.nuevas === 0) agotado = a.state.agotado; }
  assert(agotado, 'nunca avisó que se agotó');
  assert(a.state.results === ultima && (ultima.plans || []).length >= 1, 'no conservó el último resultado útil');
  assert(agotado.limita && ['presupuesto', 'horario', 'zona', 'exclusiones'].indexOf(agotado.limita.k) >= 0 && !/del catálogo/.test(agotado.limita.txt), 'no dice qué filtro limita: ' + JSON.stringify(agotado.limita));
  const V = a.renderVals(); assert(V.agotadoOn && /Ya viste todo/.test(V.agotadoTit) && typeof V.reiniciar === 'function', 'la pantalla no lo dice: ' + V.agotadoTit);
  (agotado.ajustes || []).forEach(x => assert(x.txt && x.patch && x.gana > 0, 'ajuste sin efecto: ' + JSON.stringify(x)));
  a.reiniciarVistos(); assert(!a.state.agotado && (a.state.results.plans || []).length >= 1 && (a.state.seenStops || []).length > 0, 'volver a empezar no regeneró');
});

test('43.3 · el historial es por sede y sin orden: la otra ficha del mismo lugar o el mismo plan al revés ya se vieron', () => {
  const a = nueva({}); const C = a.cat();
  const b1 = C.find(v => v.n === 'Museo Franz Mayer'), b2 = C.find(v => v.n === 'Librería del Museo Franz Mayer'), x = C.find(v => v.n === 'Castacán'), y = C.find(v => v.n === 'Bar Latosa');
  assert(a.comboSig([x, y]) === a.comboSig([y, x]), 'cambiar el orden cuenta como plan nuevo');
  if (b1 && b2) assert(a.comboSig([b1, x]) === a.comboSig([b2, x]), 'la otra ficha de la misma sede cuenta como lugar nuevo');
  const r = a.engine(0, { vistosPlan: [y.id], soloNuevos: true, regen: 1, reqSeed: 5 });
  (r.plans || []).forEach(p => assert(prinDe(a, p) !== a.actKey(y), 'volvió a salir como principal un lugar ya visto: ' + txt(p)));
});

test('43.4 · generar: toques repetidos no encolan tandas, un error conserva lo último útil y no deja la pantalla cargando', () => {
  const a = nueva(Object.assign({}, NOCHE, { budget: 'any' })); a.runSearch({ nueva: true }); a.nav('results');
  const antes = a.state.results; let corrio = 0;
  a._gen = { tk: 99, tipo: 'regen' }; a.generar(() => { corrio++; }, 'regen'); assert(corrio === 0, 'un segundo toque encoló otra regeneración');
  let aviso = ''; a.toast = t => { aviso = t; }; const ce = console.error; console.error = () => {};
  a._gen = null; a.generar(() => { throw new Error('falla simulada'); }, 'regen'); console.error = ce;
  assert(a.state.results === antes && !a.state.regenerando && !a.state.generando, 'el error borró el resultado o dejó la pantalla cargando');
  assert(/No pudimos armar/.test(aviso), 'no avisó del error: ' + aviso);
  a.generar(() => a.regenerate(), 'regen'); assert(a.state.results !== antes && !a.state.regenerando, 'después del error ya no regenera');
  // Una respuesta vieja no pisa a la nueva: la ficha más reciente manda.
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert(/if \(this\._genTk !== tk\) return;/.test(src) && !/setTimeout\(correr, corto \? 180 : 1050\)/.test(src), 'volvió la espera fija de 1,050 ms o falta la ficha de solicitud');
});

section('44 · Pasada profunda F3: catálogo verificado, pausas por motivo y ubicación');

test('44.1 · una pausa se levanta sólo cuando se resuelven TODOS sus motivos; el ID no cambia', () => {
  const a0 = nueva({}); const C0 = a0.cat();
  assert(a0.motivosPausa('Confirmar días y horario. Confirmar dirección o acceso específico.').join() === 'horario,ubicacion', 'motivos: ' + a0.motivosPausa('Confirmar días y horario. Confirmar dirección o acceso específico.'));
  assert(a0.motivosPausa('Seleccionar función de la cartelera.').join() === 'sesion' && a0.motivosPausa('Geocodificar la dirección porque el pin previo se compartía entre calles.').join() === 'ubicacion', 'motivos de sesión/ubicación');
  const dos = C0.find(v => v.pausa && a0.motivosPausa(v.pausa).join() === 'horario,ubicacion'), uno = C0.find(v => v.pausa && a0.motivosPausa(v.pausa).join() === 'horario' && !v.coordAprox && v.cat === 'Restaurante');
  assert(dos && uno, 'faltan fichas en pausa para la prueba');
  const base = { fecha: '2026-11-10', fuente: 'Fuente de prueba', url: 'https://ejemplo.test/', oh: [13, 23], hrs: 'Diario 13:00–23:00' };
  const ver = {}; ver[dos.id] = Object.assign({ resuelve: ['horario'] }, base); ver[uno.id] = Object.assign({ resuelve: ['horario'] }, base);
  const a = nueva({}, { verificados: ver }); const C = a.cat(); const d2 = C.find(v => v.id === dos.id), u2 = C.find(v => v.id === uno.id);
  assert(d2 && d2.pausa && !a.esRecomendable(d2), 'se reactivó con un motivo pendiente (ubicación): ' + d2.n);
  assert(u2 && !u2.pausa && u2.reactivado && a.esRecomendable(u2), 'no se reactivó con todos los motivos resueltos: ' + u2.n);
  assert(/Reactivado: Fuente de prueba \(2026-11-10\)/.test(u2.pNotaLugar) && u2.oh[0] === 13 && u2.hrs === 'Diario 13:00–23:00' && !u2.horaEstimada, 'no quedó el dato verificado con su fuente: ' + u2.pNotaLugar);
});

test('44.2 · lo verificado trae fuente y fecha y entra al tope: Acuario Inbursa $260 en línea', () => {
  const a = nueva({}); const v = a.cat().find(x => x.id === 'cdmx-2047');
  assert(v && v.n === 'Acuario Inbursa' && v.pp === 260 && a.respaldoDe(v) === 'firme', 'Acuario: $' + v.pp + ' ' + a.respaldoDe(v));
  assert(/^https:/.test(v.pUrl) && v.pFecha === '2026-11-10' && /en línea/.test(v.pCanasta) && v.oh.join() === '10,18', 'sin fuente, fecha o canasta');
  const V = a._win.SOBRES_VERIFICADOS; Object.keys(V.items).forEach(id => { const x = V.items[id]; assert(x.fecha && (x.url || x.fuente), id + ' sin fuente o fecha'); assert(a.cat().some(c => c.id === id), id + ' no existe: una verificación no puede cambiar el ID'); });
});

test('44.3 · regla de ubicación: nada sale en planes con pin aproximado; con el número confirmado, vuelve', () => {
  const a = nueva({}); const C = a.cat();
  const mal = C.filter(v => a.esRecomendable(v) && v.coordAprox && !v.evento); assert(!mal.length, 'en planes con pin aproximado: ' + mal.slice(0, 4).map(v => v.n));
  const V = a._win.SOBRES_VERIFICADOS; const conPin = Object.keys(V.items).filter(id => V.items[id].lat != null); assert(conPin.length >= 25, 'pocos pines confirmados: ' + conPin.length);
  conPin.forEach(id => { const v = C.find(x => x.id === id); assert(v && !v.coordAprox && Math.abs(v.lat - V.items[id].lat) < 1e-6, id + ' no tomó el pin confirmado'); });
  const sinV = makeApp({}, { estricto: true, sinVerificados: true }).cat(); assert(conPin.filter(id => (sinV.find(x => x.id === id) || {}).coordAprox).length >= 20, 'la prueba supone que sin la verificación esos pines eran aproximados');
  // El duplicado que apareció al confirmar el pin sale del catálogo.
  assert(!C.some(v => v.id === 'os-n11737763876') && C.some(v => v.id === 'cdmx-4030'), 'duplicado de Cinépolis Arcos Bosques');
});

test('44.4 · un alta del Excel sólo se activa con pin confirmado y horario publicado; el taller sale con sesión por reservar', () => {
  const a = nueva({}); const C = a.cat();
  const pepes = C.find(v => v.id === 'rv-af01b608aa'), mdt = C.find(v => v.id === 'rv-fb39aec0d1'), ada = C.find(v => v.id === 'rv-611785805c');
  assert(a.esRecomendable(pepes) && !pepes.coordAprox && pepes.oh.join() === '11,15' && /reserva tu sesión/.test(a.condicionDe(pepes)), 'Pepes: ' + pepes.pNotaLugar);
  assert(a.esRecomendable(mdt) && mdt.condicion && mdt.duracionMin === 120 && a.atHour(mdt, 10.5) && !a.atHour(mdt, 12), 'Manos de Tierra: sesión de 2 h entre 10 y 13');
  assert(!a.esRecomendable(ada) && ada.coordAprox, 'Adamanta Del Valle se activó sin pin confirmado');
});

section('45 · Pasada profunda F4: editar, deshacer, borrador y compartir');

// Un plan de noche en la Roma, ya en el editor.
const enEditor = (extra, opts) => { const a = nueva(Object.assign({}, NOCHE, { budget: 'any' }, extra || {}), Object.assign({ dseed: 2, rseed: 5 }, opts || {}));
  a.runSearch({ nueva: true }); // (16 nov 2026) sin eventos: un concierto tiene hora fija y no sirve para probar cambios de hora (la prueba dependía de la cartelera de la semana)
  const p0 = a.state.results.plans.find(p => p.stops.length >= 2 && !p.stops.some(v => v.evento)) || a.state.results.plans.find(p => p.stops.length >= 2) || a.state.results.plans[0];
  a.setState({ planCustom: { stops: p0.stops.slice(), times: p0.times.slice(), spent: p0.spent }, planStops: p0.stops.length, planEditando: true, planView: 'edit', planHist: [] }); a.nav('plan'); return a; };
const ids = p => p.stops.map(v => v.id).join(',');

test('45.1 · cada cambio se revisa con las reglas del motor: explica qué dejó de cuadrar, ofrece reemplazo y se puede deshacer', () => {
  const a = enEditor(); const antes = a.getPlan(), tAntes = a.curTimes(antes).join();
  assert(a.revisaPlan().ok, 'el plan recién armado ya traía problemas: ' + JSON.stringify(a.revisaPlan().problemas.map(x => x.txt)));
  a.setStopTime(0, 9);   // 9 am: el bar o la taquería de la noche no reciben
  const rev = a.revisaPlan(); assert(!rev.ok && rev.problemas.some(x => x.tipo === 'horario' && /no recibe a las 9:00 am/.test(x.txt)), 'no explicó el horario: ' + JSON.stringify(rev.problemas.map(x => x.txt)));
  const V = a.renderVals(); assert(V.revOn && V.revItems.length >= 1 && V.hayDeshacer && /dejó de cuadrar|dejaron de cuadrar/.test(V.revTit), 'la pantalla no lo muestra');
  rev.problemas.filter(x => x.reemplazo).forEach(x => { const st = a.getPlan().stops.slice(), ts = a.curTimes(a.getPlan()); st[x.i] = x.reemplazo;
    assert(a.atHour(x.reemplazo, ts[x.i]) && a.cabeEnTope(st, a.budgetMax(), ts).ok, 'el reemplazo ofrecido tampoco funciona: ' + x.reemplazo.n); });
  a.deshacer(); const p = a.getPlan();
  assert(ids(p) === ids(antes) && a.curTimes(p).join() === tAntes && a.revisaPlan().ok, 'deshacer no dejó el plan como estaba');
  // Con tope: meter un lugar sin precio confirmado se explica como tal.
  const b = enEditor({ budget: 'b1000' }); const sinP = b.cat().find(v => v.ppUnknown && v.cat === 'Bar' && v.z === 'roma' && !v.pausa && !v.coordAprox);
  if (sinP) { b.replaceStop(b.getPlan().stops.length - 1, sinP); const r2 = b.revisaPlan(); assert(r2.problemas.some(x => x.tipo === 'precio' || x.tipo === 'horario' || x.tipo === 'trayecto'), 'metió un lugar sin precio con tope y no dijo nada'); }
});

test('45.2 · fijar una parada y pedir alternativas para lo demás: la fijada se queda a su hora y las nuevas funcionan con el plan completo', () => {
  const a = enEditor({ noQuiero: ['antro'] }); const p0 = a.getPlan(); const fija = p0.stops[0], tFija = a.curTimes(p0)[0];
  a.fijar(fija.id); assert(a.renderVals().itinerary[0].fijada && /lo demás/.test(a.renderVals().altRestoTxt), 'no quedó fijada en pantalla');
  a.alternativasResto(); const p = a.getPlan(), ts = a.curTimes(p);
  assert(p.stops[0].id === fija.id && ts[0] === tFija, 'la parada fijada cambió');
  assert(p.stops.slice(1).some((v, k) => v.id !== p0.stops[k + 1].id), 'no cambió ninguna de las otras');
  p.stops.forEach((v, i) => { assert(a.atHour(v, ts[i]) || a.funcionSinConfirmar(v), v.n + ' cerrado a las ' + a.time12(ts[i])); assert(!a.noQuiereA(v), 'alternativa de «No quiero»: ' + v.n); });
  assert(new Set(p.stops.map(v => a.sedeDe(v))).size === p.stops.length && a.revisaPlan().ok && a.cabeEnTope(p.stops, a.budgetMax(), ts).ok, 'las alternativas no cuadran: ' + JSON.stringify(a.revisaPlan().problemas.map(x => x.txt)));
  a.deshacer(); assert(ids(a.getPlan()) === ids(p0), 'deshacer no regresó el plan anterior');
});

test('45.3 · sustituir: sólo lugares que funcionan para el plan completo, dentro del tope estricto y sin lo excluido', () => {
  const a = enEditor({ budget: 'b1000', noQuiero: ['cadena'] }); const p = a.getPlan(), ts = a.curTimes(p);
  p.stops.forEach((cur, i) => a.swapSuggest(i).forEach(v => { const st = p.stops.slice(); st[i] = v;
    assert(a.atHour(v, ts[i]) || a.funcionSinConfirmar(v), v.n + ' cerrado a esa hora'); assert(a.cabeEnTope(st, a.budgetMax(), ts).ok, v.n + ' saca al plan del tope');
    assert(['firme', 'estimado', 'libre'].indexOf(a.respaldoDe(v)) >= 0, v.n + ' sin precio respaldado con tope'); assert(!a.esCadenaCasual(v), 'cadena excluida: ' + v.n);
    assert(!p.stops.some((x, j) => j !== i && a.mismoLugar(x, v)), 'mismo lugar que otra parada: ' + v.n);
    if (i > 0) assert(a.alcanzaTramo(p.stops[i - 1], v, ts[i] - ts[i - 1]), 'no alcanza el trayecto hacia ' + v.n); }));
});

test('45.4 · "¿Qué hacemos después?": sugiere tipos que tienen sentido a esa hora; al agregar recalcula ruta y total', () => {
  const a = nueva({ who: 'amigos', groupSize: 4, vibes: ['foodie'], budget: 'any', zonas: ['roma'], planFrom: 19, planTo: 26 }); const C = a.cat();
  const cena = C.find(v => v.n === 'Castacán'); a.setState({ planCustom: { stops: [cena], times: [19.5], spent: cena.pp }, planStops: 1, planEditando: true, planView: 'edit' }); a.nav('plan');
  const D = a.sugerirDespues(); assert(D.length >= 2, 'casi no sugirió nada después de cenar: ' + D.map(d => d.lbl));
  assert(D.some(d => d.k === 'copas' || d.k === 'postre') && !D.some(d => d.k === 'comer' || d.k === 'tacos'), 'tipos sin sentido después de cenar: ' + D.map(d => d.lbl));
  D.forEach(d => { assert(a.atHour(d.v, d.t) && d.t >= 19.5 + a.duracionAct(cena) - 1e-6, d.lbl + ': ' + d.v.n + ' a una hora imposible'); assert(a.legKm(cena, d.v) <= 3, d.v.n + ' queda lejos'); });
  const antes = a.resumenPlan([cena], [19.5]); const V = a.renderVals(); assert(V.despuesOn && V.despues.length === D.length, 'no sale en pantalla');
  V.despues[0].add(); const p = a.getPlan(), rs = a.resumenPlan(p.stops, a.curTimes(p));
  assert(p.stops.length === 2 && p.stops[1].id === D[0].v.id && a.curTimes(p)[1] === D[0].t, 'no agregó la sugerencia a su hora');
  assert(rs.trasMin === D[0].min && (rs.costoNum > antes.costoNum || D[0].v.ppUnknown) && a.revisaPlan().ok, 'no recalculó ruta y total: ' + JSON.stringify(rs));
  // Después del antro sólo queda rematar con tacos (si hay taquería abierta), nunca otro museo o café.
  const b = enEditor(); const antro = b.cat().find(v => v.n === 'Patrick Miller'); b.setState({ planCustom: { stops: [antro], times: [23], spent: antro.pp }, planStops: 1 });
  b.sugerirDespues().forEach(d => assert(d.k === 'tacos' || d.k === 'comer', 'después del antro sugirió ' + d.lbl));
});

test('45.5 · quitar conserva las horas de las demás; agregar llega cuando de verdad se puede (fin de la anterior + trayecto)', () => {
  const a = enEditor(); const p0 = a.getPlan(), t0 = a.curTimes(p0); const extra = a.sugerirDespues()[0];
  if (extra) { a.addStop(extra.v); const p1 = a.getPlan(), t1 = a.curTimes(p1); const u = p0.stops.length - 1;
    assert(t1[t1.length - 1] >= t0[u] + a.duracionAct(p0.stops[u]) - 1e-6, 'la parada nueva empieza antes de que acabe la anterior'); a.removeStop(p1.stops.length - 1); }
  if (p0.stops.length >= 2) { a.removeStop(0); const p2 = a.getPlan(); assert(p2.stops.length === p0.stops.length - 1 && a.curTimes(p2)[0] === t0[1], 'al quitar se movieron las horas de las demás: ' + a.curTimes(p2) + ' vs ' + t0); }
});

test('45.6 · borrador: se guarda solo al editar, se retoma con los mismos lugares, horas y filtros, y se puede borrar', () => {
  const a = enEditor(); a.setStopTime(0, a.curTimes(a.getPlan())[0] + 0.25); a.fijar(a.getPlan().stops[0].id);
  const p = a.getPlan(), ts = a.curTimes(p).join(); const b0 = a.borradorLee(); assert(b0 && b0.c && /→/.test(b0.n), 'no guardó el borrador');
  const b = makeApp({}, { search: '?v=facil', estricto: true, storage: { sobres_borrador: a._store.sobres_borrador } }); b.ev = () => {};
  assert(b.renderVals().borradorOn && /Retomar tu borrador/.test(b.renderVals().borradorTxt), 'el inicio no ofrece retomar el borrador');
  assert(b.retomaBorrador(), 'no retomó'); const q = b.getPlan();
  assert(ids(q) === ids(p) && b.curTimes(q).join() === ts, 'el borrador no trae los mismos lugares y horas');
  assert(b.state.view === 'plan' && b.state.who === a.state.who && b.state.groupSize === a.state.groupSize && b.state.budget === a.state.budget && (b.state.fijadas || []).join() === p.stops[0].id, 'no restauró filtros o lo fijado');
  b.trashPlan(); assert(!b.borradorLee(), 'borrar el plan no borró el borrador');
  a.borraBorrador(); assert(!a.borradorLee() && !a._store.sobres_borrador, 'no se pudo borrar el borrador');
});

test('45.7 · el enlace de WhatsApp abre el MISMO plan (paradas, horas y costo) y avisa si lo cambias después de compartirlo', () => {
  const a = enEditor({ transporte: 'servicio' }); a.setStopTime(0, a.curTimes(a.getPlan())[0] + 0.5);
  const p = a.getPlan(), ts = a.curTimes(p); const costo = a.costoPlan(p.stops, ts);
  const url = a.tandaLinkDe([{ stops: p.stops, times: ts }]); assert(/\?p=/.test(url) && url.length < 600, 'enlace: ' + url);
  const b = makeApp({}, { estricto: true }); b.ev = () => {}; b.abrirTanda(decodeURIComponent(url.split('?p=')[1]), true);
  const q = (b.state.results.plans || [])[0]; assert(q && ids(q) === ids(p), 'el enlace no abre las mismas paradas');
  assert(q.times.join() === ts.join(), 'no llegan las mismas horas: ' + q.times + ' vs ' + ts);
  const c2 = b.costoPlan(q.stops, q.times); assert(c2.total === costo.total && c2.transporte === costo.transporte && b.state.groupSize === a.state.groupSize, 'no llega el mismo costo: $' + c2.total + ' vs $' + costo.total);
  assert(b.state.results.compartida && b.planOptId(q) === a.planOptId({ stops: p.stops }), 'los votos no quedarían en el mismo plan');
  // Versión: compartir y luego cambiar una parada.
  a.compartirUnPlan(); assert(!a.renderVals().versionOn, 'avisa de versión sin haber cambiado nada');
  const alt = a.swapSuggest(p.stops.length - 1)[0]; if (alt) { a.replaceStop(p.stops.length - 1, alt); const V = a.renderVals();
    assert(V.versionOn && /sigue viendo y votando la versión que mandaste/.test(V.versionTxt), 'no avisa que el grupo vota la versión anterior');
    assert(a.planOptId(a.getPlan()) !== a.planOptId({ stops: p.stops }), 'la versión nueva comparte id de votación con la anterior'); }
});

test('45.8 · quien abre un enlace y vota ve ese plan en «Mis planes» (antes salía «Todavía no tienes planes»); el que no votó no se le cuelga', () => {
  const a = makeApp({}, { search: '?v=facil', storage: { sobres_follow: JSON.stringify(['p-voto', 'p-visto']) } }); a.ev = () => {};
  const ids = a.cat().filter(v => a.esRecomendable(v)).slice(0, 2).map(v => v.id);
  const plan = (id, votes) => ({ id, by: 'Ana', name: 'Plan: ' + id, meta: '2 paradas', stops: ids, times: [20, 22], votes, stopVotes: {} });
  a.setState({ userName: 'Beto', syncOn: true, view: 'plan', planView: 'list', sync: { users: { Ana: {}, Beto: {} }, plans: [plan('p-voto', { Ana: 'sobres', Beto: 'nojalo' }), plan('p-visto', { Ana: 'sobres' }), plan('p-ajeno', { Ana: 'sobres', Beto: 'sobres' })] } });
  const v = a.renderVals();
  assert(v.hasRecvPlans && v.recvPlans.length === 1 && v.recvPlans[0].name === 'Plan: p-voto', 'recibidos: ' + JSON.stringify((v.recvPlans || []).map(x => x.name)));
  assert(/te lo envió Ana · votaste ✕/.test(v.recvPlans[0].meta) && !v.planEmpty, 'debe decir quién lo mandó y qué votó: ' + v.recvPlans[0].meta);
  assert(!v.hasConfPlans, 'votar desde un enlace no da el plan por confirmado');
});

test('45.9 · compartir por enlace: quien mandó confirma la opción ganadora, quien votó la ve confirmada, y un plan sin fecha no guarda la de hoy', () => {
  const mk = yo => { const a = makeApp({}, { search: '?v=facil', storage: { sobres_follow: JSON.stringify(['p-1', 'p-2']) } }); a.ev = () => {};
    const ids = a.cat().filter(v => a.esRecomendable(v)).slice(0, 2).map(v => v.id);
    const plan = (id, votes, extra) => Object.assign({ id, by: 'Ana', name: 'Plan: ' + id, meta: '2 paradas', stops: ids, times: [20, 22], votes, stopVotes: {} }, extra || {});
    a.setState({ userName: yo, syncOn: true, view: 'plan', planView: 'list', sync: { users: { Ana: {}, Beto: {} }, plans: [plan('p-1', { Beto: 'sobres' }), plan('p-2', { Beto: 'nojalo' })] } });
    return { a, plan }; };
  const ana = mk('Ana'); let v = ana.a.renderVals();
  const s1 = v.sentPlans.find(x => x.name === 'Plan: p-1'), s2 = v.sentPlans.find(x => x.name === 'Plan: p-2');
  assert(s1 && s1.puedeConfirmar && /1 ✓ · 0 ✕ · compartido por enlace/.test(s1.meta), 'con un ✓ de otra persona se puede confirmar: ' + (s1 && s1.meta));
  assert(s2 && !s2.puedeConfirmar, 'sin ningún ✓ de otra persona no se ofrece confirmar');
  let op = null; ana.a.mutate = (o, p) => { op = [o, p]; return Promise.resolve(); }; s1.confirmar();
  assert(op && op[0] === 'confirmPlan' && op[1].planId === 'p-1' && op[1].user === 'Ana', 'confirmar debe pedir confirmPlan al servidor: ' + JSON.stringify(op));
  // El servidor marcó el plan: Ana y Beto lo ven en «Confirmados».
  [['Ana', /lo confirmaste/], ['Beto', /Ana lo confirmó/]].forEach(([yo, re]) => { const x = mk(yo);
    x.a.setState({ sync: { users: { Ana: {}, Beto: {} }, plans: [x.plan('p-1', { Beto: 'sobres' }, { confirmado: { by: 'Ana', ts: 1 } }), x.plan('p-2', { Beto: 'nojalo' })] } });
    const w = x.a.renderVals(); assert(w.hasConfPlans && w.confPlans.length === 1 && re.test(w.confPlans[0].meta), yo + ' no ve el plan confirmado: ' + JSON.stringify((w.confPlans || []).map(c => c.meta))); });
  // Sin fecha: el plan compartido no lleva fecha ni «vie 13 de nov».
  const { a, ps } = busca(Object.assign({}, NOCHE, { aceptaSinPrecio: true })); const pay = a.buildPlanPayload(ps[0]);
  assert(a.sinFecha() && pay.date === '' && /^\d+ paradas? · desde/.test(pay.meta), 'plan sin fecha con fecha pegada: ' + pay.date + ' | ' + pay.meta);
});

section('46 · Pasada profunda F5: hotspots con fecha y aprendizaje del usuario');

test('46.1 · hotspots: cada señal tiene tipo, fuente y fecha; lo reciente se apaga y lo viejo queda para revisión', () => {
  const a = nueva({}); const C = a.cat().filter(v => v.hot);
  C.forEach(v => a.senalesHot(v).forEach(x => { assert(['calidad', 'reciente', 'historica'].indexOf(x.tipo) >= 0 && x.fuente && /^\d{4}-\d{2}-\d{2}$/.test(x.fecha), v.n + ': señal sin tipo, fuente o fecha'); assert(x.peso > 0 && x.peso <= 8.5, v.n + ': peso ' + x.peso); }));
  // La misma fuente pesa menos conforme envejece.
  const rec = C.find(v => a.senalesHot(v).some(x => x.tipo === 'reciente' && x.meses < 2)); assert(rec, 'no hay hotspot reciente para probar');
  const hoy = a.pesoHot(rec); const real = a.todayISO; a.todayISO = () => '2027-09-10'; const enDiezMeses = a.pesoHot(rec), revisar = a.senalesHot(rec).filter(x => x.tipo === 'reciente').every(x => x.revisar); a.todayISO = real;
  assert(enDiezMeses < hoy - 1 && revisar, 'una apertura de hace 10 meses pesa igual que hoy: ' + hoy + ' → ' + enDiezMeses);
  // Reseñas ≠ visitas: suman muy poco y nunca vuelven hotspot a un lugar que no lo es.
  const noHot = a.cat().find(v => !v.hot && v.otRc >= 500); if (noHot) assert(a.pesoHot(noHot) === 0, 'las reseñas solas lo volvieron hotspot');
  // (14 nov 2026) Los 48 marcados se revisaron contra la edición vigente de su lista: sólo quedan los clásicos de la guía
  // de 2024 que ya no salen en la edición 2026 (decisión del fundador).
  // El mecanismo se prueba adelantando el reloj: lo que envejece vuelve a quedar «por revisar» y deja de pesar como nuevo.
  { const pend = C.filter(v => a.hotRevisar(v)); assert(pend.length <= 10 && pend.every(v => (v.hotF || []).join() === 'mb100'), 'tras la revisión del 14 nov sólo deben quedar por revisar los clásicos de la guía de 2024: ' + pend.map(v => v.n).join(', ')); }
  a.todayISO = () => '2027-12-10'; C.forEach(v => { delete v._ph; });
  const viejos = C.filter(v => a.hotRevisar(v)); const okV = viejos.length >= 10 && viejos.every(v => a.pesoHot(v) < 8.5);
  a.todayISO = real; C.forEach(v => { delete v._ph; });
  assert(okV, 'lo que hay que revisar pesa como nuevo (' + viejos.length + ' por revisar en dic 2027)');
  const fresco = C.find(v => a.senalesHot(v).some(x => x.tipo === 'calidad' && x.meses <= 12 && x.peso === 8.5)); assert(fresco && a.pesoHot(fresco) >= 8.5, 'un premio vigente perdió peso');
});

// Perfil que elige seguido lo mismo.
const tipoDe = (a, v) => a.cocinasPerfil(v).join(' ') + ' ' + v.cat;
const conHistorial = (a, re, veces, tipo) => { const vs = a.cat().filter(v => re.test(tipoDe(a, v)) && a.esRecomendable(v)).slice(0, 4); for (let i = 0; i < veces; i++) a.aprende(tipo || 'elegido', [vs[i % vs.length]], [20]); return vs; };
const afinDe = (a, ps, re) => ps.reduce((n, p) => n + p.stops.filter(v => re.test(tipoDe(a, v))).length, 0);

test('46.2 · perfil nuevo vs perfil que elige seguido mariscos, italiano o helado: más opciones afines, sin saltarse tope, zona ni «No quiero»', () => {
  [[/mariscos/, { vibes: ['foodie'], facilOpcion: 'cenar' }], [/italiana/, { vibes: ['foodie'], facilOpcion: 'cenar' }], [/Heladería/, { vibes: ['chill'], planFrom: 13, planTo: 20 }]].forEach(([re, st]) => {
    const base = Object.assign({ who: 'amigos', groupSize: 4, budget: 'b1999', zonas: ['roma', 'polanco'], noQuiero: ['cadena'], aceptaSinPrecio: true }, st); let nuevoN = 0, afinN = 0;
    [1, 2, 3].forEach(sd => { const n = busca(base, { dseed: sd, rseed: sd * 3 }); nuevoN += afinDe(n.a, n.ps, re);
      const b = nueva(base, { dseed: sd, rseed: sd * 3 }); conHistorial(b, re, 8); const r = b.runSearch({ nueva: true }); const ps = (r && r.plans) || [];
      afinN += afinDe(b, ps, re); const tope = b.budgetMax();
      ps.forEach(p => { assert(b.cabeEnTope(p.stops, tope, p.times).ok, re + ': el perfil se saltó el tope: ' + txt(p));
        p.stops.forEach(v => { assert(b.zoneList().indexOf(v.z) >= 0, re + ': el perfil se salió de la zona: ' + v.n); assert(!b.esCadenaCasual(v), re + ': el perfil metió una cadena excluida: ' + v.n); }); }); });
    assert(afinN > nuevoN, re + ': el perfil con historial no recibió más opciones afines (' + afinN + ' vs ' + nuevoN + ')');
  });
});

test('46.3 · elegir, sustituir, agregar y confirmar enseñan más que buscar; ver no enseña; lo quitado resta poco', () => {
  const a = nueva({ who: 'amigos' }); const C = a.cat(); const ita = C.find(v => a.cocinasPerfil(v).join() === 'italiana' && a.esRecomendable(v)), mar = C.find(v => a.cocinasPerfil(v).join() === 'mariscos' && a.esRecomendable(v)), hel = C.find(v => v.cat === 'Heladería');
  const W = a.PESO_PERFIL(); ['elegido', 'sustituido', 'agregado', 'guardado', 'voto'].forEach(k => assert(W[k] >= 4 && W[k] > W.compartido && W[k] > W.busqueda, k + ' no pesa más que compartir y buscar'));
  a.renderVals(); a.nav('results'); a.renderVals(); assert(!a.perfil().acciones && !Object.keys(a.perfil().sen.cat).length, 'ver pantallas enseñó algo');
  a.setState({ planCustom: { stops: [mar], times: [20], spent: mar.pp }, planStops: 1 }); a.replaceStop(0, ita);
  let S = a.perfil().sen; assert(S.cocina.italiana === 4 && !S.cocina.mariscos, 'sustituir no enseñó la cocina nueva: ' + JSON.stringify(S.cocina));
  a.aprende('agregado', [hel], [21.5]); assert(a.perfil().sen.cat['Heladería'] === 4, 'agregar una heladería no enseñó');
  a.aprende('elegido', [mar], [20]); const antes = a.perfil().sen.cocina.mariscos; a.aprende('quitado', [mar]); const des = a.perfil().sen.cocina.mariscos;
  assert(des < antes && des > 0, 'quitar una vez borró el gusto o no restó: ' + antes + ' → ' + des);
});

test('46.4 · por compañía: lo que eliges en una cita no manda cuando sales en familia; excluir hoy no se vuelve gusto', () => {
  const a = nueva({ who: 'date', groupSize: 2 }); const C = a.cat(); const bares = C.filter(v => v.cat === 'Bar de autor' && a.esRecomendable(v)).slice(0, 3), bar = C.find(v => v.cat === 'Bar de autor' && bares.indexOf(v) < 0), parque = C.find(v => v.cat === 'Parque');
  for (let i = 0; i < 6; i++) a.aprende('elegido', [bares[i % bares.length]], [21]);
  const enDate = a.afinidad(bar); a.setState({ who: 'familia', groupSize: 4 }); for (let i = 0; i < 6; i++) a.aprende('elegido', [parque], [13]);
  const enFam = a.afinidad(bar), parqueFam = a.afinidad(parque); a.setState({ who: 'date', groupSize: 2 }); const enDate2 = a.afinidad(bar), parqueDate = a.afinidad(parque);
  assert(enDate2 > enFam && parqueFam > parqueDate, 'la afinidad no distingue la compañía: bar date ' + enDate2 + ' / familia ' + enFam + ' · parque familia ' + parqueFam + ' / date ' + parqueDate);
  // «No quiero» es de esta salida: no entra al perfil ni lo borra.
  const antes = JSON.stringify(a.perfil().sen); a.toggleNoQuiero('bar'); a.runSearch({ nueva: true }); const S = a.perfil().sen;
  assert(S.cat['Bar de autor'] === JSON.parse(antes).cat['Bar de autor'], '«No quiero bares» cambió el gusto aprendido');
  (a.state.results.plans || []).forEach(p => p.stops.forEach(v => assert(a.DRINK.indexOf(v.cat) < 0 || a.esAntro(v), 'el gusto por los bares le ganó a «No quiero»: ' + v.n)));
});

test('46.5 · se puede reiniciar lo aprendido sin perder dieta ni edad; los votos de los amigos no son gustos propios', () => {
  const a = nueva({ who: 'amigos' }); const C = a.cat(); const p0 = a.perfil0(); p0.edad = '25-34'; p0.dieta = ['vegetariano']; a.perfilGuarda(p0);
  conHistorial(a, /italiana/, 6); assert(a.perfilTiene() && a.perfil().sen.cocina.italiana > 0, 'no aprendió');
  assert(typeof a.renderVals().reiniciarGustos === 'function', 'falta el botón para reiniciar');
  a.reiniciarGustos(); const p = a.perfil(); assert(!Object.keys(p.sen.cocina).length && !p.acciones && p.edad === '25-34' && p.dieta.join() === 'vegetariano', 'reiniciar borró de más o de menos: ' + JSON.stringify(p).slice(0, 200));
  // Abrir un enlace con los votos de otros no enseña nada.
  const b = nueva({}); b.runSearch({ nueva: true }); const url = b.tandaLinkDe(b.state.results.plans.slice(0, 1));
  const c = makeApp({}, { estricto: true }); c.ev = () => {}; const antes = JSON.stringify(c.perfil().sen); c.abrirTanda(decodeURIComponent(url.split('?p=')[1]), true);
  c.setState({ sync: { plans: [{ id: c.planOptId(c.state.results.plans[0]), votes: { Ana: 'sobres', Luis: 'sobres', Meli: 'nojalo' } }] } }); c.renderVals();
  assert(JSON.stringify(c.perfil().sen) === antes && !c.perfil().acciones, 'abrir un plan compartido o ver votos ajenos cambió el perfil');
});

test('46.6 · con historial suficiente, una de las tres opciones es una idea distinta a lo de siempre', () => {
  let conIdea = 0, total = 0;
  [1, 2, 3, 4].forEach(sd => { const a = nueva({ who: 'amigos', groupSize: 4, vibes: ['foodie', 'cultural'], budget: 'any', zonas: ['roma', 'juarez'], planFrom: 12, planTo: 20 }, { dseed: sd, rseed: sd * 7 });
    conHistorial(a, /Restaurante/, 10); const r = a.runSearch({ nueva: true }); const ps = (r && r.plans) || []; if (ps.length < 3) return; total++;
    const top = a.top(a.perfil().sen.cat, 2); const prin = p => p.stops.find(v => v.id === a.anclaDe(p.stops, p.acts)) || p.stops[0];
    if (ps.some(p => top.indexOf(prin(p).cat) < 0)) conIdea++; });
  assert(total >= 2 && conIdea === total, 'con historial, las tres fueron "lo de siempre" en ' + (total - conIdea) + ' de ' + total + ' tandas');
});

section('47 · Horario respaldado en vivo con Google (13 nov 2026): horario sí, rango de precio no');

const PER = (d, h1, m1, d2, h2, m2) => ({ open: { day: d, hour: h1, minute: m1 || 0 }, close: { day: d2, hour: h2, minute: m2 || 0 } });
const SEMANA = (h1, h2) => [0, 1, 2, 3, 4, 5, 6].map(d => PER(d, h1, 0, h2 >= 24 ? (d + 1) % 7 : d, h2 % 24, 0));
const soloHor = a => a.cat().filter(v => v.pausa && v.recomendable === false && !v.coordAprox && !v.evento && a.motivosPausa(v.pausa).join() === 'horario');

test('47.1 · la ventana del día sale de los periodos de Google: pasada la medianoche, 24 horas, turno partido, día cerrado y sin fecha', () => {
  const a = nueva({});
  const bar = { periodos: [PER(4, 18, 0, 5, 2, 0), PER(5, 18, 0, 6, 2, 30), PER(6, 18, 0, 0, 2, 30), PER(3, 18, 0, 3, 23, 0)] };
  assert(a.ohGoogle(bar, 5).oh.join() === '18,26.5', 'viernes 6 pm–2:30 am: ' + JSON.stringify(a.ohGoogle(bar, 5)));
  assert(a.ohGoogle(bar, 1).oh === null && a.ohGoogle(bar, 1).dias.join() === '3,4,5,6', 'lunes cerrado, abre de mié a sáb');
  assert(a.ohGoogle(bar, null).oh.join() === '18,26.5', 'sin fecha: la ventana más común');
  assert(a.ohGoogle({ periodos: [{ open: { day: 0, hour: 0, minute: 0 } }] }, 2).oh.join() === '0,30', '24 horas');
  const partido = { periodos: [PER(2, 13, 0, 2, 17, 0), PER(2, 19, 30, 2, 23, 0)] };
  assert(a.ohGoogle(partido, 2, [19, 24]).oh.join() === '19.5,23' && a.ohGoogle(partido, 2, [12, 16]).oh.join() === '13,17', 'turno partido: el que cubre el horario pedido');
  assert(a.ohGoogle({ periodos: [] }, 2) === null && a.ohGoogle(null, 2) === null, 'sin periodos no se inventa horario');
});

test('47.2 · una ficha en pausa SÓLO por horario se reactiva con el horario de Google; su precio no cambia aunque Google dé un rango', () => {
  const a = nueva({ when: 'fecha', customDate: '2026-11-20' }); const L = soloHor(a); assert(L.length >= 50, 'faltan fichas en pausa sólo por horario: ' + L.length);
  const v = L[0], pp = v.pp, ppU = v.ppUnknown, est = v.pEstado;
  assert(!a.esRecomendable(v), 'en pausa debe estar fuera');
  a._g = { [v.id]: { estado: 'OPERATIONAL', periodos: SEMANA(13, 23), horario: ['lunes: 13:00–23:00'], precio: [300, 500] } };
  assert(a.aplicaGoogleHoras(v) && a.esRecomendable(v), 'no se reactivó');
  assert(v.oh.join() === '13,23' && v.horaEstimada === false && v.gHoras && v.hrsFuente === 'Google Maps (en vivo)', 'horario mal aplicado: ' + JSON.stringify(v.oh));
  assert(v.pp === pp && v.ppUnknown === ppU && v.pEstado === est, 'el rango de precio de Google no debe tocar el precio de SOBRES');
  // Con pausa por horario Y ubicación, el horario de Google no basta.
  const m = a.cat().find(x => x.pausa && a.motivosPausa(x.pausa).join() === 'horario,ubicacion');
  if (m) { a._g[m.id] = { estado: 'OPERATIONAL', periodos: SEMANA(13, 23) }; a.aplicaGoogleHoras(m); assert(!a.esRecomendable(m), m.n + ' se reactivó con la ubicación pendiente'); }
});

test('47.3 · «a prueba»: sólo mientras se arma la tanda, sólo con identificador de Google, y nunca si Google no dio horario o dice que cerró', () => {
  const a = nueva({}); const [v, w, x] = soloHor(a); a.tieneGoogle = z => z.id !== w.id;
  assert(!a.esRecomendable(v), 'fuera de la generación no es candidata');
  a._aPrueba = true;
  assert(a.esRecomendable(v), 'con identificador de Google debe poder probarse');
  assert(!a.esRecomendable(w), 'sin identificador de Google no hay con qué respaldarla');
  a._gNo = { [v.id]: 1 }; assert(!a.esRecomendable(v), 'Google no dio horario: fuera');
  a._g = { [x.id]: { estado: 'CLOSED_PERMANENTLY', periodos: SEMANA(13, 23) } }; a.aplicaGoogleHoras(x);
  assert(!a.esRecomendable(x), 'Google dice que cerró: fuera');
  a._aPrueba = false;
});

test('47.4 · con el horario de Google un lugar deja de proponerse a una hora en que está cerrado (y el día que no abre)', () => {
  const a = nueva({ when: 'fecha', customDate: '2026-11-16', planFrom: 19, planTo: 24 });   // lunes
  const v = a.cat().find(z => a.esRecomendable(z) && !z.evento && !z.sesiones && z.cat === 'Restaurante' && a.atHour(z, 21));
  a._g = { [v.id]: { estado: 'OPERATIONAL', periodos: [2, 3, 4, 5, 6, 0].map(d => PER(d, 8, 0, d, 17, 0)) } };
  a.aplicaGoogleHoras(v);
  assert(!a.abreEseDia(v), 'Google: los lunes no abre');
  a.setState({ customDate: '2026-11-17' }); a.refrescaGoogle();
  assert(a.abreEseDia(v) && !a.atHour(v, 21) && a.atHour(v, 13), 'martes 8–17: a las 9 pm está cerrado');
  assert(!a.respaldoOk({ plans: [{ stops: [v], times: [21] }] }) && a.respaldoOk({ plans: [{ stops: [v], times: [13] }] }), 'la tanda con esa parada a las 9 pm no se sostiene');
});

test('47.5 · al generar: lo que Google no respalda no llega a la tanda, y la búsqueda no se cuenta dos veces', () => {
  const corre = dato => { const a = nueva(Object.assign({}, NOCHE, { aceptaSinPrecio: true, planFrom: 20, planTo: 26 })); a.setState({ catLoaded: true });
    a.traeGoogle = () => Promise.resolve(); a.hayRespaldo = () => true; a.tieneGoogle = () => true; let pedidos = 0;
    a.traeHoras = lista => { pedidos += lista.length; a._g = a._g || {}; a._gNo = a._gNo || {}; a._gPedidos = a._gPedidos || {};
      lista.forEach(v => { const g = dato(v); if (g) a._g[v.id] = g; }); return { then: f => f(true) }; };
    a.generar(() => a.runSearch({ nueva: true })); return { a, pedidos, ps: (a.state.results && a.state.results.plans) || [] }; };
  // Google no responde nada: ninguna ficha en pausa puede salir.
  const sin = corre(() => null);
  assert(sin.ps.length >= 1 && sin.pedidos > 0, 'no generó o no pidió respaldo');
  sin.ps.forEach(p => p.stops.forEach(v => assert(v.recomendable !== false && !v.pausa, v.n + ' salió en pausa sin respaldo')));
  assert(sin.a.state.generando === false && sin.a.state.counters.searches === 1 && (sin.a.state.regenN || 0) === 0, 'la búsqueda se contó ' + sin.a.state.counters.searches + ' veces');
  // Google respalda todo de 6 pm a 3 am: lo mostrado tiene horario confirmado y cabe a su hora.
  const con = corre(() => ({ estado: 'OPERATIONAL', periodos: SEMANA(18, 27) }));
  assert(con.ps.length >= 1, 'no generó con respaldo');
  con.ps.forEach(p => p.stops.forEach((v, i) => { if (v.evento) return; assert(v.gHoras && !v.horaEstimada, v.n + ' sin horario respaldado');
    assert(p.cartelera || (p.porConfirmar && p.porConfirmar[i]) || con.a.atHour(v, p.times[i]), v.n + ' fuera de horario a las ' + p.times[i]); }));
  assert(con.a.state.counters.searches === 1, 'con rondas de respaldo la búsqueda se contó ' + con.a.state.counters.searches + ' veces');
});

test('47.6 · tarjeta de la tanda: una sola línea con horario y un precio (sin «qué hacemos / por qué / cuánto / cómo vamos» ni aviso rojo)', () => {
  const { a, ps } = busca(Object.assign({}, NOCHE, { aceptaSinPrecio: true })); assert(ps.length >= 1, 'sin opciones');
  const t = a.resumenTarjeta(ps[0], '8:00 pm–1:00 am');
  assert(/^8:00 pm–1:00 am · (~?\$[\d,]+ por persona|precio por confirmar)/.test(t) && !/\$\d+\s*[–-]\s*\$?\d+/.test(t), 'línea de la tarjeta: ' + t);
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert(!/sb-q4|Qué hacemos<\/dt>|o\.avisoOp/.test(html), 'la tarjeta todavía trae el bloque de cuatro respuestas o el aviso');
  assert(a.FACIL()[0][2] === 'Foodie', 'la primera opción del paso 1 debe decir «Foodie»');
});

test('47.7 · pin en vivo: un hotspot o restaurante en pausa por ubicación (u horario y ubicación) vuelve sólo si Google confirma TODO lo que faltaba y lo ubica cerca', () => {
  const a = nueva({}); const C = a.cat(); a.tieneGoogle = () => true;
  const esFD = v => v.hot || a.FOOD.includes(v.cat) || a.DRINK.includes(v.cat);
  const ubi = C.filter(v => v.pausa && v.recomendable === false && esFD(v) && a.motivosPausa(v.pausa).join() === 'ubicacion' && v.lat != null);
  const amb = C.filter(v => v.pausa && v.recomendable === false && esFD(v) && a.motivosPausa(v.pausa).join() === 'horario,ubicacion' && v.lat != null);
  assert(ubi.length >= 3 && amb.length >= 2, 'faltan fichas para probar: ' + ubi.length + ', ' + amb.length);
  const [u1, u2] = ubi, [b1, b2] = amb;
  assert(!a.esRecomendable(u1), 'fuera de la generación no es candidata');
  a._aPrueba = true; assert(a.esRecomendable(u1) && a.esRecomendable(b1), 'con identificador de Google debe poder probarse'); a._aPrueba = false;
  // Google la ubica a 300 m del pin del catálogo: pin confirmado y vuelve.
  a._g = { [u1.id]: { estado: 'OPERATIONAL', periodos: SEMANA(13, 23), lat: u1.lat + 0.0027, lng: u1.lng, addr: 'Calle de Prueba 133, Polanco, Ciudad de México' } };
  a.aplicaGoogleHoras(u1); assert(a.esRecomendable(u1) && u1.gPin && !u1.coordAprox && /Calle de Prueba 133/.test(u1.addr), 'no se reactivó con el pin de Google');
  // Google la ubica a 9 km: no es el mismo lugar; sigue fuera.
  a._g[u2.id] = { estado: 'OPERATIONAL', periodos: SEMANA(13, 23), lat: u2.lat + 0.081, lng: u2.lng, addr: 'Lejos 1' };
  a.aplicaGoogleHoras(u2); a._aPrueba = true; assert(!a.esRecomendable(u2) && !u2.gPin, 'aceptó un pin a 9 km'); a._aPrueba = false;
  // Pausa por horario Y ubicación: con sólo el pin (Google sin horario) no basta; con las dos cosas sí.
  a._g[b1.id] = { estado: 'OPERATIONAL', periodos: [], lat: b1.lat, lng: b1.lng + 0.001, addr: 'X 1' }; a.aplicaGoogleHoras(b1);
  a._aPrueba = true; assert(!a.esRecomendable(b1), 'se reactivó sin horario'); a._aPrueba = false;
  a._g[b2.id] = { estado: 'OPERATIONAL', periodos: SEMANA(13, 23), lat: b2.lat, lng: b2.lng + 0.001, addr: 'X 2' }; a.aplicaGoogleHoras(b2);
  assert(a.esRecomendable(b2) && b2.gPin && b2.gHoras, 'con horario y pin debe volver');
  // Lo que no es hotspot ni de comida o copas no entra «a prueba».
  const otro = C.find(v => v.pausa && v.recomendable === false && !esFD(v) && a.motivosPausa(v.pausa).join() === 'ubicacion');
  if (otro) { a._aPrueba = true; assert(!a.esRecomendable(otro), otro.n + ' entró a prueba sin ser hotspot ni restaurante'); a._aPrueba = false; }
});

section('48 · Excel de pendientes: lo que llena el fundador entra por ID (13 nov 2026)');

test('48.1 · horario distinto por día: la ventana es la del día del plan; sin fecha, la que se cumple todos los días', () => {
  const base = nueva({}); const v0 = soloHor(base)[0];
  const ver = { [v0.id]: { fecha: '2026-11-12', fuente: 'Fundador (Excel de pendientes)', oh: [13, 23], dias: [1, 2, 3, 4, 5, 6], hrs: 'Lun–jue 13:00–23:00. Vie–sáb 13:00–01:00. Dom cerrado',
    ohDia: { 1: [13, 23], 2: [13, 23], 3: [13, 23], 4: [13, 23], 5: [13, 25], 6: [13, 25] }, resuelve: ['horario'] } };
  const a = nueva({ when: 'fecha', customDate: '2026-11-20' }, { verificados: ver }); const v = a.cat().find(x => x.id === v0.id);   // viernes
  assert(a.esRecomendable(v) && v.reactivado && !v.horaEstimada, 'con el horario resuelto la ficha debe reactivarse');
  a.engine(0, {}); assert(v.oh.join() === '13,25' && a.atHour(v, 23.5), 'viernes cierra a la 1 am: ' + v.oh);
  a.setState({ customDate: '2026-11-18' }); a.engine(0, {}); assert(v.oh.join() === '13,23' && !a.atHour(v, 23.5), 'miércoles cierra a las 11 pm: ' + v.oh);
  a.setState({ customDate: '2026-11-22' }); assert(!a.abreEseDia(v), 'domingo cerrado');
  a.setState({ when: 'libre', customDate: '', planDate: '' }); a.engine(0, {}); assert(v.oh.join() === '13,23', 'sin fecha: la ventana que se cumple cualquier día que abre');
});

test('48.2 · precio por grupo: se divide UNA vez entre quienes van y cambia con el tamaño del grupo', () => {
  const base = nueva({}); const v0 = base.cat().find(x => x.cat === 'Boliche' && base.esRecomendable(x)) || base.cat().find(x => base.esRecomendable(x) && x.ppUnknown && !x.evento);
  const ver = { [v0.id]: { fecha: '2026-11-12', fuente: 'Sitio del lugar', url: 'https://ejemplo.mx/pistas', estado: 'verificado', precio: { min: 800, rep: 800, max: 800, unidad: 'grupo', moneda: 'MXN', canasta: 'Pista por hora' } } };
  const a = nueva({ groupSize: 4 }, { verificados: ver }); const v = a.cat().find(x => x.id === v0.id);
  a.engine(0, {}); assert(v.pp === 200 && !v.ppUnknown && a.respaldoDe(v) === 'firme', '4 personas: $200 c/u, salió ' + v.pp + ' ' + a.respaldoDe(v));
  a.setState({ groupSize: 3 }); a.engine(0, {}); assert(v.pp === 267, '3 personas: $267 c/u, salió ' + v.pp);
  assert(/\$800 por grupo, entre 3/.test(v.pCanasta) && !/entre 4/.test(v.pCanasta), 'la ficha debe decir cómo se repartió: ' + v.pCanasta);
});

test('48.3 · un precio sin liga entra como ESTIMADO: cuenta para el tope y la app no lo presenta como verificado', () => {
  const base = nueva({}); const v0 = base.cat().find(x => base.esRecomendable(x) && x.ppUnknown && x.cat === 'Restaurante');
  const ver = { [v0.id]: { fecha: '2026-11-13', fuente: 'Fundador (Excel de pendientes)', url: '', estado: 'estimado', precio: { min: 450, rep: 450, max: 450, unidad: 'persona', moneda: 'MXN', canasta: '' } } };
  const a = nueva({}, { verificados: ver }); const v = a.cat().find(x => x.id === v0.id);
  assert(v.pp === 450 && v.pEstado === 'estimado' && a.respaldoDe(v) === 'estimado' && !a.sinRespaldo(v), 'estimado: ' + v.pp + ' ' + v.pEstado);
});

section('49 · Lo bueno, no todo; más restaurantes por precio estimado; ampliar al pedir otras opciones (16 nov 2026)');

test('49.1 · SOBRES no propone lo cotidiano ni lo que no es salida: librerías, tiendas de museo y acervos siguen fuera, igual que pausas y pines sin confirmar', () => {
  const a = nueva({}); const C = a.cat().filter(v => !v.evento);
  const san = C.filter(v => /libreria sanborns|librerias gandhi|tienda del museo/.test(a.strip(v.n))); assert(san.length >= 3 && san.every(v => !a.esRecomendable(v)), 'una librería o tienda de museo volvió a entrar');
  assert(C.filter(v => v.pausa && v.recomendable === false).every(v => !a.esRecomendable(v)), 'una ficha en pausa entró');
  assert(C.filter(v => v.coordAprox && !v.deGoogle).every(v => !a.esRecomendable(v)), 'una ficha sin pin confirmado entró');
  [1, 2, 3].forEach(sd => { const { a: x, ps } = busca({ who: 'amigos', groupSize: 4, vibes: ['cultural'], facilOpcion: 'cultural', budget: 'b600', zonas: ['delvalle'], planFrom: 11, planTo: 18 }, { dseed: sd, rseed: sd });
    ps.forEach(p => p.stops.forEach(v => assert(v.cat !== 'Librería' || !x.noEsSalida(v), 'salió ' + v.n + ' en un plan'))); });
});

test('49.2 · más restaurantes: el precio estimado cuenta para el presupuesto y lo que el Excel dejó «por confirmar» recupera su precio anterior como estimado', () => {
  const a = nueva({}); const C = a.cat();
  const rec = C.filter(v => v.pRecuperado); assert(rec.length >= 150 && rec.filter(v => a.FOOD.includes(v.cat) || a.DRINK.includes(v.cat)).length >= 120, 'recuperados: ' + rec.length);
  rec.slice(0, 40).forEach(v => assert(v.pp === v.ppAnterior && v.pp > 0 && !v.ppUnknown && v.pEstado === 'estimado' && a.respaldoDe(v) === 'estimado' && /estimado/.test(v.pNota), v.n + ': ' + v.pp + ' ' + v.pEstado));
  const inf = C.find(v => v.pEstado === 'inferido' && v.pp > 0); assert(inf && a.respaldoDe(inf) === 'estimado' && !a.sinRespaldo(inf), 'una cifra inferida debe contar como estimada');
  a.setState({ budget: 'b600' }); const caro = rec.find(v => v.pp > 1500); if (caro) assert(!a.budgetOk(caro), caro.n + ' ($' + caro.pp + ') entró en ≤$600');
  const sin = C.find(v => v.ppUnknown && !a.accesoLibre(v) && !v.evento && a.esRecomendable(v)); if (sin) assert(!a.budgetOk(sin), 'sin número no entra con presupuesto: ' + sin.n);
  const ver = C.find(v => v.id === 'cdmx-2047'); assert(ver.pp === 260 && a.respaldoDe(ver) === 'firme', 'Acuario Inbursa cambió');
  const conPrecio = C.filter(v => !v.evento && a.esRecomendable(v) && !a.sinRespaldo(v)); assert(conPrecio.length >= 550, 'lugares que entran con presupuesto: ' + conPrecio.length);
});

test('49.3 · «Ver otras opciones»: sólo cuando ya no hay 3 nuevas dentro de la zona y el presupuesto se amplía (~5 km y hasta 25% más), se marca y se avisa', () => {
  const a = nueva(Object.assign({}, NOCHE, { budget: 'b600' })); a.runSearch({ nueva: true });
  const G = Object.assign({}, a.ZGEO_EXTRA || {}, a.ZGEO || {}), Z = a.zoneList(), tope = a.budgetMax0(); let amp = null, antes = 0;
  for (let i = 0; i < 30 && !amp; i++) { const r = a.state.results;
    if (r.ampliado) { amp = r; break; }
    (r.plans || []).forEach(p => { antes++; assert(!p.ampliada && p.stops.every(v => Z.includes(v.z)) && a.costoPlan(p.stops, p.times).total <= tope, 'tanda ' + i + ': se salió del rango sin avisar: ' + txt(p)); });
    if (a.state.agotado && a.state.agotado.nuevas === 0) break; a.regenerate(); }
  assert(amp && antes >= 6, 'nunca amplió (o amplió demasiado pronto): ' + antes + ' opciones antes');
  const ext = amp.plans.filter(p => p.ampliada); assert(ext.length >= 1 && amp.ampliado.n === ext.length, 'no marcó las opciones ampliadas');
  assert(amp.plans.findIndex(p => p.ampliada) >= amp.plans.filter(p => !p.ampliada).length, 'las opciones dentro del rango deben ir primero');
  ext.forEach(p => { const c = a.costoPlan(p.stops, p.times).total; assert(c <= Math.round(tope * 1.25 / 10) * 10 + 1, txt(p) + ' pasa del 25%: $' + c);
    assert(!!p.sobreTope === (c > tope) && !!p.fueraZona === p.stops.some(v => !Z.includes(v.z)), 'marcas mal puestas en ' + txt(p));
    p.stops.forEach(v => assert(Z.includes(v.z) || Z.some(z => G[z] && G[v.z] && a.kmEntre(G[z], G[v.z]) <= 5), v.n + ' está a más de 5 km (' + v.z + ')'));
    if (p.sobreTope) assert(/pasa tu presupuesto por ~\$/.test(a.resumenTarjeta(p, 'x')), 'la tarjeta no dice que se pasa del presupuesto'); });
  assert(/Ya no había (más )?opciones nuevas dentro de tu zona y presupuesto/.test(amp.expandNote) && /Lo que pediste no cambia/.test(amp.expandNote), 'no avisa: ' + amp.expandNote);
  assert(a.budgetMax() === tope && !a._topeExtra, 'el presupuesto ampliado se quedó pegado');
});

test('49.4 · si piden mariscos, todas las tandas son de mariscos: primero se amplía zona y presupuesto, nunca se cambia de cocina al pedir otras opciones', () => {
  // (30 nov 2026) Fecha fija (viernes 20 nov): en lunes cierran varias marisquerías de la Roma y la prueba dependía del día.
  const a = nueva({ who: 'amigos', groupSize: 4, vibes: ['foodie'], facilOpcion: 'cenar', cocinas: ['mariscos'], budget: 'b600', zonas: ['roma'], planFrom: 14, planTo: 19 }, { hoy: '2026-11-20' });
  assert(a.cocinasSel().join() === 'mariscos', 'la prueba supone que se puede elegir mariscos');
  const r0 = a.runSearch({ nueva: true }); let tandas = 0, ultima = null;
  for (let i = 0; i < 8; i++) { const r = a.state.results; if (r === ultima) break; ultima = r; tandas++;
    assert((r.plans || []).length >= 1 || i > 0, 'la primera búsqueda no dio nada');
    (r.plans || []).forEach(p => { assert(p.stops.some(v => a.tiposCocina(v).includes('mariscos')), 'tanda ' + i + ': plan sin mariscos: ' + txt(p));
      p.stops.forEach(v => { if (a.esComidaFiltrable(v)) assert(a.tiposCocina(v).includes('mariscos'), 'tanda ' + i + ': ' + v.n + ' no es de mariscos'); }); });
    assert(!/otras cocinas/.test(r.expandNote || ''), 'tanda ' + i + ': cambió de cocina: ' + r.expandNote);
    a.regenerate(); }
  assert(tandas >= 2, 'no hubo tandas que revisar');
  if (r0.ampliado) assert(/sin cambiar lo que pediste/.test(r0.expandNote), 'la primera búsqueda amplió sin avisar');
});

section('50 · Decisiones del fundador y precios nuevos (16 nov 2026)');

test('50.1 · Salón Covadonga ya no está en SOBRES: ni en el catálogo ni en los identificadores de Google', () => {
  const a = nueva({}); const C = a.cat();
  assert(!C.some(v => v.id === 'cdmx-2019' || /covadonga/i.test(v.n)), 'Salón Covadonga sigue en el catálogo');
  const gid = require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'google_ids.js'), 'utf8');
  assert(!/"cdmx-2019"/.test(gid), 'Salón Covadonga sigue en google_ids.js');
});

test('50.2 · Quintonil cuesta $6,500 por persona (decisión del fundador): un solo precio, estimado, y no se le suma propina', () => {
  const a = nueva({ groupSize: 2 }); const q = a.cat().find(v => v.id === 'cdmx-0001');
  assert(q && q.pp === 6500 && q.pEstado === 'estimado' && q.propinaIncluida === true && !q.ppUnknown, 'Quintonil: ' + (q && q.pp) + ' ' + (q && q.pEstado));
  assert(/^https:\/\//.test(q.pUrl) && q.pFecha === '2026-11-16', 'Quintonil sin fuente o fecha');
  const c = a.costoPlan([q], [14]); assert(c.total === 6500, 'el total por persona debe ser $6,500, no $' + c.total);
});

test('50.3 · precios nuevos de hotspots: cada uno con liga, fecha, una sola cifra y marcado como estimado; Raíz además con pin confirmado', () => {
  const a = nueva({}); const C = a.cat(), V = a._win.SOBRES_VERIFICADOS.items;
  const ESP = { 'iv-f2b54ca0c5': 350, 'iv-3b9983ef0a': 900, 'cdmx-4020': 2300, 'iv-ec77f95f10': 350, 'os-n7295812691': 400, 'os-n4675558750': 400, 'iv-d99c0ee47a': 500, 'iv-8c464a284d': 600,
    'iv-5a6df611a9': 1000, 'iv-7f18572e2e': 700, 'iv-9fe82dac0b': 500, 'iv-efc0913747': 500, 'iv-69b2eb280d': 200, 'iv-7d9130fd5a': 750, 'iv-d7ca8242a0': 700, 'iv-ada353af3c': 700, 'cdmx-0404': 100 };
  Object.keys(ESP).forEach(id => { const v = C.find(x => x.id === id), x = V[id]; assert(v && x, id + ' no está');
    assert(v.pp === ESP[id] && !v.ppUnknown && v.pEstado === 'estimado', v.n + ': $' + v.pp + ' ' + v.pEstado);
    assert(x.precio.min === x.precio.max && x.precio.rep === x.precio.max, v.n + ': debe ser una sola cifra, no un rango');
    assert(/^https:\/\//.test(v.pUrl || '') && /^\d{4}-\d{2}-\d{2}$/.test(v.pFecha || '') && (v.pFuente || '').length > 8, v.n + ' sin fuente, liga o fecha'); });
  const r = C.find(x => x.id === 'cdmx-4020'); assert(!r.coordAprox && /Schiller 331/.test(r.addr) && Math.abs(r.lat - 19.432) < 0.001, 'Raíz sin pin confirmado');
  // Fuentes de 2017 y 2018 no se usaron: esos dos siguen sin precio en vez de llevar uno viejo.
  ['iv-5d8b6e4e31', 'iv-42ab61966a'].forEach(id => { const v = C.find(x => x.id === id); assert(v && v.ppUnknown, v.n + ' no debería tener precio'); });
});

test('50.4 · los 10 clásicos de la guía de 2024 siguen siendo hotspots (decisión del fundador)', () => {
  const a = nueva({}); const C = a.cat();
  ['xl-R0320', 'xl-R0226', 'xl-R0268', 'xl-R0269', 'xl-R0121', 'iv-3b9983ef0a', 'xl-R0031', 'xl-R0255', 'iv-b883f695ea', 'iv-9fe82dac0b'].forEach(id => {
    const v = C.find(x => x.id === id); assert(v && v.hot >= 1 && (v.hotF || []).includes('mb100'), id + ' dejó de ser hotspot'); });
});

test('50.5 · un alta del fundador a la que sólo le falta el pin entra si Google la ubica en vivo cerca de su ficha; lejos o sin Google sigue fuera', () => {
  const a = nueva({}); const C = a.cat();
  const L = C.filter(x => /^rv-/.test(x.id) && x.activaPin && x.coordAprox && x.recomendable === false);
  assert(L.length >= 3, 'faltan altas pendientes sólo de pin: ' + L.length); const [v, w] = L;
  a.tieneGoogle = () => false; a._aPrueba = true; assert(!a.esRecomendable(v), 'sin identificador de Google no debe entrar'); a._aPrueba = false;
  a.tieneGoogle = () => true; assert(!a.esRecomendable(v), 'fuera de la generación no es candidata');
  a._aPrueba = true; assert(a.esRecomendable(v) && a.esRecomendable(w), 'con identificador de Google debe poder probarse'); a._aPrueba = false;
  a._g = { [v.id]: { estado: 'OPERATIONAL', periodos: SEMANA(10, 20), lat: v.lat + 0.0027, lng: v.lng, addr: 'Calle de Prueba 55, Ciudad de México' },
           [w.id]: { estado: 'OPERATIONAL', periodos: SEMANA(10, 20), lat: w.lat + 0.081, lng: w.lng, addr: 'Lejos 1' } };
  a.aplicaGoogleHoras(v); assert(v.gPin && !v.coordAprox && a.esRecomendable(v), 'no tomó el pin en vivo de Google');
  a.aplicaGoogleHoras(w); a._aPrueba = true; assert(!w.gPin && !a.esRecomendable(w), 'aceptó un pin a 9 km'); a._aPrueba = false;
  // Las altas en pausa por turno o cupo (algo que Google no confirma) no se activan por esta vía.
  const t = C.find(x => x.id === 'rv-37c448c785'); assert(t && !t.activaPin, 'Vive Cerámica no debe activarse sólo con pin');
});

section('51 · Portada con fotos (16 nov 2026)');

test('51.1 · cada antojo de la portada trae foto (Wikimedia) y bajada (23 nov 2026: sin la franja «Con lugares como»)', () => {
  const a = nueva({}); a.setState({ facilPaso: 1, facilOpcion: '', vibes: [] }); a.nav('home');
  const V = a.renderVals();
  assert(V.facilP1 && V.facilOpts.length === 6, 'no está en el paso 1 con 6 antojos');
  V.facilOpts.forEach(o => { assert(/url\('https:\/\/thumb\.wikimedia\.org\/wikipedia\/commons\/thumb\/[^']+\/500px-[^']+'\)/.test(o.fotoCss), o.label + ' sin foto');
    assert(o.sub && o.sub.length > 5 && o.label, o.label + ' sin bajada'); });
  assert(!V.facilFamOn, 'la franja de lugares famosos ya no va');
});

section('52 · Portada de un paso, planes por toda la ciudad y mazo de planes (23 nov 2026, fundador)');

const ANTOJOS52 = [['cenar', 'foodie', [19, 24], 'amigos', 4], ['fiesta', 'nightlife', [20, 27], 'amigos', 4], ['cultural', 'cultural', [11, 18], 'amigos', 4],
  ['tranqui', 'chill', [11, 18], 'amigos', 4], ['romantico', 'romántico', [19, 25], 'date', 2], ['familia', 'familiar', [12, 19], 'familia', 4]];
const ciudad52 = (op, vib, h, who, n, bud, sd) => { const a = nueva({}, { dseed: sd, rseed: sd * 7 });
  a.setState({ who, groupSize: n, zone: 'all', zonesSel: [], vibes: [vib], facilOpcion: op, budget: bud, planFrom: h[0], planTo: h[1], porCiudad: true, when: 'libre' });
  a.runSearch({ nueva: true }); return a; };

test('52.1 · con sólo antojo y presupuesto salen planes por toda la ciudad: cada plan en UNA zona, sin repetir lugar ni marca, y en zonas distintas cuando alcanza', () => {
  ANTOJOS52.forEach(([op, vib, h, who, n]) => [1, 2].forEach(sd => {
    const a = ciudad52(op, vib, h, who, n, 'b1000', sd), P = a.state.results.plans || [], G = a.ZGRUPOS();
    assert(P.length === 3, op + ' semilla ' + sd + ': salieron ' + P.length + ' planes');
    const ids = new Set(), marcas = new Set(), zonas = [];
    P.forEach(p => { const g = G.find(x => x[0] === p.zonaPlan); assert(g, op + ': plan sin zona');
      p.stops.forEach(v => { assert(g[1].indexOf(v.z) >= 0, op + ': ' + v.n + ' (' + v.z + ') se sale de ' + g[0]);
        assert(!ids.has(v.id) && !marcas.has(a.marcaDe(v)), op + ': repite ' + v.n); ids.add(v.id); marcas.add(a.marcaDe(v)); });
      zonas.push(g[0]); assert(a.costoPlan(p.stops, p.times).total <= a.budgetMax(), op + ': se pasa del presupuesto'); });
    assert(new Set(zonas).size === 3, op + ': las tres en ' + zonas.join(', '));
  }));
});

test('52.2 · la portada sólo pide antojo y presupuesto (barra con los rangos del motor) y «Ver mis 3 planes» busca en toda la ciudad', () => {
  const a = nueva({}); a.setState({ facilPaso: 1, facilOpcion: '' }); a.nav('home');
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const i = html.indexOf('<div id="armar-facil" class="sb-facil sb-facil1">'), b = html.slice(i, html.indexOf('<sc-if value="{{ facilP2 }}"', i));
  assert(i > 0 && b.indexOf('zoneOpts') < 0 && b.indexOf('whoOpts') < 0 && b.indexOf('sb-rango') > 0 && b.indexOf('facilGo1') > 0, 'la portada pide de más o le falta la barra');
  const ids = a.BUD.map(x => x[0]); a.FACIL_PRES().forEach(x => assert(ids.indexOf(x[0]) >= 0, 'la barra usa un rango que el motor no conoce: ' + x[0]));
  assert(a.state.budget === 'b1000', 'la barra debe arrancar en $600 – $1,000 (arrancó en ' + a.state.budget + ')');
  let V = a.renderVals(); assert(!V.facilElegido, 'sin antojo no sale la barra');
  V.facilOpts.find(o => o.label === 'Cultural').pick(); V = a.renderVals(); assert(V.facilElegido && V.facilPresTxt === '$600 – $1,000', 'no salió la barra');
  V.facilPresFija({ target: { value: '3' } }); assert(a.state.budget === 'b1999', 'mover la barra no cambió el presupuesto');
  a.generar = fn => fn(); a.renderVals().facilGo1();
  assert(a.state.view === 'results' && a.state.zone === 'all' && a.state.results.porCiudad && a.state.results.plans.length >= 1, 'no armó por toda la ciudad');
});

test('52.3 · resultados en el celular: sin subtítulo, el precio sin horario, «Elegir este plan» y «Compartir plan» en cada uno, y «Quiero otros planes» pregunta zona y arma otros sin repetir', () => {
  const a = ciudad52('fiesta', 'nightlife', [20, 27], 'amigos', 4, 'b1000', 3); a.nav('results');
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert(html.indexOf('sb-res-sub') < 0 || html.indexOf('{{ resSubLimpio }}') < 0, 'sigue el subtítulo debajo de «Tus 3 planes»');
  let V = a.renderVals(); assert(V.resLimpio && V.resTituloLimpio === 'Tus 3 planes' && !V.hayOpcionesV && !V.listaOnV, 'la pantalla sigue cargada');
  V.opciones.forEach(o => { assert(/por persona/.test(o.resumen) && !/\d(:\d\d)? ?(am|pm)/.test(o.resumen), 'el precio trae horario: ' + o.resumen);
    assert(o.elegirTxt && typeof o.compartir === 'function', 'falta un botón en ' + o.titulo); });
  V.opciones[1].compartir(); assert(a.state.sendOpen && a.getPlan().stops.map(v => v.id).join() === a.state.results.plans[1].stops.map(v => v.id).join(), 'compartir no abrió ese plan');
  a.setState({ sendOpen: false }); const antes = a.idsDePlanes(a.state.results);
  a.renderVals().quieroOtros(); V = a.renderVals(); assert(a.state.view === 'home' && V.facilP2 && a.state.facilRefinar, 'no preguntó zona y horario');
  a.setState({ zone: 'roma', zonesSel: a.conGrupos(['roma']) }); V.facilSiguiente(); a.generar = fn => fn(); a.facilVals('home', () => {}).facilGo();
  const nuevos = a.idsDePlanes(a.state.results); assert(nuevos.length && nuevos.every(id => antes.indexOf(id) < 0), 'repitió lugares de la tanda anterior');
  assert((a.state.results.plans || []).every(p => p.stops.every(v => a.conGrupos(['roma']).indexOf(v.z) >= 0)), 'no respetó la zona que eligieron');
});

test('52.4 · mazo de planes: uno detrás del otro; al pasar la de arriba se va hasta atrás y con planes nuevos empieza en la opción 1', () => {
  const a = ciudad52('cultural', 'cultural', [11, 18], 'amigos', 4, 'b1000', 2); a.nav('results');
  let V = a.renderVals(); assert(V.carruselCls === 'sb-mazo' && V.opciones.map(o => o.k).join() === '0,1,2' && V.puntos[0].on === 'true', 'el mazo no arranca en la opción 1');
  a.mazoIr(1); V = a.renderVals(); assert(V.opciones.map(o => o.k).join() === '2,0,1' && V.puntos[1].on === 'true', 'la opción 1 no se fue hasta atrás: ' + V.opciones.map(o => o.k));
  V.opciones.forEach(o => assert(!o.fx, 'las tarjetas del mazo no llevan la animación de entrada (pelea con el arrastre)'));
  a.runSearch({ nueva: true, fresh: true }); V = a.renderVals(); assert(V.opciones[0].k === '0' && a._mazoI === 0, 'con planes nuevos no regresó a la opción 1');
});

test('52.5 · (23 nov 2026) el logo regresa al principio; la barra arranca en $600 – $1,000; cada plan tiene nombre (no la lista de lugares); «Compartir plan» primero y «Editar» abre el plan para editar; compartir en el celular es sólo WhatsApp', () => {
  const a = ciudad52('cenar', 'foodie', [19, 24], 'amigos', 4, 'b600', 1); a.nav('results');
  let V = a.renderVals();
  V.opciones.forEach(o => { assert(o.titulo && o.titulo.indexOf('→') < 0 && / en /.test(o.titulo), 'el título repite lugares: ' + o.titulo);
    assert(!a.state.results.plans.some(p => p.stops.some(v => o.titulo.indexOf(v.n.split(' ·')[0]) >= 0)), 'el título trae el nombre de un lugar: ' + o.titulo); });
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const btns = html.slice(html.indexOf('<div class="sb-opt-btns">'), html.indexOf('</div>', html.indexOf('<div class="sb-opt-btns">')));
  assert(btns.indexOf('Compartir plan') > 0 && btns.indexOf('Editar') > btns.indexOf('Compartir plan') && btns.indexOf('Elegir') < 0, 'botones: ' + btns.replace(/<[^>]+>/g, '|'));
  V.opciones[0].compartir(); V = a.renderVals(); assert(a.state.sendOpen && V.compCompleto === false && /wa\.me/.test(V.compWaUrl) && V.compTitulo === a.nombrePlan(a.state.results.plans[0]), 'compartir no quedó sólo con WhatsApp');
  a.setState({ sendOpen: false }); a.renderVals().opciones[1].editar();
  assert(a.state.view === 'plan' && a.state.planEditando === true && a.state.planCustom.stops[0].id === a.state.results.plans[1].stops[0].id, '«Editar» no abrió ese plan para editar');
  assert(!a.state.compartidoSig, 'avisa que «cambiaste el plan que compartiste» en otro plan');
  // Logo: al principio, sin antojo elegido; y al elegir de nuevo la barra vuelve a $600 – $1,000 si no la movieron.
  a.renderVals().brandGo(); V = a.renderVals(); assert(a.state.view === 'home' && !a.state.facilOpcion && !V.facilElegido && V.facilP1, 'el logo no regresó al principio');
  a.setState({ budget: 'b600' }); V.facilOpts[3].pick(); V = a.renderVals(); assert(a.state.budget === 'b1000' && V.facilPresTxt === '$600 – $1,000', 'la barra no arrancó en $600 – $1,000: ' + a.state.budget);
  V.facilPresFija({ target: { value: '1' } }); a.renderVals().brandGo(); a.renderVals().facilOpts[0].pick(); assert(a.state.budget === 'b600', 'si ya movieron la barra, se respeta lo que eligieron');
});

test('52.6 · GA4 (23 nov 2026, fundador: «quiero ver todos los movimientos»): cada toque manda su evento, no sólo el primero', () => {
  const a = nueva({}); const L = []; a.ev = (n, p) => L.push([n, p || {}]); a.generar = fn => fn(); a.nav('home');
  const cuenta = n => L.filter(x => x[0] === n).length, ult = n => (L.filter(x => x[0] === n).pop() || [0, {}])[1];
  let V = a.renderVals(); V.facilOpts[1].pick(); a.renderVals().facilOpts[3].pick();
  assert(cuenta('antojo_elegido') === 2 && ult('antojo_elegido').antojo === 'cultural', 'antojo_elegido: ' + cuenta('antojo_elegido'));
  a.renderVals().facilPresFija({ target: { value: '3' } }); a.renderVals().facilPresFija({ target: { value: '1' } });
  assert(cuenta('presupuesto_movido') === 2 && ult('presupuesto_movido').presupuesto === 'b600', 'presupuesto_movido: ' + cuenta('presupuesto_movido'));
  a.renderVals().facilGo1(); assert(cuenta('ver_mis_3_planes') === 1 && ult('ver_mis_3_planes').antojo === 'cultural' && cuenta('armar_planes') === 1, 'ver_mis_3_planes');
  // swipe (sin página: se simula lo que hace el mazo) y puntitos
  const hijo = () => ({ getAttribute: () => '2', style: {} }); const card = { parentNode: { children: [hijo(), hijo(), hijo()] }, style: {} }; const st0 = global.setTimeout; global.setTimeout = () => 0;
  try { a.mazoSiguiente(card, -1); a.mazoSiguiente(card, 1); } finally { global.setTimeout = st0; }
  a.mazoIr(0); const sw = L.filter(x => x[0] === 'plan_deslizado').map(x => x[1].direccion + ':' + x[1].opcion).join();
  assert(sw === 'izquierda:2,derecha:3,punto:1', 'plan_deslizado: ' + sw);
  V = a.renderVals(); V.opciones[0].compartir(); assert(cuenta('compartir_plan') === 1 && ult('compartir_plan').opcion === 1 && ult('compartir_plan').plan, 'compartir_plan');
  a.renderVals().compWaLog(); assert(cuenta('compartir_whatsapp') === 1 && ult('compartir_whatsapp').origen === 'tarjeta', 'compartir_whatsapp');
  a.setState({ sendOpen: false }); a.renderVals().opciones[1].editar(); assert(cuenta('editar_plan') === 1 && ult('editar_plan').opcion === 2, 'editar_plan');
  a.nav('results'); a.renderVals().quieroOtros(); assert(cuenta('quiero_otros_planes') === 1, 'quiero_otros_planes');
  a.renderVals().facilSiguiente(); a.facilVals('home', () => {}).facilGo(); assert(cuenta('ver_otros_3_planes') === 1, 'ver_otros_3_planes');
  a.renderVals().brandGo(); assert(cuenta('logo_inicio') === 1, 'logo_inicio');
  L.forEach(([n]) => assert(/^[a-z][a-z0-9_]{0,39}$/.test(n), 'nombre de evento inválido para GA4: ' + n));
});

section('53 · Gratis, computadora y colores (24 nov 2026, fundador)');

test('53.1 · con presupuesto Gratis la página no se traba: salen planes gratis (lugares sueltos) o un aviso claro, nunca un error', () => {
  ['cenar', 'fiesta', 'cultural', 'tranqui', 'romantico', 'familia'].forEach(op => {
    const X = ANTOJOS52.find(x => x[0] === op); const a = ciudad52(X[0], X[1], X[2], X[3], X[4], 'free', 1); a.nav('results');
    let V; try { V = a.renderVals(); } catch (e) { assert(false, op + ': la pantalla truena: ' + e.message); }
    const P = a.state.results.plans || [];
    P.forEach(p => p.stops.forEach(v => assert(!(v.pp > 0) || a.accesoLibre(v), op + ': ' + v.n + ' cuesta $' + v.pp + ' con presupuesto Gratis')));
    if (!P.length) assert(V.sinOpciones && /Gratis/.test(V.sinOpcionesTxt) && !V.carruselCls, op + ': sin planes y sin aviso claro (o con el hueco del mazo): ' + V.sinOpcionesTxt);
    if (['cultural', 'tranqui', 'familia'].indexOf(op) >= 0) assert(P.length >= 2, op + ': debería haber planes gratis (museos, parques): ' + P.length);
  });
});

test('53.2 · la computadora abre la misma versión que el celular (portada de un paso y mazo), con flechas para pasar de plan', () => {
  const a = makeApp({}, { ancho: 1280 }); assert(a.state.facil && a.renderVals().facilP1, 'la computadora no abrió la portada de un paso');
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert(/\.sb-mazo\{position:relative;/.test(html) && html.indexOf('@media (max-width:819px){\n  .sb-mazo{') < 0, 'el mazo sigue siendo sólo de celular');
  assert(/\.sb-optgrid\.sb-mazo\{max-width:540px!important/.test(html) && /class="sb-mazo-flechas"/.test(html), 'falta el mazo centrado o las flechas en computadora');
  const st = html.slice(html.indexOf('<style'), html.indexOf('</style>')); assert(st.split('{').length === st.split('}').length, 'llaves descuadradas en el CSS');
  const b = ciudad52('fiesta', 'nightlife', [20, 27], 'amigos', 4, 'b1000', 2); b.nav('results'); const V = b.renderVals();
  V.mazoAtras(); assert(b._mazoI === V.opciones.length - 1, 'la flecha ← no regresó al plan anterior');
});

test('53.3 · cada uno de los 3 planes lleva su propio color y ya no fotos sueltas', () => {
  const a = ciudad52('cultural', 'cultural', [11, 18], 'amigos', 4, 'b1000', 2); a.nav('results'); const V = a.renderVals();
  assert(V.opciones.map(o => o.colorCls).join() === 'sb-c1,sb-c2,sb-c3', 'colores: ' + V.opciones.map(o => o.colorCls));
  assert(V.opciones.every(o => !o.hasPhoto), 'el mazo sigue mostrando fotos sueltas');
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  ['sb-c1', 'sb-c2', 'sb-c3'].forEach(c => assert(new RegExp('\\.sb-opt\\.' + c + '\\{--c:#[0-9a-f]{6};--c2:#[0-9a-f]{6};--ct:#[0-9a-f]{6}\\}').test(html), 'falta el color de ' + c));
});

if (require.main === module) report();
