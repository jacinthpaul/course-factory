/* Course Factory course site. Reads window.COURSE (course-data.js). No dependencies;
   Mermaid loads from a CDN only when a lesson has a diagram. Progress is kept in this browser. */
(function () {
  'use strict';
  var C = window.COURSE;
  var app = document.getElementById('app');
  if (!C || !C.modules) { app.textContent = 'Course data is missing (course-data.js).'; return; }

  // ---------- state ----------
  var KEY = 'course-factory:' + C.id;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage off */ } }
  var S = load();
  S.done = S.done || {}; S.answers = S.answers || {}; S.exam = S.exam || { answers: {}, submitted: false };
  S.role = S.role || '';
  var ui = { flashIndex: 0, flashBack: false, flashMode: false, glossQuery: '', examError: '' };

  // ---------- indexes ----------
  var lessons = [], lessonById = {}, moduleById = {};
  C.modules.forEach(function (m, mi) {
    moduleById[m.id] = { m: m, mi: mi };
    (m.lessons || []).forEach(function (l, li) {
      var e = { l: l, m: m, mi: mi, li: li, index: lessons.length };
      lessons.push(e); lessonById[l.id] = e;
    });
  });
  var sourceById = {};
  (C.sources || []).forEach(function (s) { sourceById[s.id] = s; });
  var roles = [];
  lessons.forEach(function (e) { (e.l.roles || []).forEach(function (r) { if (roles.indexOf(r) < 0) roles.push(r); }); });
  roles.sort();
  document.documentElement.setAttribute('data-theme', (C.style && C.style.theme) || 'internal');

  var TYPE_LABEL = { certification: 'Certification prep', project: 'Project onboarding', general: 'Course' };
  var DEPTH_LABEL = { quick: 'Quick primer', standard: 'Standard', deep: 'Deep dive' };

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function inline(s) {
    var codes = [];
    s = s.replace(/`([^`]+)`/g, function (m, c) { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, t, u) {
      var url = u.replace(/&amp;/g, '&');
      if (!/^(https?:|mailto:|#)/i.test(url)) return t;
      var ext = /^https?:/i.test(url);
      return '<a href="' + esc(url) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + t + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^_\w])_([^_\s][^_\n]*?)_(?!\w)/g, '$1<em>$2</em>');
    return s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return '<code>' + codes[+i] + '</code>'; });
  }
  function inl(s) { return inline(esc(s)).replace(/\n/g, '<br>'); }
  var LIST_UL = /^\s*[-*+]\s+/, LIST_OL = /^\s*\d+[.)]\s+/;
  var TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;
  function blocks(lines) {
    var out = '', i = 0, m;
    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*$/.test(line)) { i++; continue; }
      if (/^```/.test(line)) {
        var code = []; i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) { code.push(lines[i]); i++; }
        i++; out += '<pre><code>' + code.join('\n') + '</code></pre>'; continue;
      }
      if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
        var lvl = Math.min(6, Math.max(3, m[1].length));
        out += '<h' + lvl + '>' + inline(m[2]) + '</h' + lvl + '>'; i++; continue;
      }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { out += '<hr>'; i++; continue; }
      if (/^&gt;\s?/.test(line)) {
        var q = [];
        while (i < lines.length && /^&gt;\s?/.test(lines[i])) { q.push(lines[i].replace(/^&gt;\s?/, '')); i++; }
        out += '<blockquote>' + blocks(q) + '</blockquote>'; continue;
      }
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
        var split = function (r) { return r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return inline(c.trim()); }); };
        var head = split(line); i += 2; var rows = [];
        while (i < lines.length && lines[i].indexOf('|') >= 0 && lines[i].trim()) { rows.push(split(lines[i])); i++; }
        out += '<div class="table-wrap"><table><thead><tr>' + head.map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
        continue;
      }
      var listRe = LIST_UL.test(line) ? LIST_UL : LIST_OL.test(line) ? LIST_OL : null;
      if (listRe) {
        var items = [], tag = listRe === LIST_UL ? 'ul' : 'ol';
        while (i < lines.length && listRe.test(lines[i])) {
          var t = lines[i].replace(listRe, ''); i++;
          while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !LIST_UL.test(lines[i]) && !LIST_OL.test(lines[i])) { t += ' ' + lines[i].trim(); i++; }
          items.push(t);
        }
        out += '<' + tag + '>' + items.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</' + tag + '>'; continue;
      }
      var para = [line]; i++;
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(```|#{1,6}\s|&gt;)/.test(lines[i]) && !LIST_UL.test(lines[i]) && !LIST_OL.test(lines[i]) &&
        !(lines[i].indexOf('|') >= 0 && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]))) { para.push(lines[i]); i++; }
      out += '<p>' + inline(para.join(' ')) + '</p>';
    }
    return out;
  }
  function md(src) { return src ? blocks(esc(String(src)).replace(/\r\n?/g, '\n').split('\n')) : ''; }

  function rng(seed) {
    var t = seed >>> 0;
    return function () { t = (t + 0x6D2B79F5) >>> 0; var r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffled(arr, seed) { var a = arr.slice(), r = rng(hash(seed)); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function forRole(e) { return !S.role || !(e.l.roles && e.l.roles.length) || e.l.roles.indexOf(S.role) >= 0; }
  function visibleLessons() { return lessons.filter(forRole); }
  function progress() { var v = visibleLessons(), d = v.filter(function (e) { return S.done[e.l.id]; }).length; return { done: d, total: v.length, pct: v.length ? Math.round((100 * d) / v.length) : 0 }; }
  function minutesLabel(n) { if (n < 60) return n + ' min'; var h = Math.floor(n / 60), m = n % 60; return h + ' h' + (m ? ' ' + m + ' min' : ''); }
  function totalMinutes(list) { return list.reduce(function (a, e) { return a + (Number(e.l.minutes) || 0); }, 0); }
  function nextLesson() { var v = visibleLessons(); for (var i = 0; i < v.length; i++) if (!S.done[v[i].l.id]) return v[i]; return null; }

  // ---------- blocks ----------
  function renderBlock(b) {
    var cap = b.caption ? '<figcaption>' + inl(b.caption) + '</figcaption>' : '';
    switch (b.type) {
      case 'text': return '<div class="content">' + md(b.md) + '</div>';
      case 'callout':
        var tone = ['tip', 'note', 'warning'].indexOf(b.tone) >= 0 ? b.tone : 'note';
        var title = b.title || { tip: 'Tip', note: 'Note', warning: 'Watch out' }[tone];
        return '<aside class="callout ' + tone + '"><div class="ct">' + esc(title) + '</div><div class="content">' + md(b.md) + '</div></aside>';
      case 'example':
        return '<section class="example"><div class="ct">' + esc(b.title || 'Example') + '</div><div class="content">' + md(b.md) + '</div></section>';
      case 'code':
        return '<figure class="content"><pre><code>' + esc(b.code) + '</code></pre>' + cap + '</figure>';
      case 'diagram':
        return '<figure><div class="diagram mermaid-src" data-src="' + esc(b.mermaid) + '"><pre>' + esc(b.mermaid) + '</pre></div>' + cap + '</figure>';
      default: return '';
    }
  }
  var mermaidLoad = null;
  function loadMermaid() {
    if (mermaidLoad) return mermaidLoad;
    mermaidLoad = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
      s.onload = function () {
        try {
          var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
          window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: dark ? 'dark' : 'neutral' });
          resolve(window.mermaid);
        } catch (e) { reject(e); }
      };
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return mermaidLoad;
  }
  function renderDiagrams() {
    var els = Array.prototype.slice.call(document.querySelectorAll('.mermaid-src'));
    if (!els.length) return;
    loadMermaid().then(function (mm) {
      els.forEach(function (el, k) {
        mm.render('mmd-' + Date.now() + '-' + k, el.getAttribute('data-src')).then(function (r) {
          el.innerHTML = r.svg; el.classList.remove('mermaid-src');
        }).catch(function () { /* keep the source visible */ });
      });
    }).catch(function () { /* offline: source stays visible */ });
  }

  // ---------- questions ----------
  function renderQ(q, n, mode) {
    var opts = shuffled(q.options || [], q.id);
    var ans = mode === 'lesson' ? S.answers[q.id] : S.exam.answers[q.id];
    var revealed = mode === 'lesson' ? !!ans : !!S.exam.submitted;
    var h = '<div class="q" id="q-' + esc(q.id) + '"><fieldset><legend>' + n + '. ' + inl(q.stem) + '</legend>';
    opts.forEach(function (o) {
      var id = 'o-' + q.id + '-' + o.id, cls = 'opt';
      if (revealed) { cls += ' locked'; if (o.correct) cls += ' correct'; else if (ans === o.id) cls += ' wrong'; }
      var why = revealed && (o.correct || ans === o.id) && o.why ? '<div class="why">' + inl(o.why) + '</div>' : '';
      h += '<label class="' + cls + '" for="' + esc(id) + '"><input type="radio" name="' + esc(mode + '-' + q.id) + '" id="' + esc(id) + '" value="' + esc(o.id) + '" data-q="' + esc(q.id) + '" data-mode="' + mode + '"' +
        (ans === o.id ? ' checked' : '') + (revealed ? ' disabled' : '') + '><span>' + inl(o.text) + why + '</span></label>';
    });
    h += '</fieldset>';
    if (mode === 'lesson') {
      if (revealed) {
        var ok = (q.options || []).some(function (o) { return o.id === ans && o.correct; });
        h += '<p class="feedback ' + (ok ? 'ok' : 'bad') + '">' + (ok ? 'Correct.' : 'Not quite. The right answer is highlighted.') + '</p>';
      } else {
        h += '<button type="button" class="btn ghost" data-check="' + esc(q.id) + '">Check answer</button><p class="err" id="err-' + esc(q.id) + '" hidden>Choose an answer first.</p>';
      }
    }
    return h + '</div>';
  }

  // ---------- shell ----------
  function shell(active, main, sideActive) {
    var p = progress();
    var nav = [['', 'Home']];
    if ((C.glossary || []).length) nav.push(['glossary', 'Glossary']);
    if (C.cheatSheet && C.cheatSheet.md) nav.push(['cheatsheet', 'Cheat sheet']);
    if (C.finalExam && (C.finalExam.questions || []).length) nav.push(['exam', 'Final exam']);
    nav.push(['sources', 'Sources']);
    if ((C.changelog || []).length) nav.push(['whats-new', "What's new"]);
    var h = '';
    if (C.draft) h += '<div class="draft" role="status">Draft for review — not yet published</div>';
    h += '<header class="topbar"><button type="button" class="btn ghost menu-btn" data-menu aria-expanded="false" aria-controls="side">Lessons</button>' +
      '<a class="brand" href="#/"><span>' + esc(C.title) + '</span></a>' +
      '<div class="progress-pill" title="Your progress"><div class="bar" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p.pct + '"><i style="width:' + p.pct + '%"></i></div>' + p.done + '/' + p.total + '</div>' +
      '<nav class="topnav" aria-label="Course">' + nav.map(function (n) { return '<a href="#/' + n[0] + '"' + (active === n[0] ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('') + '</nav></header>';
    h += '<div class="layout"><nav class="side" id="side" aria-label="Lessons">' + sideNav(sideActive) + '</nav><main id="main" tabindex="-1">' + main + '</main></div>';
    return h;
  }
  function sideNav(activeLesson) {
    var h = '';
    if (roles.length) {
      h += '<h2><label for="role-side">Your role</label></h2><div style="padding:0 8px 6px"><select class="select" id="role-side" data-role style="width:100%"><option value="">Everyone (all lessons)</option>' +
        roles.map(function (r) { return '<option' + (S.role === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></div>';
    }
    C.modules.forEach(function (m, mi) {
      h += '<div class="mod"><a href="#/module/' + esc(m.id) + '" style="padding:0;font-weight:600">' + (mi + 1) + '. ' + esc(m.title) + '</a></div><ol>';
      (m.lessons || []).forEach(function (l) {
        var e = lessonById[l.id], done = !!S.done[l.id];
        h += '<li><a href="#/lesson/' + esc(l.id) + '"' + (activeLesson === l.id ? ' aria-current="page"' : '') + (forRole(e) ? '' : ' class="dim"') + '>' +
          '<span class="tick' + (done ? ' done' : '') + '" aria-hidden="true">' + (done ? '✓' : '') + '</span><span>' + esc(l.title) + (done ? '<span class="sr"> (done)</span>' : '') + '</span></a></li>';
      });
      h += '</ol>';
    });
    if (C.capstone) h += '<div class="mod"><a href="#/capstone" style="padding:0">Capstone</a></div>';
    return h;
  }

  // ---------- pages ----------
  function pageHome() {
    var v = visibleLessons(), nxt = nextLesson(), p = progress();
    var chips = [DEPTH_LABEL[C.depth] || C.depth, v.length + ' lessons', minutesLabel(totalMinutes(v))];
    if (C.audience && C.audience.role) chips.push('For ' + C.audience.role + (C.audience.level ? ' · ' + C.audience.level : ''));
    if (C.publishedVersion || C.version) chips.push('v' + (C.publishedVersion || C.version));
    if (C.reviewedAt) chips.push('Reviewed ' + C.reviewedAt);
    var h = '<div class="wrap"><p class="crumb">' + esc(TYPE_LABEL[C.courseType] || 'Course') + '</p><h1>' + esc(C.title) + '</h1>';
    if (C.subtitle) h += '<p class="lede">' + inl(C.subtitle) + '</p>';
    h += '<div class="chips">' + chips.map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('') + '</div>';
    h += '<div class="row" style="margin-bottom:24px">' + (nxt ? '<a class="btn" href="#/lesson/' + esc(nxt.l.id) + '">' + (p.done ? 'Continue: ' : 'Start: ') + esc(nxt.l.title) + '</a>' : '<span class="chip trust-high">All lessons complete</span>');
    if (C.finalExam && (C.finalExam.questions || []).length) h += '<a class="btn ghost" href="#/exam">Final exam</a>';
    h += '</div>';
    if (roles.length) {
      h += '<div class="card"><label for="role-home" style="font-weight:600;display:block;margin-bottom:6px">Your role</label><select class="select" id="role-home" data-role><option value="">Everyone (all lessons)</option>' +
        roles.map(function (r) { return '<option' + (S.role === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select><p class="why" style="margin-top:8px">Lessons for other roles stay available but are dimmed in the menu.</p></div>';
    }
    h += '<div class="card"><h2 style="margin-top:0">What you will be able to do</h2><ol class="objectives">' + (C.objectives || []).map(function (o) { return '<li>' + inl(o.text) + '</li>'; }).join('') + '</ol></div>';
    h += '<h2>Modules</h2><div class="grid">';
    C.modules.forEach(function (m, mi) {
      var ls = (m.lessons || []).map(function (l) { return lessonById[l.id]; }).filter(forRole);
      var d = ls.filter(function (e) { return S.done[e.l.id]; }).length;
      h += '<a class="card modcard" href="#/module/' + esc(m.id) + '"><span class="num">MODULE ' + (mi + 1) + (m.weight ? ' · ' + esc(m.weight) + '% OF EXAM' : '') + '</span><span class="t">' + esc(m.title) + '</span>' +
        (m.summary ? '<span class="m">' + inl(m.summary) + '</span>' : '') + '<span class="m">' + ls.length + ' lessons · ' + minutesLabel(totalMinutes(ls)) + ' · ' + d + '/' + ls.length + ' done</span></a>';
    });
    h += '</div>';
    if (C.capstone) h += '<div class="card" style="margin-top:16px"><h2 style="margin-top:0">Capstone</h2><p>' + esc(C.capstone.title) + '</p><a class="btn ghost" href="#/capstone">Open the capstone</a></div>';
    return shell('', h + '</div>');
  }

  function pageModule(id) {
    var x = moduleById[id]; if (!x) return pageMissing();
    var m = x.m;
    var h = '<div class="wrap"><p class="crumb">Module ' + (x.mi + 1) + (m.weight ? ' · ' + esc(m.weight) + '% of exam' : '') + '</p><h1>' + esc(m.title) + '</h1>';
    if (m.summary) h += '<p class="lede">' + inl(m.summary) + '</p>';
    h += '<div class="card"><ol class="objectives">';
    (m.lessons || []).forEach(function (l) {
      var e = lessonById[l.id];
      h += '<li><a href="#/lesson/' + esc(l.id) + '">' + esc(l.title) + '</a> <span class="why">· ' + esc(l.minutes || '') + ' min' + (S.done[l.id] ? ' · done' : '') + (forRole(e) ? '' : ' · other role') + '</span></li>';
    });
    h += '</ol></div>';
    if (m.exercise) {
      h += '<section class="card"><h2 style="margin-top:0">Exercise: ' + esc(m.exercise.title) + '</h2><div class="content">' + md(m.exercise.md) + '</div>' +
        (m.exercise.solutionMd ? '<details><summary style="cursor:pointer;font-weight:600">Show a model answer</summary><div class="content" style="margin-top:10px">' + md(m.exercise.solutionMd) + '</div></details>' : '') + '</section>';
    }
    var first = (m.lessons || [])[0];
    if (first) h += '<a class="btn" href="#/lesson/' + esc(first.id) + '">Start module</a>';
    return shell('', h + '</div>');
  }

  function pageLesson(id) {
    var e = lessonById[id]; if (!e) return pageMissing();
    var l = e.l, m = e.m;
    var h = '<div class="wrap"><p class="crumb"><a href="#/module/' + esc(m.id) + '">Module ' + (e.mi + 1) + ': ' + esc(m.title) + '</a> · Lesson ' + (e.li + 1) + ' of ' + (m.lessons || []).length + '</p>';
    h += '<h1>' + esc(l.title) + '</h1><div class="chips"><span class="chip">' + esc(l.minutes || '?') + ' min</span>' +
      (l.roles && l.roles.length ? '<span class="chip">For ' + esc(l.roles.join(', ')) + '</span>' : '') +
      (S.done[l.id] ? '<span class="chip trust-high">Done</span>' : '') + '</div>';
    h += (l.blocks || []).map(renderBlock).join('');
    if ((l.keyTakeaways || []).length) h += '<section class="takeaways"><h2>Key takeaways</h2><ul>' + l.keyTakeaways.map(function (t) { return '<li>' + inl(t) + '</li>'; }).join('') + '</ul></section>';
    var quiz = l.quiz || [];
    if (quiz.length) {
      var answered = quiz.filter(function (q) { return S.answers[q.id]; }).length;
      var right = quiz.filter(function (q) { return (q.options || []).some(function (o) { return o.id === S.answers[q.id] && o.correct; }); }).length;
      h += '<section class="quiz" aria-labelledby="quiz-h"><h2 id="quiz-h">Check your understanding</h2>';
      h += quiz.map(function (q, i) { return renderQ(q, i + 1, 'lesson'); }).join('');
      if (answered === quiz.length) h += '<div class="row between card"><span><strong>' + right + ' of ' + quiz.length + ' correct.</strong> Lesson marked complete.</span><button type="button" class="btn ghost" data-reset="' + esc(l.id) + '">Try the questions again</button></div>';
      h += '</section>';
    } else {
      h += '<div class="row" style="margin-top:24px">' + (S.done[l.id] ? '<span class="chip trust-high">Lesson complete</span>' : '<button type="button" class="btn" data-complete="' + esc(l.id) + '">Mark lesson complete</button>') + '</div>';
    }
    var cites = (l.sources || []).map(function (s) { return sourceById[s]; }).filter(Boolean);
    if (cites.length) {
      h += '<section class="cites" aria-label="Sources for this lesson"><strong>Sources</strong><ol>' + cites.map(function (s) {
        var t = esc(s.title) + (s.publisher ? ' — ' + esc(s.publisher) : '');
        return '<li>' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : t + ' <span class="why">(' + esc(kindLabel(s.kind)) + ')</span>') + '</li>';
      }).join('') + '</ol></section>';
    }
    var prev = lessons[e.index - 1], next = lessons[e.index + 1];
    h += '<nav class="pager" aria-label="Lesson navigation">' + (prev ? '<a class="btn ghost" href="#/lesson/' + esc(prev.l.id) + '">← ' + esc(prev.l.title) + '</a>' : '<span></span>') +
      (next ? '<a class="btn ghost next" href="#/lesson/' + esc(next.l.id) + '">' + esc(next.l.title) + ' →</a>' : (C.finalExam && (C.finalExam.questions || []).length ? '<a class="btn next" href="#/exam">Final exam →</a>' : '<a class="btn ghost next" href="#/">Back to course home</a>')) + '</nav>';
    return shell('', h + '</div>', l.id);
  }
  function kindLabel(k) { return { file: 'internal document', folder: 'internal documents', transcript: 'meeting notes', upload: 'provided document', confluence: 'Confluence', jira: 'Jira', web: 'web' }[k] || k; }

  function pageGlossary() {
    var g = (C.glossary || []).slice().sort(function (a, b) { return a.term.localeCompare(b.term); });
    var h = '<div class="wrap"><h1>Glossary</h1>';
    if (C.flashcards && g.length) h += '<div class="row" style="margin:6px 0 10px"><button type="button" class="btn ghost" data-flashmode>' + (ui.flashMode ? 'Show the list' : 'Practise with flashcards') + '</button></div>';
    if (ui.flashMode && g.length) {
      var i = ((ui.flashIndex % g.length) + g.length) % g.length, item = g[i];
      h += '<div class="flash"><button type="button" class="flashcard' + (ui.flashBack ? ' back' : '') + '" data-flip aria-label="Flashcard ' + (i + 1) + ' of ' + g.length + '. Click to flip.">' + (ui.flashBack ? inl(item.definition) : esc(item.term)) + '</button></div>' +
        '<div class="row between" style="margin-top:12px"><button type="button" class="btn ghost" data-fnav="-1">← Previous</button><span class="why">' + (i + 1) + ' / ' + g.length + '</span><button type="button" class="btn ghost" data-fnav="1">Next →</button></div>';
    } else {
      h += '<label for="gq" class="why">Filter terms</label><input id="gq" class="search" type="search" data-gloss value="' + esc(ui.glossQuery) + '" placeholder="Type to filter">';
      var q = ui.glossQuery.toLowerCase();
      var list = g.filter(function (x) { return !q || (x.term + ' ' + x.definition).toLowerCase().indexOf(q) >= 0; });
      h += '<dl class="gloss card" id="gloss-list">' + (list.length ? list.map(function (x) { return '<dt>' + esc(x.term) + '</dt><dd>' + inl(x.definition) + '</dd>'; }).join('') : '<p>No terms match.</p>') + '</dl>';
    }
    return shell('glossary', h + '</div>');
  }

  function pageCheat() {
    if (!C.cheatSheet) return pageMissing();
    return shell('cheatsheet', '<div class="wrap"><div class="row between"><h1>Cheat sheet</h1><button type="button" class="btn ghost no-print" data-print>Print</button></div><div class="card content">' + md(C.cheatSheet.md) + '</div></div>');
  }

  function pageExam() {
    var fx = C.finalExam; if (!fx || !(fx.questions || []).length) return pageMissing();
    var qs = fx.questions, pass = fx.passMark || 70;
    var h = '<div class="wrap"><h1>Final exam</h1><p class="lede">' + qs.length + ' questions. Pass mark ' + pass + '%. Answer them all, then submit.</p>';
    if (S.exam.best != null) h += '<div class="chips"><span class="chip">Best score: ' + S.exam.best + '%</span></div>';
    if (S.exam.submitted) {
      var sc = S.exam.score, passed = sc >= pass;
      h += '<div class="card" role="status"><div class="score">' + sc + '%</div><p class="feedback ' + (passed ? 'ok' : 'bad') + '">' + (passed ? 'Passed. Well done.' : 'Not passed yet. Review the explanations below, then try again.') + '</p>' +
        '<button type="button" class="btn ghost" data-retake>Retake the exam</button></div>';
    }
    h += qs.map(function (q, i) { return renderQ(q, i + 1, 'exam'); }).join('');
    if (!S.exam.submitted) h += '<div class="row"><button type="button" class="btn" data-submit>Submit answers</button></div>' + (ui.examError ? '<p class="err" role="alert">' + esc(ui.examError) + '</p>' : '');
    return shell('exam', h + '</div>');
  }

  function pageSources() {
    var list = (C.sources || []).slice();
    var h = '<div class="wrap"><h1>Sources</h1><p class="lede">Everything in this course comes from these sources. Trust shows how much weight each one carries.</p><div class="card"><ol class="objectives">';
    h += list.map(function (s) {
      var t = esc(s.title);
      return '<li>' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : t) + (s.publisher ? ' — ' + esc(s.publisher) : '') +
        ' <span class="chip trust-' + esc(s.trust) + '">' + esc(s.trust) + ' trust</span> <span class="why">' + esc(kindLabel(s.kind)) + (s.version ? ' · version ' + esc(s.version) : '') + (s.lastModified ? ' · updated ' + esc(s.lastModified) : '') + '</span></li>';
    }).join('');
    return shell('sources', h + '</ol></div></div>');
  }

  function pageNew() {
    var log = (C.changelog || []).slice().reverse();
    var h = '<div class="wrap"><h1>What\'s new</h1>';
    log.forEach(function (c) {
      h += '<section class="card"><h2 style="margin-top:0">Version ' + esc(c.version) + ' <span class="why">· ' + esc(c.date) + '</span></h2><p>' + inl(c.summary || '') + '</p>';
      if ((c.changes || []).length) h += '<ul class="changelog">' + c.changes.map(function (x) {
        var target = lessonById[x.target] ? '<a href="#/lesson/' + esc(x.target) + '">' + esc(lessonById[x.target].l.title) + '</a>' : esc(x.title || x.target);
        return '<li><strong>' + esc(x.action) + '</strong> ' + target + (x.why ? ' — ' + inl(x.why) : '') + '</li>';
      }).join('') + '</ul>';
      h += '</section>';
    });
    return shell('whats-new', h + '</div>');
  }

  function pageCapstone() {
    if (!C.capstone) return pageMissing();
    return shell('', '<div class="wrap"><p class="crumb">Capstone</p><h1>' + esc(C.capstone.title) + '</h1><div class="card content">' + md(C.capstone.md) + '</div></div>');
  }

  function pageMissing() { return shell('', '<div class="wrap"><h1>Page not found</h1><p><a href="#/">Back to the course home</a></p></div>'); }

  // ---------- router ----------
  var lastRoute = null;
  function render() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var page = parts[0] || '', arg = decodeURIComponent(parts[1] || '');
    var html;
    switch (page) {
      case '': html = pageHome(); break;
      case 'module': html = pageModule(arg); break;
      case 'lesson': html = pageLesson(arg); break;
      case 'glossary': html = pageGlossary(); break;
      case 'cheatsheet': html = pageCheat(); break;
      case 'exam': html = pageExam(); break;
      case 'sources': html = pageSources(); break;
      case 'whats-new': html = pageNew(); break;
      case 'capstone': html = pageCapstone(); break;
      default: html = pageMissing();
    }
    var routeKey = page + '/' + arg;
    var keepScroll = routeKey === lastRoute ? window.scrollY : 0;
    app.innerHTML = html;
    var cur = document.querySelector('.side a[aria-current="page"]');
    if (cur && cur.scrollIntoView && routeKey !== lastRoute) cur.scrollIntoView({ block: 'nearest' });
    window.scrollTo(0, keepScroll);
    if (routeKey !== lastRoute) {
      var h1 = document.querySelector('main h1');
      document.title = (h1 && page ? h1.textContent + ' · ' : '') + C.title;
      if (lastRoute !== null) { var mainEl = document.getElementById('main'); if (mainEl) mainEl.focus({ preventScroll: true }); }
    }
    lastRoute = routeKey;
    renderDiagrams();
  }

  // ---------- events ----------
  function maybeComplete(lessonId) {
    var e = lessonById[lessonId]; if (!e) return;
    var quiz = e.l.quiz || [];
    if (quiz.every(function (q) { return S.answers[q.id]; })) S.done[lessonId] = true;
  }
  app.addEventListener('click', function (ev) {
    var t = ev.target.closest('button, [data-menu]'); if (!t) return;
    if (t.hasAttribute('data-check')) {
      var qid = t.getAttribute('data-check');
      var picked = app.querySelector('input[data-mode="lesson"][data-q="' + CSS.escape(qid) + '"]:checked');
      if (!picked) { var err = document.getElementById('err-' + qid); if (err) err.hidden = false; return; }
      S.answers[qid] = picked.value;
      var lid = Object.keys(lessonById).filter(function (k) { return (lessonById[k].l.quiz || []).some(function (q) { return q.id === qid; }); })[0];
      if (lid) maybeComplete(lid);
      save(); render();
      var card = document.getElementById('q-' + qid); if (card) card.scrollIntoView({ block: 'nearest' });
    } else if (t.hasAttribute('data-complete')) {
      S.done[t.getAttribute('data-complete')] = true; save(); render();
    } else if (t.hasAttribute('data-reset')) {
      var l = lessonById[t.getAttribute('data-reset')].l;
      (l.quiz || []).forEach(function (q) { delete S.answers[q.id]; }); save(); render();
      var qh = document.getElementById('quiz-h'); if (qh) qh.scrollIntoView();
    } else if (t.hasAttribute('data-submit')) {
      var qs = C.finalExam.questions, missing = qs.filter(function (q) { return !S.exam.answers[q.id]; }).length;
      if (missing) { ui.examError = 'Answer every question first: ' + missing + ' still blank.'; render(); return; }
      ui.examError = '';
      var right = qs.filter(function (q) { return q.options.some(function (o) { return o.id === S.exam.answers[q.id] && o.correct; }); }).length;
      S.exam.score = Math.round((100 * right) / qs.length); S.exam.submitted = true;
      S.exam.best = Math.max(S.exam.best || 0, S.exam.score); save(); render(); window.scrollTo(0, 0);
    } else if (t.hasAttribute('data-retake')) {
      S.exam = { answers: {}, submitted: false, best: S.exam.best }; save(); render(); window.scrollTo(0, 0);
    } else if (t.hasAttribute('data-flashmode')) { ui.flashMode = !ui.flashMode; ui.flashBack = false; render(); }
    else if (t.hasAttribute('data-flip')) { ui.flashBack = !ui.flashBack; render(); var fc = app.querySelector('[data-flip]'); if (fc) fc.focus(); }
    else if (t.hasAttribute('data-fnav')) { ui.flashIndex += Number(t.getAttribute('data-fnav')); ui.flashBack = false; render(); }
    else if (t.hasAttribute('data-print')) { window.print(); }
    else if (t.hasAttribute('data-menu')) {
      var side = document.getElementById('side'), open = side.classList.toggle('open'); t.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  });
  app.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.matches('select[data-role]')) { S.role = t.value; save(); render(); }
    else if (t.matches('input[data-mode="exam"]')) {
      S.exam.answers[t.getAttribute('data-q')] = t.value; save();
      if (ui.examError) { ui.examError = ''; var e = app.querySelector('.err[role="alert"]'); if (e) e.remove(); }
    } else if (t.matches('input[data-mode="lesson"]')) {
      var err = document.getElementById('err-' + t.getAttribute('data-q')); if (err) err.hidden = true;
    }
  });
  app.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.matches('input[data-gloss]')) {
      ui.glossQuery = t.value;
      var q = t.value.toLowerCase(), g = (C.glossary || []).slice().sort(function (a, b) { return a.term.localeCompare(b.term); });
      var list = g.filter(function (x) { return !q || (x.term + ' ' + x.definition).toLowerCase().indexOf(q) >= 0; });
      document.getElementById('gloss-list').innerHTML = list.length ? list.map(function (x) { return '<dt>' + esc(x.term) + '</dt><dd>' + inl(x.definition) + '</dd>'; }).join('') : '<p>No terms match.</p>';
    }
  });
  app.addEventListener('click', function (ev) {
    var a = ev.target.closest('.side a'); if (a) { var side = document.getElementById('side'); if (side) side.classList.remove('open'); }
  });
  window.addEventListener('hashchange', render);
  render();
})();
