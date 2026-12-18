/* Course Factory course site, UUI Electric look. Reads window.COURSE (course-data.js).
   No build step and no dependencies; Mermaid loads from a CDN only when a lesson has a diagram.
   Progress is kept in this browser (localStorage). */
(function () {
  'use strict';
  var C = window.COURSE;
  var app = document.getElementById('app');
  if (!C || !C.modules) { app.textContent = 'Course data is missing (course-data.js).'; return; }

  // ---------- theme (UUI Electric light / dark) ----------
  var themePref = (C.style && C.style.theme) || 'electric';
  function applyTheme() {
    var dark = themePref === 'electric-dark' ||
      (themePref !== 'electric-light' && !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
    var h = document.documentElement;
    h.classList.toggle('uui-theme-electric', !dark);
    h.classList.toggle('uui-theme-electric_dark', dark);
  }
  applyTheme();
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applyTheme); else if (mq.addListener) mq.addListener(applyTheme);
  }

  // ---------- state ----------
  var KEY = 'course-factory:' + C.id;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage off */ } }
  var S = load();
  S.done = S.done || {}; S.answers = S.answers || {}; S.exam = S.exam || { answers: {}, submitted: false };
  S.role = S.role || ''; S.collapsed = S.collapsed || {};
  var ui = { tab: 'lesson', sideQuery: '', glossQuery: '', flashIndex: 0, flashBack: false, flashMode: false, examError: '' };

  // ---------- indexes ----------
  var lessons = [], lessonById = {}, moduleById = {}, quizOwner = {};
  C.modules.forEach(function (m, mi) {
    moduleById[m.id] = { m: m, mi: mi };
    (m.lessons || []).forEach(function (l, li) {
      var e = { l: l, m: m, mi: mi, li: li, index: lessons.length };
      lessons.push(e); lessonById[l.id] = e;
      (l.quiz || []).forEach(function (q) { quizOwner[q.id] = l.id; });
    });
  });
  var sourceById = {};
  (C.sources || []).forEach(function (s) { sourceById[s.id] = s; });
  var roles = [];
  lessons.forEach(function (e) { (e.l.roles || []).forEach(function (r) { if (roles.indexOf(r) < 0) roles.push(r); }); });
  roles.sort();
  var hasExam = !!(C.finalExam && (C.finalExam.questions || []).length);

  var TYPE_LABEL = { certification: 'Certification prep', project: 'Project onboarding', general: 'Course' };
  var DEPTH_LABEL = { demo: 'Demo', quick: 'Quick primer', standard: 'Standard', deep: 'Deep dive' };
  var TRUST_BADGE = { high: 'success', medium: 'info', low: 'warning' };

  // ---------- icons (outline, inline SVG) ----------
  var P = {
    cap: '<path d="M22 9 12 5 2 9l10 4 10-4Z"/><path d="M6 11v5c2 2 10 2 12 0v-5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    warn: '<path d="M12 4 2.5 20h19L12 4Z"/><path d="M12 10v4M12 17h.01"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M8 7h7"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',
    code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
    print: '<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="1"/><path d="M7 14h10v7H7z"/>',
    flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m9 14-1 7 4-2 4 2-1-7"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>'
  };
  function icon(name, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || '') + '</svg>'; }

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // citation markers [^SOURCE-ID] -> numbered references (numbers follow the lesson's sources list)
  var citeCtx = null;
  function citeHtml(ids) {
    if (!citeCtx) return '';
    return '<sup class="cite">' + ids.map(function (id) {
      var n = citeCtx.num[id];
      if (!n) { citeCtx.extra.push(id); n = citeCtx.num[id] = citeCtx.order.push(id); }
      var src = sourceById[id], title = src ? src.title : id;
      return '<button type="button" data-tab="sources" title="' + esc(title) + '" aria-label="Source ' + n + ': ' + esc(title) + '">' + n + '</button>';
    }).join('') + '</sup>';
  }
  function inline(s) {
    var codes = [], cites = [];
    s = s.replace(/`([^`]+)`/g, function (m, c) { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/\s*((?:\[\^[A-Za-z0-9._-]+\])+)/g, function (m, run) {
      var ids = run.match(/[A-Za-z0-9._-]+(?=\])/g) || [];
      cites.push(citeHtml(ids)); return '\u0001' + (cites.length - 1) + '\u0001';
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, t, u) {
      var url = u.replace(/&amp;/g, '&');
      if (!/^(https?:|mailto:|#)/i.test(url)) return t;
      var ext = /^https?:/i.test(url);
      return '<a href="' + esc(url) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + t + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^_\w])_([^_\s][^_\n]*?)_(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return '<code>' + codes[+i] + '</code>'; });
    return s.replace(/\u0001(\d+)\u0001/g, function (m, i) { return cites[+i]; });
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
  function progress(list) { var v = list || visibleLessons(), d = v.filter(function (e) { return S.done[e.l.id]; }).length; return { done: d, total: v.length, pct: v.length ? Math.round((100 * d) / v.length) : 0 }; }
  function minutesLabel(n) { if (n < 60) return n + ' min'; var h = Math.floor(n / 60), m = n % 60; return h + ' h' + (m ? ' ' + m + ' min' : ''); }
  function totalMinutes(list) { return list.reduce(function (a, e) { return a + (Number(e.l.minutes) || 0); }, 0); }
  function nextLesson() { var v = visibleLessons(); for (var i = 0; i < v.length; i++) if (!S.done[v[i].l.id]) return v[i]; return null; }
  function quizScore(l) {
    var quiz = l.quiz || [];
    var answered = quiz.filter(function (q) { return S.answers[q.id]; }).length;
    var right = quiz.filter(function (q) { return (q.options || []).some(function (o) { return o.id === S.answers[q.id] && o.correct; }); }).length;
    return { total: quiz.length, answered: answered, right: right };
  }
  function kindLabel(k) { return { file: 'Internal document', folder: 'Internal documents', transcript: 'Meeting notes', upload: 'Provided document', confluence: 'Confluence', jira: 'Jira', web: 'Web' }[k] || k; }

  // ---------- content blocks ----------
  var ALERT = { tip: ['success', 'checkCircle', 'Tip'], note: ['info', 'info', 'Note'], warning: ['warning', 'warn', 'Watch out'] };
  function renderBlock(b) {
    var cap = b.caption ? '<figcaption>' + inl(b.caption) + '</figcaption>' : '';
    switch (b.type) {
      case 'text': return '<div class="content">' + md(b.md) + '</div>';
      case 'callout':
        var a = ALERT[b.tone] || ALERT.note;
        return '<aside class="alert ' + a[0] + '">' + icon(a[1]) + '<div><div class="at">' + esc(b.title || a[2]) + '</div><div class="content">' + md(b.md) + '</div></div></aside>';
      case 'example':
        return '<section class="example"><div class="eh">' + icon('flask', 'sm') + esc(b.title || 'Example') + '</div><div class="eb content">' + md(b.md) + '</div></section>';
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
      // A single-file bundle may carry its own copy of Mermaid, so diagrams also work offline
      if (window.mermaid) { s = { set onload(fn) { fn(); }, set onerror(fn) {} }; }
      s.onload = function () {
        try {
          var dark = document.documentElement.classList.contains('uui-theme-electric_dark');
          window.mermaid.initialize({
            startOnLoad: false, securityLevel: 'strict', theme: 'base',
            themeVariables: dark
              ? { fontFamily: 'Source Sans 3, Source Sans Pro, sans-serif', primaryColor: '#19233A', primaryBorderColor: '#4D73FF', primaryTextColor: '#FAFAFC', lineColor: '#9CA6B6', textColor: '#FAFAFC' }
              : { fontFamily: 'Source Sans 3, Source Sans Pro, sans-serif', primaryColor: '#F3F8FE', primaryBorderColor: '#0A68F1', primaryTextColor: '#111111', lineColor: '#6C6F80', textColor: '#111111' }
          });
          resolve(window.mermaid);
        } catch (e) { reject(e); }
      };
      s.onerror = reject;
      if (s.nodeType) document.head.appendChild(s);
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
    var h = '<div class="q" id="q-' + esc(q.id) + '"><fieldset><legend><span class="qn">' + n + '.</span> ' + inl(q.stem) + '</legend>';
    opts.forEach(function (o) {
      var id = 'o-' + q.id + '-' + o.id, cls = 'opt';
      if (revealed) { cls += ' locked'; if (o.correct) cls += ' correct'; else if (ans === o.id) cls += ' wrong'; }
      var why = revealed && (o.correct || ans === o.id) && o.why ? '<div class="why">' + inl(o.why) + '</div>' : '';
      h += '<label class="' + cls + '" for="' + esc(id) + '"><input type="radio" name="' + esc(mode + '-' + q.id) + '" id="' + esc(id) + '" value="' + esc(o.id) + '" data-q="' + esc(q.id) + '" data-mode="' + mode + '"' +
        (ans === o.id ? ' checked' : '') + (revealed ? ' disabled' : '') + '><span class="radio" aria-hidden="true"></span><span>' + inl(o.text) + why + '</span></label>';
    });
    h += '</fieldset>';
    if (mode === 'lesson') {
      if (revealed) {
        var ok = (q.options || []).some(function (o) { return o.id === ans && o.correct; });
        h += '<div class="qfoot">' + (ok ? '<span class="badge success">Correct</span>' : '<span class="badge critical">Not quite — the right answer is highlighted</span>') + '</div>';
      } else {
        h += '<div class="qfoot"><button type="button" class="btn" data-check="' + esc(q.id) + '">Check answer</button><p class="err" id="err-' + esc(q.id) + '" hidden>Choose an answer first.</p></div>';
      }
    }
    return h + '</div>';
  }

  // ---------- shell ----------
  function shell(active, main, sideActive) {
    var p = progress();
    var nav = [['', 'Course']];
    if (hasStart) nav.push(['start', 'Before you start']);
    if ((C.glossary || []).length) nav.push(['glossary', 'Glossary']);
    if (C.cheatSheet && C.cheatSheet.md) nav.push(['cheatsheet', 'Cheat sheet']);
    if (hasExam) nav.push(['exam', 'Final exam']);
    nav.push(['sources', 'Sources']);
    if ((C.changelog || []).length) nav.push(['whats-new', "What's new"]);
    var sub = (TYPE_LABEL[C.courseType] || 'Course') + ' · ' + (DEPTH_LABEL[C.depth] || C.depth || '');
    var h = '<header class="mainmenu">' +
      '<button type="button" class="mm-burger" data-menu aria-expanded="false" aria-controls="side" aria-label="Show lessons">' + icon('menu') + '</button>' +
      '<a class="mm-logo" href="#/"><span class="mark">' + icon('cap') + '</span><span><b>' + esc(C.title) + '</b><small>' + esc(sub) + '</small></span></a>' +
      '<nav class="mm-nav" aria-label="Course sections">' + nav.map(function (n) { return '<a href="#/' + n[0] + '"' + (active === n[0] ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('') + '</nav>' +
      '<div class="mm-right"><div class="mm-progress" title="Your progress"><div class="pbar" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p.pct + '"><i style="width:' + p.pct + '%"></i></div><span>' + p.done + ' of ' + p.total + ' lessons</span></div></div>' +
      '</header>';
    if (C.draft === 'sample') h += '<div class="draftbar" role="status">' + icon('warn', 'sm') + 'Sample for review: only the first part of the course is built. Approve it, or say what to change, before the rest is written</div>';
    else if (C.draft) h += '<div class="draftbar" role="status">' + icon('warn', 'sm') + 'Draft for review — not yet published</div>';
    h += '<div class="layout"><nav class="side" id="side" aria-label="Lessons">' + sideNav(sideActive) + '</nav><main id="main" tabindex="-1">' + main + '</main></div>';
    return h;
  }
  function sideNav(activeLesson) {
    var p = progress();
    var h = '<div class="side-search"><div class="inputbox">' + icon('search', 'sm') + '<input class="input" type="search" data-side-search placeholder="Search lessons" aria-label="Search lessons" value="' + esc(ui.sideQuery) + '"></div>';
    if (roles.length) {
      h += '<label for="role-side" class="sr">Your role</label><select class="select" id="role-side" data-role style="margin-top:8px"><option value="">All roles (every lesson)</option>' +
        roles.map(function (r) { return '<option' + (S.role === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>';
    }
    h += '</div><div class="side-sum"><span>Lessons</span><span>' + p.done + ' / ' + p.total + ' done</span></div>';
    return h + '<div id="tree">' + treeHtml(activeLesson) + '</div>';
  }
  var currentLesson = null;
  function treeHtml(activeLesson) {
    activeLesson = activeLesson === undefined ? currentLesson : activeLesson;
    var q = ui.sideQuery.trim().toLowerCase(), h = '<ul class="tree">', any = false;
    C.modules.forEach(function (m, mi) {
      var ls = (m.lessons || []).filter(function (l) { return !q || l.title.toLowerCase().indexOf(q) >= 0 || m.title.toLowerCase().indexOf(q) >= 0; });
      if (!ls.length) return;
      any = true;
      var open = q ? true : !S.collapsed[m.id];
      var done = (m.lessons || []).filter(function (l) { return S.done[l.id]; }).length;
      h += '<li><button type="button" class="tree-mod" data-toggle="' + esc(m.id) + '" aria-expanded="' + open + '" aria-controls="tm-' + esc(m.id) + '">' + icon('chev', 'sm chev') +
        '<span>' + (mi + 1) + '. ' + esc(m.title) + '</span><span class="cnt">' + done + '/' + (m.lessons || []).length + '</span></button>';
      h += '<ul class="tree-lessons" id="tm-' + esc(m.id) + '"' + (open ? '' : ' hidden') + '>';
      ls.forEach(function (l) {
        var e = lessonById[l.id], d = !!S.done[l.id];
        h += '<li><a href="#/lesson/' + esc(l.id) + '"' + (activeLesson === l.id ? ' aria-current="page"' : '') + (forRole(e) ? '' : ' class="dim"') + '>' +
          '<span class="state' + (d ? ' done' : '') + '" aria-hidden="true">' + (d ? icon('check') : '') + '</span><span>' + esc(l.title) + (d ? '<span class="sr"> (done)</span>' : '') + '</span></a></li>';
      });
      h += '</ul></li>';
    });
    if (!any) h += '<li class="side-empty">No lessons match.</li>';
    if (C.capstone && !q) h += '<li class="tree-lessons tree-extra"><a href="#/capstone">' + icon('flag', 'sm') + '<span>Capstone</span></a></li>';
    return h + '</ul>';
  }
  function tagsHtml(items) { return '<div class="tags">' + items.map(function (t) { return '<span class="tag">' + (t[0] ? icon(t[0], 'sm') : '') + esc(t[1]) + '</span>'; }).join('') + '</div>'; }

  // ---------- pages ----------
  function pageHome() {
    var v = visibleLessons(), nxt = nextLesson(), p = progress();
    var tags = [['layers', DEPTH_LABEL[C.depth] || C.depth], ['book', v.length + ' lessons'], ['clock', minutesLabel(totalMinutes(v))]];
    if (C.audience && C.audience.role) tags.push(['target', C.audience.role + (C.audience.level ? ' · ' + C.audience.level : '')]);
    var h = '<div class="page"><section class="surface hero"><div class="hero-grid"><div class="hero-main">';
    h += '<div class="eyebrow"><span class="badge info">' + esc(TYPE_LABEL[C.courseType] || 'Course') + '</span>' + ((C.publishedVersion || C.version) && (C.publishedVersion || C.version) !== '0.0.0' ? '<span class="badge neutral nodot">v' + esc(C.publishedVersion || C.version) + '</span>' : '') + (C.reviewedAt ? '<span>Reviewed ' + esc(C.reviewedAt) + '</span>' : '') + '</div>';
    h += '<h1>' + esc(C.title) + '</h1>' + (C.subtitle ? '<p class="lede">' + inl(C.subtitle) + '</p>' : '') + tagsHtml(tags);
    h += '<div class="row" style="margin-top:24px">' + (nxt ? '<a class="btn lg" href="#/lesson/' + esc(nxt.l.id) + '">' + (p.done ? 'Continue' : 'Start the course') + icon('arrowR', 'sm') + '</a>' : '<span class="badge success">All lessons complete</span>');
    if (hasExam) h += '<a class="btn lg outline" href="#/exam">' + icon('award', 'sm') + 'Final exam</a>';
    h += '</div></div><div class="hero-side"><div class="stat">' + p.pct + '%</div><div class="stat-l">' + p.done + ' of ' + p.total + ' lessons done' + (nxt ? '<br>Next: ' + esc(nxt.l.title) : '') + '</div><div class="big-bar"><i style="width:' + p.pct + '%"></i></div>' +
      (S.exam.best != null ? '<div class="stat-l" style="margin-top:12px">Best exam score: <strong>' + S.exam.best + '%</strong></div>' : '') + '</div></div></section>';
    if (roles.length) {
      h += '<section class="surface"><div class="row between"><div><h2 style="font-size:20px">Your role</h2><p class="stat-l" style="margin:4px 0 0">Lessons for other roles stay available but are dimmed in the menu.</p></div><div style="min-width:240px"><label for="role-home" class="sr">Your role</label><select class="select" id="role-home" data-role><option value="">All roles (every lesson)</option>' +
        roles.map(function (r) { return '<option' + (S.role === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></div></div></section>';
    }
    if (hasStart) {
      var pt = primerTopics();
      h += '<section class="surface"><div class="row between"><div><h2 style="font-size:20px">Before you start</h2><p class="stat-l" style="margin:4px 0 0">' +
        (pt.length ? 'New to ' + esc(pt.join(', ')) + '? Short 101 and refresher links, about ' + esc(minutesLabel(primerMinutes())) + ' in all. Optional.' : 'Project links to keep open while you work.') +
        '</p></div><a class="btn outline" href="#/start">' + icon('cap', 'sm') + (pt.length ? 'Brush up first' : 'Project links') + '</a></div></section>';
    }
    h += '<section class="surface"><h2 style="font-size:22px;margin-bottom:18px">What you will be able to do</h2><ul class="objectives">' +
      (C.objectives || []).map(function (o) { return '<li>' + icon('checkCircle') + '<span>' + inl(o.text) + '</span></li>'; }).join('') + '</ul></section>';
    h += '<h2 class="h-sec">Modules</h2><div class="cards">';
    C.modules.forEach(function (m, mi) {
      var ls = (m.lessons || []).map(function (l) { return lessonById[l.id]; }).filter(forRole);
      var pr = progress(ls);
      h += '<a class="card" href="#/module/' + esc(m.id) + '"><span class="num">Module ' + (mi + 1) + (m.weight ? ' · ' + esc(m.weight) + '% of exam' : '') + '</span><span class="t">' + esc(m.title) + '</span>' +
        (m.summary ? '<span class="m">' + inl(m.summary) + '</span>' : '') +
        '<span class="foot"><span>' + ls.length + ' lessons · ' + minutesLabel(totalMinutes(ls)) + '</span><span class="mini-bar"><i style="width:' + pr.pct + '%"></i></span><span>' + pr.done + '/' + pr.total + '</span></span></a>';
    });
    h += '</div>';
    if (C.capstone) h += '<section class="surface" style="margin-top:24px"><div class="row between"><div><h2 style="font-size:22px">Capstone</h2><p class="stat-l" style="margin:4px 0 0">' + esc(C.capstone.title) + '</p></div><a class="btn outline" href="#/capstone">' + icon('flag', 'sm') + 'Open the capstone</a></div></section>';
    return shell('', h + '</div>');
  }

  // ---------- onboarding: primers (101 or refresher links for the tech stack) and project links ----------
  var PRIMER_LEVEL = { '101': '101', refresher: 'Refresher' };
  var MATERIAL_LABEL = { kickoff: 'Kickoff', decks: 'Deck', 'kt-sessions': 'KT session', architecture: 'Architecture', repos: 'Repository', setup: 'Setup guide', wiki: 'Wiki', tracker: 'Board', team: 'Team and roles', glossary: 'Glossary', release: 'Runbook', standards: 'Standards', other: 'Link' };
  var primers = C.primers || [], OB = C.onboarding || null, obLinks = (OB && OB.links) || [];
  var hasStart = primers.length > 0 || obLinks.length > 0;
  function primerMinutes() { return primers.reduce(function (a, p) { return a + (Number(p.minutes) || 0); }, 0); }
  function coreMinutes() {
    var m = 0; lessons.forEach(function (e) { m += (Number(e.l.minutes) || 0) + (e.l.quiz || []).length; });
    return m + ((C.finalExam && C.finalExam.questions) || []).length;
  }
  function primerTopics() { var t = []; primers.forEach(function (p) { if (t.indexOf(p.topic) < 0) t.push(p.topic); }); return t; }
  function primerItem(p, showModules) {
    var s = sourceById[p.source] || {}, t = esc(s.title || p.topic);
    var mods = showModules ? (p.modules || []).map(function (id) { var x = moduleById[id]; return x ? '<a href="#/module/' + esc(id) + '">Module ' + (x.mi + 1) + '</a>' : ''; }).filter(Boolean) : [];
    var meta = [s.publisher, p.minutes ? minutesLabel(Number(p.minutes)) : ''].filter(Boolean).map(esc).join(' · ') + (mods.length ? ' · Used in ' + mods.join(', ') : '');
    return '<li><span class="reading-ic" aria-hidden="true">' + icon('cap', 'sm') + '</span><div style="flex:1"><div class="lt">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : t) + '</div>' +
      (meta ? '<div class="lm">' + meta + '</div>' : '') + (p.why ? '<p class="reading-why">' + inl(p.why) + '</p>' : '') + '</div>' +
      '<span class="badge ' + (p.level === '101' ? 'info' : 'neutral') + ' nodot">' + esc(PRIMER_LEVEL[p.level] || p.level) + '</span></li>';
  }
  function pageStart() {
    if (!hasStart) return pageMissing();
    var topics = primerTopics();
    var h = '<div class="page"><section class="surface"><h1>Before you start</h1>';
    h += '<p class="lede">The course itself takes about ' + esc(minutesLabel(coreMinutes())) + ', questions included.' + (topics.length ? ' It assumes the basics of ' + esc(topics.join(', ')) + '. If one is new to you, take its 101 first; if you have used it before, the refresher is enough. None of it is needed to start.' : '') + '</p>';
    if (topics.length) {
      h += tagsHtml([['cap', primers.length + ' links'], ['clock', 'About ' + minutesLabel(primerMinutes()) + ' in all, if you take every one']]);
      topics.forEach(function (t) {
        h += '<h2 class="reading-mod" style="font-size:18px">' + esc(t) + '</h2><ul class="list reading">' + primers.filter(function (p) { return p.topic === t; }).sort(function (a, b) { return a.level === '101' ? -1 : b.level === '101' ? 1 : 0; }).map(function (p) { return primerItem(p, true); }).join('') + '</ul>';
      });
    }
    h += '</section>';
    if (obLinks.length) {
      h += '<section class="surface"><h2 style="font-size:22px">Project links</h2><p class="lm" style="margin-top:4px">Keep these open while you work. They need your project access.</p><ul class="list reading">' +
        obLinks.map(function (l) {
          return '<li><span class="reading-ic" aria-hidden="true">' + icon(l.format === 'recording' ? 'play' : 'link', 'sm') + '</span><div style="flex:1"><div class="lt"><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.title || MATERIAL_LABEL[l.kind] || 'Link') + '</a></div><div class="lm">' + esc(MATERIAL_LABEL[l.kind] || 'Link') + (l.format === 'recording' ? ' · recording' : '') + '</div></div></li>';
        }).join('') + '</ul></section>';
    }
    return shell('start', h + '</div>');
  }

  // Further reading: 1-2 original works per module (paper, standard, white paper, book)
  function readingItems(m) {
    return (m.furtherReading || []).map(function (r) { var s = sourceById[r.source]; return s ? { s: s, why: r.why } : null; }).filter(Boolean);
  }
  function readingList(items) {
    return '<ul class="list reading">' + items.map(function (x) {
      var s = x.s, t = esc(s.title), meta = [s.authors, s.published ? String(s.published).slice(0, 4) : '', s.publisher].filter(Boolean).map(esc).join(' · ');
      return '<li><span class="reading-ic" aria-hidden="true">' + icon('book', 'sm') + '</span><div style="flex:1"><div class="lt">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : t) + '</div>' +
        (meta ? '<div class="lm">' + meta + '</div>' : '') + (x.why ? '<p class="reading-why">' + inl(x.why) + '</p>' : '') + '</div><span class="badge info nodot">Original work</span></li>';
    }).join('') + '</ul>';
  }

  function pageModule(id) {
    var x = moduleById[id]; if (!x) return pageMissing();
    var m = x.m, ls = (m.lessons || []).map(function (l) { return lessonById[l.id]; });
    var h = '<div class="page"><section class="surface"><div class="eyebrow"><span>Module ' + (x.mi + 1) + '</span>' + (m.weight ? '<span class="badge info">' + esc(m.weight) + '% of exam</span>' : '') + '</div><h1>' + esc(m.title) + '</h1>';
    if (m.summary) h += '<p class="lede">' + inl(m.summary) + '</p>';
    h += tagsHtml([['book', ls.length + ' lessons'], ['clock', minutesLabel(totalMinutes(ls))]]);
    var mp = primers.filter(function (p) { return (p.modules || []).indexOf(m.id) >= 0; });
    if (mp.length) {
      h += '<aside class="alert info" style="margin-top:20px">' + icon('cap') + '<div><div class="at">New to ' + esc(primerTopics().filter(function (t) { return mp.some(function (p) { return p.topic === t; }); }).join(' or ')) + '?</div><div class="content"><p>' +
        mp.map(function (p) { var s = sourceById[p.source] || {}; return (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title || p.topic) + '</a>' : esc(s.title || p.topic)) + ' (' + esc(PRIMER_LEVEL[p.level] || p.level) + (p.minutes ? ', ' + esc(minutesLabel(Number(p.minutes))) : '') + ')'; }).join(' · ') +
        ' · <a href="#/start">All primers</a></p></div></div></aside>';
    }
    h += '<ul class="list" style="margin-top:24px">';
    ls.forEach(function (e, i) {
      var d = !!S.done[e.l.id];
      h += '<li><span class="state' + (d ? ' done' : '') + '" aria-hidden="true" style="margin-top:4px">' + (d ? icon('check') : '') + '</span><div style="flex:1"><a class="lt" href="#/lesson/' + esc(e.l.id) + '">' + (i + 1) + '. ' + esc(e.l.title) + '</a><div class="lm">' + esc(e.l.minutes || '?') + ' min' + ((e.l.quiz || []).length ? ' · ' + e.l.quiz.length + ' questions' : '') + (forRole(e) ? '' : ' · for another role') + '</div></div>' + (d ? '<span class="badge success">Done</span>' : '') + '</li>';
    });
    h += '</ul>';
    if (ls[0]) h += '<div class="row" style="margin-top:20px"><a class="btn" href="#/lesson/' + esc(ls[0].l.id) + '">Start module' + icon('arrowR', 'sm') + '</a></div>';
    h += '</section>';
    if (m.exercise) {
      h += '<section class="surface"><h2 style="font-size:22px">Exercise: ' + esc(m.exercise.title) + '</h2><div class="content" style="margin-top:12px">' + md(m.exercise.md) + '</div>' +
        (m.exercise.solutionMd ? '<details><summary style="cursor:pointer;font-weight:600;color:var(--uui-primary-50)">Show a model answer</summary><div class="content" style="margin-top:12px">' + md(m.exercise.solutionMd) + '</div></details>' : '') + '</section>';
    }
    var rd = readingItems(m);
    if (rd.length) h += '<section class="surface"><h2 style="font-size:22px">Further reading</h2><p class="lm" style="margin-top:4px">The original work' + (rd.length > 1 ? 's' : '') + ' this module builds on, for learners who want to go to the source.</p>' + readingList(rd) + '</section>';
    return shell('module', h + '</div>');
  }

  function pageLesson(id) {
    var e = lessonById[id]; if (!e) return pageMissing();
    var l = e.l, m = e.m, quiz = l.quiz || [], sc = quizScore(l);
    citeCtx = { num: {}, order: [], extra: [] };
    (l.sources || []).forEach(function (sid) { citeCtx.num[sid] = citeCtx.order.push(sid); });
    var cites = (l.sources || []).map(function (s) { return sourceById[s]; }).filter(Boolean);
    var tab = ui.tab;
    if (tab === 'quiz' && !quiz.length) tab = 'lesson';
    var h = '<div class="page"><section class="surface"><div class="read">';
    h += '<div class="eyebrow"><a href="#/module/' + esc(m.id) + '">Module ' + (e.mi + 1) + ': ' + esc(m.title) + '</a><span>·</span><span>Lesson ' + (e.li + 1) + ' of ' + (m.lessons || []).length + '</span></div>';
    h += '<h1>' + esc(l.title) + '</h1>';
    var tagItems = [['clock', (l.minutes || '?') + ' min read']];
    if (l.roles && l.roles.length) tagItems.push(['target', 'For ' + l.roles.join(', ')]);
    h += '<div class="row" style="margin-top:14px">' + tagsHtml(tagItems).replace('class="tags"', 'class="tags" style="margin-top:0"') + (S.done[l.id] ? '<span class="badge success">Done</span>' : '') + '</div>';
    h += '<div class="tabs" role="tablist" aria-label="Lesson sections">';
    var tabs = [['lesson', 'Lesson', '']];
    if (quiz.length) tabs.push(['quiz', 'Check your understanding', sc.answered + '/' + sc.total]);
    var rd = readingItems(m);
    if (cites.length || rd.length) tabs.push(['sources', 'Sources', String(cites.length + rd.length)]);
    tabs.forEach(function (t) {
      var sel = tab === t[0];
      h += '<button type="button" class="tab" role="tab" id="tab-' + t[0] + '" aria-controls="lesson-panel" aria-selected="' + sel + '" tabindex="' + (sel ? '0' : '-1') + '" data-tab="' + t[0] + '">' + t[1] + (t[2] ? '<span class="counter">' + t[2] + '</span>' : '') + '</button>';
    });
    h += '</div><div role="tabpanel" id="lesson-panel" aria-labelledby="tab-' + tab + '">';
    if (tab === 'lesson') {
      h += (l.blocks || []).map(renderBlock).join('');
      if ((l.keyTakeaways || []).length) h += '<section class="takeaways"><h2>Key takeaways</h2><ul>' + l.keyTakeaways.map(function (t) { return '<li>' + icon('check', 'sm') + '<span>' + inl(t) + '</span></li>'; }).join('') + '</ul></section>';
      if (quiz.length) {
        h += '<div class="row" style="margin-top:28px"><button type="button" class="btn lg" data-tab="quiz">Check your understanding' + icon('arrowR', 'sm') + '</button><span class="stat-l" style="margin:0">' + quiz.length + ' questions · the lesson is marked done when you have answered them</span></div>';
      } else {
        h += '<div class="row" style="margin-top:28px">' + (S.done[l.id] ? '<span class="badge success">Lesson complete</span>' : '<button type="button" class="btn lg" data-complete="' + esc(l.id) + '">Mark lesson complete</button>') + '</div>';
      }
    } else if (tab === 'quiz') {
      if (sc.answered < sc.total) h += '<aside class="alert info">' + icon('info') + '<div class="content">Pick an answer and check it. You will see why each option is right or wrong.</div></aside>';
      h += quiz.map(function (q, i) { return renderQ(q, i + 1, 'lesson'); }).join('');
      if (sc.answered === sc.total) {
        h += '<aside class="alert ' + (sc.right === sc.total ? 'success' : 'info') + '">' + icon(sc.right === sc.total ? 'checkCircle' : 'info') + '<div style="flex:1"><div class="at">' + sc.right + ' of ' + sc.total + ' correct. Lesson marked done.</div>' +
          '<div class="row" style="margin-top:10px"><button type="button" class="btn ghost" data-reset="' + esc(l.id) + '">' + icon('refresh', 'sm') + 'Try again</button></div></div></aside>';
      }
    } else {
      h += '<ul class="list">' + cites.map(function (s, i) {
        var t = esc(s.title);
        return '<li><span class="cite-n" aria-hidden="true">' + (i + 1) + '</span><div style="flex:1"><div class="lt">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : t) + '</div><div class="lm">' + esc(s.publisher || '') + (s.publisher ? ' · ' : '') + esc(kindLabel(s.kind)) + '</div></div><span class="badge ' + (TRUST_BADGE[s.trust] || 'neutral') + '">' + esc(s.trust) + ' trust</span></li>';
      }).join('') + '</ul>';
      if (rd.length) h += '<h2 class="reading-h">Further reading for this module</h2>' + readingList(rd);
    }
    h += '</div>';
    var prev = lessons[e.index - 1], next = lessons[e.index + 1];
    h += '<nav class="pager" aria-label="Lesson navigation">' + (prev ? '<a href="#/lesson/' + esc(prev.l.id) + '"><small>' + icon('arrowL', 'sm') + ' Previous</small><span>' + esc(prev.l.title) + '</span></a>' : '') +
      (next ? '<a class="next" href="#/lesson/' + esc(next.l.id) + '"><small>Next ' + icon('arrowR', 'sm') + '</small><span>' + esc(next.l.title) + '</span></a>' :
        hasExam ? '<a class="next" href="#/exam"><small>Finish ' + icon('arrowR', 'sm') + '</small><span>Final exam</span></a>' : '<a class="next" href="#/"><small>Finish</small><span>Back to the course</span></a>') + '</nav>';
    citeCtx = null;
    return shell('lesson', h + '</div></section></div>', l.id);
  }

  function pageGlossary() {
    var g = (C.glossary || []).slice().sort(function (a, b) { return a.term.localeCompare(b.term); });
    var h = '<div class="page"><section class="surface"><div class="row between"><div><h1>Glossary</h1><p class="lede">' + g.length + ' terms used in this course</p></div>';
    if (C.flashcards && g.length) h += '<button type="button" class="btn ' + (ui.flashMode ? 'ghost' : 'outline') + '" data-flashmode>' + (ui.flashMode ? 'Show the list' : 'Practise with flashcards') + '</button>';
    h += '</div><div style="margin-top:20px">';
    if (ui.flashMode && g.length) {
      var i = ((ui.flashIndex % g.length) + g.length) % g.length, item = g[i];
      h += '<button type="button" class="flashcard' + (ui.flashBack ? ' back' : '') + '" data-flip aria-label="Flashcard ' + (i + 1) + ' of ' + g.length + '. Activate to flip.">' + (ui.flashBack ? inl(item.definition) : esc(item.term)) + '</button>' +
        '<div class="row between" style="margin-top:14px"><button type="button" class="btn ghost" data-fnav="-1">' + icon('arrowL', 'sm') + 'Previous</button><span class="stat-l" style="margin:0">' + (i + 1) + ' / ' + g.length + ' · select the card to flip</span><button type="button" class="btn ghost" data-fnav="1">Next' + icon('arrowR', 'sm') + '</button></div>';
    } else {
      h += '<div class="inputbox" style="max-width:420px">' + icon('search', 'sm') + '<input class="input" type="search" data-gloss value="' + esc(ui.glossQuery) + '" placeholder="Filter terms" aria-label="Filter terms"></div>';
      h += '<dl class="gloss" id="gloss-list" style="margin-top:12px">' + glossList(g) + '</dl>';
    }
    return shell('glossary', h + '</div></section></div>');
  }
  function glossList(g) {
    var q = ui.glossQuery.toLowerCase();
    var list = g.filter(function (x) { return !q || (x.term + ' ' + x.definition).toLowerCase().indexOf(q) >= 0; });
    return list.length ? list.map(function (x) { return '<dt>' + esc(x.term) + '</dt><dd>' + inl(x.definition) + '</dd>'; }).join('') : '<p class="stat-l">No terms match.</p>';
  }

  function pageCheat() {
    if (!C.cheatSheet) return pageMissing();
    return shell('cheatsheet', '<div class="page"><section class="surface"><div class="row between"><h1>Cheat sheet</h1><button type="button" class="btn ghost no-print" data-print>' + icon('print', 'sm') + 'Print</button></div><div class="content read" style="margin-top:16px">' + md(C.cheatSheet.md) + '</div></section></div>');
  }

  function pageExam() {
    if (!hasExam) return pageMissing();
    var fx = C.finalExam, qs = fx.questions, pass = fx.passMark || 70;
    var h = '<div class="page"><section class="surface"><div class="read"><h1>Final exam</h1>' + tagsHtml([['book', qs.length + ' questions'], ['award', 'Pass mark ' + pass + '%']].concat(S.exam.best != null ? [['target', 'Best score ' + S.exam.best + '%']] : []));
    h += '<div style="margin-top:24px">';
    if (S.exam.submitted) {
      var sc = S.exam.score, passed = sc >= pass;
      h += '<aside class="alert ' + (passed ? 'success' : 'warning') + '" role="status">' + icon(passed ? 'checkCircle' : 'warn') + '<div class="result" style="flex:1"><div class="score">' + sc + '%</div><div style="flex:1"><div class="at">' + (passed ? 'Passed. Well done.' : 'Not passed yet') + '</div><div>' + (passed ? 'Review any questions you missed below.' : 'Read the explanations below, revisit those lessons, then try again.') + '</div></div><button type="button" class="btn ghost" data-retake>' + icon('refresh', 'sm') + 'Retake</button></div></aside>';
    } else {
      h += '<aside class="alert info">' + icon('info') + '<div class="content">Answer every question, then submit. Explanations appear after you submit.</div></aside>';
    }
    h += qs.map(function (q, i) { return renderQ(q, i + 1, 'exam'); }).join('');
    if (!S.exam.submitted) h += '<div class="qfoot"><button type="button" class="btn lg accent" data-submit>Submit answers</button>' + (ui.examError ? '<p class="err" role="alert">' + esc(ui.examError) + '</p>' : '') + '</div>';
    return shell('exam', h + '</div></div></section></div>');
  }

  function pageSources() {
    var list = (C.sources || []).filter(function (s) { return s.role !== 'further-reading' && s.role !== 'primer'; });
    var h = '<div class="page"><section class="surface"><h1>Sources</h1><p class="lede">Everything in this course comes from these sources. Trust shows how much weight each one carries.</p>';
    h += '<div class="table-wrap" style="margin-top:24px"><table class="dt"><thead><tr><th scope="col">Source</th><th scope="col">Publisher</th><th scope="col">Type</th><th scope="col">Trust</th></tr></thead><tbody>';
    h += list.map(function (s) {
      var t = esc(s.title);
      return '<tr><td>' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : t) + (s.version ? '<div class="lm">Version ' + esc(s.version) + '</div>' : '') + '</td><td>' + esc(s.publisher || '—') + '</td><td>' + esc(kindLabel(s.kind)) + '</td><td><span class="badge ' + (TRUST_BADGE[s.trust] || 'neutral') + '">' + esc(s.trust) + '</span></td></tr>';
    }).join('');
    h += '</tbody></table></div></section>';
    var mods = (C.modules || []).map(function (m, i) { return { m: m, i: i, rd: readingItems(m) }; }).filter(function (x) { return x.rd.length; });
    if (mods.length) {
      h += '<section class="surface"><h2 style="font-size:22px">Further reading</h2><p class="lm" style="margin-top:4px">Original papers, standards and books behind each module.</p>';
      mods.forEach(function (x) { h += '<h3 class="reading-mod"><a href="#/module/' + esc(x.m.id) + '">Module ' + (x.i + 1) + ': ' + esc(x.m.title) + '</a></h3>' + readingList(x.rd); });
      h += '</section>';
    }
    if (primers.length) h += '<section class="surface"><h2 style="font-size:22px">Primers</h2><p class="lm" style="margin-top:4px">101 and refresher material for the tech stack. <a href="#/start">Before you start</a> has them by topic.</p><ul class="list reading">' + primers.map(function (p) { return primerItem(p, true); }).join('') + '</ul></section>';
    return shell('sources', h + '</div>');
  }

  function pageNew() {
    var log = (C.changelog || []).slice().reverse();
    var h = '<div class="page"><section class="surface"><h1>What\'s new</h1><p class="lede">How this course has changed between versions.</p><ol class="timeline" style="margin-top:28px">';
    log.forEach(function (c, i) {
      h += '<li><div class="row"><span class="badge ' + (i === 0 ? 'fill nodot' : 'neutral nodot') + '">v' + esc(c.version) + '</span><span class="stat-l" style="margin:0">' + esc(c.date) + '</span></div><p style="margin:8px 0 6px;font-size:17px">' + inl(c.summary || '') + '</p>';
      if ((c.changes || []).length) h += '<ul class="list">' + c.changes.map(function (x) {
        var target = lessonById[x.target] ? '<a href="#/lesson/' + esc(x.target) + '">' + esc(lessonById[x.target].l.title) + '</a>' : esc(x.title || x.target);
        var kind = { update: 'info', add: 'success', retire: 'critical', merge: 'warning' }[x.action] || 'neutral';
        return '<li><span class="badge ' + kind + '">' + esc(x.action) + '</span><div style="flex:1"><div class="lt">' + target + '</div>' + (x.why ? '<div class="lm">' + inl(x.why) + '</div>' : '') + '</div></li>';
      }).join('') + '</ul>';
      h += '</li>';
    });
    return shell('whats-new', h + '</ol></section></div>');
  }

  function pageCapstone() {
    if (!C.capstone) return pageMissing();
    return shell('capstone', '<div class="page"><section class="surface"><div class="read"><div class="eyebrow"><span class="badge info">Capstone</span></div><h1>' + esc(C.capstone.title) + '</h1><div class="content" style="margin-top:18px">' + md(C.capstone.md) + '</div></div></section></div>');
  }

  function pageMissing() { return shell('missing', '<div class="page"><section class="surface"><h1>Page not found</h1><p class="lede"><a href="#/">Back to the course</a></p></section></div>'); }

  // ---------- router ----------
  var lastRoute = null;
  function render() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var page = parts[0] || '', arg = decodeURIComponent(parts[1] || '');
    var routeKey = page + '/' + arg;
    if (routeKey !== lastRoute) ui.tab = 'lesson';
    currentLesson = page === 'lesson' ? arg : null;
    var html;
    switch (page) {
      case '': html = pageHome(); break;
      case 'module': html = pageModule(arg); break;
      case 'lesson': html = pageLesson(arg); break;
      case 'glossary': html = pageGlossary(); break;
      case 'cheatsheet': html = pageCheat(); break;
      case 'exam': html = pageExam(); break;
      case 'sources': html = pageSources(); break;
      case 'start': html = pageStart(); break;
      case 'whats-new': html = pageNew(); break;
      case 'capstone': html = pageCapstone(); break;
      default: html = pageMissing();
    }
    var keepScroll = routeKey === lastRoute ? window.scrollY : 0;
    app.innerHTML = html;
    var cur = document.querySelector('.tree a[aria-current="page"]');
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
  function setTab(t, focus) {
    ui.tab = t; render();
    var tabsEl = document.querySelector('.tabs');
    if (tabsEl) { var r = tabsEl.getBoundingClientRect(); if (r.top < 0 || r.top > window.innerHeight) tabsEl.scrollIntoView({ block: 'start' }); }
    if (focus) { var b = document.getElementById('tab-' + t); if (b) b.focus(); }
  }

  // ---------- events ----------
  app.addEventListener('click', function (ev) {
    var link = ev.target.closest('.tree a');
    if (link) { var sideEl = document.getElementById('side'); if (sideEl) sideEl.classList.remove('open'); return; }
    var t = ev.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-tab')) { setTab(t.getAttribute('data-tab'), t.classList.contains('tab')); }
    else if (t.hasAttribute('data-check')) {
      var qid = t.getAttribute('data-check');
      var picked = app.querySelector('input[data-mode="lesson"][data-q="' + (window.CSS && CSS.escape ? CSS.escape(qid) : qid) + '"]:checked');
      if (!picked) { var err = document.getElementById('err-' + qid); if (err) err.hidden = false; return; }
      S.answers[qid] = picked.value;
      var lid = quizOwner[qid];
      if (lid && (lessonById[lid].l.quiz || []).every(function (q) { return S.answers[q.id]; })) S.done[lid] = true;
      save(); render();
      var card = document.getElementById('q-' + qid); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest' });
    } else if (t.hasAttribute('data-complete')) {
      S.done[t.getAttribute('data-complete')] = true; save(); render();
    } else if (t.hasAttribute('data-reset')) {
      (lessonById[t.getAttribute('data-reset')].l.quiz || []).forEach(function (q) { delete S.answers[q.id]; }); save(); render();
      var tabsEl = document.querySelector('.tabs'); if (tabsEl) tabsEl.scrollIntoView();
    } else if (t.hasAttribute('data-submit')) {
      var qs = C.finalExam.questions, missing = qs.filter(function (q) { return !S.exam.answers[q.id]; }).length;
      if (missing) { ui.examError = 'Answer every question first: ' + missing + ' still blank.'; render(); return; }
      ui.examError = '';
      var right = qs.filter(function (q) { return q.options.some(function (o) { return o.id === S.exam.answers[q.id] && o.correct; }); }).length;
      S.exam.score = Math.round((100 * right) / qs.length); S.exam.submitted = true;
      S.exam.best = Math.max(S.exam.best || 0, S.exam.score); save(); render(); window.scrollTo(0, 0);
    } else if (t.hasAttribute('data-retake')) {
      S.exam = { answers: {}, submitted: false, best: S.exam.best }; save(); render(); window.scrollTo(0, 0);
    } else if (t.hasAttribute('data-toggle')) {
      var mid = t.getAttribute('data-toggle');
      S.collapsed[mid] = t.getAttribute('aria-expanded') === 'true'; save();
      document.getElementById('tree').innerHTML = treeHtml();
      var again = document.querySelector('[data-toggle="' + mid + '"]'); if (again) again.focus();
    } else if (t.hasAttribute('data-flashmode')) { ui.flashMode = !ui.flashMode; ui.flashBack = false; render(); }
    else if (t.hasAttribute('data-flip')) { ui.flashBack = !ui.flashBack; render(); var fc = app.querySelector('[data-flip]'); if (fc) fc.focus(); }
    else if (t.hasAttribute('data-fnav')) { ui.flashIndex += Number(t.getAttribute('data-fnav')); ui.flashBack = false; render(); }
    else if (t.hasAttribute('data-print')) { window.print(); }
    else if (t.hasAttribute('data-menu')) {
      var side = document.getElementById('side'), open = side.classList.toggle('open'); t.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  });
  app.addEventListener('keydown', function (ev) {
    var t = ev.target;
    if (!t.classList || !t.classList.contains('tab')) return;
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' && ev.key !== 'Home' && ev.key !== 'End') return;
    var all = Array.prototype.slice.call(document.querySelectorAll('.tab')), i = all.indexOf(t);
    var j = ev.key === 'Home' ? 0 : ev.key === 'End' ? all.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
    ev.preventDefault(); setTab(all[j].getAttribute('data-tab'), true);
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
      document.getElementById('gloss-list').innerHTML = glossList((C.glossary || []).slice().sort(function (a, b) { return a.term.localeCompare(b.term); }));
    } else if (t.matches('input[data-side-search]')) {
      ui.sideQuery = t.value;
      document.getElementById('tree').innerHTML = treeHtml();
    }
  });
  window.addEventListener('hashchange', render);
  render();
})();
