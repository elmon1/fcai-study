// Instant Arabic-normalized search over the generated index.
const norm = (s) => (s || '').toLowerCase()
  .replace(/[ً-ٰٟ]/g, '').replace(/ـ/g, '')
  .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');

const TYPE_LABEL = { lesson: 'دروس', quiz: 'أسئلة', card: 'بطاقات', glossary: 'مصطلحات', book: 'كتب وملفات', pattern: 'أنماط حل', tool: 'أدوات', lab: 'معمل' };
let index = null;

export async function initSearch(input, box) {
  const run = async () => {
    const q = norm(input.value.trim());
    if (q.length < 2) { box.hidden = true; return; }
    if (!index) {
      box.hidden = false; box.innerHTML = '<h4>جارٍ تحميل الفهرس…</h4>';
      index = (await (await fetch('data/search.json')).json())
        .map((e) => ({ ...e, n: norm(e.title + ' ' + e.text) }));
    }
    const words = q.split(/\s+/);
    const hits = index.filter((e) => words.every((w) => e.n.includes(w))).slice(0, 40);
    if (!hits.length) { box.hidden = false; box.innerHTML = '<h4>لا نتائج — جرّب كلمة أخرى</h4>'; return; }
    const groups = {};
    for (const h of hits) (groups[h.t] ||= []).push(h);
    box.innerHTML = Object.entries(groups).map(([t, items]) =>
      `<h4>${TYPE_LABEL[t] || t} (${items.length})</h4>` + items.slice(0, 6).map((h) =>
        `<a href="${h.route || ('/fcai-study/' + (h.href || ''))}">${escapeHtml(h.title)}<small>${escapeHtml(h.subject || '')}</small></a>`).join('')
    ).join('');
    box.hidden = false;
  };
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 160); });
  document.addEventListener('click', (e) => { if (!box.contains(e.target) && e.target !== input) box.hidden = true; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') box.hidden = true; });
}
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
