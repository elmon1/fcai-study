// FCAI study site — theme, font size, progress checkboxes, search, TOC highlight.
(function () {
  var root = document.documentElement;

  // ---- theme: light / dark / sepia ----
  var THEMES = ['light', 'dark', 'sepia'];
  var theme = localStorage.getItem('fcai-theme') || 'light';
  function applyTheme(t) {
    if (t === 'light') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', t);
    localStorage.setItem('fcai-theme', t);
  }
  applyTheme(theme);
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var i = (THEMES.indexOf(theme) + 1) % THEMES.length;
    theme = THEMES[i]; applyTheme(theme);
  });

  // ---- font size ----
  var fs = parseInt(localStorage.getItem('fcai-font') || '18', 10);
  function applyFont() {
    document.body.style.setProperty('--font-size', fs + 'px');
    localStorage.setItem('fcai-font', String(fs));
  }
  applyFont();
  var fp = document.getElementById('fontPlus'), fm = document.getElementById('fontMinus');
  if (fp) fp.addEventListener('click', function () { fs = Math.min(24, fs + 1); applyFont(); });
  if (fm) fm.addEventListener('click', function () { fs = Math.max(15, fs - 1); applyFont(); });

  // ---- progress checkboxes (per subject page) ----
  var subject = document.body.getAttribute('data-subject') || '';
  var KEY = 'fcai-done-v1';
  function loadDone() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function saveDone(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
  var done = loadDone();
  function sectionKey(id) { return subject + ':' + id; }

  function refreshProgress() {
    var boxes = document.querySelectorAll('.done-check input');
    if (!boxes.length) return;
    var total = 0, n = 0;
    boxes.forEach(function (b) {
      var h = b.closest('h2,h3');
      var on = !!done[sectionKey(b.getAttribute('data-section'))];
      b.checked = on;
      if (h) h.classList.toggle('done', on);
      if (h && h.tagName === 'H2') { total++; if (on) n++; }
      var link = document.querySelector('.toc a[href="#' + b.getAttribute('data-section').split(':')[1] + '"]');
      if (link) link.classList.toggle('done', on);
    });
    var fill = document.getElementById('progressFill'), txt = document.getElementById('progressText');
    if (fill) fill.style.width = (total ? Math.round(n / total * 100) : 0) + '%';
    if (txt) txt.textContent = total ? ('خلصت ' + n + ' من ' + total + ' قسم رئيسي') : '';
  }
  document.querySelectorAll('.done-check input').forEach(function (b) {
    b.addEventListener('change', function () {
      var k = sectionKey(b.getAttribute('data-section'));
      if (b.checked) done[k] = true; else delete done[k];
      saveDone(done); refreshProgress(); refreshCards();
    });
  });
  refreshProgress();

  // ---- home cards progress ----
  function refreshCards() {
    var d = loadDone();
    document.querySelectorAll('.card-progress[data-subject]').forEach(function (el) {
      var slug = el.getAttribute('data-subject');
      var total = 0, n = 0;
      Object.keys(d).forEach(function (k) {
        if (k.indexOf(slug + ':') === 0) { total++; if (d[k]) n++; }
      });
      // total counts only h2 keys stored; if none done yet, show 0%
      el.style.setProperty('--p', (total ? Math.round(n / total * 100) : 0) + '%');
      el.setAttribute('title', total ? ('تقدّمك: ' + n + ' / ' + total) : 'ابدأ المذاكرة من هنا');
    });
  }
  refreshCards();

  // ---- search (home) ----
  var box = document.getElementById('searchBox'), res = document.getElementById('searchResults');
  var index = null;
  function doSearch(q) {
    q = (q || '').trim();
    if (q.length < 2) { res.classList.remove('open'); res.innerHTML = ''; return; }
    if (!index) {
      fetch('data/search-index.json').then(function (r) { return r.json(); }).then(function (j) {
        index = j; doSearch(q);
      }).catch(function () { index = []; });
      return;
    }
    var ql = q.toLowerCase();
    var hits = index.filter(function (e) { return e.title.toLowerCase().indexOf(ql) !== -1 || e.subject.indexOf(q) !== -1; }).slice(0, 12);
    if (!hits.length) { res.innerHTML = '<a>مفيش نتيجة مطابقة — جرّب كلمة تانية</a>'; }
    else {
      res.innerHTML = hits.map(function (h) {
        return '<a href="subjects/' + h.slug + '.html#' + h.anchor + '">' + escapeHtml(h.title) +
          '<small>' + escapeHtml(h.subject) + '</small></a>';
      }).join('');
    }
    res.classList.add('open');
  }
  function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  if (box) {
    box.addEventListener('input', function () { doSearch(box.value); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.hero-search')) res.classList.remove('open'); });
  }

  // ---- TOC active highlight ----
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  var heads = tocLinks.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
  if ('IntersectionObserver' in window && heads.length) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          tocLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id); });
        }
      });
    }, { rootMargin: '-80px 0px -70% 0px' });
    heads.forEach(function (h) { obs.observe(h); });
  }

  // ---- back to top ----
  var toTop = document.getElementById('toTop');
  if (toTop) {
    window.addEventListener('scroll', function () { toTop.classList.toggle('show', window.scrollY > 600); });
    toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
})();
