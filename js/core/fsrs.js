// FSRS-5 spaced repetition — same algorithm, weights and state shape as the
// current site (fcai2-cards-fsrs-v1), rewritten as a pure module.
// S = stability (days until retention falls to 90%), D = difficulty 1..10.
// Grades: Again=1 Hard=2 Good=3 Easy=4. Same-day reviews use short-term formula.
export const FSRS_W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
  1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DECAY = -0.5, FACTOR = 19 / 81, RETENTION = 0.9;
const clampD = (d) => Math.min(10, Math.max(1, d));
const initS = (g) => FSRS_W[g - 1];
const initD = (g) => clampD(FSRS_W[4] - Math.exp(FSRS_W[5] * (g - 1)) + 1);
export const retrievability = (elapsedDays, s) =>
  Math.pow(1 + FACTOR * Math.max(0, elapsedDays) / s, DECAY);
export const intervalDays = (s) =>
  Math.max(1, Math.round(s / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1)));
function nextD(d, g) {
  const nd = d + (-FSRS_W[6] * (g - 3)) * (10 - d) / 9;
  return clampD(FSRS_W[7] * initD(4) + (1 - FSRS_W[7]) * nd);
}
function nextS(d, s, r, g) {
  if (g === 1) {
    const sf = FSRS_W[11] * Math.pow(d, -FSRS_W[12]) *
      (Math.pow(s + 1, FSRS_W[13]) - 1) * Math.exp(FSRS_W[14] * (1 - r));
    return Math.max(0.1, Math.min(sf, s));
  }
  const hardPenalty = g === 2 ? FSRS_W[15] : 1;
  const easyBonus = g === 4 ? FSRS_W[16] : 1;
  return s * (Math.exp(FSRS_W[8]) * (11 - d) * Math.pow(s, -FSRS_W[9]) *
    (Math.exp(FSRS_W[10] * (1 - r)) - 1) * hardPenalty * easyBonus + 1);
}
// card: previous state or null for a new card. Returns a complete new state.
export function fsrsReview(card, grade, now = Date.now()) {
  if (!card || !card.s) {
    const s0 = initS(grade);
    return {
      s: s0, d: initD(grade),
      due: grade === 1 ? now + 10 * 60000 : now + intervalDays(s0) * 86400000,
      last: now, reps: 1, lapses: grade === 1 ? 1 : 0,
      state: grade === 1 ? 'relearning' : 'review',
    };
  }
  const elapsed = Math.max(0, (now - (card.last || now)) / 86400000);
  const d = nextD(card.d || 5, grade);
  let s;
  if (elapsed < 1) {
    s = card.s * Math.exp(FSRS_W[17] * (grade - 3 + FSRS_W[18]));
    if (grade === 1) s = Math.min(s, card.s);
  } else {
    s = nextS(card.d || 5, card.s, retrievability(elapsed, card.s), grade);
  }
  s = Math.max(0.1, s);
  return {
    s, d,
    due: grade === 1 ? now + 10 * 60000 : now + intervalDays(s) * 86400000,
    last: now, reps: (card.reps || 0) + 1,
    lapses: (card.lapses || 0) + (grade === 1 ? 1 : 0),
    state: grade === 1 ? 'relearning' : 'review',
  };
}
export function previewLabel(card, grade, now = Date.now()) {
  const due = fsrsReview(card, grade, now).due;
  const mins = Math.round((due - now) / 60000);
  if (mins < 60) return `${mins} دقيقة`;
  const days = Math.round((due - now) / 86400000);
  return days === 1 ? 'بكرة' : `${days} يوم`;
}
export function sanitizeFsrs(raw) {
  const out = { v: 1, cards: {}, goal: 20, stats: { reviews: 0, mature: 0, recalled: 0, again: 0, hard: 0, good: 0, easy: 0, days: {} } };
  if (raw?.v !== 1 || !raw.cards || typeof raw.cards !== 'object') return out;
  for (const [id, c] of Object.entries(raw.cards)) {
    if (!c || typeof c !== 'object' || !Number.isFinite(c.s) || !Number.isFinite(c.due)) continue;
    out.cards[id] = {
      s: Math.max(0.1, c.s), d: clampD(Number.isFinite(c.d) ? c.d : 5),
      due: c.due, last: Number.isFinite(c.last) ? c.last : c.due,
      reps: Math.max(0, parseInt(c.reps, 10) || 0),
      lapses: Math.max(0, parseInt(c.lapses, 10) || 0),
      state: c.state === 'relearning' ? 'relearning' : 'review',
    };
  }
  if (Number.isFinite(raw.goal) && raw.goal >= 5 && raw.goal <= 200) out.goal = Math.round(raw.goal);
  if (raw.stats && typeof raw.stats === 'object') {
    for (const k of ['reviews', 'mature', 'recalled', 'again', 'hard', 'good', 'easy'])
      out.stats[k] = Math.max(0, parseInt(raw.stats[k], 10) || 0);
    if (raw.stats.days && typeof raw.stats.days === 'object')
      for (const [k, v] of Object.entries(raw.stats.days)) {
        const n = parseInt(v, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && n > 0) out.stats.days[k] = n;
      }
  }
  return out;
}
// Legacy pre-FSRS progress (fcai2-cards: due date only) — same conversion as
// the current site; legacy key is never deleted.
export function migrateLegacy(st, cards, legacy, now = Date.now()) {
  let changed = false;
  for (const c of cards || []) {
    if (st.cards[c.id]) continue;
    const dueStr = legacy?.[c.id] || (c.legacyId ? legacy?.[c.legacyId] : null);
    if (!dueStr) continue;
    const due = new Date(dueStr + 'T00:00:00').getTime();
    if (!Number.isFinite(due)) continue;
    const future = due > now;
    st.cards[c.id] = {
      s: future ? 3 : 1.5, d: future ? 5 : 6, due,
      last: due - (future ? 3 : 1) * 86400000,
      reps: 1, lapses: 0, state: 'review',
    };
    changed = true;
  }
  return changed;
}
// Build today's queue: due cards first (oldest due, most lapses), then new
// cards up to the daily goal. Pure — inputs are data, output is card list.
export function buildQueue(cards, st, { subject = null, now = Date.now(), todayDone = 0 } = {}) {
  const pool = subject ? cards.filter((c) => c.subject === subject) : cards;
  const due = pool.filter((c) => st.cards[c.id] && st.cards[c.id].due <= now)
    .sort((a, b) => (st.cards[a.id].due - st.cards[b.id].due) ||
      ((st.cards[b.id].lapses || 0) - (st.cards[a.id].lapses || 0)));
  const fresh = pool.filter((c) => !st.cards[c.id]);
  const newAllowance = Math.max(0, (st.goal || 20) - todayDone);
  return { due, fresh, queue: [...due, ...fresh.slice(0, newAllowance)], newAllowance };
}
