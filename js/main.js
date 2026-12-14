import { initSearch } from './core/search.js';
import { renderHome } from './features/home.js';
import { renderSubjects, renderSubject } from './features/subjects.js';
import { renderLesson } from './features/lesson.js';
import { renderRevision } from './features/cards.js';
import { renderMistakes } from './features/mistakes.js';
import { renderPractice } from './features/quiz.js';
import { renderPlanner } from './features/planner.js';
import { renderPerformance } from './features/performance.js';
import { renderBooks } from './features/books.js';
import { renderLab } from './features/lab.js';
import { renderTools, renderSaved, renderGlossary } from './features/tools.js';
import { renderChat } from './features/chat.js';
import { renderCpp } from './features/cpp.js';
import { renderTeacher } from './features/teacher.js';
import { renderAiChat, initAiChatFloat } from './features/aichat.js';
import { renderSettings } from './features/settings.js';

// التنقل الرئيسي 6 عناصر بس (قرار مينا 2026-12-14 بعد مقارنة المنصات).
// كل قسم قديم له مكان واحد واضح هنا، وروابطه القديمة (#/revision إلخ)
// تفضل شغالة وبتفتح نفس المحتوى تحت عنصره الجديد.
const SECTIONS = [
  { id: 'home', label: 'اليوم', icon: '🏠' },
  { id: 'subjects', label: 'موادي', icon: '📚' },
  { id: 'practice', label: 'تدريب', icon: '✍️' },
  { id: 'library', label: 'مكتبتي', icon: '📖' },
  { id: 'tools', label: 'أدوات', icon: '🧰' },
  { id: 'me', label: 'أنا', icon: '👤' },
];
// كل راوت قديم/فرعي بيتنسب لعنصر رئيسي واحد عشان التاب الصح ينوّر.
const PARENT = {
  today: 'home', planner: 'home',
  lesson: 'subjects', lab: 'subjects',
  revision: 'practice', mistakes: 'practice',
  books: 'library', saved: 'library', glossary: 'library',
  cpp: 'tools', teacher: 'tools', aichat: 'tools',
  performance: 'me', chat: 'me', settings: 'me',
};

const view = document.getElementById('view');
let data = null;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent),
    params: new URLSearchParams(query) };
}

function nav() {
  const { parts } = parseHash();
  let current = parts[0] || 'home';
  current = PARENT[current] || current;
  const html = SECTIONS.map((s) =>
    `<a href="#/${s.id}" class="${current === s.id ? 'active' : ''}"${current === s.id ? ' aria-current="page"' : ''}><span class="ico">${s.icon}</span>${s.label}</a>`).join('');
  document.getElementById('sidenav').innerHTML = html;
  document.getElementById('tabbar').innerHTML = html;
}

// تبويبات داخلية لأي عنصر رئيسي بيجمع أكتر من صفحة قديمة.
function hub(title, tabs, active, base) {
  view.innerHTML = `<div class="section-head"><h2>${title}</h2></div>
  <div class="chips hub-tabs" role="tablist" aria-label="${title}">
    ${tabs.map((t) => `<a class="chip-btn${t.id === active ? ' on' : ''}" role="tab"
      aria-selected="${t.id === active}" href="#/${base}${t.id === tabs[0].id ? '' : `?tab=${t.id}`}">${t.icon} ${t.label}</a>`).join('')}
  </div><div id="hub-body"></div>`;
  return view.querySelector('#hub-body');
}

const PRACTICE_TABS = [
  { id: 'quiz', label: 'كويز', icon: '✍️' },
  { id: 'cards', label: 'بطاقات', icon: '🃏' },
  { id: 'mistakes', label: 'أخطائي', icon: '📓' },
];
async function renderPracticeHub(tab, params) {
  const body = hub('✍️ تدريب', PRACTICE_TABS, tab, 'practice');
  if (tab === 'cards') await renderRevision(body, data, params);
  else if (tab === 'mistakes') await renderMistakes(body, data);
  else await renderPractice(body, data, params);
}

const LIBRARY_TABS = [
  { id: 'books', label: 'الكتب والملفات', icon: '📖' },
  { id: 'saved', label: 'محفوظاتي وملاحظاتي', icon: '🔖' },
  { id: 'glossary', label: 'قاموس المصطلحات', icon: '🔤' },
];
async function renderLibrary(tab, params) {
  const body = hub('📖 مكتبتي', LIBRARY_TABS, tab, 'library');
  if (tab === 'saved') renderSaved(body, data);
  else if (tab === 'glossary') await renderGlossary(body, data);
  else await renderBooks(body, data, params);
}

const ME_TABS = [
  { id: 'performance', label: 'أدائي', icon: '📈' },
  { id: 'chat', label: 'شات الطلاب', icon: '💬' },
  { id: 'settings', label: 'الإعدادات', icon: '⚙️' },
];
async function renderMe(tab, params) {
  const body = hub('👤 أنا', ME_TABS, tab, 'me');
  if (tab === 'chat') await renderChat(body, data, params);
  else if (tab === 'settings') await renderSettings(body, data, params);
  else await renderPerformance(body, data);
}

function renderNotFound(page) {
  view.innerHTML = `<div class="empty"><h2>🧭 الصفحة دي مش موجودة</h2>
    <p class="meta">الرابط «#/${page}» مش بيودّي لأي قسم في الموقع — يمكن اتنقل أو فيه غلطة كتابة.</p>
    <p class="row wrap"><a class="btn primary" href="#/home">🏠 ارجع لليوم</a>
    <a class="btn" href="#/subjects">📚 موادي</a></p></div>`;
}

async function route() {
  nav();
  document.body.classList.remove('focus-mode');
  const { parts, params } = parseHash();
  const [page, arg, arg2] = parts;
  try {
    if (!data) {
      const [subjects, catalog] = await Promise.all([
        fetch('data/subjects.json').then((r) => r.json()),
        fetch('data/catalog.json').then((r) => r.json()),
      ]);
      data = { subjects, catalog };
    }
  } catch {
    view.innerHTML = '<div class="error-box">تعذر تحميل بيانات المنصة. حدّث الصفحة وحاول تاني.</div>';
    return;
  }
  const tab = params.get('tab') || '';
  if (!page || page === 'home' || page === 'today') renderHome(view, data);
  else if (page === 'planner') renderPlanner(view, data, params);
  else if (page === 'lesson' && arg && arg2) await renderLesson(view, data, arg, arg2);
  else if (page === 'subjects' && arg) renderSubject(view, data, arg);
  else if (page === 'subjects') renderSubjects(view, data);
  else if (page === 'lab') await renderLab(view, data, params);
  else if (page === 'practice') await renderPracticeHub(
    PRACTICE_TABS.some((t) => t.id === tab) ? tab : 'quiz', params);
  else if (page === 'revision' && arg === 'mistakes') await renderPracticeHub('mistakes', params);
  else if (page === 'revision') await renderPracticeHub('cards', params);
  else if (page === 'mistakes') await renderPracticeHub('mistakes', params);
  else if (page === 'library') await renderLibrary(
    LIBRARY_TABS.some((t) => t.id === tab) ? tab : 'books', params);
  else if (page === 'books') await renderLibrary('books', params);
  else if (page === 'saved') await renderLibrary('saved', params);
  else if (page === 'glossary') await renderLibrary('glossary', params);
  else if (page === 'tools') await renderTools(view, data, params);
  else if (page === 'cpp') await renderCpp(view, data, params);
  else if (page === 'teacher') await renderTeacher(view, data, params);
  else if (page === 'aichat') renderAiChat(view);
  else if (page === 'me') await renderMe(
    ME_TABS.some((t) => t.id === tab) ? tab : 'performance', params);
  else if (page === 'performance') await renderMe('performance', params);
  else if (page === 'chat') await renderMe('chat', params);
  else if (page === 'settings') await renderMe('settings', params);
  else if (page === 'more') {
    // رابط «المزيد» القديم: خريطة للأقسام الستة بدل صفحة مدفونة.
    view.innerHTML = `<div class="section-head"><h2>🧭 أقسام الموقع</h2></div>
    <p class="meta">الموقع اترتب في 6 أقسام بس، وكل حاجة قديمة ليها مكان واضح:</p>
    <div class="grid">${SECTIONS.map((x) =>
      `<a class="card" href="#/${x.id}"><h3>${x.icon} ${x.label}</h3></a>`).join('')}</div>`;
  }
  else renderNotFound(page);
  view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

const THEMES = ['light', 'dark', 'sepia'];
document.getElementById('theme-btn').addEventListener('click', () => {
  const next = THEMES[(THEMES.indexOf(document.documentElement.dataset.theme) + 1) % THEMES.length];
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('fcai-theme', next); } catch {}
});

initSearch(document.getElementById('global-search'), document.getElementById('search-results'));
initAiChatFloat();
try {
  const fontPx = parseInt(localStorage.getItem('fcai-font'), 10);
  if (fontPx >= 15 && fontPx <= 24) document.documentElement.style.fontSize = fontPx + 'px';
} catch {}
if ('serviceWorker' in navigator) {
  // updateViaCache:'none' + explicit update(): a new deploy must reach
  // phones on the next open, not whenever the HTTP cache expires.
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then((reg) => reg.update()).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return; reloaded = true; location.reload();
  });
}
window.addEventListener('hashchange', route);
route();
