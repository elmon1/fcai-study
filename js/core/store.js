// Student data — reads/writes the SAME localStorage keys as the current site
// (fcai*), so preview and root share one progress record. No migration, no loss.
const load = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; }
  catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

const sanitizeQStats = (raw) => {
  const out = { v: 1, items: {} };
  const items = raw?.v === 1 && raw.items && typeof raw.items === 'object' ? raw.items : {};
  for (const [id, e] of Object.entries(items)) {
    if (!e || typeof e !== 'object') continue;
    const s = Math.max(0, parseInt(e.s, 10) || 0);
    if (!s && !e.f) continue;
    out.items[id] = {
      s, c: Math.min(Math.max(0, parseInt(e.c, 10) || 0), s),
      w: Math.min(Math.max(0, parseInt(e.w, 10) || 0), s),
      last: e.last === 1 || e.last === 0 ? e.last : null,
      t: Number.isFinite(e.t) ? e.t : 0, f: e.f ? 1 : 0,
    };
  }
  return out;
};
const sanitizeSaved = (raw) => {
  const out = { v: 1, items: {} };
  const items = raw?.v === 1 && raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items)
    ? raw.items : {};
  for (const k of Object.keys(items).slice(0, 500)) {
    if (!/^[^:\s]{1,60}:[^:\s]{1,200}$/.test(k)) continue;
    const e = items[k];
    if (!e || typeof e !== 'object') continue;
    const note = typeof e.note === 'string' ? e.note.slice(0, 2000) : '';
    const b = e.b ? 1 : 0;
    if (!b && !note.trim()) continue;
    out.items[k] = { b, note, t: Number.isFinite(e.t) ? e.t : 0 };
  }
  return out;
};
const sanitizeMistakes = (raw) => {
  const out = { v: 1, items: {} };
  const items = raw?.v === 1 && raw.items && typeof raw.items === 'object' ? raw.items : {};
  for (const [id, e] of Object.entries(items)) {
    if (!e || typeof e !== 'object') continue;
    out.items[id] = {
      resolved: e.resolved ? 1 : 0,
      note: typeof e.note === 'string' ? e.note.slice(0, 1000) : '',
      t: Number.isFinite(e.t) ? e.t : 0,
    };
  }
  return out;
};

export const store = {
  done: () => load('fcai2-done-v1', {}),
  setDone(key, value) {
    const d = store.done();
    if (value) d[key] = true; else delete d[key];
    save('fcai2-done-v1', d);
    return d;
  },
  lessonStatus: () => load('fcai3-lesson-status-v1', {}),
  setLessonStatus(key, value) {
    const s = store.lessonStatus();
    if (value) s[key] = value; else delete s[key];
    save('fcai3-lesson-status-v1', s);
  },
  saved: () => sanitizeSaved(load('fcai2-saved-v1', null)),
  saveSaved: (st) => save('fcai2-saved-v1', st),
  qstats: () => sanitizeQStats(load('fcai2-qstats-v1', null)),
  saveQStats: (st) => save('fcai2-qstats-v1', st),
  recordQResults(pairs) {
    if (!pairs?.length) return;
    const st = store.qstats(); const now = Date.now();
    for (const [q, ok] of pairs) {
      if (!q?.id) continue;
      const e = st.items[q.id] || { s: 0, c: 0, w: 0, last: null, t: 0, f: 0 };
      e.s++;
      if (ok === true) { e.c++; e.last = 1; }
      else if (ok === false) { e.w++; e.last = 0; }
      e.t = now; st.items[q.id] = e;
    }
    store.saveQStats(st);
  },
  toggleQFlag(q) {
    const st = store.qstats();
    const e = st.items[q.id] || { s: 0, c: 0, w: 0, last: null, t: 0, f: 0 };
    e.f = e.f ? 0 : 1; st.items[q.id] = e; store.saveQStats(st);
    return !!e.f;
  },
  attempts: () => {
    const raw = load('fcai2-attempts-v1', null);
    const list = raw?.v === 1 && Array.isArray(raw.items) ? raw.items
      : Array.isArray(raw) ? raw : [];
    return list.filter((a) => a && Number.isFinite(a.t) && Number.isFinite(a.total) && a.total > 0);
  },
  recordAttempt(a) {
    const list = store.attempts(); list.push(a);
    save('fcai2-attempts-v1', { v: 1, items: list.slice(-200) });
  },
  mistakes: () => sanitizeMistakes(load('fcai2-mistakes-v1', null)),
  saveMistakes: (st) => save('fcai2-mistakes-v1', st),
  fsrsRaw: () => load('fcai2-cards-fsrs-v1', null),
  saveFsrs: (st) => save('fcai2-cards-fsrs-v1', st),
  legacyCards: () => load('fcai2-cards', {}),
  last: () => load('fcai2-last-v1', null),
  recordLast(entry) {
    if (!entry?.href || !entry?.title) return;
    save('fcai2-last-v1', {
      kind: String(entry.kind || '').slice(0, 20),
      title: String(entry.title).slice(0, 160),
      href: String(entry.href).slice(0, 300), t: Date.now(),
    });
  },
  profile: () => load('fcai2-profile-v1', {}),
  plannerRaw: () => load('fcai2-planner-v1', null),
  savePlanner: (st) => save('fcai2-planner-v1', st),
  focusRaw: () => load('fcai2-focus-v1', null),
  quizBest: () => {
    const raw = load('fcai2-quiz-best', {});
    const out = {};
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw)) {
        if (Number.isFinite(v)) out[k] = Math.min(100, Math.max(0, Math.round(v)));
      }
    }
    return out;
  },
};

export function subjectProgress(subject, done) {
  const total = subject.lessons.length;
  const finished = subject.lessons.filter((l) => done[`${subject.slug}:${l.id}`]).length;
  return { finished, total, pct: total ? Math.round((finished / total) * 100) : 0 };
}
export function dueCards(fsrs, now = Date.now()) {
  return Object.values(fsrs?.cards || {}).filter((c) => c && c.due <= now).length;
}
export function daysUntil(dateStr, today = new Date()) {
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86400000);
}
export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
