// Lazy data loading with in-memory cache. Heavy files (questions/cards/
// lesson bodies) load only when their section opens.
const cache = new Map();
export async function loadJson(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} ${path}`);
      return r.json();
    }));
  }
  return cache.get(path);
}
export const loadQuestions = () => loadJson('data/questions.json');
export const loadCards = () => loadJson('data/cards.json');
export const loadLesson = (slug, id) => loadJson(`data/lessons/${slug}/${encodeURIComponent(id)}.json`);
export const loadingHtml = '<div class="skeleton" aria-label="جارٍ التحميل"></div>';
export const errorHtml = (msg = 'تعذر تحميل البيانات. حدّث الصفحة وحاول تاني.') =>
  `<div class="error-box">${msg}</div>`;
