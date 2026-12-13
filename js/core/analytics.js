// Performance analytics, mastery estimate, streak and study time — pure
// functions over the student's real stored data only. No fabricated
// history: every section reports empty when there is no data.
import { addDaysKey, dayKeyOf, isDayKey, parseDayKey } from './planner.js';

// input: {attempts, qstatsItems, questionsById, fsrs, cardsTotal, done,
//         totals:{slug:lessonCount}, names:{slug:name}, today, now}
export function computeAnalytics(input) {
  const attempts = (input.attempts || []).slice().sort((a, b) => a.t - b.t);
  const qstats = input.qstatsItems || {};
  const byId = input.questionsById || {};
  const subjAgg = {}, lessonAgg = {}, repeated = [];
  let seenQuestions = 0, mistakesNow = 0, flaggedNow = 0;
  for (const [id, e] of Object.entries(qstats)) {
    if (e.f) flaggedNow++;
    const q = byId[id];
    if (!q) continue;
    seenQuestions++;
    if (e.last === 0) mistakesNow++;
    const scored = (e.c || 0) + (e.w || 0);
    subjAgg[q.subject] ??= { slug: q.subject, name: q.subjectName || q.subject, scored: 0, correct: 0, seen: 0 };
    subjAgg[q.subject].seen++;
    subjAgg[q.subject].scored += scored;
    subjAgg[q.subject].correct += e.c || 0;
    const lk = `${q.subject}:${q.lessonId}`;
    lessonAgg[lk] ??= {
      subject: q.subject, subjectName: q.subjectName || q.subject,
      lessonId: q.lessonId, lessonTitle: q.lessonTitle || q.lessonId, scored: 0, correct: 0,
    };
    lessonAgg[lk].scored += scored;
    lessonAgg[lk].correct += e.c || 0;
    if ((e.w || 0) >= 2) {
      repeated.push({
        id, q: q.q, subject: q.subject, subjectName: q.subjectName || q.subject,
        lessonId: q.lessonId, lessonTitle: q.lessonTitle || q.lessonId,
        wrong: e.w, correct: e.c || 0, last: e.last,
      });
    }
  }
  const pctOf = (r) => (r.scored ? Math.round((r.correct / r.scored) * 100) : null);
  const subjectAccuracy = Object.values(subjAgg)
    .map((r) => ({ ...r, pct: pctOf(r) }))
    .filter((r) => r.scored > 0)
    .sort((a, b) => a.pct - b.pct);
  const lessonAccuracy = Object.values(lessonAgg)
    .map((r) => ({ ...r, pct: pctOf(r) }))
    .filter((r) => r.scored >= 3)
    .sort((a, b) => (a.pct - b.pct) || (b.scored - a.scored));
  repeated.sort((a, b) => b.wrong - a.wrong);
  const trend = attempts
    .filter((a) => Number.isFinite(a.pct))
    .map((a) => ({ t: a.t, pct: a.pct, mode: a.mode || 'practice', scope: a.scope || '' }));
  const totalScored = attempts.reduce((a, x) => a + (x.scored || 0), 0);
  const totalCorrect = attempts.reduce((a, x) => a + (x.correct || 0), 0);

  const today = isDayKey(input.today) ? input.today : dayKeyOf(new Date());
  const fsrs = input.fsrs || { cards: {}, goal: 20, stats: { reviews: 0, mature: 0, recalled: 0, days: {} } };
  const actByDay = {};
  for (const a of attempts) {
    const k = dayKeyOf(new Date(a.t));
    actByDay[k] ??= { attempts: 0, reviews: 0, focusMin: 0 };
    actByDay[k].attempts++;
  }
  for (const [k, v] of Object.entries(fsrs.stats?.days || {})) {
    actByDay[k] ??= { attempts: 0, reviews: 0, focusMin: 0 };
    actByDay[k].reviews += v;
  }
  for (const s of input.focusSessions || []) {
    if (s.kind !== 'focus') continue;
    const k = dayKeyOf(new Date(s.t));
    actByDay[k] ??= { attempts: 0, reviews: 0, focusMin: 0 };
    actByDay[k].focusMin += s.minutes || 0;
  }
  const last14 = [];
  for (let i = 13; i >= 0; i--) {
    const dk = addDaysKey(today, -i);
    const act = actByDay[dk] || { attempts: 0, reviews: 0, focusMin: 0 };
    last14.push({ date: dk, weekday: parseDayKey(dk).getDay(), ...act });
  }
  const now = input.now ?? Date.now();
  let due = 0, seenCards = 0;
  for (const c of Object.values(fsrs.cards || {})) {
    seenCards++;
    if (c.due <= now) due++;
  }
  const done = input.done || {}, totals = input.totals || {}, names = input.names || {};
  const progress = Object.keys(totals).map((slug) => {
    const n = Object.keys(done).filter((k) => k.startsWith(`${slug}:`) && done[k]).length;
    return {
      slug, name: names[slug] || slug, n, total: totals[slug],
      pct: totals[slug] ? Math.round((n / totals[slug]) * 100) : 0,
    };
  }).sort((a, b) => a.pct - b.pct);

  return {
    subjectAccuracy,
    lessonAccuracy: lessonAccuracy.slice(0, 8),
    lessonsWithData: lessonAccuracy.length,
    seenQuestions, mistakesNow, flaggedNow,
    trend,
    attemptsSummary: {
      count: attempts.length, totalScored, totalCorrect,
      accuracy: totalScored ? Math.round((totalCorrect / totalScored) * 100) : null,
      lastPct: trend.length ? trend.at(-1).pct : null,
      avgPct: trend.length ? Math.round(trend.reduce((a, x) => a + x.pct, 0) / trend.length) : null,
    },
    last14,
    activeDays14: last14.filter((d) => d.attempts + d.reviews + d.focusMin > 0).length,
    repeatedMistakes: repeated.slice(0, 10),
    repeatedCount: repeated.length,
    cards: {
      total: input.cardsTotal || 0, seen: seenCards, due,
      fresh: Math.max(0, (input.cardsTotal || 0) - seenCards),
      reviews: fsrs.stats?.reviews || 0, goal: fsrs.goal || 20,
      doneToday: fsrs.stats?.days?.[today] || 0,
      retentionPct: fsrs.stats?.mature > 0
        ? Math.round((fsrs.stats.recalled / fsrs.stats.mature) * 100) : null,
      matureReviews: fsrs.stats?.mature || 0,
    },
    progress,
  };
}

// Mastery estimate per subject from multiple real signals — reading a
// lesson alone is not mastery. Signals renormalize over what exists and
// the result is always labelled an estimate with its components shown.
// input rows: {slug, name, completionPct, accuracyPct|null,
//              reviewPct|null (cards seen/total), retentionPct|null}
export function masteryEstimate(row) {
  const signals = [
    { key: 'completion', label: 'إنجاز الدروس', value: row.completionPct, weight: 0.35 },
    { key: 'accuracy', label: 'دقة الأسئلة', value: row.accuracyPct, weight: 0.4 },
    { key: 'review', label: 'تغطية البطاقات', value: row.reviewPct, weight: 0.15 },
    { key: 'retention', label: 'احتفاظ المراجعة', value: row.retentionPct, weight: 0.1 },
  ].filter((s) => Number.isFinite(s.value));
  if (!signals.length) return { slug: row.slug, name: row.name, pct: null, signals: [] };
  const wSum = signals.reduce((a, s) => a + s.weight, 0);
  const pct = Math.round(signals.reduce((a, s) => a + s.value * s.weight, 0) / wSum);
  return { slug: row.slug, name: row.name, pct, signals };
}

// Activity days set from real records: quiz attempts, card reviews,
// focus sessions. A day counts with any recorded activity (small floor:
// a single attempt/review/session is real activity, visits don't count).
export function activityDays({ attempts = [], fsrsDays = {}, focusSessions = [] }) {
  const days = new Set();
  for (const a of attempts) if (Number.isFinite(a.t)) days.add(dayKeyOf(new Date(a.t)));
  for (const [k, v] of Object.entries(fsrsDays || {})) if (v > 0 && isDayKey(k)) days.add(k);
  for (const s of focusSessions) {
    if (s.kind === 'focus' && Number.isFinite(s.t)) days.add(dayKeyOf(new Date(s.t)));
  }
  return days;
}

// Current streak: consecutive active days ending today, or yesterday if
// today has no activity yet (streak not broken until the day ends).
export function streakOf(daysSet, todayKey) {
  let cursor = daysSet.has(todayKey) ? todayKey : addDaysKey(todayKey, -1);
  if (!daysSet.has(cursor)) return 0;
  let streak = 0;
  while (daysSet.has(cursor)) { streak++; cursor = addDaysKey(cursor, -1); }
  return streak;
}

export function sanitizeFocus(raw) {
  const out = { v: 1, sessions: [], settings: { focus: 25, brk: 5, longBrk: 15, rounds: 4 } };
  if (!raw || typeof raw !== 'object') return out;
  const s = raw.settings || {};
  for (const k of ['focus', 'brk', 'longBrk', 'rounds']) {
    if (Number.isFinite(s[k]) && s[k] >= 1 && s[k] <= 180) out.settings[k] = Math.round(s[k]);
  }
  if (Array.isArray(raw.sessions)) {
    out.sessions = raw.sessions
      .filter((x) => x && Number.isFinite(x.t) && Number.isFinite(x.minutes) &&
        x.minutes > 0 && x.minutes <= 600)
      .slice(-400)
      .map((x) => ({ t: x.t, minutes: Math.round(x.minutes), kind: x.kind === 'break' ? 'break' : 'focus' }));
  }
  return out;
}

// Study time from recorded focus sessions only. Quiz duration is reported
// separately as recorded attempt time — never merged silently.
export function studyTime({ focusSessions = [], attempts = [], todayKey }) {
  const weekStart = addDaysKey(todayKey, -6);
  let todayMin = 0, weekMin = 0, totalMin = 0, sessionsToday = 0;
  for (const s of focusSessions) {
    if (s.kind !== 'focus') continue;
    const k = dayKeyOf(new Date(s.t));
    totalMin += s.minutes;
    if (k === todayKey) { todayMin += s.minutes; sessionsToday++; }
    if (k >= weekStart && k <= todayKey) weekMin += s.minutes;
  }
  let quizMinToday = 0, quizMinWeek = 0;
  for (const a of attempts) {
    if (!Number.isFinite(a.durSec) || a.durSec <= 0) continue;
    const k = dayKeyOf(new Date(a.t));
    if (k === todayKey) quizMinToday += a.durSec / 60;
    if (k >= weekStart && k <= todayKey) quizMinWeek += a.durSec / 60;
  }
  return {
    focusTodayMin: todayMin, focusWeekMin: weekMin, focusTotalMin: totalMin,
    sessionsToday,
    quizTodayMin: Math.round(quizMinToday), quizWeekMin: Math.round(quizMinWeek),
    hasFocusData: totalMin > 0,
  };
}

// Per-subject accuracy from recorded attempts (subjects aggregate), used
// by planner priority and recommendations without loading the question bank.
export function accuracyFromAttempts(attempts) {
  const agg = {};
  for (const a of attempts || []) {
    for (const [slug, s] of Object.entries(a.subjects || {})) {
      agg[slug] ??= { scored: 0, correct: 0 };
      agg[slug].scored += s.scored || 0;
      agg[slug].correct += s.correct || 0;
    }
  }
  const out = {};
  for (const [slug, s] of Object.entries(agg)) {
    out[slug] = s.scored ? Math.round((s.correct / s.scored) * 100) : null;
  }
  return out;
}
