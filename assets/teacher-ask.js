// FCAI study site — «اسأل المعلم» (Phase 5)
// طبقتان منفصلتان بوضوح:
// 1) بحث موثق في دروس الموقع وقاموسه: مقاطع من نص الدرس نفسه مع رابط
//    المصدر — لا إجابة مخترعة.
// 2) شرح مولّد اختياري عبر وسيط FCAI Hub (Apps Script بتاع مينا، المفتاح
//    في Script Properties برّه الواجهة) — موسوم دائماً «شرح مولّد»
//    وبيتبعت نص السؤال والمادة فقط، من غير أي بيانات شخصية.
// نقطة الإعداد الوحيدة: window.AI_TUTOR = { endpoint, enabled } من البناء.
// المعمارية وخيارات الباك إند في AI-TUTOR-ARCHITECTURE.md.
(function () {
  'use strict';
  var form = document.getElementById('askTeacherForm');
  if (!form) return;
  var qEl = document.getElementById('askTeacherQ');
  var subjEl = document.getElementById('askTeacherSubject');
  var outEl = document.getElementById('askTeacherOut');
  var aiBtn = document.getElementById('askTeacherAi');
  var aiOut = document.getElementById('askTeacherAiOut');
  var CFG = window.AI_TUTOR || {};
  var AV = window.ASSET_V ? '?v=' + window.ASSET_V : '';
  var index = null;
  var lastQuestion = '';

  function normAr(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[ً-ْٰـ]/g, '')
      .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }
  var STOP = {};
  ('في من الي على عن ما هو هي ايه يعني ازاي كيف لماذا ليه امتي متي هل انا احنا ده دي دا هذا هذه ذلك التي الذي ' +
   'مع عند بعد قبل بين غير كل اي لو او ثم كمان بس عشان علشان عايز عاوز اشرح شرح فهم افهم قولي قول احسب اوجد اذكر علل قارن اعمل اعملي ' +
   'the a an is are what how why when where which of to in and or explain me please')
    .split(' ').forEach(function (w) { STOP[normAr(w)] = true; });

  function tokens(q) {
    var seen = {}, out = [];
    // حروف عربية وأرقام فقط — علامات الترقيم العربية (؟ ،) فواصل مش جزء من الكلمة
    normAr(q).split(/[^a-z0-9\u0621-\u064A\u0660-\u0669\u06F0-\u06F9]+/).forEach(function (t) {
      if (t.length < 2 || STOP[t]) return;
      // شيل «ال» التعريف عشان «التكامل» تطابق «تكامل» في العناوين
      if (t.length > 4 && t.indexOf('ال') === 0) t = t.slice(2);
      if (t.length < 2 || STOP[t] || seen[t]) return;
      seen[t] = true;
      out.push(t);
    });
    return out;
  }

  function loadIndex() {
    if (index) return Promise.resolve(index);
    return fetch('data/search-index.json' + AV)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        index = (Array.isArray(j) ? j : []).map(function (e) {
          e._n = normAr(e.text || '');
          return e;
        });
        return index;
      });
  }

  function scoreEntry(e, toks) {
    var score = 0, matched = 0;
    toks.forEach(function (t) {
      var pos = e._n.indexOf(t);
      if (pos === -1) return;
      matched++;
      // تكرار محدود + مكافأة ظهور بدري (العنوان والمصطلحات في أول النص)
      var count = 0, p = pos;
      while (p !== -1 && count < 5) { count++; p = e._n.indexOf(t, p + t.length); }
      score += count + (pos < 160 ? 4 : pos < 600 ? 2 : 0);
    });
    return { score: score, matched: matched };
  }

  function snippet(e, toks) {
    var bestPos = -1;
    toks.forEach(function (t) {
      var p = e._n.indexOf(t);
      if (p !== -1 && (bestPos === -1 || p < bestPos)) bestPos = p;
    });
    var text = String(e.text || '');
    if (bestPos === -1) return text.slice(0, 320);
    var start = Math.max(0, bestPos - 140);
    var end = Math.min(text.length, bestPos + 340);
    var s = text.slice(start, end).replace(/[#>*_`|]/g, ' ').replace(/\s+/g, ' ').trim();
    return (start > 0 ? '… ' : '') + s + (end < text.length ? ' …' : '');
  }

  function lessonTitle(e) {
    // نص مدخل الدرس بيبدأ بعنوان الدرس ثم مصطلحات ثم متن الدرس
    var t = String(e.text || '');
    var cut = t.search(/[#\n]/);
    var head = (cut > 10 ? t.slice(0, cut) : t.slice(0, 80)).trim();
    return head.length > 90 ? head.slice(0, 90) + '…' : head;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function renderResults(q, toks, lessons, terms) {
    outEl.innerHTML = '';
    if (!lessons.length && !terms.length) {
      outEl.appendChild(el('p', 'ask-empty',
        'ملقيتش في دروس الموقع حاجة مطابقة لسؤالك — جرّب كلمات من اسم الدرس أو المصطلح نفسه (مثال: «ثيفينين» أو «قانون أوم» أو «تكامل»). ' +
        'مش هخترع إجابة من عندي؛ ولو عايز شرح مولّد بالذكاء الاصطناعي استخدم الزرار اللي تحت وراجعه مع الدرس.'));
      return;
    }
    outEl.appendChild(el('p', 'ask-source-note',
      'دي مقاطع من دروس موقعك نفسه (بحث موثق بالمصدر — مش إجابة مولّدة):'));
    lessons.forEach(function (r) {
      var card = el('article', 'ask-card');
      var h = el('h3', null);
      var a = el('a', null, lessonTitle(r.e));
      a.href = r.e.link;
      h.appendChild(a);
      h.appendChild(el('span', 'ask-subject', ' — ' + (r.e.subject || '')));
      card.appendChild(h);
      card.appendChild(el('p', 'ask-snippet', snippet(r.e, toks)));
      var links = el('p', 'ask-links');
      var slugMatch = String(r.e.link).match(/subjects\/([^.]+)\.html/);
      var open = el('a', null, 'افتح الدرس ←'); open.href = r.e.link;
      links.appendChild(open);
      if (slugMatch) {
        links.appendChild(document.createTextNode(' • '));
        var quiz = el('a', null, 'كويز المادة'); quiz.href = 'quiz.html?subject=' + slugMatch[1];
        links.appendChild(quiz);
        links.appendChild(document.createTextNode(' • '));
        var cards = el('a', null, 'بطاقات المادة'); cards.href = 'flashcards.html?scope=' + slugMatch[1];
        links.appendChild(cards);
      }
      card.appendChild(links);
      outEl.appendChild(card);
    });
    if (terms.length) {
      outEl.appendChild(el('h3', null, 'من القاموس'));
      terms.forEach(function (r) {
        var p = el('p', 'ask-term');
        var a = el('a', null, String(r.e.text || '').slice(0, 160));
        a.href = r.e.link;
        p.appendChild(a);
        p.appendChild(el('span', 'ask-subject', ' — ' + (r.e.subject || '')));
        outEl.appendChild(p);
      });
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = qEl.value.trim();
    lastQuestion = q;
    aiOut.innerHTML = '';
    if (q.length < 3) {
      outEl.innerHTML = '';
      outEl.appendChild(el('p', 'ask-empty', 'اكتب سؤالك أو اسم الدرس/المصطلح اللي بتدور عليه.'));
      return;
    }
    var toks = tokens(q);
    if (!toks.length) {
      outEl.innerHTML = '';
      outEl.appendChild(el('p', 'ask-empty', 'سؤالك كله كلمات عامة — ضيف اسم الدرس أو المصطلح (مثال: «اشرح ثيفينين» أو «يعني ايه تكامل»).'));
      return;
    }
    outEl.innerHTML = '';
    outEl.appendChild(el('p', 'muted', 'بدوّر في الدروس والقاموس…'));
    loadIndex().then(function (idx) {
      var subj = subjEl && subjEl.value ? subjEl.value : '';
      function top(type, n) {
        var ranked = idx
          .filter(function (en) { return en.type === type && (!subj || en.subject === subj); })
          .map(function (en) { var s = scoreEntry(en, toks); return { e: en, score: s.score, matched: s.matched }; })
          .filter(function (r) { return r.matched >= 2 || r.score >= 3; })
          .sort(function (a, b) { return (b.matched - a.matched) || (b.score - a.score); });
        if (!ranked.length) return ranked;
        // لو فيه نتائج مطابقة كلمات أكتر، متعرضش الأضعف منها (مطابقة جزئية مضللة)
        var maxMatched = ranked[0].matched;
        if (maxMatched >= 2) ranked = ranked.filter(function (r) { return r.matched >= maxMatched; });
        return ranked.slice(0, n);
      }
      renderResults(q, toks, top('lesson', 3), top('glossary', 3));
    }).catch(function () {
      outEl.innerHTML = '';
      outEl.appendChild(el('p', 'ask-empty', 'فهرس الدروس معرفش يتحمّل — اتأكد من النت وحاول تاني.'));
    });
  });

  // ---------- شرح مولّد اختياري عبر وسيط Hub ----------
  if (!CFG.enabled || !CFG.endpoint) {
    if (aiBtn) aiBtn.hidden = true;
  } else if (aiBtn) {
    aiBtn.addEventListener('click', function () {
      var q = (qEl.value || '').trim() || lastQuestion;
      aiOut.innerHTML = '';
      if (q.length < 3) {
        aiOut.appendChild(el('p', 'ask-empty', 'اكتب سؤالك الأول في الخانة اللي فوق.'));
        return;
      }
      aiBtn.disabled = true;
      aiBtn.textContent = 'بيجيب الشرح…';
      var url = CFG.endpoint + '?action=ask&q=' + encodeURIComponent(q) +
        '&subject=' + encodeURIComponent(subjEl && subjEl.value ? subjEl.value : '');
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 45000) : null;
      fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (timer) clearTimeout(timer);
          aiBtn.disabled = false;
          aiBtn.textContent = 'شرح مولّد بالذكاء الاصطناعي';
          aiOut.innerHTML = '';
          if (!d || !d.ok || !d.answer) {
            var msg = 'الشرح المولّد مش متاح دلوقتي — اعتمد على مقاطع الدروس اللي فوق.';
            if (d && d.error === 'daily_limit') msg = 'حد الشرح المولّد اليومي المشترك خلص النهاردة — جرّب بكره، واعتمد دلوقتي على مقاطع الدروس اللي فوق.';
            else if (d && d.error === 'ai_disabled') msg = 'الشرح المولّد مش مفعّل من جهة الوسيط — اعتمد على مقاطع الدروس اللي فوق.';
            aiOut.appendChild(el('p', 'ask-empty', msg));
            return;
          }
          var box = el('article', 'ask-card ask-ai');
          box.appendChild(el('p', 'ask-ai-label',
            '⚠️ شرح مولّد بالذكاء الاصطناعي — مش من منهجك الموثق، راجعه مع الدرس قبل ما تعتمد عليه.'));
          String(d.answer).split(/\n{2,}/).forEach(function (para) {
            var clean = para.replace(/\*\*/g, '').trim();
            if (clean) box.appendChild(el('p', 'ask-snippet', clean));
          });
          aiOut.appendChild(box);
        })
        .catch(function () {
          if (timer) clearTimeout(timer);
          aiBtn.disabled = false;
          aiBtn.textContent = 'شرح مولّد بالذكاء الاصطناعي';
          aiOut.innerHTML = '';
          aiOut.appendChild(el('p', 'ask-empty', 'الوسيط مردش — اتأكد من النت وحاول تاني، أو اعتمد على مقاطع الدروس اللي فوق.'));
        });
    });
  }
})();
