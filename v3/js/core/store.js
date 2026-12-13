// Reads the student's existing localStorage (fcai* keys) as-is — no migration, no loss.
const load = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; }
  catch { return fallback; }
};

export const store = {
  done: () => load('fcai2-done-v1', {}),               // {"slug:lessonId": true}
  fsrs: () => load('fcai2-cards-fsrs-v1', { cards: {}, stats: {}, goal: 20 }),
  attempts: () => load('fcai2-attempts-v1', []),
  last: () => load('fcai2-last-v1', null),
  profile: () => load('fcai2-profile-v1', {}),
};

export function subjectProgress(subject, done) {
  const total = subject.lessons.length;
  const finished = subject.lessons.filter((l) => done[`${subject.slug}:${l.id}`]).length;
  return { finished, total, pct: total ? Math.round((finished / total) * 100) : 0 };
}

export function dueCards(fsrs, now = Date.now()) {
  return Object.values(fsrs.cards || {}).filter((c) => c && c.due <= now).length;
}

export function daysUntil(dateStr, today = new Date()) {
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86400000);
}
