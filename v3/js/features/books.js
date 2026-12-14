// Books & files library: data/books.json
// { slug: { name, total, groups: [{ name, files: [{id, name, size, mime}] }] } }
// Subject + category filters, Arabic-normalized name search, lazy group
// rendering so 923 files never hit the DOM at once.
import { loadJson, loadingHtml, errorHtml } from '../core/data.js';
import { escapeHtml } from '../core/search.js';
import { normalizeArabic, formatBytes, mimeInfo } from '../core/tools-logic.js';

const RENDER_CAP = 200; // files painted at once while searching/filtering

const driveView = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;
const driveDownload = (id) => `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;

function fileRow(f) {
  const { label, icon } = mimeInfo(f.mime);
  const name = String(f.name || '').trim() || 'ملف بلا اسم';
  return `<div class="book-file">
    <span class="book-ico" aria-hidden="true">${icon}</span>
    <span class="book-main"><span class="book-name">${escapeHtml(name)}</span>
      <small>${escapeHtml(label)} · ${formatBytes(f.size)}</small></span>
    <span class="book-actions">
      <a class="btn small" href="${driveView(f.id)}" target="_blank" rel="noopener">👁️ عرض</a>
      <a class="btn small" href="${driveDownload(f.id)}" target="_blank" rel="noopener">⬇️ تنزيل</a>
    </span>
  </div>`;
}

export async function renderBooks(view, { subjects } = {}, params) {
  view.innerHTML = `<div class="section-head"><h2>📚 الكتب والملفات</h2></div>${loadingHtml}`;
  let books;
  try {
    books = await loadJson('data/books.json');
  } catch {
    view.innerHTML = `<div class="section-head"><h2>📚 الكتب والملفات</h2></div>${errorHtml()}`;
    return;
  }

  // Subject order follows the platform subjects when available.
  const order = (subjects || []).map((s) => s.slug).filter((slug) => books[slug]);
  for (const slug of Object.keys(books)) if (!order.includes(slug)) order.push(slug);
  const subjectName = (slug) =>
    books[slug]?.name || (subjects || []).find((s) => s.slug === slug)?.name || slug;
  const totalAll = order.reduce((n, slug) => n + (books[slug].total || 0), 0);

  // Flatten once with a pre-normalized name for instant search.
  const flat = [];
  for (const slug of order) {
    for (const g of books[slug].groups || []) {
      for (const f of g.files || []) {
        flat.push({ slug, group: g.name, file: f, n: normalizeArabic(f.name) });
      }
    }
  }

  let subject = params?.get('subject') || 'all';
  if (subject !== 'all' && !books[subject]) subject = 'all';
  let category = 'all';
  let query = '';
  let cap = RENDER_CAP;

  view.innerHTML = `
  <div class="section-head"><h2>📚 الكتب والملفات</h2>
    <span class="meta" id="books-count"></span></div>
  <p class="meta">كل ملفات موادك من Drive في مكان واحد — عرض أو تنزيل مباشر.
    البحث بالاسم وبيتجاهل الهمزات والتشكيل وة/ه.</p>
  <label>ابحث باسم الملف
    <input type="search" id="books-q" placeholder="مثال: محاضرة إلكترونيات، شيت، امتحان سابق…" autocomplete="off">
  </label>
  <div class="chips tools-chips" id="books-subjects" role="group" aria-label="فلتر المادة"></div>
  <div class="chips tools-chips" id="books-cats" role="group" aria-label="فلتر التصنيف"></div>
  <div id="books-list"></div>`;

  const qEl = view.querySelector('#books-q');
  const subjEl = view.querySelector('#books-subjects');
  const catsEl = view.querySelector('#books-cats');
  const listEl = view.querySelector('#books-list');
  const countEl = view.querySelector('#books-count');

  const chip = (value, label, count, on) =>
    `<button type="button" class="chip-btn${on ? ' on' : ''}" data-v="${escapeHtml(value)}"
      aria-pressed="${on}">${escapeHtml(label)} (${count})</button>`;

  function categories() {
    const counts = new Map();
    for (const e of flat) {
      if (subject !== 'all' && e.slug !== subject) continue;
      counts.set(e.group, (counts.get(e.group) || 0) + 1);
    }
    return [...counts.entries()];
  }

  function filtered() {
    const q = normalizeArabic(query);
    const words = q ? q.split(' ') : [];
    return flat.filter((e) =>
      (subject === 'all' || e.slug === subject) &&
      (category === 'all' || e.group === category) &&
      words.every((w) => e.n.includes(w)));
  }

  function paintChips() {
    subjEl.innerHTML = chip('all', 'كل المواد', totalAll, subject === 'all') +
      order.map((slug) => chip(slug, subjectName(slug), books[slug].total || 0, subject === slug)).join('');
    const cats = categories();
    const catTotal = cats.reduce((n, [, c]) => n + c, 0);
    catsEl.innerHTML = chip('all', 'كل التصنيفات', catTotal, category === 'all') +
      cats.map(([name, c]) => chip(name, name, c, category === name)).join('');
  }

  let lazyGroups = [];
  function paint() {
    lazyGroups = [];
    paintChips();
    const hits = filtered();
    countEl.textContent = `ظاهر ${hits.length} من ${totalAll} ملفاً`;
    if (!hits.length) {
      listEl.innerHTML = `<div class="empty"><p>مفيش ملفات مطابقة للبحث أو الفلاتر دي.</p>
        <p><button type="button" class="btn small" id="books-clear">امسح البحث والفلاتر</button></p></div>`;
      listEl.querySelector('#books-clear').addEventListener('click', () => {
        subject = 'all'; category = 'all'; query = ''; qEl.value = ''; cap = RENDER_CAP; paint();
      });
      return;
    }
    const searching = !!normalizeArabic(query) || category !== 'all';
    // Group hits by subject -> category, preserving platform order.
    const bySubject = new Map();
    for (const e of hits) {
      if (!bySubject.has(e.slug)) bySubject.set(e.slug, new Map());
      const groups = bySubject.get(e.slug);
      if (!groups.has(e.group)) groups.set(e.group, []);
      groups.get(e.group).push(e.file);
    }
    let painted = 0;
    let html = '';
    for (const slug of order) {
      const groups = bySubject.get(slug);
      if (!groups) continue;
      const subjectCount = [...groups.values()].reduce((n, fs) => n + fs.length, 0);
      html += `<div class="section-head"><h2>${escapeHtml(subjectName(slug))}</h2>
        <span class="meta">${subjectCount} ملفاً</span></div>`;
      for (const [groupName, files] of groups) {
        const room = Math.max(0, cap - painted);
        const open = (searching || subject !== 'all') && room > 0;
        const shown = open ? files.slice(0, room) : [];
        painted += shown.length;
        html += `<details class="book-group card" data-lazy="${open ? '0' : '1'}"${open ? ' open' : ''}>
          <summary><strong>${escapeHtml(groupName)}</strong>
            <span class="meta">(${files.length} ملفاً)</span></summary>
          <div class="book-files">${shown.map(fileRow).join('')}</div>
        </details>`;
        // Stash the full list for lazy fill on first open.
        lazyGroups.push(files);
      }
    }
    if (hits.length > cap) {
      html += `<p class="row wrap"><span class="meta">معروض أول ${cap} ملفاً من ${hits.length} عشان الصفحة تفضل خفيفة.</span>
        <button type="button" class="btn small" id="books-more">عرض المزيد</button></p>`;
    }
    listEl.innerHTML = html;
    // Wire lazy groups: files render only when the group is first opened.
    listEl.querySelectorAll('details.book-group').forEach((det, i) => {
      if (det.dataset.lazy !== '1') return;
      det.addEventListener('toggle', () => {
        if (!det.open || det.dataset.filled) return;
        det.dataset.filled = '1';
        det.querySelector('.book-files').innerHTML = lazyGroups[i].map(fileRow).join('');
      }, { once: false });
    });
    const more = listEl.querySelector('#books-more');
    if (more) more.addEventListener('click', () => { cap += RENDER_CAP; paint(); });
  }

  const repaint = paint;

  let timer;
  qEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { query = qEl.value; cap = RENDER_CAP; repaint(); }, 140);
  });
  subjEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-v]');
    if (!btn) return;
    subject = btn.dataset.v; category = 'all'; cap = RENDER_CAP; repaint();
  });
  catsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-v]');
    if (!btn) return;
    category = btn.dataset.v; cap = RENDER_CAP; repaint();
  });

  repaint();
}
