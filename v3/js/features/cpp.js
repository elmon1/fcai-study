// بيئة C++ تفاعلية — نقل أمين من src-assets/cpp.js الحالي لوحدة ES.
// التشغيل فعلي داخل متصفح الطالب بمفسر JSCPP (MIT) داخل Web Worker،
// يُحمَّل كسولاً من CDN مثبّت بإصدار عند أول تشغيل فقط. الكود لا يغادر
// الجهاز. المفسر مش مترجم كامل: حدوده مصرح بها في الواجهة (لا string/
// vector/algorithm/class/struct/references، وتجاوز int يرمي خطأ).
// التقدم والكود في fcai2-cpp-v1 بنفس الشكل: {v:1, done:{}, code:{}, free:''}
import { escapeHtml } from '../core/search.js';

const JSCPP_URL = 'https://cdn.jsdelivr.net/gh/felixhao28/JSCPP@76e3534f04abf9c2547aa73ddca275e8935bed38/dist/JSCPP.es5.min.js';
const STORE_KEY = 'fcai2-cpp-v1';
const RUN_TIMEOUT_MS = 6000;
const TEST_TIMEOUT_MS = 4000;
const OUT_CAP = 20000;
const FREE_STARTER = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello FCAI" << endl;\n    return 0;\n}\n';

// تمارين تدريبية من عندنا (مش أسئلة امتحانات) — متدرجة على منهج IT
// (لحد صفحة 33 + عملي ما بعدها) وأساسيات C++ لخطة ما بعد الفاينل.
// كل تمرين مختبر آلياً ضد المفسر نفسه قبل النشر.
const EXERCISES = [
  { id: 'hello', level: 'البداية', title: 'أول برنامج',
    desc: 'اطبع السطر ده بالظبط: Hello FCAI',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    // اكتب الكود هنا\n    return 0;\n}\n',
    tests: [{ input: '', expected: 'Hello FCAI' }],
    hints: ['استخدم cout مع علامة << وبعدها النص بين علامتين تنصيص.', 'cout << "Hello FCAI";'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello FCAI";\n    return 0;\n}\n' },
  { id: 'sum-two', level: 'البداية', title: 'جمع عددين',
    desc: 'اقرأ عددين صحيحين واطبع مجموعهما.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    // اطبع المجموع\n    return 0;\n}\n',
    tests: [{ input: '3 4', expected: '7' }, { input: '-5 5', expected: '0' }, { input: '100 250', expected: '350' }],
    hints: ['المجموع هو a + b.', 'cout << a + b;'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b;\n    return 0;\n}\n' },
  { id: 'even-odd', level: 'شروط', title: 'زوجي ولا فردي؟',
    desc: 'اقرأ عدداً صحيحاً واطبع Even لو زوجي وOdd لو فردي.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    // قرر واطبع\n    return 0;\n}\n',
    tests: [{ input: '4', expected: 'Even' }, { input: '7', expected: 'Odd' }, { input: '0', expected: 'Even' }],
    hints: ['باقي القسمة على 2 هو n % 2.', 'if (n % 2 == 0) اطبع Even وإلا Odd.'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    if (n % 2 == 0) cout << "Even";\n    else cout << "Odd";\n    return 0;\n}\n' },
  { id: 'max-three', level: 'شروط', title: 'الأكبر من ثلاثة',
    desc: 'اقرأ ثلاثة أعداد صحيحة واطبع أكبرها.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a, b, c;\n    cin >> a >> b >> c;\n    // اطبع الأكبر\n    return 0;\n}\n',
    tests: [{ input: '3 9 5', expected: '9' }, { input: '10 2 8', expected: '10' }, { input: '-1 -5 -3', expected: '-1' }],
    hints: ['ابدأ بافتراض أن a هو الأكبر في متغير m.', 'قارن m مع b ثم مع c وحدّثه عند الحاجة.'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a, b, c;\n    cin >> a >> b >> c;\n    int m = a;\n    if (b > m) m = b;\n    if (c > m) m = c;\n    cout << m;\n    return 0;\n}\n' },
  { id: 'sum-1-n', level: 'حلقات', title: 'مجموع 1 إلى N',
    desc: 'اقرأ N واطبع مجموع الأعداد من 1 إلى N.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    // اجمع بحلقة\n    return 0;\n}\n',
    tests: [{ input: '5', expected: '15' }, { input: '1', expected: '1' }, { input: '100', expected: '5050' }],
    hints: ['متغير sum يبدأ بصفر، وحلقة for من 1 إلى n.', 'في كل لفة: sum += i;'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    int sum = 0;\n    for (int i = 1; i <= n; i++) sum += i;\n    cout << sum;\n    return 0;\n}\n' },
  { id: 'factorial', level: 'حلقات', title: 'المضروب',
    desc: 'اقرأ N واطبع مضروبه N! (حاصل ضرب 1×2×...×N). مضروب الصفر يساوي 1.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    // احسب المضروب\n    return 0;\n}\n',
    tests: [{ input: '5', expected: '120' }, { input: '0', expected: '1' }, { input: '6', expected: '720' }],
    hints: ['ابدأ الناتج بـ 1 مش صفر، عشان الضرب.', 'for من 2 إلى n: fact *= i;'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    int fact = 1;\n    for (int i = 2; i <= n; i++) fact *= i;\n    cout << fact;\n    return 0;\n}\n' },
  { id: 'mult-table', level: 'حلقات', title: 'جدول الضرب',
    desc: 'اقرأ N واطبع مضاعفاته الخمسة الأولى مفصولة بمسافة: N ثم 2N ثم 3N ثم 4N ثم 5N.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    // اطبع المضاعفات الخمسة\n    return 0;\n}\n',
    tests: [{ input: '3', expected: '3 6 9 12 15' }, { input: '7', expected: '7 14 21 28 35' }],
    hints: ['حلقة i من 1 إلى 5 واطبع n * i.', 'اطبع مسافة قبل كل ناتج ما عدا الأول، أو بعده ما عدا الأخير.'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    for (int i = 1; i <= 5; i++) {\n        if (i > 1) cout << " ";\n        cout << n * i;\n    }\n    return 0;\n}\n' },
  { id: 'sentinel-sum', level: 'حلقات', title: 'اجمع لحد الصفر',
    desc: 'اقرأ أعداداً صحيحة واحداً ورا التاني لحد ما تقابل صفر (الصفر نفسه مش بيتحسب)، واطبع مجموعها. دي فكرة الـ Sentinel من عملي IT.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int x, sum = 0;\n    // اقرأ واجمع لحد الصفر\n    cout << sum;\n    return 0;\n}\n',
    tests: [{ input: '5 7 3 0', expected: '15' }, { input: '0', expected: '0' }, { input: '10 -4 0', expected: '6' }],
    hints: ['while (cin >> x) وجواها if (x == 0) break;', 'اجمع x في sum قبل ما تكمل اللفة الجاية.'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int x, sum = 0;\n    while (cin >> x) {\n        if (x == 0) break;\n        sum += x;\n    }\n    cout << sum;\n    return 0;\n}\n' },
  { id: 'reverse-digits', level: 'حلقات وأرقام', title: 'اعكس العدد',
    desc: 'اقرأ عدداً صحيحاً موجباً واطبع أرقامه معكوسة كعدد (مثال: 123 يبقى 321).',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    // اعكس الأرقام\n    return 0;\n}\n',
    tests: [{ input: '123', expected: '321' }, { input: '4050', expected: '504' }, { input: '7', expected: '7' }],
    hints: ['آخر رقم هو n % 10، وشيله بـ n /= 10.', 'rev = rev * 10 + (n % 10) في كل لفة لحد ما n يبقى صفر.'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    int rev = 0;\n    while (n > 0) {\n        rev = rev * 10 + (n % 10);\n        n /= 10;\n    }\n    cout << rev;\n    return 0;\n}\n' },
  { id: 'average', level: 'أعداد عشرية', title: 'المتوسط برقمين عشريين',
    desc: 'اقرأ ثلاثة أعداد صحيحة واطبع متوسطها برقمين بعد العلامة العشرية بالظبط (مثال: 3.33).',
    starter: '#include <iostream>\n#include <iomanip>\nusing namespace std;\n\nint main() {\n    int a, b, c;\n    cin >> a >> b >> c;\n    // اطبع المتوسط برقمين عشريين\n    return 0;\n}\n',
    tests: [{ input: '1 2 7', expected: '3.33' }, { input: '10 20 30', expected: '20.00' }, { input: '5 5 6', expected: '5.33' }],
    hints: ['المتوسط = (a + b + c) / 3.0 — القسمة على 3.0 مش 3 عشان الناتج عشري.', 'cout << fixed << setprecision(2) << avg;'],
    solution: '#include <iostream>\n#include <iomanip>\nusing namespace std;\n\nint main() {\n    int a, b, c;\n    cin >> a >> b >> c;\n    double avg = (a + b + c) / 3.0;\n    cout << fixed << setprecision(2) << avg;\n    return 0;\n}\n' },
  { id: 'array-max', level: 'مصفوفات', title: 'أكبر عنصر في مصفوفة',
    desc: 'اقرأ خمسة أعداد صحيحة خزّنها في مصفوفة، واطبع أكبرها.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a[5];\n    for (int i = 0; i < 5; i++) cin >> a[i];\n    // اطبع الأكبر\n    return 0;\n}\n',
    tests: [{ input: '5 3 8 1 9', expected: '9' }, { input: '-2 -7 -1 -9 -4', expected: '-1' }],
    hints: ['ابدأ m = a[0] ولف من i=1.', 'لو a[i] أكبر من m حدّث m.'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int a[5];\n    for (int i = 0; i < 5; i++) cin >> a[i];\n    int m = a[0];\n    for (int i = 1; i < 5; i++) if (a[i] > m) m = a[i];\n    cout << m;\n    return 0;\n}\n' },
  { id: 'function-square', level: 'دوال', title: 'دالة التربيع',
    desc: 'اكتب دالة square ترجع مربع العدد، واقرأ N واطبع مربعه باستخدام الدالة.',
    starter: '#include <iostream>\nusing namespace std;\n\n// عرّف الدالة هنا\n\nint main() {\n    int n;\n    cin >> n;\n    // اطبع مربع n بالدالة\n    return 0;\n}\n',
    tests: [{ input: '7', expected: '49' }, { input: '-4', expected: '16' }, { input: '0', expected: '0' }],
    hints: ['الدالة: int square(int x) { return x * x; }', 'في main: cout << square(n);'],
    solution: '#include <iostream>\nusing namespace std;\n\nint square(int x) {\n    return x * x;\n}\n\nint main() {\n    int n;\n    cin >> n;\n    cout << square(n);\n    return 0;\n}\n' },
  { id: 'prime', level: 'تحدي', title: 'عدد أولي؟',
    desc: 'اقرأ N واطبع Prime لو عدد أولي وNot Prime لو مش أولي. الواحد والصفر والأعداد السالبة مش أولية.',
    starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    // قرر واطبع\n    return 0;\n}\n',
    tests: [{ input: '7', expected: 'Prime' }, { input: '9', expected: 'Not Prime' }, { input: '2', expected: 'Prime' }, { input: '1', expected: 'Not Prime' }],
    hints: ['لو n أصغر من 2 يبقى مش أولي على طول.', 'جرّب القسمة على كل i من 2 لحد i*i <= n، ولو n % i == 0 يبقى مش أولي.'],
    solution: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    bool prime = n >= 2;\n    for (int i = 2; i * i <= n; i++) {\n        if (n % i == 0) prime = false;\n    }\n    cout << (prime ? "Prime" : "Not Prime");\n    return 0;\n}\n' }
];

function loadStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (raw && raw.v === 1 && typeof raw === 'object') {
      return { v: 1, done: raw.done || {}, code: raw.code || {}, free: raw.free || '' };
    }
  } catch {}
  return { v: 1, done: {}, code: {}, free: '' };
}

const KEYWORDS = /\b(int|double|float|char|bool|void|long|short|unsigned|const|if|else|for|while|do|switch|case|default|break|continue|return|using|namespace|true|false|struct|class|public|private|new|delete|sizeof|static)\b/g;
function highlightCode(code) {
  const tokenRe = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])')|(#[^\n]*)|\b(\d+(?:\.\d+)?)\b/g;
  let out = '';
  let last = 0;
  let m;
  const plain = (seg) => escapeHtml(seg).replace(KEYWORDS, '<span class="tok-kw">$1</span>')
    .replace(/\b(cout|cin|endl|printf|scanf|fixed|setprecision|sqrt|pow|strlen)\b/g, '<span class="tok-fn">$1</span>');
  while ((m = tokenRe.exec(code)) !== null) {
    out += plain(code.slice(last, m.index));
    const cls = m[1] ? 'tok-com' : (m[2] || m[3]) ? 'tok-str' : m[4] ? 'tok-pre' : 'tok-num';
    out += `<span class="${cls}">${escapeHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  out += plain(code.slice(last));
  return `${out}\n`;
}

function explainError(err) {
  if (err === 'timeout') return 'البرنامج طول قوي واتوقف — غالباً حلقة لا نهائية (شرط الحلقة مش بيتحقق أبداً) أو مستني إدخال أكتر من اللي كتبته. راجع شرط الحلقة وخانة الإدخال.';
  if (err === 'load_failed') return 'مفسر C++ معرفش يتحمّل من الشبكة — اتأكد من النت وحاول تاني. (أول تشغيل بيحمّل المفسر مرة واحدة.)';
  if (err === 'worker_unsupported') return 'المتصفح ده مش بيدعم Web Worker، فالتشغيل مش متاح هنا. جرّب متصفح أحدث.';
  if (/you must return a value/.test(err)) return 'البرنامج اشتغل وطبع اللي فوق، بس ناقصه return 0; في آخر main — ضيفها عشان يبقى سليم.';
  const lib = err.match(/cannot find library:\s*(\S+)/);
  if (lib) return `المكتبة <${lib[1]}> مش مدعومة في مفسر المتصفح ده. المدعوم هنا: iostream وcstdio وcmath وcstring وiomanip. كود string/vector/algorithm جرّبه على مترجم كامل على جهازك.`;
  if (/Parsing Failure/.test(err)) {
    const line = err.match(/line (\d+)/);
    return `خطأ في صياغة الكود${line ? ` حوالين سطر ${line[1]}` : ''} — راجع الأقواس والفواصل المنقوطة ; وعلامات التنصيص في السطر ده واللي قبله.\n\nتفاصيل المفسر:\n${err}`;
  }
  if (/overflow/.test(err)) return `تجاوز لحد نوع البيانات (overflow): الناتج أكبر من اللي يستوعبه int هنا. جرّب أعداد أصغر — المفسر ده بيرمي خطأ بدل ما يلف الرقم زي المترجم الحقيقي.\n\nتفاصيل المفسر:\n${err}`;
  if (/is not defined|not declared|undefined/.test(err)) return `في اسم مش معرّف — اتأكد إنك عرّفت المتغير/الدالة قبل استخدامها وإن الإملاء صح.\n\nتفاصيل المفسر:\n${err}`;
  return `المفسر وقف بخطأ:\n${err}`;
}

const normalizeOut = (s) => String(s).replace(/\r\n/g, '\n').split('\n')
  .map((l) => l.replace(/[ \t]+$/, '')).join('\n').replace(/\n+$/, '');

export async function renderCpp(view) {
  const store = loadStore();
  const saveStore = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {}
  };
  view.innerHTML = `
  <div class="section-head"><h2>💻 بيئة C++</h2><span class="meta" id="cpp-progress"></span></div>
  <p class="meta">اكتب وشغّل واختبر كود C++ جوة متصفحك على طول — الكود لا يغادر جهازك.
  دي بيئة أساسيات بمفسر JSCPP: مدعوم iostream وcstdio وcmath وcstring وiomanip،
  و<strong>مش مدعوم</strong> string وvector وalgorithm وclass وstruct والمراجع (references)،
  وتجاوز حد int بيرمي خطأ بدل ما يلف الرقم. الكود الأكبر من كده جرّبه على مترجم كامل على جهازك.</p>
  <div class="cpp-layout">
    <nav class="cpp-exercises" id="cpp-exercises" aria-label="تمارين C++"></nav>
    <section class="card cpp-main">
      <h3 id="cpp-ex-title"></h3>
      <p class="meta" id="cpp-ex-desc"></p>
      <div class="cpp-editor-wrap" dir="ltr">
        <pre class="cpp-highlight" id="cpp-highlight" aria-hidden="true"></pre>
        <textarea class="cpp-editor" id="cpp-code" spellcheck="false" dir="ltr"
          aria-label="محرر كود C++" autocapitalize="off" autocomplete="off"></textarea>
      </div>
      <label class="set-row">الإدخال (stdin) — اللي البرنامج هيقراه بـ cin أو scanf
        <input id="cpp-stdin" type="text" dir="ltr" autocomplete="off" placeholder="3 4">
      </label>
      <div class="row wrap">
        <button type="button" class="btn primary" id="cpp-run">▶ شغّل</button>
        <button type="button" class="btn" id="cpp-test">✓ اختبر الحل</button>
        <button type="button" class="btn" id="cpp-hint">💡 تلميح</button>
        <button type="button" class="btn" id="cpp-solution">الحل المرجعي</button>
        <button type="button" class="btn" id="cpp-reset">↺ من الأول</button>
      </div>
      <p class="cpp-status" id="cpp-status" role="status" aria-live="polite"></p>
      <pre class="cpp-output" id="cpp-output" dir="ltr" aria-label="مخرجات البرنامج"></pre>
    </section>
  </div>`;

  const $ = (id) => view.querySelector(id);
  const exList = $('#cpp-exercises');
  const exTitle = $('#cpp-ex-title');
  const exDesc = $('#cpp-ex-desc');
  const editor = $('#cpp-code');
  const highlight = $('#cpp-highlight');
  const stdinEl = $('#cpp-stdin');
  const outEl = $('#cpp-output');
  const statusEl = $('#cpp-status');
  const runBtn = $('#cpp-run');
  const testBtn = $('#cpp-test');
  const hintBtn = $('#cpp-hint');
  const solBtn = $('#cpp-solution');
  const resetBtn = $('#cpp-reset');
  const progressEl = $('#cpp-progress');
  let current = null;
  let hintsShown = 0;
  const attempted = {};

  const setStatus = (msg, kind) => {
    statusEl.textContent = msg;
    statusEl.className = `cpp-status${kind ? ` ${kind}` : ''}`;
  };
  const syncHighlight = () => {
    highlight.innerHTML = highlightCode(editor.value);
    highlight.scrollTop = editor.scrollTop;
    highlight.scrollLeft = editor.scrollLeft;
  };
  const persistCode = () => {
    if (current) store.code[current.id] = editor.value;
    else store.free = editor.value;
    saveStore();
  };

  function renderExerciseList() {
    let html = `<button type="button" class="cpp-ex${!current ? ' active' : ''}" data-ex="">
      <strong>محرر حر</strong><span>جرّب أي كود أساسيات</span></button>`;
    html += EXERCISES.map((ex, i) => {
      const done = !!store.done[ex.id];
      return `<button type="button" class="cpp-ex${current && current.id === ex.id ? ' active' : ''}" data-ex="${ex.id}">
        <strong>${done ? '✓ ' : ''}${i + 1}. ${escapeHtml(ex.title)}</strong>
        <span>${escapeHtml(ex.level)}${done ? ' — خلصته' : ''}</span></button>`;
    }).join('');
    exList.innerHTML = html;
    const doneCount = EXERCISES.filter((ex) => store.done[ex.id]).length;
    progressEl.textContent = `خلصت ${doneCount} من ${EXERCISES.length} تمرين`;
  }

  function selectExercise(id) {
    persistCode();
    current = EXERCISES.find((ex) => ex.id === id) || null;
    hintsShown = 0;
    hintBtn.textContent = '💡 تلميح';
    if (current) {
      exTitle.textContent = `${current.title} — ${current.level}`;
      exDesc.textContent = current.desc;
      editor.value = store.code[current.id] != null ? store.code[current.id] : current.starter;
      stdinEl.value = current.tests[0] ? current.tests[0].input : '';
      testBtn.hidden = false;
      hintBtn.hidden = false;
      solBtn.hidden = false;
    } else {
      exTitle.textContent = 'محرر حر';
      exDesc.textContent = 'اكتب أي برنامج أساسيات وشغّله. الإدخال اللي البرنامج هيقراه بـ cin أو scanf حطه في خانة الإدخال تحت.';
      editor.value = store.free || FREE_STARTER;
      testBtn.hidden = true;
      hintBtn.hidden = true;
      solBtn.hidden = true;
    }
    setStatus('');
    outEl.textContent = '';
    syncHighlight();
    renderExerciseList();
  }

  editor.addEventListener('input', () => { syncHighlight(); persistCode(); });
  editor.addEventListener('scroll', () => {
    highlight.scrollTop = editor.scrollTop;
    highlight.scrollLeft = editor.scrollLeft;
  });
  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      editor.setRangeText('    ', editor.selectionStart, editor.selectionEnd, 'end');
      syncHighlight();
      persistCode();
    }
  });

  // ---------- المشغّل (Web Worker + JSCPP من CDN مثبّت) ----------
  let worker = null;
  let runSeq = 0;
  function runCode(code, input, timeoutMs) {
    return new Promise((resolve) => {
      if (!worker) {
        try {
          const blob = new Blob([`importScripts('${JSCPP_URL}');`],
            { type: 'text/javascript' });
          worker = new Worker(URL.createObjectURL(blob));
        } catch { resolve({ ok: false, out: '', err: 'worker_unsupported' }); return; }
      }
      const id = `r${++runSeq}`;
      let out = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        try { worker.terminate(); } catch {}
        worker = null;
        resolve({ ok: false, out, err: 'timeout' });
      }, timeoutMs);
      function cleanup() {
        clearTimeout(timer);
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
      }
      function onMsg(e) {
        const d = e.data || {};
        if (d.type === 'stdio.write') {
          if (out.length < OUT_CAP) out += String(d.data ?? '');
          return;
        }
        if (d.id !== id || settled) return;
        settled = true;
        cleanup();
        if (d.err === 0) resolve({ ok: true, out, ret: d.data });
        else resolve({ ok: false, out, err: String(d.msg || 'error') });
      }
      function onErr() {
        if (settled) return;
        settled = true;
        cleanup();
        try { worker.terminate(); } catch {}
        worker = null;
        resolve({ ok: false, out, err: 'load_failed' });
      }
      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', onErr);
      worker.postMessage([id, 'run', code, input || '', {}]);
    });
  }
  window.addEventListener('hashchange', () => {
    persistCode();
    try { worker?.terminate(); } catch {}
    worker = null;
  }, { once: true });

  let busy = false;
  const setBusy = (b) => {
    busy = b;
    runBtn.disabled = b;
    testBtn.disabled = b;
    runBtn.textContent = b ? 'بيشغّل…' : '▶ شغّل';
  };

  runBtn.addEventListener('click', async () => {
    if (busy) return;
    persistCode();
    if (current) attempted[current.id] = true;
    setBusy(true);
    setStatus('بيشغّل الكود جوة متصفحك…');
    outEl.textContent = '';
    const r = await runCode(editor.value, stdinEl.value, RUN_TIMEOUT_MS);
    setBusy(false);
    outEl.textContent = r.out || (r.ok ? '(البرنامج خلص من غير ما يطبع حاجة)' : '');
    if (r.ok) setStatus(`✓ خلص بنجاح${typeof r.ret === 'number' ? ` — return ${r.ret}` : ''}`, 'ok');
    else if (/you must return a value/.test(r.err)) setStatus(explainError(r.err), 'warn');
    else setStatus(explainError(r.err), 'bad');
  });

  testBtn.addEventListener('click', async () => {
    if (busy || !current) return;
    persistCode();
    attempted[current.id] = true;
    setBusy(true);
    const ex = current;
    const results = [];
    for (let i = 0; i < ex.tests.length; i++) {
      const t = ex.tests[i];
      setStatus(`بيختبر الحالة ${i + 1} من ${ex.tests.length}…`);
      const r = await runCode(editor.value, t.input, TEST_TIMEOUT_MS);
      const softReturn = !r.ok && /you must return a value/.test(r.err);
      const pass = (r.ok || softReturn) && normalizeOut(r.out) === normalizeOut(t.expected);
      results.push({ i, t, r, pass, softReturn });
    }
    setBusy(false);
    const passed = results.filter((x) => x.pass).length;
    outEl.textContent = results.map((x) => {
      const head = `${x.pass ? '✓' : '✗'} حالة ${x.i + 1}`
        + (x.t.input ? ` — إدخال: ${x.t.input}` : ' — من غير إدخال');
      if (x.pass) return head + (x.softReturn ? ' (ناقص return 0;)' : '');
      const why = (!x.r.ok && !x.softReturn)
        ? explainError(x.r.err)
        : `المتوقع: ${JSON.stringify(x.t.expected)}\nطلع عندك: ${JSON.stringify(normalizeOut(x.r.out))}`;
      return `${head}\n${why}`;
    }).join('\n\n');
    if (passed === results.length) {
      store.done[ex.id] = true;
      saveStore();
      renderExerciseList();
      setStatus(`🎉 عدّيت كل الاختبارات (${passed}/${results.length}) — التمرين اتعلم منجز.`, 'ok');
    } else {
      setStatus(`عدّيت ${passed} من ${results.length} — بص على أول حالة وقعت وصلّحها.`, 'bad');
    }
  });

  hintBtn.addEventListener('click', () => {
    if (!current) return;
    if (hintsShown < current.hints.length) {
      setStatus(`💡 تلميح ${hintsShown + 1}: ${current.hints[hintsShown]}`, 'warn');
      hintsShown++;
      if (hintsShown >= current.hints.length) hintBtn.textContent = 'خلصت التلميحات';
    }
  });

  solBtn.addEventListener('click', () => {
    if (!current) return;
    if (!attempted[current.id] && !store.done[current.id]) {
      setStatus('جرّب تشغّل أو تختبر حلك الأول مرة على الأقل — الحل هيظهر بعد المحاولة.', 'warn');
      return;
    }
    if (!confirm('هيظهر الحل المرجعي وهيستبدل الكود اللي في المحرر. أكيد؟')) return;
    editor.value = current.solution;
    persistCode();
    syncHighlight();
    setStatus('ده حل مرجعي واحد — قارنه بحلك وشغّله واختبره.', 'ok');
  });

  resetBtn.addEventListener('click', () => {
    if (!confirm('يرجع الكود لنقطة البداية ويمسح اللي كتبته في التمرين ده؟')) return;
    editor.value = current ? current.starter : FREE_STARTER;
    persistCode();
    syncHighlight();
    setStatus('رجعنا لنقطة البداية.');
  });

  exList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ex]');
    if (btn) selectExercise(btn.getAttribute('data-ex') || '');
  });

  selectExercise(EXERCISES[0].id);
}
