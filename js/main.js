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
import { renderTools } from './features/tools.js';
import { renderChat } from './features/chat.js';
import { renderCpp } from './features/cpp.js';
import { renderTeacher } from './features/teacher.js';
import { renderSettings } from './features/settings.js';

// Primary sections (research decision: 8 sections, progressive disclosure).
// Rebuilt sections route inside v3; the rest link to their working current
// page with the rebuilding phase stated honestly — no dead buttons.
const SECTIONS = [
  { id: 'home', label: 'الرئيسية', icon: '🏠', tab: true },
  { id: 'subjects', label: 'موادي', icon: '📚', tab: true },
  { id: 'planner', label: 'المخطط', icon: '🗓️' },
  { id: 'revision', label: 'المراجعة', icon: '🃏', tab: true },
  { id: 'practice', label: 'التدريب والامتحانات', icon: '✍️', tab: true },
  { id: 'performance', label: 'أدائي', icon: '📈' },
  { id: 'books', label: 'الكتب والملفات', icon: '📖' },
  { id: 'lab', label: 'معمل فيزياء 1', icon: '🔬' },
  { id: 'tools', label: 'الأدوات', icon: '🧰' },
  { id: 'chat', label: 'شات الطلاب', icon: '💬' },
  { id: 'cpp', label: 'بيئة C++', icon: '💻' },
  { id: 'teacher', label: 'اسأل المعلم', icon: '🤖' },
  { id: 'settings', label: 'الإعدادات', icon: '⚙️' },
];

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
  if (current === 'lesson') current = 'subjects';
  document.getElementById('sidenav').innerHTML = SECTIONS.map((s) =>
    `<a href="#/${s.id}" class="${current === s.id ? 'active' : ''}"><span>${s.icon}</span>${s.label}</a>`).join('');
  const tabs = [...SECTIONS.filter((s) => s.tab), { id: 'more', label: 'المزيد', icon: '☰' }];
  document.getElementById('tabbar').innerHTML = tabs.map((s) =>
    `<a href="#/${s.id}" class="${current === s.id ? 'active' : ''}"><span class="ico">${s.icon}</span>${s.label}</a>`).join('');
}

function renderMore() {
  view.innerHTML = `<div class="section-head"><h2>☰ المزيد</h2></div><div class="grid">${
    SECTIONS.filter((s) => !s.tab).map((s) =>
      `<a class="card" href="#/${s.id}"><h3>${s.icon} ${s.label}</h3><div class="meta">'شغال داخل النسخة الجديدة'</div></a>`).join('')
  }</div>`;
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
  if (!page || page === 'home') renderHome(view, data);
  else if (page === 'lesson' && arg && arg2) await renderLesson(view, data, arg, arg2);
  else if (page === 'subjects' && arg) renderSubject(view, data, arg);
  else if (page === 'subjects') renderSubjects(view, data);
  else if (page === 'revision' && arg === 'mistakes') await renderMistakes(view, data);
  else if (page === 'revision') await renderRevision(view, data, params);
  else if (page === 'practice') await renderPractice(view, data, params);
  else if (page === 'planner') renderPlanner(view, data, params);
  else if (page === 'performance') await renderPerformance(view, data);
  else if (page === 'books') await renderBooks(view, data, params);
  else if (page === 'lab') await renderLab(view, data, params);
  else if (page === 'tools') await renderTools(view, data, params);
  else if (page === 'chat') await renderChat(view, data, params);
  else if (page === 'cpp') await renderCpp(view, data, params);
  else if (page === 'teacher') await renderTeacher(view, data, params);
  else if (page === 'settings') await renderSettings(view, data, params);
  else if (page === 'more') renderMore();
  else {
    const section = SECTIONS.find((s) => s.id === page);
    renderHome(view, data);
  }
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
try {
  const fontPx = parseInt(localStorage.getItem('fcai-font'), 10);
  if (fontPx >= 15 && fontPx <= 24) document.documentElement.style.fontSize = fontPx + 'px';
} catch {}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('hashchange', route);
route();
