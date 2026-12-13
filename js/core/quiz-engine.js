// Quiz/exam engine — pure selection, grading and analysis over the real
// question bank. Modes: quick | lesson | subject | random | timed |
// mistakes | flagged | weak | custom. No fabricated questions or difficulty.
export const shuffle = (arr, rnd = Math.random) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// opts: {mode, subject, lessonId, count, qstats, resolved, attempts}
export function selectQuestions(questions, opts = {}) {
  const { mode = 'quick', subject = null, lessonId = null, count = 10,
    qstats = {}, resolved = {}, rnd = Math.random } = opts;
  let pool = questions;
  if (subject) pool = pool.filter((q) => q.subject === subject);
  if (lessonId) pool = pool.filter((q) => q.lessonId === lessonId);
  if (mode === 'mistakes') {
    pool = pool.filter((q) => qstats[q.id]?.last === 0 && !resolved[q.id])
      .sort((a, b) => ((qstats[b.id]?.w || 0) - (qstats[a.id]?.w || 0)) ||
        ((qstats[b.id]?.t || 0) - (qstats[a.id]?.t || 0)));
    return count === 'all' ? pool : pool.slice(0, count);
  }
  if (mode === 'flagged') {
    pool = pool.filter((q) => qstats[q.id]?.f);
    return count === 'all' ? shuffle(pool, rnd) : shuffle(pool, rnd).slice(0, count);
  }
  if (mode === 'weak') {
    const scored = pool.map((q) => {
      const e = qstats[q.id];
      const pErr = e ? (e.w + 1) / (e.s + 2) : 0.5;
      return { q, score: pErr + (e?.last === 0 ? 0.15 : 0) + rnd() * 0.05 };
    }).sort((a, b) => b.score - a.score);
    const top = scored.slice(0, Math.max(count === 'all' ? scored.length : count * 2, count));
    return shuffle(top.map((x) => x.q), rnd).slice(0, count === 'all' ? top.length : count);
  }
  const shuffled = shuffle(pool, rnd);
  return count === 'all' ? shuffled : shuffled.slice(0, count);
}

// answers: Map/indexed object qid -> chosen (mcq index | boolean | string)
// Open questions are self-graded by the student (ok true/false) or left
// unscored (null) — never auto-marked against free text.
export function gradeSession(questions, answers, selfGrades = {}) {
  const rows = new Map();
  let scored = 0, correct = 0;
  const results = questions.map((q) => {
    const chosen = answers[q.id];
    let ok = null;
    if (q.type === 'mcq') ok = chosen === undefined ? false : chosen === q.answer;
    else if (q.type === 'tf') ok = chosen === undefined ? false : chosen === q.answer;
    else if (q.type === 'open') ok = selfGrades[q.id] === undefined ? null : !!selfGrades[q.id];
    if (ok !== null) {
      scored++; if (ok) correct++;
      const key = `${q.subject}|${q.lessonId}`;
      const r = rows.get(key) || {
        subject: q.subject, subjectName: q.subjectName, lessonId: q.lessonId,
        lessonTitle: q.lessonTitle, scored: 0, correct: 0,
      };
      r.scored++; if (ok) r.correct++;
      rows.set(key, r);
    }
    return { q, chosen, ok };
  });
  const byLesson = [...rows.values()]
    .map((r) => ({ ...r, pct: Math.round(r.correct / r.scored * 100) }))
    .sort((a, b) => a.pct - b.pct);
  const bySubject = {};
  for (const r of rows.values()) {
    const s = bySubject[r.subject] || { scored: 0, correct: 0 };
    s.scored += r.scored; s.correct += r.correct; bySubject[r.subject] = s;
  }
  return {
    results, scored, correct,
    pct: scored ? Math.round(correct / scored * 100) : null,
    byLesson, bySubject,
  };
}

export function attemptRecord({ mode, scope, total, graded, durSec, now = Date.now() }) {
  return {
    t: now, mode, scope: scope || 'all', total,
    scored: graded.scored, correct: graded.correct, pct: graded.pct,
    durSec: Math.max(0, Math.round(durSec || 0)), subjects: graded.bySubject,
  };
}

// Mistake notebook rows from qstats: last answer wrong, grouped/sorted.
export function mistakeRows(questions, qstats, mistakes = {}) {
  const byId = new Map(questions.map((q) => [q.id, q]));
  return Object.entries(qstats)
    .filter(([id, e]) => e.last === 0 && byId.has(id))
    .map(([id, e]) => ({
      q: byId.get(id), stats: e,
      resolved: !!mistakes[id]?.resolved, note: mistakes[id]?.note || '',
      repeated: e.w >= 2,
    }))
    .sort((a, b) => (a.resolved - b.resolved) || (b.stats.w - a.stats.w) ||
      (b.stats.t - a.stats.t));
}
