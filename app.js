/* Mi rendimiento deportivo — versión web independiente.
   Descifra datos.enc.json con la contraseña y dibuja el dashboard con d3. */
(function () {
'use strict';

// ------------------------------------------------------------ mini "dash"
const DATA = {}, CALCS = {}, CALC_ORDER = [], DRAWS = {};
const PALETA = ['#D97757', '#6A9BCC', '#C46686', '#5FAE9B', '#E0B252', '#9C88D9', '#8FAE5B', '#C98A5A', '#7FB3C9', '#D4A0AE'];
const dash = window.dash = {
  colors: PALETA,
  data(id) {
    if (id in DATA) return {status: 'ok', data: DATA[id]};
    if (id in CALCS) return {status: 'ok', data: CALCS[id].valor};
    return {status: 'missing', data: []};
  },
  calc(id, def) { CALCS[id] = def; CALC_ORDER.push(id); },
  draw(name, fn) { (DRAWS[name] = DRAWS[name] || []).push(fn); },
  onData() {}
};
function calcular() {
  CALC_ORDER.forEach(id => {
    const c = CALCS[id];
    const args = c.inputs.map(i => (i in DATA) ? DATA[i] : (CALCS[i] ? CALCS[i].valor : []));
    try { c.valor = c.fn(...args); } catch (e) { console.error('calc', id, e); c.valor = []; }
  });
}
function dibujar() {
  Object.keys(DRAWS).forEach(name => {
    document.querySelectorAll(`[data-draw="${name}"]`).forEach(el => {
      DRAWS[name].forEach(fn => { try { fn(el); } catch (e) { console.error('draw', name, e); } });
    });
  });
}
dash.draw = function (name, fn) {
  (DRAWS[name] = DRAWS[name] || []).push(fn);
  if (window.__SP_LISTO) document.querySelectorAll(`[data-draw="${name}"]`).forEach(el => fn(el));
};
const redibujar = (name) => (DRAWS[name] || []).forEach(fn => document.querySelectorAll(`[data-draw="${name}"]`).forEach(el => fn(el)));

// ------------------------------------------------------------ utilidades
const es = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['$', '']});
const tl = d3.timeFormatLocale({dateTime: '%A, %e de %B de %Y, %X', date: '%d/%m/%Y', time: '%H:%M:%S', periods: ['AM', 'PM'],
  days: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], shortDays: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
  months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  shortMonths: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']});
const SPORTS = ['Escalada', 'Running', 'Ciclismo', 'Trekking', 'Fútbol', 'Esquí', 'Fuerza/HIIT', 'Otros'];
const SP = window.SP = {
  es, SPORTS, P: d3.utcParse('%Y-%m-%d'), tf: tl.utcFormat,
  f0: es.format(',.0f'), f1: es.format(',.1f'), f2: es.format(',.2f'),
  fmtD: d3.utcFormat('%d-%m-%Y'), fmtM: tl.utcFormat('%b %Y'),
  col(i) { return PALETA[i % PALETA.length]; },
  put(el, txt) { el.textContent = (txt === null || txt === undefined || Number.isNaN(txt)) ? '—' : txt; },
  pct(v) { return v === null ? null : (v > 0 ? '+' : '') + es.format(',.0f')(v); }
};
function tipBox(el) { const t = document.createElement('div'); t.className = 'sp-tip'; t.hidden = true; el.appendChild(t); return t; }
function placeTip(el, tip, x, y, lines) {
  tip.replaceChildren(...lines.map(l => { const d = document.createElement('div'); d.textContent = l; return d; }));
  tip.hidden = false;
  const w = el.clientWidth, tw = tip.offsetWidth;
  tip.style.left = Math.max(0, Math.min(w - tw, x + 12)) + 'px';
  tip.style.top = Math.max(0, y - 10) + 'px';
}
function axisMargin(svg, ticks, fmt) {
  const g = svg.append('g'); let mx = 0;
  ticks.forEach(t => { const tx = g.append('text').style('font-size', '12px').text(fmt(t)); mx = Math.max(mx, tx.node().getComputedTextLength()); });
  g.remove(); return mx + 10;
}
function frame(el, h) {
  el.replaceChildren();
  const W = el.clientWidth || 320;
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', h).attr('viewBox', `0 0 ${W} ${h}`).attr('role', 'img');
  return {W, svg};
}
function aviso(el, texto) { el.replaceChildren(); const p = document.createElement('p'); p.className = 'sp-note'; p.textContent = texto; el.appendChild(p); }

SP.line = function (el, series, opt) {
  opt = opt || {};
  const h = opt.h || 220;
  const all = series.flatMap(s => s.points);
  if (!all.length) return aviso(el, 'Sin datos en el período');
  const {W, svg} = frame(el, h);
  svg.attr('aria-label', opt.label || 'Gráfico de líneas');
  const y0 = d3.min(all, d => d.y), y1 = d3.max(all, d => d.y);
  const pad = (y1 - y0) * 0.08 || 1;
  const y = d3.scaleLinear().domain([opt.zero ? 0 : y0 - pad, y1 + pad]).nice();
  const yf = opt.yFmt || SP.f0, yt = y.ticks(5);
  const ml = axisMargin(svg, yt, yf), mb = 22, mt = 8, mr = 10;
  y.range([h - mb, mt]);
  const x = d3.scaleUtc().domain(d3.extent(all, d => d.x)).range([ml, W - mr]);
  svg.append('g').attr('class', 'ax').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).tickValues(yt).tickFormat(yf).tickSize(-(W - ml - mr))).call(g => g.select('.domain').remove());
  svg.append('g').attr('class', 'ax').attr('transform', `translate(0,${h - mb})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - ml) / 90))).tickFormat(opt.xFmt || SP.fmtM).tickSizeOuter(0));
  if (opt.refs) opt.refs.forEach(r => svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y(r)).attr('y2', y(r)).attr('class', 'ref'));
  series.forEach(s => {
    svg.append('path').datum(s.points).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 1.8).attr('d', d3.line().x(d => x(d.x)).y(d => y(d.y)));
    if (s.dots) svg.append('g').selectAll('circle').data(s.points).join('circle').attr('r', 2.5).attr('cx', d => x(d.x)).attr('cy', d => y(d.y)).attr('fill', s.color);
  });
  const tip = tipBox(el);
  const guide = svg.append('line').attr('y1', mt).attr('y2', h - mb).attr('class', 'ref').style('display', 'none');
  svg.append('rect').attr('x', ml).attr('y', mt).attr('width', Math.max(0, W - ml - mr)).attr('height', h - mb - mt).attr('fill', 'transparent')
    .on('pointermove', (ev) => {
      const [px, py] = d3.pointer(ev); const xd = x.invert(px);
      const lines = []; let gx = null;
      series.forEach(s => {
        const p = s.points[d3.bisector(d => d.x).center(s.points, xd)];
        if (p) { if (gx === null) { gx = x(p.x); lines.push((opt.tipDate || SP.fmtD)(p.x)); } lines.push(`${s.name}: ${yf(p.y)}${opt.unit || ''}`); }
      });
      guide.style('display', null).attr('x1', gx).attr('x2', gx);
      placeTip(el, tip, px, py, lines);
    })
    .on('pointerleave', () => { tip.hidden = true; guide.style('display', 'none'); });
};

SP.bars = function (el, rows, keys, colors, opt) {
  opt = opt || {};
  const h = opt.h || 240;
  if (!rows.length) return aviso(el, 'Sin datos en el período');
  const {W, svg} = frame(el, h);
  svg.attr('aria-label', opt.label || 'Gráfico de barras');
  const st = d3.stack().keys(keys).value((d, k) => d[k] || 0)(rows);
  const ymax = opt.pct ? 100 : (d3.max(st[st.length - 1], d => d[1]) || 1);
  const y = d3.scaleLinear().domain([0, ymax * (opt.pct ? 1 : 1.08)]).nice();
  const yf = opt.yFmt || SP.f0, yt = y.ticks(5);
  const ml = axisMargin(svg, yt, yf), mb = 22, mt = 8, mr = 6;
  y.range([h - mb, mt]);
  const x = d3.scaleBand().domain(rows.map(r => r.label)).range([ml, W - mr]).padding(0.15);
  svg.append('g').attr('class', 'ax').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).tickValues(yt).tickFormat(yf).tickSize(-(W - ml - mr))).call(g => g.select('.domain').remove());
  const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - ml) / 70)));
  const xl = opt.xLab || (v => v);
  svg.append('g').attr('class', 'ax').attr('transform', `translate(0,${h - mb})`).call(d3.axisBottom(x).tickValues(rows.map(r => r.label).filter((_, i) => i % every === 0)).tickFormat(xl).tickSizeOuter(0));
  const tip = tipBox(el);
  st.forEach((layer, li) => {
    svg.append('g').attr('fill', colors[li]).selectAll('rect').data(layer).join('rect')
      .attr('x', d => x(d.data.label)).attr('width', x.bandwidth())
      .attr('y', d => y(d[1])).attr('height', d => Math.max(0, y(d[0]) - y(d[1])))
      .on('pointermove', (ev, d) => {
        const [px, py] = d3.pointer(ev, el);
        const lines = [xl(d.data.label)].concat(keys.filter(k => d.data[k]).map(k => `${k}: ${yf(d.data[k])}${opt.unit || ''}`));
        if (!opt.pct && keys.length > 1) lines.push(`Total: ${yf(d3.sum(keys, k => d.data[k] || 0))}${opt.unit || ''}`);
        placeTip(el, tip, px, py, lines);
      })
      .on('pointerleave', () => { tip.hidden = true; });
  });
  if (!opt.pct && keys.length > 1 && x.bandwidth() >= 24) {
    const kf = d3.format('.2~s');
    svg.append('g').selectAll('text').data(st[st.length - 1]).join('text').attr('class', 'tot')
      .attr('x', d => x(d.data.label) + x.bandwidth() / 2).attr('y', d => y(d[1]) - 4).attr('text-anchor', 'middle')
      .text(d => d[1] ? kf(d[1]).replace('.', ',') : '');
  }
};
SP.legend = function (el, items) {
  el.replaceChildren(...items.map(([name, color]) => { const s = document.createElement('span'); const i = document.createElement('i'); i.style.background = color; s.append(i, name); return s; }));
};

// ------------------------------------------------------------ cálculos
const F = d3.utcParse('%Y-%m-%d'), FK = d3.utcFormat('%Y-%m-%d');
const num = v => (v === null || v === '' || v === undefined) ? null : +v;
const n0 = v => num(v) || 0;
const r1 = x => (x === undefined || x === null) ? null : Math.round(x * 10) / 10;
const finDe = diario => d3.max(diario, d => d.fecha);

dash.calc('kpi28', {inputs: ['actividades', 'diario'], fn: (actividades, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const f = F(fin), d28 = d3.utcDay.offset(f, -27), d56 = d3.utcDay.offset(f, -55);
  const per = (a, b) => actividades.filter(r => { const t = F(r.fecha); return t >= a && t <= b; });
  const act = per(d28, f), prev = per(d56, d3.utcDay.offset(d28, -1));
  const agg = rows => ({
    horas: d3.sum(rows, r => n0(r.dur_min)) / 60, sesiones: rows.length,
    km: d3.sum(rows, r => n0(r.dist_km)), desnivel: d3.sum(rows, r => n0(r.desnivel_m)),
    z12: d3.sum(rows, r => n0(r.z1) + n0(r.z2)), z45: d3.sum(rows, r => n0(r.z4) + n0(r.z5)),
    zt: d3.sum(rows, r => n0(r.z1) + n0(r.z2) + n0(r.z3) + n0(r.z4) + n0(r.z5)),
    ana: rows.filter(r => n0(r.te_ana) >= 2).length
  });
  const a = agg(act), p = agg(prev);
  const v = (x, y) => y ? Math.round((x - y) / y * 100) : null;
  return [{
    horas: r1(a.horas), horas_prev: r1(p.horas), horas_var: v(a.horas, p.horas),
    sesiones: a.sesiones, sesiones_prev: p.sesiones, sesiones_var: v(a.sesiones, p.sesiones),
    km: Math.round(a.km), km_prev: Math.round(p.km), km_var: v(a.km, p.km),
    desnivel: Math.round(a.desnivel), desnivel_prev: Math.round(p.desnivel), desnivel_var: v(a.desnivel, p.desnivel),
    min_z45: Math.round(a.z45), min_z45_prev: Math.round(p.z45), min_z45_var: v(a.z45, p.z45),
    pct_suave: a.zt ? Math.round(a.z12 / a.zt * 100) : null, ses_ana: a.ana
  }];
}});

dash.calc('semanal', {inputs: ['actividades', 'diario'], fn: (actividades, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const f = F(fin), ini = d3.utcMonday.offset(d3.utcMonday.floor(f), -51);
  const rows = actividades.filter(r => F(r.fecha) >= ini);
  const by = d3.rollup(rows, v => d3.sum(v, r => n0(r.dur_min)) / 60, r => FK(d3.utcMonday.floor(F(r.fecha))), r => r.deporte);
  const out = [];
  d3.utcMonday.range(ini, d3.utcDay.offset(f, 1)).forEach(w => {
    const k = FK(w), m = by.get(k);
    if (m) m.forEach((h, dep) => out.push({semana: k, deporte: dep, horas: r1(h)}));
    else out.push({semana: k, deporte: 'Escalada', horas: 0});
  });
  return out;
}});

dash.calc('deportes12m', {inputs: ['actividades', 'diario'], fn: (actividades, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const ini = d3.utcYear.offset(F(fin), -1);
  const rows = actividades.filter(r => F(r.fecha) > ini);
  return d3.rollups(rows, v => ({
    sesiones: v.length, horas: r1(d3.sum(v, r => n0(r.dur_min)) / 60),
    km: Math.round(d3.sum(v, r => n0(r.dist_km))), desnivel: Math.round(d3.sum(v, r => n0(r.desnivel_m))),
    fc_media: (m => m === undefined ? null : Math.round(m))(d3.mean(v, r => num(r.fc_media))),
    te_aer: r1(d3.mean(v, r => num(r.te_aer))), te_ana: r1(d3.mean(v, r => num(r.te_ana)))
  }), r => r.deporte).map(([deporte, o]) => Object.assign({deporte}, o)).sort((a, b) => b.horas - a.horas);
}});

dash.calc('mensual', {inputs: ['actividades', 'diario'], fn: (actividades, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const f = F(fin), ini = d3.utcMonth.offset(d3.utcMonth.floor(f), -11), fk = d3.utcFormat('%Y-%m');
  const rows = actividades.filter(r => F(r.fecha) >= ini);
  return d3.utcMonth.range(ini, d3.utcDay.offset(f, 1)).map(m => {
    const k = fk(m), v = rows.filter(r => r.fecha.slice(0, 7) === k);
    const z12 = d3.sum(v, r => n0(r.z1) + n0(r.z2)), z3 = d3.sum(v, r => n0(r.z3)), z45 = d3.sum(v, r => n0(r.z4) + n0(r.z5));
    const t = z12 + z3 + z45;
    return {mes: k, z12: t ? Math.round(z12 / t * 100) : 0, z3: t ? Math.round(z3 / t * 100) : 0, z45: t ? Math.round(z45 / t * 100) : 0,
      te_aer: r1(d3.mean(v, r => num(r.te_aer))), te_ana: r1(d3.mean(v, r => num(r.te_ana)))};
  });
}});

dash.calc('serie', {inputs: ['diario'], fn: (diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const ini = d3.utcYear.offset(F(fin), -1);
  const rows = diario.filter(d => F(d.fecha) >= d3.utcDay.offset(ini, -7)).sort((a, b) => d3.ascending(a.fecha, b.fecha));
  const out = [];
  rows.forEach((d, i) => {
    if (F(d.fecha) < ini) return;
    const w = rows.slice(Math.max(0, i - 6), i + 1);
    const m = k => r1(d3.mean(w, r => num(r[k])));
    out.push({fecha: d.fecha, fcr7: m('fc_reposo'), sueno7: m('sueno_score')});
  });
  return out;
}});

dash.calc('fisio', {inputs: ['diario'], fn: (diario) => {
  const rows = diario.slice().sort((a, b) => d3.ascending(a.fecha, b.fecha));
  if (!rows.length) return [];
  const fin = rows[rows.length - 1].fecha, f = F(fin);
  const last = (k, hasta) => { for (let i = rows.length - 1; i >= 0; i--) { if (hasta && rows[i].fecha > hasta) continue; const v = num(rows[i][k]); if (v !== null) return {v, fecha: rows[i].fecha}; } return {v: null, fecha: null}; };
  const mean7 = (k, hasta) => { const h = F(hasta), a = d3.utcDay.offset(h, -6); return r1(d3.mean(rows.filter(r => { const t = F(r.fecha); return t >= a && t <= h; }), r => num(r[k]))); };
  const vo2 = last('vo2_running'), s7 = mean7('sueno_score', fin);
  return [{
    fecha: fin, vo2: vo2.v, vo2_fecha: vo2.fecha,
    endurance: last('endurance_score').v, endurance_90d: last('endurance_score', FK(d3.utcDay.offset(f, -90))).v,
    fcr7: mean7('fc_reposo', fin), fcr7_1a: mean7('fc_reposo', FK(d3.utcYear.offset(f, -1))),
    aguda: last('carga7').v, cronica: last('carga28_sem').v, acwr: last('acwr_calc').v,
    vfc7: last('vfc_semanal').v, vfc_28d: last('vfc_semanal', FK(d3.utcDay.offset(f, -28))).v,
    sueno7: s7 === null ? null : Math.round(s7), edad_fitness: last('edad_fitness').v
  }];
}});

const GRUPO = r => r.deporte === 'Esquí' ? (/backcountry/i.test(r.tipo || '') ? 'Esquí de travesía' : 'Esquí de pista') : r.deporte;
const GRUPOS = ['Running', 'Ciclismo', 'Trekking', 'Esquí de travesía', 'Esquí de pista', 'Fútbol', 'Fuerza/HIIT', 'Otros'];

dash.calc('ytd', {inputs: ['actividades', 'diario'], fn: (actividades, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const f = F(fin), ini = d3.utcYear.floor(f), finPrev = d3.utcYear.offset(f, -1), iniPrev = d3.utcYear.offset(ini, -1);
  const rows = actividades.filter(r => r.deporte !== 'Escalada');
  const sel = (a, b) => rows.filter(r => r.fecha >= FK(a) && r.fecha <= FK(b));
  const act = sel(ini, f), prev = sel(iniPrev, finPrev);
  const agg = (v, g) => { const w = g ? v.filter(r => GRUPO(r) === g) : v; return {km: d3.sum(w, r => n0(r.dist_km)), des: d3.sum(w, r => n0(r.desnivel_m)), n: w.length}; };
  const pct = (x, y) => y ? Math.round((x - y) / y * 100) : null;
  const out = [];
  [null].concat(GRUPOS).forEach(g => {
    const a = agg(act, g), p = agg(prev, g);
    if (g && !a.n && !p.n) return;
    out.push({grupo: g || 'Total', km: Math.round(a.km), desnivel: Math.round(a.des), sesiones: a.n,
      km_prev: Math.round(p.km), desnivel_prev: Math.round(p.des), km_var: pct(a.km, p.km), desnivel_var: pct(a.des, p.des)});
  });
  return out;
}});

dash.calc('anual', {inputs: ['actividades'], fn: (actividades) => {
  const rows = actividades.filter(r => r.deporte !== 'Escalada' && r.fecha);
  return d3.rollups(rows, v => ({km: Math.round(d3.sum(v, r => n0(r.dist_km))), desnivel: Math.round(d3.sum(v, r => n0(r.desnivel_m)))}),
    r => r.fecha.slice(0, 4), r => GRUPO(r))
    .flatMap(([anio, gs]) => gs.map(([grupo, o]) => ({anio, grupo, km: o.km, desnivel: o.desnivel})))
    .sort((a, b) => d3.ascending(a.anio, b.anio));
}});

dash.calc('escalada_kpi', {inputs: ['escalada', 'diario'], fn: (escalada, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const f = F(fin), desde = n => d3.utcDay.offset(f, -(n - 1));
  const en = n => escalada.filter(r => F(r.fecha) >= desde(n));
  const mejor = (rows, tipo, campo) => {
    const v = rows.filter(r => r.tipo === tipo && num(r['idx_' + campo]) !== null);
    const m = d3.greatest(v, r => num(r['idx_' + campo]));
    return m ? m['grado_' + campo] : null;
  };
  const a28 = en(28), a90 = en(90);
  return [{rutas28: d3.sum(a28, r => n0(r.rutas)), sesiones28: a28.length,
    enc_ruta90: mejor(a90, 'ruta', 'encadenado'), int_ruta90: mejor(a90, 'ruta', 'intentado'),
    enc_boulder90: mejor(a90, 'boulder', 'encadenado')}];
}});

dash.calc('escalada_mes', {inputs: ['escalada', 'diario'], fn: (escalada, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const f = F(fin), ini = d3.utcMonth.offset(d3.utcMonth.floor(f), -11), fk = d3.utcFormat('%Y-%m');
  return d3.utcMonth.range(ini, d3.utcDay.offset(f, 1)).map(m => {
    const k = fk(m), v = escalada.filter(r => r.fecha.slice(0, 7) === k);
    return {mes: k, rutas: d3.sum(v, r => n0(r.rutas)), sesiones: v.length};
  });
}});


// Fitness & Freshness (como Strava): promedios exponenciales del Relative Effort diario
dash.calc('forma', {inputs: ['actividades', 'diario'], fn: (actividades, diario) => {
  const fin = finDe(diario); if (!fin) return [];
  const carga = d3.rollup(actividades.filter(r => num(r.esfuerzo_rel) !== null), v => d3.sum(v, r => n0(r.esfuerzo_rel)), r => r.fecha);
  if (!carga.size) return [];
  const ini = F(d3.min([...carga.keys()])), f = F(fin);
  let ctl = 0, atl = 0;
  const out = [];
  d3.utcDay.range(ini, d3.utcDay.offset(f, 1)).forEach(d => {
    const k = FK(d), c = carga.get(k) || 0;
    ctl += (c - ctl) / 42; atl += (c - atl) / 7;
    out.push({fecha: k, esfuerzo: c, fitness: r1(ctl), fatiga: r1(atl), forma: r1(ctl - atl)});
  });
  return out;
}});

// ------------------------------------------------------------ dibujos
const one = id => { const d = dash.data(id); return d.data && d.data.length ? d.data[0] : null; };
const txt = (name, id, field, fmt) => dash.draw(name, el => { const r = one(id); SP.put(el, r && r[field] !== null && r[field] !== undefined ? fmt(r[field]) : null); });
const chg = (name, field, prevField, unit, fila) => dash.draw(name, el => {
  const r = fila ? fila() : one('kpi28'); el.classList.remove('sp-good', 'sp-bad');
  if (!r) return SP.put(el, null);
  if (r[field] === null) { el.textContent = 'sin período previo comparable'; return; }
  el.textContent = `${SP.pct(r[field])} % vs. ${SP.f0(r[prevField])}${unit} ${fila ? 'a la misma fecha del año pasado' : 'previos'}`;
  if (r[field] !== 0) el.classList.add(r[field] > 0 ? 'sp-good' : 'sp-bad');
});
const fecha = v => SP.fmtD(SP.P(v));

txt('t-horas', 'kpi28', 'horas', SP.f1);
txt('t-ses', 'kpi28', 'sesiones', SP.f0);
txt('t-var', 'kpi28', 'horas_var', SP.pct);
txt('t-acwr', 'fisio', 'acwr', SP.f2);
txt('t-vfc', 'fisio', 'vfc7', SP.f0);
txt('t-fecha', 'fisio', 'fecha', fecha);

txt('k-horas', 'kpi28', 'horas', SP.f1);
txt('k-ses', 'kpi28', 'sesiones', SP.f0);
txt('k-km', 'kpi28', 'km', SP.f0);
txt('k-des', 'kpi28', 'desnivel', SP.f0);
chg('k-horas-var', 'horas_var', 'horas_prev', ' h');
chg('k-ses-var', 'sesiones_var', 'sesiones_prev', '');
chg('k-km-var', 'km_var', 'km_prev', ' km');
chg('k-des-var', 'desnivel_var', 'desnivel_prev', ' m');

dash.draw('leg-sport', el => SP.legend(el, SPORTS.map((s, i) => [s, SP.col(i)])));
dash.draw('semanal', el => {
  const d = dash.data('semanal');
  const rows = Array.from(d3.group(d.data || [], r => r.semana), ([semana, v]) => { const o = {label: semana}; v.forEach(r => { if (r.horas) o[r.deporte] = r.horas; }); return o; });
  SP.bars(el, rows, SPORTS, SPORTS.map((s, i) => SP.col(i)), {unit: ' h', yFmt: SP.f1, label: 'Horas por semana y deporte', xLab: v => SP.tf('%d %b')(SP.P(v))});
});
const tabla = (name, id, cols, destacar) => dash.draw(name, tb => {
  tb.replaceChildren();
  (dash.data(id).data || []).forEach(r => {
    const tr = document.createElement('tr');
    cols.forEach(fn => { const td = document.createElement('td'); td.textContent = fn(r); tr.appendChild(td); });
    if (destacar && destacar(r)) tr.className = 'sp-total';
    tb.appendChild(tr);
  });
});
const g = (v, f) => (v === null || v === undefined) ? '—' : f(v);
tabla('tabla', 'deportes12m', [r => r.deporte, r => SP.f0(r.sesiones), r => SP.f1(r.horas), r => r.km ? SP.f0(r.km) : '—',
  r => r.desnivel ? SP.f0(r.desnivel) : '—', r => g(r.fc_media, SP.f0), r => g(r.te_aer, SP.f1), r => g(r.te_ana, SP.f1)]);

// Distancia y desnivel
const tot = () => (dash.data('ytd').data || []).find(r => r.grupo === 'Total') || null;
dash.draw('k-ytd-km', el => { const r = tot(); SP.put(el, r ? SP.f0(r.km) : null); });
dash.draw('k-ytd-des', el => { const r = tot(); SP.put(el, r ? SP.f0(r.desnivel) : null); });
chg('k-ytd-km-var', 'km_var', 'km_prev', ' km', tot);
chg('k-ytd-des-var', 'desnivel_var', 'desnivel_prev', ' m', tot);
dash.draw('ytd-anio', el => { const m = finDe(DATA.diario || []); SP.put(el, m ? m.slice(0, 4) : null); });
const pv = x => x === null ? '—' : SP.pct(x) + ' %';
tabla('tabla-ytd', 'ytd', [r => r.grupo, r => SP.f0(r.sesiones), r => SP.f0(r.km), r => pv(r.km_var), r => SP.f0(r.desnivel), r => pv(r.desnivel_var)], r => r.grupo === 'Total');
const gcol = gr => SP.col(GRUPOS.indexOf(gr) + 1);
dash.draw('leg-anual', el => SP.legend(el, GRUPOS.map(gr => [gr, gcol(gr)])));
const anualChart = (campo, unit, label) => el => {
  const rows = Array.from(d3.group(dash.data('anual').data || [], r => r.anio), ([anio, v]) => { const o = {label: anio}; v.forEach(r => { if (r[campo]) o[r.grupo] = r[campo]; }); return o; });
  SP.bars(el, rows, GRUPOS, GRUPOS.map(gcol), {unit, label, h: 260});
};
dash.draw('anual-km', anualChart('km', ' km', 'Kilómetros por año y deporte'));
dash.draw('anual-des', anualChart('desnivel', ' m', 'Desnivel positivo por año y deporte'));

// Aeróbica
txt('k-vo2', 'fisio', 'vo2', SP.f0);
txt('k-vo2-f', 'fisio', 'vo2_fecha', fecha);
txt('k-end', 'fisio', 'endurance', SP.f0);
txt('k-end-p', 'fisio', 'endurance_90d', SP.f0);
txt('k-fcr', 'fisio', 'fcr7', SP.f1);
txt('k-fcr-p', 'fisio', 'fcr7_1a', SP.f1);
const dser = (k, desde) => (DATA.diario || []).filter(r => num(r[k]) !== null && (!desde || r.fecha >= desde)).map(r => ({x: SP.P(r.fecha), y: +r[k]})).sort((a, b) => a.x - b.x);
const desde1a = () => { const m = finDe(DATA.diario || []); return m ? FK(d3.utcYear.offset(SP.P(m), -1)) : null; };
dash.draw('vo2', el => SP.line(el, [{name: 'VO2máx', color: SP.col(0), points: dser('vo2_running'), dots: true}], {label: 'VO2máx estimado en running', xFmt: SP.tf('%Y'), unit: ' ml/kg/min'}));
dash.draw('endurance', el => SP.line(el, [{name: 'Endurance score', color: SP.col(1), points: dser('endurance_score')}], {label: 'Endurance score', xFmt: SP.tf('%b %y')}));
dash.draw('fcr', el => SP.line(el, [{name: 'FC reposo (7 d)', color: SP.col(2), points: (dash.data('serie').data || []).filter(r => r.fcr7 !== null).map(r => ({x: SP.P(r.fecha), y: r.fcr7}))}], {label: 'FC en reposo, media de 7 días', unit: ' lpm'}));


// Fitness & Freshness
const formaFila = (diasAtras) => { const d = dash.data('forma').data || []; return d.length ? d[Math.max(0, d.length - 1 - (diasAtras || 0))] : null; };
const formaEstado = v => v === null ? '' : v > 25 ? 'muy descansado (pérdida de forma)' : v > 5 ? 'fresco' : v >= -10 ? 'zona neutra' : v >= -30 ? 'cargando: zona productiva' : 'sobrecarga: riesgo alto';
dash.draw('k-fit', el => { const r = formaFila(); SP.put(el, r ? SP.f0(r.fitness) : null); });
dash.draw('k-fit-p', el => { const r = formaFila(), p = formaFila(42); el.classList.remove('sp-good', 'sp-bad');
  if (!r || !p) return SP.put(el, null);
  const dlt = r.fitness - p.fitness; el.textContent = `${dlt >= 0 ? '+' : ''}${SP.f0(dlt)} vs. hace 6 semanas (${SP.f0(p.fitness)})`;
  if (Math.round(dlt) !== 0) el.classList.add(dlt > 0 ? 'sp-good' : 'sp-bad'); });
dash.draw('k-fat', el => { const r = formaFila(); SP.put(el, r ? SP.f0(r.fatiga) : null); });
dash.draw('k-form', el => { const r = formaFila(); el.classList.remove('sp-good', 'sp-warn', 'sp-bad');
  if (!r) return SP.put(el, null);
  el.textContent = (r.forma > 0 ? '+' : '') + SP.f0(r.forma);
  el.classList.add(r.forma < -30 ? 'sp-bad' : r.forma > 25 ? 'sp-warn' : 'sp-good'); });
dash.draw('k-form-txt', el => { const r = formaFila(); SP.put(el, r ? formaEstado(r.forma) : null); });
const formaRango = () => { const s = document.querySelector('#forma-rango'); return s ? +s.value : 180; };
const formaSerie = () => { const d = dash.data('forma').data || []; return d.slice(-formaRango()); };
dash.draw('leg-forma', el => SP.legend(el, [['Fitness (42 días)', SP.col(1)], ['Fatiga (7 días)', SP.col(2)]]));
dash.draw('forma-ff', el => { const d = formaSerie();
  SP.line(el, [{name: 'Fitness', color: SP.col(1), points: d.map(r => ({x: SP.P(r.fecha), y: r.fitness}))},
               {name: 'Fatiga', color: SP.col(2), points: d.map(r => ({x: SP.P(r.fecha), y: r.fatiga}))}],
    {zero: true, label: 'Fitness y fatiga calculados con el Relative Effort de Strava', h: 240}); });
dash.draw('forma-form', el => { const d = formaSerie();
  SP.line(el, [{name: 'Forma', color: SP.col(0), points: d.map(r => ({x: SP.P(r.fecha), y: r.forma}))}],
    {refs: [0], label: 'Forma: fitness menos fatiga', h: 170}); });

// Anaeróbica
txt('k-z45', 'kpi28', 'min_z45', SP.f0);
chg('k-z45-var', 'min_z45_var', 'min_z45_prev', ' min');
txt('k-ana', 'kpi28', 'ses_ana', SP.f0);
txt('k-suave', 'kpi28', 'pct_suave', SP.f0);
const ZK = ['Zonas 1–2', 'Zona 3', 'Zonas 4–5'];
const zc = () => [SP.col(3), '#5E5C56', SP.col(0)];
dash.draw('leg-zonas', el => SP.legend(el, ZK.map((k, i) => [k, zc()[i]])));
dash.draw('zonas', el => {
  const rows = (dash.data('mensual').data || []).map(r => ({label: r.mes, [ZK[0]]: r.z12, [ZK[1]]: r.z3, [ZK[2]]: r.z45}));
  SP.bars(el, rows, ZK, zc(), {pct: true, unit: ' %', label: 'Tiempo por zona de FC por mes', xLab: v => SP.tf('%b %y')(d3.utcParse('%Y-%m')(v))});
});
dash.draw('leg-te', el => SP.legend(el, [['Aeróbico', SP.col(1)], ['Anaeróbico', SP.col(0)]]));
dash.draw('te', el => {
  const pm = d3.utcParse('%Y-%m'), d = dash.data('mensual').data || [];
  SP.line(el, [
    {name: 'Aeróbico', color: SP.col(1), dots: true, points: d.filter(r => r.te_aer !== null).map(r => ({x: pm(r.mes), y: r.te_aer}))},
    {name: 'Anaeróbico', color: SP.col(0), dots: true, points: d.filter(r => r.te_ana !== null).map(r => ({x: pm(r.mes), y: r.te_ana}))}
  ], {zero: true, yFmt: SP.f1, refs: [2], label: 'Training Effect medio por mes', tipDate: SP.tf('%b %Y')});
});

// Escalada
txt('k-esc-rutas', 'escalada_kpi', 'rutas28', SP.f0);
txt('k-esc-ses', 'escalada_kpi', 'sesiones28', SP.f0);
txt('k-esc-enc', 'escalada_kpi', 'enc_ruta90', v => v);
txt('k-esc-int', 'escalada_kpi', 'int_ruta90', v => v);
txt('k-esc-benc', 'escalada_kpi', 'enc_boulder90', v => v);
dash.draw('esc-mes', el => {
  const d = dash.data('escalada_mes').data || [];
  if (!d3.sum(d, r => r.rutas)) return aviso(el, 'Aún no hay rutas anotadas en escalada.csv.');
  SP.bars(el, d.map(r => ({label: r.mes, Rutas: r.rutas})), ['Rutas'], [SP.col(0)], {label: 'Rutas por mes', xLab: v => SP.tf('%b %y')(d3.utcParse('%Y-%m')(v))});
});
dash.draw('leg-grados', el => SP.legend(el, [['Grado máximo intentado', SP.col(2)], ['Grado máximo encadenado', SP.col(0)]]));
dash.draw('esc-grados', el => {
  const sel = document.querySelector('#esc-tipo');
  const tipo = sel ? sel.value : 'ruta';
  const rows = (DATA.escalada || []).filter(r => r.tipo === tipo);
  const lab = new Map();
  rows.forEach(r => { if (num(r.idx_intentado) !== null) lab.set(+r.idx_intentado, r.grado_intentado); if (num(r.idx_encadenado) !== null) lab.set(+r.idx_encadenado, r.grado_encadenado); });
  const pts = k => rows.filter(r => num(r['idx_' + k]) !== null).map(r => ({x: SP.P(r.fecha), y: +r['idx_' + k]})).sort((a, b) => a.x - b.x);
  const pi = pts('intentado'), pe = pts('encadenado');
  if (!pi.length && !pe.length) return aviso(el, 'Aún no hay grados anotados para este tipo de escalada.');
  SP.line(el, [{name: 'Intentado', color: SP.col(2), points: pi, dots: true}, {name: 'Encadenado', color: SP.col(0), points: pe, dots: true}],
    {label: 'Grado máximo por sesión', yFmt: v => Number.isInteger(v) ? (lab.get(v) || '') : '', xFmt: SP.tf('%b %y')});
});

// General
dash.draw('k-acwr', el => { const r = one('fisio'); el.classList.remove('sp-good', 'sp-warn', 'sp-bad');
  if (!r || r.acwr === null) return SP.put(el, null);
  el.textContent = SP.f2(r.acwr);
  el.classList.add(r.acwr < 0.8 ? 'sp-warn' : (r.acwr > 1.5 ? 'sp-bad' : 'sp-good')); });
txt('k-vfc', 'fisio', 'vfc7', SP.f0);
txt('k-vfc-p', 'fisio', 'vfc_28d', SP.f0);
txt('k-sueno', 'fisio', 'sueno7', SP.f0);
txt('k-edad', 'fisio', 'edad_fitness', SP.f1);
dash.draw('leg-carga', el => SP.legend(el, [['Carga de los últimos 7 días', SP.col(0)], ['Carga semanal media de 28 días', SP.col(1)]]));
dash.draw('carga', el => { const s = desde1a();
  SP.line(el, [{name: '7 días', color: SP.col(0), points: dser('carga7', s)}, {name: 'Media semanal 28 d', color: SP.col(1), points: dser('carga28_sem', s)}], {zero: true, label: 'Carga de 7 días frente a la media semanal de 28 días'}); });
dash.draw('leg-vfc', el => SP.legend(el, [['VFC semanal (ms)', SP.col(3)], ['Sueño (puntaje, 7 d)', SP.col(4)]]));
dash.draw('vfc', el => { const s = desde1a();
  SP.line(el, [{name: 'VFC semanal', color: SP.col(3), points: dser('vfc_semanal', s)}, {name: 'Sueño', color: SP.col(4), points: (dash.data('serie').data || []).filter(r => r.sueno7 !== null).map(r => ({x: SP.P(r.fecha), y: r.sueno7}))}], {zero: true, label: 'VFC semanal y puntaje de sueño'}); });

// ------------------------------------------------------------ menú lateral
function iniciarMenu() {
  const nav = document.getElementById('sidebar'), btn = document.getElementById('menu-btn');
  nav.hidden = false; btn.hidden = false;
  btn.addEventListener('click', () => document.body.classList.toggle('menu-abierto'));
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  links.forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu-abierto')));
  const secciones = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const obs = new IntersectionObserver(ents => {
    ents.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.classList.toggle('activo', a.getAttribute('href') === '#' + e.target.id));
    });
  }, {rootMargin: '-35% 0px -60% 0px'});
  secciones.forEach(s => obs.observe(s));
}

// ------------------------------------------------------------ buscador de actividades
function iniciarExplorador() {
  const sinTilde = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const fLarga = tl.utcFormat('%a %d %b %Y');
  const hms = m => { if (m === null) return '—'; const s = Math.round(m * 60), h = Math.floor(s / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60;
    return (h ? h + ':' + String(mi).padStart(2, '0') : String(mi)) + ':' + String(se).padStart(2, '0'); };
  const ritmoTxt = v => { if (v === null) return '—'; const s = Math.round(v * 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' /km'; };
  const filas = (DATA.actividades || []).map(r => {
    const dist = num(r.dist_km), mov = num(r.mov_min) || num(r.dur_min);
    const t = mov && mov > 0 ? mov : null;
    return Object.assign({}, r, {
      _fecha: F(r.fecha), _texto: sinTilde([r.nombre, r.deporte, r.tipo].join(' ')),
      _tiempo: t, _dist: dist && dist > 0 ? dist : null, _des: num(r.desnivel_m) || null,
      _vel: dist > 0 && t ? dist / (t / 60) : null,
      _ritmo: dist > 0.3 && t && ['Running', 'Trekking'].includes(r.deporte) ? t / dist : null,
      _fc: num(r.fc_media), _fcmax: num(r.fc_max), _teaer: num(r.te_aer), _teana: num(r.te_ana),
      _carga: num(r.carga), _kcal: num(r.kcal)
    });
  });
  const COLS = [
    {k: '_fecha', t: 'Fecha', f: r => fLarga(r._fecha), izq: true},
    {k: 'nombre', t: 'Nombre', f: r => r.nombre || '—', izq: true, cls: 'ex-nombre'},
    {k: 'deporte', t: 'Deporte', f: r => r.deporte, izq: true, chip: true},
    {k: 'tipo', t: 'Tipo', f: r => (r.tipo || '').replace(/_/g, ' '), izq: true, cls: 'ex-tipo'},
    {k: '_tiempo', t: 'Tiempo en mov.', f: r => hms(r._tiempo)},
    {k: '_dist', t: 'Distancia', f: r => r._dist === null ? '—' : SP.f2(r._dist) + ' km'},
    {k: '_des', t: 'Desnivel', f: r => r._des === null ? '—' : SP.f0(r._des) + ' m'},
    {k: '_vel', t: 'Vel. media', f: r => r._vel === null ? '—' : SP.f1(r._vel) + ' km/h'},
    {k: '_ritmo', t: 'Ritmo', f: r => ritmoTxt(r._ritmo)},
    {k: '_fc', t: 'FC media', f: r => r._fc === null ? '—' : SP.f0(r._fc) + ' lpm'},
    {k: '_fcmax', t: 'FC máx', f: r => r._fcmax === null ? '—' : SP.f0(r._fcmax)},
    {k: '_teaer', t: 'TE aer.', f: r => r._teaer === null ? '—' : SP.f1(r._teaer)},
    {k: '_teana', t: 'TE anaer.', f: r => r._teana === null ? '—' : SP.f1(r._teana)},
    {k: '_carga', t: 'Carga', f: r => r._carga === null ? '—' : SP.f0(r._carga)},
    {k: '_kcal', t: 'kcal', f: r => r._kcal === null ? '—' : SP.f0(r._kcal)}
  ];
  const POR_PAGINA = 50;
  const st = {q: '', deportes: new Set(), desde: '', hasta: '', dmin: null, emin: null, tmin: null, orden: '_fecha', dir: -1, pagina: 0, abierta: null};
  const $ = id => document.getElementById(id);
  const fin = finDe(DATA.diario || []) || d3.max(filas, r => r.fecha);

  // Chips de deporte
  const presentes = SPORTS.filter(s => filas.some(r => r.deporte === s));
  const chips = $('ex-deportes');
  chips.replaceChildren(...presentes.map(s => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ex-chip'; b.dataset.dep = s;
    const i = document.createElement('i'); i.style.background = SP.col(SPORTS.indexOf(s)); b.append(i, s);
    b.addEventListener('click', () => { st.deportes.has(s) ? st.deportes.delete(s) : st.deportes.add(s); b.classList.toggle('on'); st.pagina = 0; render(); });
    return b;
  }));
  // Rangos rápidos
  document.querySelectorAll('.ex-rango button').forEach(b => b.addEventListener('click', () => {
    const f = F(fin), r = b.dataset.rango;
    let desde = '';
    if (r === 'todo') desde = '';
    else if (r === 'anio') desde = FK(d3.utcYear.floor(f));
    else desde = FK(d3.utcDay.offset(f, -(+r - 1)));
    st.desde = desde; st.hasta = r === 'todo' ? '' : fin; $('ex-desde').value = st.desde; $('ex-hasta').value = st.hasta;
    document.querySelectorAll('.ex-rango button').forEach(x => x.classList.toggle('on', x === b));
    st.pagina = 0; render();
  }));
  const enlazar = (id, campo, numerico) => $(id).addEventListener('input', e => {
    const v = e.target.value;
    st[campo] = numerico ? (v === '' ? null : +v) : v;
    if (campo === 'desde' || campo === 'hasta') document.querySelectorAll('.ex-rango button').forEach(x => x.classList.remove('on'));
    st.pagina = 0; render();
  });
  enlazar('ex-q', 'q'); enlazar('ex-desde', 'desde'); enlazar('ex-hasta', 'hasta');
  enlazar('ex-dmin', 'dmin', true); enlazar('ex-emin', 'emin', true); enlazar('ex-tmin', 'tmin', true);
  $('ex-limpiar').addEventListener('click', () => {
    Object.assign(st, {q: '', deportes: new Set(), desde: '', hasta: '', dmin: null, emin: null, tmin: null, pagina: 0, abierta: null});
    ['ex-q', 'ex-desde', 'ex-hasta', 'ex-dmin', 'ex-emin', 'ex-tmin'].forEach(id => { $(id).value = ''; });
    chips.querySelectorAll('.ex-chip').forEach(c => c.classList.remove('on'));
    document.querySelectorAll('.ex-rango button').forEach(x => x.classList.toggle('on', x.dataset.rango === 'todo'));
    render();
  });

  // Encabezados ordenables
  const thead = $('ex-tabla').querySelector('thead');
  const trh = document.createElement('tr');
  COLS.forEach(c => {
    const th = document.createElement('th'); th.className = c.izq ? 'izq' : '';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = c.t; b.dataset.k = c.k;
    b.addEventListener('click', () => {
      if (st.orden === c.k) st.dir = -st.dir; else { st.orden = c.k; st.dir = c.izq && c.k !== '_fecha' ? 1 : -1; }
      st.pagina = 0; render();
    });
    th.appendChild(b); trh.appendChild(th);
  });
  thead.replaceChildren(trh);

  function filtrar() {
    const toks = sinTilde(st.q).split(/\s+/).filter(Boolean);
    return filas.filter(r =>
      (!toks.length || toks.every(t => r._texto.includes(t))) &&
      (!st.deportes.size || st.deportes.has(r.deporte)) &&
      (!st.desde || r.fecha >= st.desde) && (!st.hasta || r.fecha <= st.hasta) &&
      (st.dmin === null || (r._dist || 0) >= st.dmin) &&
      (st.emin === null || (r._des || 0) >= st.emin) &&
      (st.tmin === null || (r._tiempo || 0) >= st.tmin));
  }
  function ordenar(v) {
    const k = st.orden, d = st.dir;
    return v.slice().sort((a, b) => {
      const x = a[k], y = b[k];
      const nx = x === null || x === undefined || x === '', ny = y === null || y === undefined || y === '';
      if (nx && ny) return 0; if (nx) return 1; if (ny) return -1;
      if (x instanceof Date) return d * (x - y);
      if (typeof x === 'string') return d * x.localeCompare(y, 'es');
      return d * (x - y);
    });
  }
  let actual = [];
  function render() {
    actual = ordenar(filtrar());
    thead.querySelectorAll('button').forEach(b => { b.classList.toggle('orden', b.dataset.k === st.orden); b.dataset.dir = b.dataset.k === st.orden ? (st.dir > 0 ? '▲' : '▼') : ''; });
    // Resumen
    const n = actual.length, horas = d3.sum(actual, r => r._tiempo || 0) / 60, km = d3.sum(actual, r => r._dist || 0), des = d3.sum(actual, r => r._des || 0);
    const conFc = actual.filter(r => r._fc && r._tiempo), fcMed = d3.sum(conFc, r => r._tiempo) ? d3.sum(conFc, r => r._fc * r._tiempo) / d3.sum(conFc, r => r._tiempo) : null;
    $('ex-resumen').replaceChildren(...[
      [SP.f0(n), n === 1 ? 'actividad' : 'actividades'], [SP.f1(horas), 'horas en movimiento'], [SP.f0(km), 'km'],
      [SP.f0(des), 'm de desnivel'], [fcMed ? SP.f0(fcMed) : '—', 'lpm de FC media']
    ].map(([v, l]) => { const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = v; d.append(b, ' ' + l); return d; }));
    // Página
    const paginas = Math.max(1, Math.ceil(n / POR_PAGINA));
    st.pagina = Math.min(st.pagina, paginas - 1);
    const vista = actual.slice(st.pagina * POR_PAGINA, (st.pagina + 1) * POR_PAGINA);
    const tb = $('ex-tabla').querySelector('tbody');
    tb.replaceChildren();
    if (!vista.length) {
      const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = COLS.length; td.className = 'ex-vacio';
      td.textContent = 'Ninguna actividad cumple los filtros.'; tr.appendChild(td); tb.appendChild(tr);
    }
    vista.forEach(r => {
      const tr = document.createElement('tr'); tr.className = 'ex-fila' + (st.abierta === r.id ? ' abierta' : '');
      COLS.forEach(c => {
        const td = document.createElement('td'); if (c.izq) td.className = 'izq ' + (c.cls || '');
        if (c.chip) { const i = document.createElement('i'); i.className = 'ex-punto'; i.style.background = SP.col(SPORTS.indexOf(r.deporte)); td.append(i, c.f(r)); }
        else td.textContent = c.f(r);
        tr.appendChild(td);
      });
      tr.addEventListener('click', () => { st.abierta = st.abierta === r.id ? null : r.id; render(); });
      tb.appendChild(tr);
      if (st.abierta === r.id) tb.appendChild(detalle(r));
    });
    // Paginación
    const pag = $('ex-pag'); pag.replaceChildren();
    if (paginas > 1) {
      const mk = (txt, p, dis) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.disabled = dis; b.addEventListener('click', () => { st.pagina = p; render(); $('actividades').scrollIntoView({block: 'start'}); }); return b; };
      const s = document.createElement('span'); s.textContent = `Página ${st.pagina + 1} de ${paginas} · ${SP.f0(n)} actividades`;
      pag.append(mk('‹ Anterior', st.pagina - 1, st.pagina === 0), s, mk('Siguiente ›', st.pagina + 1, st.pagina >= paginas - 1));
    }
  }
  function detalle(r) {
    const tr = document.createElement('tr'); tr.className = 'ex-detalle';
    const td = document.createElement('td'); td.colSpan = COLS.length;
    const z = [1, 2, 3, 4, 5].map(i => num(r['z' + i]) || 0), tz = d3.sum(z);
    const box = document.createElement('div'); box.className = 'ex-det';
    const izq = document.createElement('div');
    const h = document.createElement('div'); h.className = 'sp-lab'; h.textContent = 'Tiempo por zona de frecuencia cardíaca';
    izq.appendChild(h);
    if (tz) {
      const barra = document.createElement('div'); barra.className = 'ex-zbar';
      const zcol = ['#5E5C56', '#6A9BCC', '#5FAE9B', '#E0B252', '#D97757'];
      z.forEach((m, i) => { if (!m) return; const s = document.createElement('span'); s.style.width = (m / tz * 100) + '%'; s.style.background = zcol[i]; s.title = `Z${i + 1}: ${hms(m)}`; barra.appendChild(s); });
      const ley = document.createElement('div'); ley.className = 'ex-zley';
      ley.textContent = z.map((m, i) => `Z${i + 1} ${hms(m)} (${Math.round(m / tz * 100)} %)`).join(' · ');
      izq.append(barra, ley);
    } else { const p = document.createElement('div'); p.className = 'sp-note'; p.textContent = 'Sin datos de zonas para esta actividad.'; izq.appendChild(p); }
    const der = document.createElement('dl'); der.className = 'ex-datos';
    [['Duración total', hms(num(r.dur_min))], ['Potencia media', num(r.potencia) ? SP.f0(num(r.potencia)) + ' W' : '—'],
     ['Esfuerzo percibido', num(r.rpe) ? SP.f0(num(r.rpe) / 10) + ' / 10' : '—'], ['VO2máx', num(r.vo2) ? SP.f0(num(r.vo2)) : '—'],
     ['Fuente', r.fuente || '—'], ['ID', r.id]].forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; der.append(dt, dd); });
    box.append(izq, der); td.appendChild(box); tr.appendChild(td);
    return tr;
  }
  $('ex-csv').addEventListener('click', () => {
    const cols = (DATA.actividades.columns || Object.keys(DATA.actividades[0] || {}));
    const csv = d3.csvFormat(actual.map(r => Object.fromEntries(cols.map(c => [c, r[c]]))), cols);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], {type: 'text/csv;charset=utf-8'}));
    a.download = `actividades_${FK(new Date())}.csv`; document.body.appendChild(a); a.click(); a.remove();
  });
  document.querySelector('.ex-rango button[data-rango="todo"]').classList.add('on');
  render();
}

// ------------------------------------------------------------ descifrado y arranque
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function descifrar(pass, pkg) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({name: 'PBKDF2', salt: b64(pkg.salt), iterations: pkg.iter, hash: 'SHA-256'},
    base, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b64(pkg.iv)}, key, b64(pkg.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
function arrancar(datos) {
  DATA.actividades = d3.csvParse(datos.actividades);
  DATA.diario = d3.csvParse(datos.diario);
  DATA.escalada = d3.csvParse(datos.escalada || 'fecha,lugar,tipo,rutas,grado_intentado,idx_intentado,grado_encadenado,idx_encadenado\n');
  document.querySelectorAll('[data-generado]').forEach(el => { el.textContent = datos.generado || ''; });
  document.getElementById('login').hidden = true;
  document.getElementById('app').hidden = false;
  calcular();
  window.__SP_LISTO = true;
  dibujar();
  iniciarMenu();
  iniciarExplorador();
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(dibujar, 150); });
  const s = document.getElementById('esc-tipo'); if (s) s.addEventListener('change', () => redibujar('esc-grados'));
  const fr = document.getElementById('forma-rango'); if (fr) fr.addEventListener('change', () => { redibujar('forma-ff'); redibujar('forma-form'); });
}
window.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form'), msg = document.getElementById('login-msg');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    msg.textContent = 'Abriendo…';
    try {
      const pkg = await (await fetch('datos.enc.json', {cache: 'no-store'})).json();
      const datos = await descifrar(document.getElementById('pass').value, pkg);
      msg.textContent = '';
      arrancar(datos);
    } catch (e) {
      console.error(e);
      msg.textContent = 'Contraseña incorrecta o datos no disponibles.';
    }
  });
});
})();
