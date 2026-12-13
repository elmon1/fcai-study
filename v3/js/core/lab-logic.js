// Pure physics-lab logic — no DOM, no storage. Ported faithfully from the
// current lab (fcai-study-site-v2/lab/lab.js MODELS + regression + units),
// adapted to ES modules so tools/test-lab.mjs can verify it under Node.

export const G = 9.81;

export const fmt = (n, d = 3) => {
  if (n == null || !Number.isFinite(n)) return '—';
  return Number(n).toFixed(d);
};
export const sci = (n) => {
  if (!Number.isFinite(n)) return '—';
  const a = Math.abs(n);
  if (a !== 0 && (a < 0.001 || a >= 10000)) return n.toExponential(2);
  return fmt(n, 3);
};

/* ---------- regression / slope / error ---------- */
export function linearRegression(xs, ys) {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0; let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) * (xs[i] - mx);
  }
  if (!den) return null;
  const slope = num / den;
  return { slope, intercept: my - slope * mx };
}

// Slope of the best line through the origin (the lab's primary relation).
export function slopeOrigin(xs, ys) {
  let sxy = 0; let sxx = 0;
  for (let i = 0; i < xs.length; i++) { sxy += xs[i] * ys[i]; sxx += xs[i] * xs[i]; }
  return sxx === 0 ? NaN : sxy / sxx;
}

export const errPct = (val, std) => Math.abs(val - std) / std * 100;

// Which reading columns form the graph axes [xIndex, yIndex] per experiment.
export const GRAPH_AXES = {
  pendulum: [0, 3], hooke: [2, 1], viscosity: [2, 4], airtrack: [0, 3],
  joule: [3, 2], specific: [3, 5], boyle: [2, 3], expansion: [0, 1],
  latent: [2, 4],
};

export function graphData(expId, rows) {
  if (!rows || rows.length < 2) return null;
  const axes = GRAPH_AXES[expId] || [0, 1];
  const xs = rows.map((r) => Number(r[axes[0]]));
  const ys = rows.map((r) => Number(r[axes[1]]));
  if (xs.some((v) => !Number.isFinite(v)) || ys.some((v) => !Number.isFinite(v))) return null;
  return { axes, xs, ys, reg: linearRegression(xs, ys) };
}

/* ---------- stars ---------- */
// 1 star: steps done · 2nd: theory quiz best >= 7/10 · 3rd: ordering done.
export function expStars(progress, id) {
  let n = 0;
  if (progress?.done?.[id]) n++;
  if ((progress?.quiz?.[id] || 0) >= 7) n++;
  if (progress?.order?.[id]) n++;
  return n;
}
export const starsHtml = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

/* ---------- unit converter ---------- */
export const UNITS = [
  { g: 'طول', f: 'cm', t: 'm', fn: (v) => v / 100, label: 'cm ← m (÷100)' },
  { g: 'طول', f: 'mm', t: 'm', fn: (v) => v / 1000, label: 'mm ← m (÷1000)' },
  { g: 'طول', f: 'μm', t: 'm', fn: (v) => v * 1e-6, label: 'μm ← m (×10⁻⁶)' },
  { g: 'كتلة', f: 'g', t: 'kg', fn: (v) => v / 1000, label: 'g ← kg (÷1000)' },
  { g: 'مساحة', f: 'cm²', t: 'm²', fn: (v) => v / 1e4, label: 'cm² ← m² (÷10⁴)' },
  { g: 'حجم', f: 'cm³', t: 'm³', fn: (v) => v / 1e6, label: 'cm³ ← m³ (÷10⁶)' },
  { g: 'حرارة', f: '°C', t: 'K', fn: (v) => v + 273, label: '°C ← K (+273)' },
  { g: 'زمن', f: 'min', t: 's', fn: (v) => v * 60, label: 'min ← s (×60)' },
  { g: 'طاقة', f: 'cal', t: 'J', fn: (v) => v * 4.18, label: 'cal ← J (×4.18)' },
];
export function convertUnit(index, value) {
  const u = UNITS[index];
  if (!u || !Number.isFinite(value)) return null;
  return { value: u.fn(value), from: u.f, to: u.t };
}

/* ---------- free-lab physics models ----------
   model(expId, params, stepN) -> { reading:[...], display }
   stepN is the incremental counter for joule/expansion (1-based reading #). */
export const MODELS = {
  pendulum(p) {
    const L = p.L / 100; const T = 2 * Math.PI * Math.sqrt(L / G); const t10 = 10 * T;
    return { reading: [L, t10, T, T * T], display: `L = ${fmt(L, 2)} m → زمن 10 ذبذبات = ${fmt(t10, 2)} s ، T = ${fmt(T, 3)} s ، T² = ${fmt(T * T, 3)} s²` };
  },
  hooke(p) {
    const m = p.m / 1000; const mg = m * G; const dx = mg / 20;
    return { reading: [m, mg, dx], display: `m = ${fmt(m, 3)} kg → الوزن mg = ${fmt(mg, 3)} N ، الاستطالة Δx = ${fmt(dx, 3)} m` };
  },
  viscosity(p) {
    const r = p.r / 1000; const v0 = (2 / 9) * G * (7800 - 1260) * r * r / 1.49; const t = 0.5 / v0;
    return { reading: [2 * r, r, r * r, t, v0], display: `r = ${fmt(r * 1000, 1)} mm → زمن السقوط بين العلامتين t = ${fmt(t, 2)} s ، السرعة الحدية v₀ = ${sci(v0)} m/s` };
  },
  airtrack(p) {
    const h = p.h / 100; const vf = Math.sqrt(2 * G * h); const t = 0.05 / vf;
    return { reading: [h, t, vf, vf * vf], display: `h = ${fmt(h, 2)} m → زمن مرور القطعة t = ${fmt(t, 3)} s ، السرعة vf = ${fmt(vf, 3)} m/s ، vf² = ${fmt(vf * vf, 3)}` };
  },
  joule(p, stepN) {
    const dT = stepN; const J = 4.186;
    const Q = (p.mw * 1 + p.mc * 0.2 + 40) * dT;
    const t = J * Q / (p.I * p.V); const W = p.I * p.V * t;
    return { reading: [t, dT, W, Q], display: `عند ΔT = ${dT} °C → الزمن التراكمي t = ${fmt(t, 1)} s ، الطاقة W = ${fmt(W, 1)} J ، الحرارة Q = ${fmt(Q, 1)} cal` };
  },
  specific(p) {
    const cmT = 0.093;
    const Tf = (p.mm * cmT * p.Tm + (p.mw * 1 + p.mc * 0.2) * p.Tc)
      / (p.mm * cmT + p.mw + p.mc * 0.2);
    return { reading: [p.mm, p.mw, p.mc, p.Tm, p.Tc, Tf], display: `درجة حرارة الاتزان Tf = ${fmt(Tf, 2)} °C — احسب cm من معادلة الاتزان` };
  },
  boyle(p) {
    const V = Math.PI * Math.pow(0.024, 2) * (p.L / 100);
    const V0 = Math.PI * Math.pow(0.024, 2) * 0.20;
    const n = 1e5 * V0 / (8.31 * 300); const Pr = n * 8.31 * 300 / V;
    return { reading: [p.L / 100, V, 1 / V, Pr], display: `L = ${p.L} cm → الحجم V = ${sci(V)} m³ ، الضغط الكلي P = ${sci(Pr)} N/m² (العدّاد يقرأ ${sci(Pr - 1e5)})` };
  },
  expansion(p, stepN) {
    const dT = Math.min(25, stepN * 5); const dL = 17e-6 * p.L0 * dT;
    return { reading: [dT, dL], display: `عند ΔT = ${dT} °C → الزيادة في الطول ΔL = ${sci(dL)} m (${fmt(dL * 1000, 3)} mm)` };
  },
  latent(p) {
    const A = p.mw * 4.18 + p.mc * 0.836; const B = p.mice * 4.18;
    const Tf = (A * p.Ti - p.mice * 334) / (A + B);
    return { reading: [p.mw, p.mc, p.Ti, p.mice, Tf], display: `درجة حرارة الاتزان Tf = ${fmt(Tf, 2)} °C — احسب Lf من معادلة الاتزان` };
  },
};

/* ---------- practical result from readings ----------
   Returns { lines:[html-safe plain strings], value, slope, errorPct }
   or { error: 'message' } when readings are insufficient. */
export function computeResult(exp, rows, params) {
  const id = exp.id; const f = exp.freelab || {};
  if (rows.length < 2 && id !== 'specific' && id !== 'latent') {
    return { error: 'محتاج قراءتين على الأقل عشان الميل يطلع صح — غيّر قيمة وقيس تاني.' };
  }
  const std = f.standard;
  const err = (val) => (std == null ? null : errPct(val, std));
  const errLine = (val) => (std == null ? null
    : `نسبة الخطأ = ${fmt(errPct(val, std), 2)}٪ (مقارنة بالقيمة القياسية ${(f.standardLabel || '').replace('القيمة القياسية لـ ', '')})`);
  const col = (i) => rows.map((r) => r[i]);
  let out = null;

  if (id === 'pendulum') {
    const slope = slopeOrigin(col(0), col(3)); const g = 4 * Math.PI * Math.PI / slope;
    out = { slope, value: g, lines: [`الميل (T² ضد L) = ${sci(slope)} s²/m`, `${f.resultLabel} → g = ${fmt(g, 2)} m/s²`, errLine(g)] };
  } else if (id === 'hooke') {
    const k = slopeOrigin(col(2), col(1));
    out = { slope: k, value: k, lines: [`الميل (mg ضد Δx) = ${sci(k)} N/m`, `${f.resultLabel} → k = ${fmt(k, 2)} N/m`] };
  } else if (id === 'viscosity') {
    const slope = slopeOrigin(col(2), col(4)); const eta = (2 / 9) * G * (7800 - 1260) / slope;
    out = { slope, value: eta, lines: [`الميل (v₀ ضد r²) = ${sci(slope)}`, `${f.resultLabel} → η = ${sci(eta)} Pa·s`] };
  } else if (id === 'airtrack') {
    const slope = slopeOrigin(col(0), col(3)); const g = slope / 2;
    out = { slope, value: g, lines: [`الميل (vf² ضد h) = ${sci(slope)}`, `${f.resultLabel} → g = ${fmt(g, 2)} m/s²`, errLine(g)] };
  } else if (id === 'joule') {
    const J = slopeOrigin(col(3), col(2));
    out = { slope: J, value: J, lines: [`الميل (W ضد Q) = ${fmt(J, 3)} J/cal`, `${f.resultLabel} → J = ${fmt(J, 3)} J/cal`, errLine(J)] };
  } else if (id === 'specific') {
    if (!rows.length) return { error: 'قيس الأول.' };
    const [mm, mw, mc, Tm, Tc, Tf] = rows[rows.length - 1];
    const cm = (mw * 1 + mc * 0.2) * (Tf - Tc) / (mm * (Tm - Tf));
    out = { slope: null, value: cm, lines: [`cm = ${fmt(cm, 4)} cal/g·°C`, errLine(cm)] };
  } else if (id === 'boyle') {
    const slope = slopeOrigin(col(2), col(3)); const n = slope / (8.31 * 300);
    const M = 1.29 * rows[0][1] / n;
    out = { slope, value: n, lines: [`الميل (P ضد 1/V) = ${sci(slope)}`, `${f.resultLabel} → n = ${sci(n)} mol`, `الوزن الجزيئي M = ρ·V/n = ${fmt(M, 4)} kg/mol (القياسي ≈ 0.029)`] };
  } else if (id === 'expansion') {
    const slope = slopeOrigin(col(0), col(1)); const a = slope / params.L0;
    out = { slope, value: a, lines: [`الميل (ΔL ضد ΔT) = ${sci(slope)} m/°C`, `${f.resultLabel} → α = ${sci(a)} /°C`] };
  } else if (id === 'latent') {
    if (!rows.length) return { error: 'قيس الأول.' };
    const [mw, mc, Ti, mice, Tf] = rows[rows.length - 1];
    const Lf = ((mw * 4.18 + mc * 0.836) * (Ti - Tf) - mice * 4.18 * Tf) / mice; // J/g = kJ/kg
    out = { slope: null, value: Lf, lines: [`Lf = ${fmt(Lf, 1)} kJ/kg (= ${fmt(Lf / 4.18, 1)} cal/g)`, errLine(Lf)] };
  } else {
    return { error: 'تجربة غير معروفة.' };
  }

  const gd = graphData(id, rows);
  if (gd?.reg) {
    out.regression = gd.reg;
    out.lines.push(`خط أفضل مطابقة: الميل = ${sci(gd.reg.slope)} ، الثابت = ${sci(gd.reg.intercept)}`);
  }
  out.lines = out.lines.filter(Boolean);
  out.errorPct = err(out.value);
  return out;
}

/* ---------- CSV export (UTF-8 BOM so Excel opens Arabic correctly) ---------- */
export const csvCell = (v) => {
  const t = String(v ?? '').replace(/"/g, '""');
  return /[",\n]/.test(t) ? `"${t}"` : t;
};

export function buildCsv(exp, rows, resultText = '') {
  const lines = [];
  lines.push(['تجربة', exp.title].map(csvCell).join(','));
  lines.push(['الناتج المطلوب', exp.result].map(csvCell).join(','));
  lines.push('');
  lines.push(exp.freelab.fields.map(csvCell).join(','));
  rows.forEach((r) => lines.push(r.map(csvCell).join(',')));
  const data = graphData(exp.id, rows);
  if (data?.reg) {
    lines.push('');
    lines.push(['محور X', exp.freelab.fields[data.axes[0]]].map(csvCell).join(','));
    lines.push(['محور Y', exp.freelab.fields[data.axes[1]]].map(csvCell).join(','));
    lines.push(['ميل خط أفضل مطابقة', data.reg.slope].map(csvCell).join(','));
    lines.push(['الثابت', data.reg.intercept].map(csvCell).join(','));
  }
  if (resultText.trim()) {
    lines.push('');
    lines.push(['نتيجة الحساب', resultText.trim()].map(csvCell).join(','));
  }
  return '\ufeff' + lines.join('\r\n');
}
