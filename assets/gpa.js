/* حاسبة GPA — منطق الحساب والسلم والساعات من FCAI Hub كما هو
   (fcai-hub-rebuild/src/js/lib/gpa.js + config GRADES/SUBJECTS).
   الحفظ: fcai2-gpa-v1، مع قراءة ترحيل من مفتاح الـ Hub القديم
   fcaihub:gpa:v2 (نفس الأصل elmon1.github.io) دون مسحه. */
(function () {
  'use strict';

  var GRADES = [
    { key: 'A', points: 4.0, label: 'A — ممتاز' },
    { key: 'A-', points: 3.7, label: 'A- — ممتاز' },
    { key: 'B+', points: 3.3, label: 'B+ — جيد جدًا' },
    { key: 'B', points: 3.0, label: 'B — جيد جدًا' },
    { key: 'B-', points: 2.7, label: 'B- — جيد جدًا' },
    { key: 'C+', points: 2.3, label: 'C+ — جيد' },
    { key: 'C', points: 2.0, label: 'C — جيد' },
    { key: 'C-', points: 1.7, label: 'C- — جيد' },
    { key: 'D+', points: 1.3, label: 'D+ — مقبول' },
    { key: 'D', points: 1.0, label: 'D — مقبول' },
    { key: 'F', points: 0.0, label: 'F — راسب' }
  ];

  // مواد الفصل الحالي والساعات المعتمدة من كونفيج الـ Hub (المجموع المحسوب 18 ساعة).
  // ماث زيرو وقضايا مجتمعية 0 ساعة في الـ Hub فلا تدخلان الحساب — الساعات قابلة للتعديل.
  var DEFAULT_ROWS = [
    { name: 'ماث 1', credits: 3, grade: '' },
    { name: 'فيزياء 1', credits: 3, grade: '' },
    { name: 'إلكترونيات', credits: 3, grade: '' },
    { name: 'أساسيات تكنولوجيا المعلومات', credits: 3, grade: '' },
    { name: 'التواصل الشخصي', credits: 2, grade: '' },
    { name: 'لغة إنجليزية 1', credits: 2, grade: '' },
    { name: 'التفكير العلمي', credits: 1, grade: '' },
    { name: 'ثقافة إسلامية وعامة', credits: 1, grade: '' },
    { name: 'ماث زيرو', credits: 0, grade: '' },
    { name: 'قضايا مجتمعية', credits: 0, grade: '' }
  ];

  var KEY = 'fcai2-gpa-v1';
  var KEY_OLD = 'fcaihub:gpa:v2';

  function pointsFor(gradeKey) {
    for (var i = 0; i < GRADES.length; i++) if (GRADES[i].key === gradeKey) return GRADES[i].points;
    return null;
  }

  // نفس حساب الـ Hub: المواد بساعات صفر لا تدخل، وغير المُقدَّرة لا تدخل المقام
  function compute(rows) {
    var credits = 0, points = 0, graded = 0;
    (rows || []).forEach(function (r) {
      var c = Number(r.credits) || 0;
      var p = pointsFor(r.grade);
      if (c <= 0) return;
      credits += c;
      if (p !== null) { points += p * c; graded += c; }
    });
    return { credits: credits, gradedCredits: graded, points: points, gpa: graded > 0 ? points / graded : null };
  }

  function cumulative(semester, prevGpa, prevHours) {
    var pg = Number(prevGpa), ph = Number(prevHours);
    if (!isFinite(pg) || !isFinite(ph) || ph <= 0 || semester.gpa === null) return null;
    var total = pg * ph + semester.points;
    var hours = ph + semester.gradedCredits;
    if (hours <= 0) return null;
    return { gpa: total / hours, hours: hours };
  }

  function required(semester, prevGpa, prevHours, target, remainingHours) {
    var t = Number(target), rem = Number(remainingHours);
    var pg = Number(prevGpa) || 0, ph = Number(prevHours) || 0;
    if (!isFinite(t) || !isFinite(rem) || rem <= 0) return null;
    var doneHours = ph + semester.gradedCredits;
    var donePoints = pg * ph + semester.points;
    var need = (t * (doneHours + rem) - donePoints) / rem;
    if (need <= 0) return { gpa: 0, reachable: true, achieved: true };
    return { gpa: need, reachable: need <= 4.0001 };
  }

  // للاختبار في Node دون متصفح
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GRADES: GRADES, DEFAULT_ROWS: DEFAULT_ROWS, pointsFor: pointsFor, compute: compute, cumulative: cumulative, required: required };
    return;
  }
  if (typeof document === 'undefined') return;

  function blank() {
    return {
      rows: DEFAULT_ROWS.map(function (r) { return { name: r.name, credits: r.credits, grade: r.grade }; }),
      prevGpa: '', prevHours: '', target: '', targetHours: ''
    };
  }
  function num(v) {
    if (v === '' || v === null || v === undefined) return '';
    var n = Number(v);
    return isFinite(n) ? n : '';
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY) || localStorage.getItem(KEY_OLD);
      if (!raw) return blank();
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.rows) || !data.rows.length) return blank();
      return {
        rows: data.rows.map(function (r) {
          return { name: String(r.name || ''), credits: Number(r.credits || 0), grade: String(r.grade || '') };
        }),
        prevGpa: num(data.prevGpa), prevHours: num(data.prevHours),
        target: num(data.target), targetHours: num(data.targetHours)
      };
    } catch (e) { return blank(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* الحفظ مقفول: الحساب يفضل شغال في الجلسة */ }
  }

  var state = load();
  var rowsEl = document.getElementById('gpaRows');
  if (!rowsEl) return;

  function fmt(n, d) { return n === null || !isFinite(n) ? '—' : Number(n).toFixed(d == null ? 2 : d); }

  function renderRows() {
    rowsEl.textContent = '';
    state.rows.forEach(function (r, i) {
      var row = document.createElement('div');
      row.className = 'gpa-row';

      var name = document.createElement('input');
      name.type = 'text'; name.className = 'gpa-name'; name.value = r.name;
      name.placeholder = 'اسم المادة'; name.setAttribute('aria-label', 'اسم المادة');
      name.addEventListener('input', function () { state.rows[i].name = name.value; save(); });

      var credits = document.createElement('input');
      credits.type = 'number'; credits.className = 'gpa-credits'; credits.min = '0'; credits.step = '0.5';
      credits.value = r.credits; credits.setAttribute('aria-label', 'الساعات المعتمدة');
      credits.addEventListener('input', function () {
        state.rows[i].credits = credits.value === '' ? 0 : Number(credits.value);
        save(); renderResults();
      });

      var grade = document.createElement('select');
      grade.className = 'gpa-grade'; grade.setAttribute('aria-label', 'التقدير');
      var opt0 = document.createElement('option');
      opt0.value = ''; opt0.textContent = '— التقدير —';
      grade.appendChild(opt0);
      GRADES.forEach(function (g) {
        var o = document.createElement('option');
        o.value = g.key; o.textContent = g.label + ' (' + g.points.toFixed(1) + ')';
        grade.appendChild(o);
      });
      grade.value = r.grade;
      grade.addEventListener('change', function () {
        state.rows[i].grade = grade.value; save(); renderRows(); renderResults();
      });

      var pts = document.createElement('span');
      pts.className = 'gpa-points';
      var p = pointsFor(r.grade);
      pts.textContent = (Number(r.credits) > 0 && p !== null) ? fmt(p * Number(r.credits), 1) + ' نقطة' : '—';

      var del = document.createElement('button');
      del.type = 'button'; del.className = 'gpa-del'; del.textContent = 'حذف';
      del.setAttribute('aria-label', 'حذف المادة');
      del.addEventListener('click', function () {
        state.rows.splice(i, 1); save(); renderRows(); renderResults();
      });

      row.appendChild(name); row.appendChild(credits); row.appendChild(grade);
      row.appendChild(pts); row.appendChild(del);
      rowsEl.appendChild(row);
    });
  }

  function renderResults() {
    var sem = compute(state.rows);
    var el = document.getElementById('gpaResult');
    if (sem.gpa === null) {
      el.textContent = 'اختار تقدير مادة واحدة على الأقل بساعات أكبر من صفر عشان يظهر GPA الفصل.';
    } else {
      el.innerHTML = '';
      var strong = document.createElement('strong');
      strong.textContent = 'GPA الفصل: ' + fmt(sem.gpa);
      el.appendChild(strong);
      el.appendChild(document.createTextNode(
        ' — نقاط ' + fmt(sem.points, 1) + ' على ' + sem.gradedCredits + ' ساعة مُقدَّرة' +
        ' (إجمالي ساعات المواد المدخلة: ' + sem.credits + ')'));
    }

    var cum = cumulative(sem, state.prevGpa, state.prevHours);
    document.getElementById('cumResult').textContent = cum
      ? 'المعدل التراكمي بعد الفصل ده: ' + fmt(cum.gpa) + ' على ' + cum.hours + ' ساعة.'
      : 'دخّل معدلك التراكمي وساعاتك قبل الفصل ده (لو مش أول فصل) عشان نحسب التراكمي الجديد.';

    var req = required(sem, state.prevGpa, state.prevHours, state.target, state.targetHours);
    var reqEl = document.getElementById('reqResult');
    if (!req) {
      reqEl.textContent = 'دخّل المعدل المستهدف والساعات المتبقية عشان نعرف محتاج تجيب كام فيهم.';
    } else if (req.achieved) {
      reqEl.textContent = 'انت أصلاً فوق المستهدف — حافظ على مستواك.';
    } else if (req.reachable) {
      reqEl.textContent = 'محتاج GPA حوالي ' + fmt(req.gpa) + ' في الساعات المتبقية عشان توصل للمستهدف.';
    } else {
      reqEl.textContent = 'المستهدف ده محتاج ' + fmt(req.gpa) + ' وهو فوق 4.0 — مش قابل للتحقيق في الساعات المتبقية دي، زوّد الساعات أو قلّل المستهدف.';
    }
  }

  function bindNum(id, field) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = state[field] === '' ? '' : state[field];
    el.addEventListener('input', function () {
      state[field] = el.value === '' ? '' : Number(el.value);
      save(); renderResults();
    });
  }
  bindNum('prevGpa', 'prevGpa');
  bindNum('prevHours', 'prevHours');
  bindNum('targetGpa', 'target');
  bindNum('targetHours', 'targetHours');

  document.getElementById('gpaAdd').addEventListener('click', function () {
    state.rows.push({ name: '', credits: 3, grade: '' });
    save(); renderRows(); renderResults();
  });
  document.getElementById('gpaReset').addEventListener('click', function () {
    state = blank(); save();
    ['prevGpa', 'prevHours', 'targetGpa', 'targetHours'].forEach(function (id) {
      document.getElementById(id).value = '';
    });
    renderRows(); renderResults();
  });

  renderRows();
  renderResults();
})();
