/* Course Factory course site. Reads window.COURSE (course-data.js).
   One clean design with light and dark themes. No build step and no dependencies; Mermaid loads from a CDN
   only when a lesson has a diagram (a single-file bundle can carry its own copy).
   Progress, answers, the learner's name and the theme choice stay in this browser (localStorage). */
(function () {
  'use strict';
  var C = window.COURSE;
  var app = document.getElementById('app');
  if (!C || !C.modules) { app.textContent = 'Course data is missing (course-data.js).'; return; }

  // ---------- theme: the brief sets the default; the learner's toggle wins ----------
  var THEME_KEY = 'course-factory:theme';
  function themeDefault() { var t = String((C.style && C.style.theme) || 'auto'); return /light$/.test(t) ? 'light' : /dark$/.test(t) ? 'dark' : 'auto'; }
  function themeChoice() { try { return localStorage.getItem(THEME_KEY) || themeDefault(); } catch (e) { return themeDefault(); } }
  function systemDark() { return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
  function isDark() { var t = themeChoice(); return t === 'dark' || (t === 'auto' && systemDark()); }
  // Design preferences from the brief (accent, font, text size, motion, site name); cf build checks them first
  var D = C.design || {};
  var root = document.documentElement;
  if (D.font && D.font !== 'sans') root.setAttribute('data-font', D.font);
  if (D.textSize === 'large') root.setAttribute('data-text', 'large');
  if (D.motion === 'reduced') root.setAttribute('data-motion', 'reduced');
  if (D.font === 'serif' && !document.getElementById('cf-serif')) {
    var sl = document.createElement('link'); sl.id = 'cf-serif'; sl.rel = 'stylesheet';
    sl.href = 'https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap';
    document.head.appendChild(sl);
  }
  function applyTheme() {
    var mode = isDark() ? 'dark' : 'light';
    root.setAttribute('data-theme', mode);
    var tk = D.tokens && D.tokens[mode];
    if (tk) for (var k in tk) if (Object.prototype.hasOwnProperty.call(tk, k)) root.style.setProperty(k, tk[k]);
  }
  applyTheme();
  function accentVar(name, fallback) { var v = getComputedStyle(root).getPropertyValue(name); return (v && v.trim()) || fallback; }
  function reduceMotion() { return D.motion === 'reduced' || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  // ---------- state ----------
  var KEY = 'course-factory:' + C.id;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage off */ } }
  var S = load();
  S.done = S.done || {}; S.answers = S.answers || {}; S.exam = S.exam || { answers: {}, submitted: false };
  S.role = S.role || ''; S.name = S.name || '';
  S.first = S.first || {}; // the first answer to each lesson question, kept for feedback even after "Try again"
  S.fb = S.fb || { lessons: {} }; S.fb.lessons = S.fb.lessons || {};
  S.contrib = S.contrib || {}; S.contrib.items = S.contrib.items || []; S.contrib.draft = S.contrib.draft || {}; // suggestions for the course owner
  var ui = { sideQuery: '', glossQuery: '', flashIndex: 0, flashBack: false, flashMode: false, examError: '', menuOpen: false, editName: false, celebrateNow: false };

  // ---------- indexes ----------
  var lessons = [], lessonById = {}, moduleById = {}, quizOwner = {}, objectiveById = {};
  C.modules.forEach(function (m, mi) {
    moduleById[m.id] = { m: m, mi: mi };
    (m.lessons || []).forEach(function (l, li) {
      var e = { l: l, m: m, mi: mi, li: li, index: lessons.length };
      lessons.push(e); lessonById[l.id] = e;
      (l.quiz || []).forEach(function (q) { quizOwner[q.id] = l.id; });
    });
  });
  (C.objectives || []).forEach(function (o) { objectiveById[o.id] = o; });
  // Readers whose suggestions are in the course, from the change history (names only where they asked for credit)
  var readers = [], readerNames = [], readersOf = {};
  (C.changelog || []).forEach(function (v) {
    (v.changes || []).forEach(function (x) {
      (x.contributors || []).forEach(function (p) {
        readers.push(p);
        if (p.name && readerNames.indexOf(p.name) < 0) readerNames.push(p.name);
        (readersOf[x.target] = readersOf[x.target] || []).push(p);
      });
    });
  });
  var sourceById = {};
  (C.sources || []).forEach(function (s) { sourceById[s.id] = s; });
  var roles = [];
  lessons.forEach(function (e) { (e.l.roles || []).forEach(function (r) { if (roles.indexOf(r) < 0) roles.push(r); }); });
  roles.sort();
  var hasExam = !!(C.finalExam && (C.finalExam.questions || []).length);
  var hasCert = C.certificate === true; // set at build time: Standard and Deep dive courses
  var version = C.publishedVersion || C.version;
  if (version === '0.0.0') version = '';

  var TYPE_LABEL = { certification: 'Certification prep', project: 'Project onboarding', general: 'Course' };
  var DEPTH_LABEL = { demo: 'Demo', quick: 'Quick primer', standard: 'Standard', deep: 'Deep dive' };
  var TRUST_CHIP = { high: 'green', medium: 'blue', low: 'amber' };

  // ---------- icons (outline, inline SVG) ----------
  var P = {
    cap: '<path d="M22 9 12 5 2 9l10 4 10-4Z"/><path d="M6 11v5c2 2 10 2 12 0v-5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    warn: '<path d="M12 4 2.5 20h19L12 4Z"/><path d="M12 10v4M12 17h.01"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M8 7h7"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
    print: '<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="1"/><path d="M7 14h10v7H7z"/>',
    flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m9 14-1 7 4-2 4 2-1-7"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>',
    contrast: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13 7 4 4"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'
  };
  function icon(name, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || '') + '</svg>'; }
  var MARK = '<span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 8h12M6 12h9M6 16h6"/></svg></span>';
  var CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  // plain text from inline markdown, for tooltips
  function plain(s) { return String(s || '').replace(/\s*\[\^[^\]]+\]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim(); }
  // citation markers [^SOURCE-ID] -> numbered buttons that jump to the lesson's Sources section
  var citeCtx = null;
  function citeHtml(ids) {
    if (!citeCtx) return '';
    return '<sup class="cite">' + ids.map(function (id) {
      var n = citeCtx.num[id];
      if (!n) n = citeCtx.num[id] = citeCtx.order.push(id);
      var src = sourceById[id], title = src ? src.title : id;
      return '<button type="button" data-goto="sources" title="' + esc(title) + '" aria-label="Source ' + n + ': ' + esc(title) + '">' + n + '</button>';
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
  function allDone() { var p = progress(); return p.total > 0 && p.done === p.total; }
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
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function niceDate(iso) {
    var d = new Date(String(iso || '') + 'T12:00:00');
    if (isNaN(d)) return esc(iso || '');
    try { return d.toLocaleDateString(document.documentElement.lang || undefined, { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; }
  }
  function metaLine(parts) { return '<div class="meta">' + parts.filter(Boolean).join('<span class="sep" aria-hidden="true">·</span>') + '</div>'; }
  // Marks a lesson done; the first time every lesson is done, the course celebrates
  function markDone(id) {
    var was = allDone();
    S.done[id] = true;
    if (!was && allDone()) { S.completedAt = S.completedAt || today(); ui.celebrateNow = true; }
    save();
  }

  // ---------- content blocks ----------
  var CALLOUT = { tip: 'Tip', note: 'Note', warning: 'Watch out' };
  function renderBlock(b) {
    var cap = b.caption ? '<figcaption>' + inl(b.caption) + '</figcaption>' : '';
    switch (b.type) {
      case 'text': return '<div class="prose">' + md(b.md) + '</div>';
      case 'callout': {
        var tone = CALLOUT[b.tone] ? b.tone : 'note';
        return '<aside class="box ' + tone + '"><div class="eyebrow">' + CALLOUT[tone] + '</div>' + (b.title ? '<p class="box-t">' + esc(b.title) + '</p>' : '') + '<div class="prose">' + md(b.md) + '</div></aside>';
      }
      case 'example':
        return '<section class="box example"><div class="eyebrow">Example</div>' + (b.title && !/^(worked )?example$/i.test(b.title) ? '<p class="box-t">' + esc(b.title) + '</p>' : '') + '<div class="prose">' + md(b.md) + '</div></section>';
      case 'generic':
        return '<aside class="box generic"><div class="eyebrow">' + esc(b.kind || 'Industry practice') + ', not ' + esc((C.genericNotes || {}).notSpecificTo || 'company') + '-specific</div><p><b>' + esc(b.about) + '.</b> ' + inl(b.ask) + '</p></aside>';
      case 'code':
        return '<figure><pre><code>' + esc(b.code) + '</code></pre>' + cap + '</figure>';
      case 'diagram':
        return '<figure><div class="figure-card"><div class="diagram mermaid-src" data-src="' + esc(b.mermaid) + '"><pre>' + esc(b.mermaid) + '</pre></div></div>' + cap + '</figure>';
      default: return '';
    }
  }
  // A lesson's text is split into sections at its headings, so the sidebar can list them
  function lessonParts(l) {
    var parts = [{ heading: null, blocks: [] }];
    var notes = []; // a generic-content note belongs to the text after it, so it goes under that text's heading
    (l.blocks || []).forEach(function (b) {
      if (b.type === 'generic') { notes.push(b); return; }
      if (notes.length && !(b.type === 'text' && /^\s*#{1,3}\s/.test(b.md || ''))) { parts[parts.length - 1].blocks.push.apply(parts[parts.length - 1].blocks, notes); notes = []; }
      if (b.type !== 'text') { parts[parts.length - 1].blocks.push(b); return; }
      var buf = [], fence = false;
      var flush = function () { if (buf.join('').trim()) parts[parts.length - 1].blocks.push({ type: 'text', md: buf.join('\n') }); buf = []; };
      String(b.md || '').replace(/\r\n?/g, '\n').split('\n').forEach(function (line) {
        if (/^```/.test(line)) fence = !fence;
        var m = !fence && /^#{1,3}\s+(.*)$/.exec(line);
        if (m) { flush(); parts.push({ heading: m[1].trim(), blocks: notes }); notes = []; } else buf.push(line);
      });
      flush();
    });
    parts[parts.length - 1].blocks.push.apply(parts[parts.length - 1].blocks, notes);
    return parts;
  }

  var mermaidLoad = null;
  function loadMermaid() {
    if (mermaidLoad) return mermaidLoad;
    mermaidLoad = new Promise(function (resolve, reject) {
      if (window.mermaid) { resolve(window.mermaid); return; } // a single-file bundle carries its own copy
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
      s.onload = function () { resolve(window.mermaid); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return mermaidLoad;
  }
  function renderDiagrams() {
    var els = Array.prototype.slice.call(document.querySelectorAll('.mermaid-src'));
    if (!els.length) return;
    // Wait for the web fonts first: Mermaid sizes each box from the text, and a font that arrives later would overflow it
    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready.catch(function () {}) : Promise.resolve();
    Promise.all([loadMermaid(), fontsReady]).then(function (res) {
      var mm = res[0], dark = isDark();
      mm.initialize({
        // SVG text labels, not HTML ones: a host page's own CSS cannot then clip the text in a box
        startOnLoad: false, securityLevel: 'strict', theme: 'base', htmlLabels: false, flowchart: { htmlLabels: false },
        themeVariables: dark
          ? { fontFamily: 'Inter, system-ui, sans-serif', primaryColor: accentVar('--accent-soft', '#1b2747'), primaryBorderColor: accentVar('--accent', '#5b8cff'), primaryTextColor: '#f3f3f5', lineColor: '#a2a2ad', textColor: '#f3f3f5', tertiaryColor: '#18181c', background: 'transparent' }
          : { fontFamily: 'Inter, system-ui, sans-serif', primaryColor: D.tokens ? accentVar('--accent-soft', '#f0f5ff') : '#f0f5ff', primaryBorderColor: accentVar('--accent', '#2f63f0'), primaryTextColor: '#17171b', lineColor: '#6e6e78', textColor: '#17171b', tertiaryColor: '#ffffff', background: 'transparent' }
      });
      els.forEach(function (el, k) {
        mm.render('mmd-' + Date.now() + '-' + k, el.getAttribute('data-src')).then(function (r) {
          el.innerHTML = r.svg; el.classList.remove('mermaid-src');
          // Keep text readable: a wide diagram shrinks to at most 80% of its natural size, then scrolls sideways in its card
          var svg = el.querySelector('svg'), vb = svg && svg.viewBox && svg.viewBox.baseVal, box = el.clientWidth;
          if (vb && vb.width && box) {
            svg.removeAttribute('width'); svg.style.maxWidth = 'none'; svg.style.height = 'auto';
            svg.style.width = Math.round(vb.width * 0.8 > box ? vb.width * 0.8 : Math.min(vb.width, box)) + 'px';
          }
        }).catch(function () { /* keep the source visible */ });
      });
    }).catch(function () { /* offline: the source stays visible */ });
  }

  // ---------- glossary terms: the first use of each term in a lesson gets a highlight and a tip ----------
  function markTerms(root) {
    var g = (C.glossary || []).filter(function (x) { return x.term && x.term.length > 1 && x.definition; })
      .sort(function (a, b) { return b.term.length - a.term.length; });
    if (!root || !g.length || !document.createTreeWalker) return;
    var tips = [], k = 0;
    g.forEach(function (item) {
      var re = new RegExp('(^|[^\\w-])(' + escRe(item.term) + ')(?=$|[^\\w-])', 'i');
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) { return n.parentElement && n.parentElement.closest('a,code,pre,sup,button,.term,h1,h2,h3,h4,.qcard,.eyebrow,figcaption,.figure-card,th,#sec-sources,.meta') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
      });
      var node;
      while ((node = walker.nextNode())) {
        var m = re.exec(node.nodeValue);
        if (!m) continue;
        var mid = node.splitText(m.index + m[1].length);
        mid.splitText(m[2].length);
        var span = document.createElement('span'), tid = 'gt-' + (k++), def = plain(item.definition);
        span.className = 'term'; span.tabIndex = 0; span.setAttribute('data-tip', def); span.setAttribute('aria-describedby', tid);
        mid.parentNode.replaceChild(span, mid); span.appendChild(mid);
        tips.push('<span id="' + tid + '">' + esc(item.term) + ': ' + esc(def) + '</span>');
        break;
      }
    });
    if (tips.length) { var box = document.createElement('div'); box.className = 'sr'; box.innerHTML = tips.join(''); root.appendChild(box); }
  }

  // ---------- questions ----------
  function renderQ(q, n, total, mode) {
    var opts = shuffled(q.options || [], q.id);
    var ans = mode === 'lesson' ? S.answers[q.id] : S.exam.answers[q.id];
    var revealed = mode === 'lesson' ? !!ans : !!S.exam.submitted;
    var h = '<div class="qcard" id="q-' + esc(q.id) + '"><fieldset><legend class="sr">Question ' + n + ' of ' + total + '</legend><div class="qlabel" aria-hidden="true">Question ' + n + ' of ' + total + '</div><p class="qstem">' + inl(q.stem) + '</p>';
    opts.forEach(function (o) {
      var id = 'o-' + q.id + '-' + o.id, cls = 'opt';
      if (revealed) { cls += ' locked'; if (o.correct) cls += ' correct'; else if (ans === o.id) cls += ' wrong'; }
      var why = revealed && (o.correct || ans === o.id) && o.why ? '<span class="why"><span class="tag">' + (o.correct ? 'Right' : 'Not this one') + '</span>' + inl(o.why) + '</span>' : '';
      h += '<label class="' + cls + '" for="' + esc(id) + '"><input type="radio" name="' + esc(mode + '-' + q.id) + '" id="' + esc(id) + '" value="' + esc(o.id) + '" data-q="' + esc(q.id) + '" data-mode="' + mode + '"' +
        (ans === o.id ? ' checked' : '') + (revealed ? ' disabled' : '') + '><span class="radio" aria-hidden="true"></span><span>' + inl(o.text) + '</span>' + why + '</label>';
    });
    h += '</fieldset>';
    if (mode === 'lesson') {
      if (revealed) {
        var ok = (q.options || []).some(function (o) { return o.id === ans && o.correct; });
        h += '<div class="qfoot" role="status">' + (ok ? '<span class="chip green">' + icon('check', 'sm') + 'Correct</span>' : '<span class="chip red">Not quite: the right answer is marked in green</span>') + '</div>';
      } else {
        h += '<div class="qfoot"><button type="button" class="btn" data-check="' + esc(q.id) + '">Check answer</button><p class="err" id="err-' + esc(q.id) + '" hidden>Choose an answer first.</p></div>';
      }
    }
    return h + '</div>';
  }

  // ---------- shell ----------
  function pages() {
    var nav = [['', 'Course overview']];
    if (hasStart) nav.push(['start', 'Before you start']);
    if ((C.glossary || []).length) nav.push(['glossary', 'Glossary']);
    if (C.cheatSheet && C.cheatSheet.md) nav.push(['cheatsheet', 'Cheat sheet']);
    if (hasExam) nav.push(['exam', 'Final exam']);
    if (C.capstone) nav.push(['capstone', 'Capstone']);
    if (hasCert) nav.push(['certificate', 'Certificate']);
    nav.push(['sources', 'Sources']);
    if ((C.changelog || []).length) nav.push(['whats-new', "What's new"]);
    nav.push(['feedback', 'Give feedback']);
    return nav;
  }
  function shell(active, main, side, sideTitle) {
    var p = progress();
    var h = '<div class="readbar" aria-hidden="true"><i id="readbar"></i></div>';
    h += '<header class="top"><div class="top-in">' +
      (D.siteName
        ? '<a class="brand" href="#/" aria-label="' + esc(D.siteName) + ': course overview">' + MARK + '<span>' + esc(D.siteName) + '</span></a>'
        : '<a class="brand" href="#/" aria-label="Course Factory: course overview">' + MARK + '<span>Course <em>Factory</em></span></a>') +
      '<span class="crumb" title="' + esc(C.title) + '">' + esc(C.title) + '</span>' +
      '<div class="top-r">' +
      '<a class="pill course" href="#/"' + (active === '' ? ' aria-current="page"' : '') + '>Course</a>' +
      '<div class="menu-wrap"><button type="button" class="pill" data-menu aria-expanded="' + ui.menuOpen + '" aria-controls="menu">' + icon('menu', 'sm') + 'Menu</button>' +
      '<nav class="menu" id="menu" aria-label="Course pages"' + (ui.menuOpen ? '' : ' hidden') + '>' +
      pages().map(function (n) { return '<a href="#/' + n[0] + '"' + (active === n[0] ? ' aria-current="page"' : '') + '>' + esc(n[1]) + (n[0] === 'certificate' && allDone() ? ' <span class="chip green" style="margin-left:auto">Ready</span>' : '') + '</a>'; }).join('') +
      '<div class="menu-prog">' + p.done + ' of ' + p.total + ' lessons done<div class="bar"><i style="width:' + p.pct + '%"></i></div></div></nav></div>' +
      '<button type="button" class="round" data-theme-toggle aria-label="' + (isDark() ? 'Switch to the light theme' : 'Switch to the dark theme') + '" title="' + (isDark() ? 'Light theme' : 'Dark theme') + '">' + icon('contrast') + '</button>' +
      '</div></div></header>';
    if (C.draft === 'sample') h += '<div class="draftbar" role="status">' + icon('warn', 'sm') + 'Sample for review: only the first part of the course is built. Approve it, or say what to change, before the rest is written</div>';
    else if (C.draft) h += '<div class="draftbar" role="status">' + icon('warn', 'sm') + 'Draft for review — not yet published</div>';
    var wide = !window.innerWidth || window.innerWidth > 980;
    h += '<div class="wrap"><details class="side"' + (wide ? ' open' : '') + '><summary>' + esc(sideTitle || 'Course outline') + icon('chev', 'sm') + '</summary><nav aria-label="' + esc(sideTitle || 'Course outline') + '">' + (side || outlineSide()) + '</nav></details>' +
      '<main id="main" tabindex="-1">' + main + '</main></div>';
    h += '<footer class="foot"><div class="foot-in"><span>Made with Course Factory</span>' + (version ? '<span>Version ' + esc(version) + '</span>' : '') + (C.reviewedAt ? '<span>Reviewed ' + esc(C.reviewedAt) + '</span>' : '') + '<span>Your progress is saved in this browser</span></div></footer>';
    return h;
  }
  var currentLesson = null;
  function outlineSide() {
    var p = progress();
    var h = '<div class="side-block"><div class="side-label">Course outline</div><div class="side-prog">' + p.done + ' of ' + p.total + ' lessons done<div class="bar"><i style="width:' + p.pct + '%"></i></div></div>';
    if (roles.length) {
      h += '<label for="role-side" class="sr">Your role</label><select id="role-side" data-role><option value="">All roles (every lesson)</option>' +
        roles.map(function (r) { return '<option' + (S.role === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>';
    }
    if (lessons.length > 12) h += '<input type="search" data-side-search placeholder="Find a lesson" aria-label="Find a lesson" value="' + esc(ui.sideQuery) + '">';
    return h + '<div id="outline">' + outlineHtml() + '</div></div>';
  }
  function dotHtml(done, n) { return '<span class="dot" aria-hidden="true">' + (done ? CHECK_SVG : (n || '')) + '</span>'; }
  function outlineHtml() {
    var q = ui.sideQuery.trim().toLowerCase(), h = '', any = false;
    var cur = currentLesson && lessonById[currentLesson];
    C.modules.forEach(function (m, mi) {
      var ls = (m.lessons || []).filter(function (l) { return !q || l.title.toLowerCase().indexOf(q) >= 0 || m.title.toLowerCase().indexOf(q) >= 0; });
      if (!ls.length) return;
      any = true;
      var open = q || lessons.length <= 15 || (cur && cur.m.id === m.id) || (!cur && mi === 0);
      h += '<details class="o-mod"' + (open ? ' open' : '') + '><summary><span class="n">' + String(mi + 1).padStart(2, '0') + '</span><span>' + esc(m.title) + '</span></summary><ol class="toc">';
      ls.forEach(function (l) {
        var e = lessonById[l.id], d = !!S.done[l.id], act = currentLesson === l.id;
        h += '<li><a class="toc-i' + (d ? ' is-done' : '') + (act ? ' is-active' : '') + (forRole(e) ? '' : ' dim') + '" href="#/lesson/' + esc(l.id) + '"' + (act ? ' aria-current="page"' : '') + '>' +
          dotHtml(d) + '<span>' + esc(l.title) + (d ? '<span class="sr"> (done)</span>' : '') + '</span></a></li>';
      });
      h += '</ol></details>';
    });
    if (!any) return '<p class="side-empty">No lessons match.</p>';
    h += '<ol class="toc" style="margin-top:14px">';
    if (C.capstone && !q) h += '<li><a class="toc-i" href="#/capstone"><span class="dot" aria-hidden="true">' + icon('flag', 'sm') + '</span><span>Capstone</span></a></li>';
    if (!q && hasCert) h += '<li><a class="toc-i' + (allDone() ? ' is-done' : '') + '" href="#/certificate">' + dotHtml(allDone(), '') + '<span>Certificate</span></a></li>';
    return h + '</ol>';
  }

  // ---------- pages ----------
  function goalBox(items, label) {
    if (!items.length) return '';
    return '<div class="goalbox"><div class="eyebrow">' + esc(label || 'By the end') + '</div><ul>' + items.map(function (t) { return '<li>' + icon('check', 'sm') + '<span>' + inl(t) + '</span></li>'; }).join('') + '</ul></div>';
  }
  function moduleCard(m, mi) {
    var ls = (m.lessons || []).map(function (l) { return lessonById[l.id]; });
    var vis = ls.filter(forRole);
    var h = '<div class="mcard">' + metaLine(['Module ' + (mi + 1), vis.length + ' lessons', minutesLabel(totalMinutes(vis)), m.weight ? esc(m.weight) + '% of exam' : '']) +
      '<a class="t" href="#/module/' + esc(m.id) + '">' + esc(m.title) + '</a>' + (m.summary ? '<p>' + inl(m.summary) + '</p>' : '') + '<ol class="lrows">';
    ls.forEach(function (e, i) {
      var d = !!S.done[e.l.id];
      h += '<li><a class="lrow' + (d ? ' is-done' : '') + (forRole(e) ? '' : ' dim') + '" href="#/lesson/' + esc(e.l.id) + '">' + dotHtml(d, i + 1) + '<span class="lrow-t">' + esc(e.l.title) + (d ? '<span class="sr"> (done)</span>' : '') + '</span><span class="lrow-m">' + esc(e.l.minutes || '?') + ' min</span></a></li>';
    });
    return h + '</ol></div>';
  }
  function pageHome() {
    var v = visibleLessons(), nxt = nextLesson(), p = progress();
    var h = '<article>' + metaLine([esc(TYPE_LABEL[C.courseType] || 'Course'), esc(DEPTH_LABEL[C.depth] || C.depth || ''), v.length + ' lessons', minutesLabel(totalMinutes(v)), version ? 'v' + esc(version) : '']);
    h += '<h1 class="title">' + esc(C.title) + '</h1>' + (C.subtitle ? '<p class="lede">' + inl(C.subtitle) + '</p>' : '');
    h += goalBox((C.objectives || []).map(function (o) { return o.text; }), 'By the end you can');
    h += '<div class="cta">' + (nxt ? '<a class="btn primary lg" href="#/lesson/' + esc(nxt.l.id) + '">' + (p.done ? 'Continue' : 'Start the course') + icon('arrowR', 'sm') + '</a>' :
      hasCert ? '<a class="btn primary lg" href="#/certificate">' + icon('award', 'sm') + 'See your certificate</a>' :
        '<span class="chip green" style="height:32px;padding:0 14px;font-size:14px">' + icon('check', 'sm') + 'Course complete</span>' + (v[0] ? '<a class="btn lg" href="#/lesson/' + esc(v[0].l.id) + '">Review from the start</a>' : ''));
    if (hasExam) h += '<a class="btn lg" href="#/exam">' + icon('award', 'sm') + 'Final exam</a>';
    h += '<span class="prog">' + p.done + ' of ' + p.total + ' lessons done' + (S.exam.best != null ? ' · best exam score ' + S.exam.best + '%' : '') + '<span class="bar"><i style="width:' + p.pct + '%"></i></span></span></div>';
    if (C.audience && C.audience.role) h += '<p class="muted small" style="margin:14px 0 0">For ' + esc(C.audience.role) + (C.audience.level ? ', ' + esc(C.audience.level) + ' level' : '') + '.</p>';
    if (allDone() && hasCert) h += '<div class="card cert-teaser" style="margin-top:28px">' + sealSvg('seal-home', 'sm') + '<div style="flex:1"><h2>You finished this course</h2><p class="muted" style="margin:0">' + (S.completedAt ? 'Completed on ' + niceDate(S.completedAt) + '. ' : '') + 'Your certificate of completion is ready.</p></div><a class="btn" href="#/certificate">Open certificate' + icon('arrowR', 'sm') + '</a></div>';
    if (roles.length) {
      h += '<div class="card" style="margin-top:28px"><div class="row between"><div><h2>Your role</h2><p class="muted small" style="margin:0">Lessons for other roles stay available but are dimmed.</p></div><div style="min-width:240px"><label for="role-home" class="sr">Your role</label><select class="filter" id="role-home" data-role><option value="">All roles (every lesson)</option>' +
        roles.map(function (r) { return '<option' + (S.role === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></div></div></div>';
    }
    if (hasStart) {
      var pt = primerTopics();
      h += '<div class="card" style="margin-top:' + (roles.length ? '0' : '28px') + '"><div class="row between"><div style="flex:1;min-width:240px"><h2>Before you start</h2><p class="muted small" style="margin:0">' +
        (pt.length ? 'New to ' + esc(pt.join(', ')) + '? Short 101 and refresher links, about ' + esc(minutesLabel(primerMinutes())) + ' in all. Optional.' : 'Project links to keep open while you work.') +
        '</p></div><a class="btn" href="#/start">' + icon('cap', 'sm') + (pt.length ? 'Brush up first' : 'Project links') + '</a></div></div>';
    }
    h += '<h2 class="sec-h" style="margin-top:52px">Modules</h2>';
    C.modules.forEach(function (m, mi) { h += moduleCard(m, mi); });
    if (C.capstone) h += '<div class="card"><div class="row between"><div><h2>Capstone</h2><p class="muted small" style="margin:0">' + esc(C.capstone.title) + '</p></div><a class="btn" href="#/capstone">' + icon('flag', 'sm') + 'Open the capstone</a></div></div>';
    h += '<div class="card"><div class="row between"><div style="flex:1;min-width:240px"><h2>' + (readers.length ? 'Improved by readers' : 'Help build this course') + '</h2><p class="muted small" style="margin:0">' +
      (readers.length ? readerCredit(readers, 'With content from ') + '. <a href="#/whats-new">See what they added</a>.' : 'Spotted a mistake, or know something worth adding? If your suggestion is used, you are credited by name in the course history.') +
      '</p></div><a class="btn" href="#/feedback/suggest">' + icon('pencil', 'sm') + 'Suggest content</a></div></div>';
    return shell('', h + '</article>');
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
  function linkOrText(url, text) { return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + text + '</a>' : text; }
  function primerItem(p, showModules) {
    var s = sourceById[p.source] || {};
    var mods = showModules ? (p.modules || []).map(function (id) { var x = moduleById[id]; return x ? '<a href="#/module/' + esc(id) + '">Module ' + (x.mi + 1) + '</a>' : ''; }).filter(Boolean) : [];
    var meta = [s.publisher, p.minutes ? minutesLabel(Number(p.minutes)) : ''].filter(Boolean).map(esc).join(' · ') + (mods.length ? ' · Used in ' + mods.join(', ') : '');
    return '<li><span class="ic" aria-hidden="true">' + icon('cap', 'sm') + '</span><div style="flex:1"><div class="it">' + linkOrText(s.url, esc(s.title || p.topic)) + '</div>' +
      (meta ? '<div class="im">' + meta + '</div>' : '') + (p.why ? '<p class="iw">' + inl(p.why) + '</p>' : '') + '</div>' +
      '<span class="chip ' + (p.level === '101' ? 'blue' : '') + '">' + esc(PRIMER_LEVEL[p.level] || p.level) + '</span></li>';
  }
  function pageStart() {
    if (!hasStart) return pageMissing();
    var topics = primerTopics();
    var h = '<article>' + metaLine(['Before you start', topics.length ? primers.length + ' links' : '', topics.length ? 'About ' + minutesLabel(primerMinutes()) + ' if you take every one' : '']);
    h += '<h1 class="title">Before you start</h1><p class="lede">The course itself takes about ' + esc(minutesLabel(coreMinutes())) + ', questions included.' + (topics.length ? ' It assumes the basics of ' + esc(topics.join(', ')) + '. If one is new to you, take its 101 first; if you have used it before, the refresher is enough. None of it is needed to start.' : '') + '</p>';
    topics.forEach(function (t) {
      h += '<section class="sec"><h2 class="sec-h" style="font-size:1.4rem">' + esc(t) + '</h2><ul class="items">' + primers.filter(function (p) { return p.topic === t; }).sort(function (a, b) { return a.level === '101' ? -1 : b.level === '101' ? 1 : 0; }).map(function (p) { return primerItem(p, true); }).join('') + '</ul></section>';
    });
    if (obLinks.length) {
      h += '<section class="sec"><h2 class="sec-h" style="font-size:1.4rem">Project links</h2><p class="muted small">Keep these open while you work. They need your project access.</p><ul class="items">' +
        obLinks.map(function (l) {
          return '<li><span class="ic" aria-hidden="true">' + icon(l.format === 'recording' ? 'play' : 'link', 'sm') + '</span><div style="flex:1"><div class="it">' + linkOrText(l.url, esc(l.title || MATERIAL_LABEL[l.kind] || 'Link')) + '</div><div class="im">' + esc(MATERIAL_LABEL[l.kind] || 'Link') + (l.format === 'recording' ? ' · recording' : '') + '</div></div></li>';
        }).join('') + '</ul></section>';
    }
    return shell('start', h + '</article>');
  }

  // Further reading: 1-2 original works per module (paper, standard, white paper, book)
  function readingItems(m) {
    return (m.furtherReading || []).map(function (r) { var s = sourceById[r.source]; return s ? { s: s, why: r.why } : null; }).filter(Boolean);
  }
  function readingList(items) {
    return '<ul class="items">' + items.map(function (x) {
      var s = x.s, meta = [s.authors, s.published ? String(s.published).slice(0, 4) : '', s.publisher].filter(Boolean).map(esc).join(' · ');
      return '<li><span class="ic" aria-hidden="true">' + icon('book', 'sm') + '</span><div style="flex:1"><div class="it">' + linkOrText(s.url, esc(s.title)) + '</div>' +
        (meta ? '<div class="im">' + meta + '</div>' : '') + (x.why ? '<p class="iw">' + inl(x.why) + '</p>' : '') + '</div><span class="chip blue">Original work</span></li>';
    }).join('') + '</ul>';
  }

  function pageModule(id) {
    var x = moduleById[id]; if (!x) return pageMissing();
    var m = x.m, ls = (m.lessons || []).map(function (l) { return lessonById[l.id]; });
    var h = '<article>' + metaLine(['Module ' + (x.mi + 1) + ' of ' + C.modules.length, ls.length + ' lessons', minutesLabel(totalMinutes(ls)), m.weight ? esc(m.weight) + '% of exam' : '']);
    h += '<h1 class="title">' + esc(m.title) + '</h1>' + (m.summary ? '<p class="lede">' + inl(m.summary) + '</p>' : '');
    h += goalBox((m.objectives || []).map(function (oid) { return objectiveById[oid] && objectiveById[oid].text; }).filter(Boolean));
    var mp = primers.filter(function (p) { return (p.modules || []).indexOf(m.id) >= 0; });
    if (mp.length) {
      h += '<aside class="box note" style="margin-top:22px"><div class="eyebrow">New to ' + esc(primerTopics().filter(function (t) { return mp.some(function (p) { return p.topic === t; }); }).join(' or ')) + '?</div><div class="prose"><p>' +
        mp.map(function (p) { var s = sourceById[p.source] || {}; return linkOrText(s.url, esc(s.title || p.topic)) + ' (' + esc(PRIMER_LEVEL[p.level] || p.level) + (p.minutes ? ', ' + esc(minutesLabel(Number(p.minutes))) : '') + ')'; }).join(' · ') +
        ' · <a href="#/start">All primers</a></p></div></aside>';
    }
    h += '<div class="card" style="margin-top:26px"><div class="eyebrow">Lessons</div><ol class="lrows" style="border-top:0;margin-top:0">';
    ls.forEach(function (e, i) {
      var d = !!S.done[e.l.id];
      h += '<li><a class="lrow' + (d ? ' is-done' : '') + (forRole(e) ? '' : ' dim') + '" href="#/lesson/' + esc(e.l.id) + '">' + dotHtml(d, i + 1) + '<span class="lrow-t">' + esc(e.l.title) + (d ? '<span class="sr"> (done)</span>' : '') + '</span><span class="lrow-m">' + esc(e.l.minutes || '?') + ' min' + ((e.l.quiz || []).length ? ' · ' + e.l.quiz.length + ' q' : '') + '</span></a></li>';
    });
    h += '</ol></div>';
    if (ls[0]) h += '<div class="cta" style="margin-top:6px"><a class="btn primary" href="#/lesson/' + esc((ls.filter(function (e) { return !S.done[e.l.id]; })[0] || ls[0]).l.id) + '">' + (ls.some(function (e) { return S.done[e.l.id]; }) ? 'Continue the module' : 'Start the module') + icon('arrowR', 'sm') + '</a></div>';
    if (m.exercise) {
      h += '<section class="sec"><div class="kicker">Exercise</div><h2 class="sec-h">' + esc(m.exercise.title) + '</h2><div class="prose">' + md(m.exercise.md) + '</div>' +
        (m.exercise.solutionMd ? '<details class="card"><summary style="cursor:pointer;font-weight:600">Show a model answer</summary><div class="prose" style="margin-top:12px">' + md(m.exercise.solutionMd) + '</div></details>' : '') + '</section>';
    }
    var rd = readingItems(m);
    if (rd.length) h += '<section class="sec"><h2 class="sec-h">Further reading</h2><p class="muted">The original work' + (rd.length > 1 ? 's' : '') + ' this module builds on, for learners who want to go to the source.</p>' + readingList(rd) + '</section>';
    return shell('module', h + '</article>');
  }

  function pageLesson(id) {
    var e = lessonById[id]; if (!e) return pageMissing();
    var l = e.l, m = e.m, quiz = l.quiz || [], sc = quizScore(l);
    citeCtx = { num: {}, order: [] };
    (l.sources || []).forEach(function (sid) { citeCtx.num[sid] = citeCtx.order.push(sid); });
    var parts = lessonParts(l), sections = [{ id: 'start', title: 'Start' }];
    var objs = (l.objectives || []).map(function (oid) { return objectiveById[oid] && objectiveById[oid].text; }).filter(Boolean);
    var h = '<article class="lesson"><section class="sec" id="sec-start" data-section="start">';
    h += metaLine(['<a href="#/module/' + esc(m.id) + '">Module ' + (e.mi + 1) + '</a>', 'Lesson ' + (e.li + 1) + ' of ' + (m.lessons || []).length, (l.minutes || '?') + ' min',
      l.roles && l.roles.length ? 'For ' + esc(l.roles.join(', ')) : '', S.done[l.id] ? '<span style="color:var(--green)">Done</span>' : '']);
    h += '<h1 class="title">' + esc(l.title) + '</h1>';
    h += goalBox(objs);
    h += '<hr class="rule">' + parts[0].blocks.map(renderBlock).join('') + '</section>';
    parts.slice(1).forEach(function (p, i) {
      var sid = 's' + (i + 1);
      sections.push({ id: sid, title: plain(p.heading), n: i + 1 });
      h += '<section class="sec" id="sec-' + sid + '" data-section="' + sid + '"><h2 class="sec-h">' + inline(esc(p.heading)) + '</h2>' + p.blocks.map(renderBlock).join('') + '</section>';
    });
    if ((l.keyTakeaways || []).length) {
      sections.push({ id: 'takeaways', title: 'Key takeaways' });
      h += '<section class="sec" id="sec-takeaways" data-section="takeaways"><h2 class="sec-h">Key takeaways</h2><ul class="takeaways">' + l.keyTakeaways.map(function (t) { return '<li>' + icon('checkCircle', 'sm') + '<span>' + inl(t) + '</span></li>'; }).join('') + '</ul>';
      if (!quiz.length) h += '<div class="cta">' + (S.done[l.id] ? '<span class="chip green">' + icon('check', 'sm') + 'Lesson complete</span>' : '<button type="button" class="btn primary" data-complete="' + esc(l.id) + '">Mark lesson complete</button>') + '</div>';
      h += '</section>';
    } else if (!quiz.length) {
      h += '<div class="cta">' + (S.done[l.id] ? '<span class="chip green">' + icon('check', 'sm') + 'Lesson complete</span>' : '<button type="button" class="btn primary" data-complete="' + esc(l.id) + '">Mark lesson complete</button>') + '</div>';
    }
    if (quiz.length) {
      sections.push({ id: 'quiz', title: 'Check yourself' });
      h += '<section class="sec qhead" id="sec-quiz" data-section="quiz"><div class="kicker">Quiz</div><h2 class="sec-h" style="margin-bottom:6px">Check your understanding</h2><p class="qcount">' + sc.answered + ' of ' + sc.total + ' answered · the lesson is marked done when you have answered them all</p>';
      h += quiz.map(function (q, i) { return renderQ(q, i + 1, quiz.length, 'lesson'); }).join('');
      if (sc.answered === sc.total) {
        h += '<div class="card result" role="status"><div class="score">' + sc.right + '/' + sc.total + '</div><div style="flex:1"><strong>' + (sc.right === sc.total ? 'All correct.' : sc.right + ' of ' + sc.total + ' correct.') + '</strong> Lesson marked done.</div><button type="button" class="btn ghost" data-reset="' + esc(l.id) + '">' + icon('refresh', 'sm') + 'Try again</button></div>';
      }
      h += '</section>';
    }
    h += lessonFeedback(l.id);
    var rd = readingItems(m), cited = citeCtx.order.map(function (sid) { return sourceById[sid]; });
    if (cited.some(Boolean) || rd.length) {
      sections.push({ id: 'sources', title: 'Sources' });
      h += '<section class="sec" id="sec-sources" data-section="sources"><h2 class="sec-h">Sources</h2>';
      if (cited.some(Boolean)) {
        h += '<ul class="items">' + cited.map(function (s, i) {
          if (!s) return '';
          return '<li><span class="num" aria-hidden="true">' + (i + 1) + '</span><div style="flex:1"><div class="it">' + linkOrText(s.url, esc(s.title)) + '</div><div class="im">' + esc(s.publisher || '') + (s.publisher ? ' · ' : '') + esc(kindLabel(s.kind)) + '</div></div><span class="chip ' + (TRUST_CHIP[s.trust] || '') + '">' + esc(s.trust) + ' trust</span></li>';
        }).join('') + '</ul>';
      }
      if (rd.length) h += '<h3 style="margin:30px 0 4px;font-size:1.1rem">Further reading for this module</h3>' + readingList(rd);
      h += '</section>';
    }
    var prev = lessons[e.index - 1], next = lessons[e.index + 1];
    h += '<nav class="pager" aria-label="Lesson navigation">' + (prev ? '<a href="#/lesson/' + esc(prev.l.id) + '"><small>' + icon('arrowL', 'sm') + ' Previous</small><span>' + esc(prev.l.title) + '</span></a>' : '') +
      (next ? '<a class="next" href="#/lesson/' + esc(next.l.id) + '"><small>Next ' + icon('arrowR', 'sm') + '</small><span>' + esc(next.l.title) + '</span></a>' :
        allDone() && hasCert ? '<a class="next" href="#/certificate"><small>Finish ' + icon('arrowR', 'sm') + '</small><span>Your certificate</span></a>' :
          hasExam ? '<a class="next" href="#/exam"><small>Finish ' + icon('arrowR', 'sm') + '</small><span>Final exam</span></a>' : '<a class="next" href="#/"><small>Finish</small><span>Back to the course</span></a>') + '</nav>';
    citeCtx = null;
    // sidebar: this lesson's sections, then the module's lessons
    var side = '<div class="side-block"><div class="side-label">In this lesson</div><ol class="toc" id="toc">' + sections.map(function (s) {
      return '<li><button type="button" class="toc-i" data-goto="' + s.id + '" data-toc="' + s.id + '" data-n="' + (s.n || '') + '">' + dotHtml(false, s.n) + '<span>' + esc(s.title) + '</span></button></li>';
    }).join('') + '</ol></div>';
    side += '<div class="side-block"><div class="side-label">Module ' + (e.mi + 1) + '</div><ol class="toc">' + (m.lessons || []).map(function (ml) {
      var d = !!S.done[ml.id], act = ml.id === l.id;
      return '<li><a class="toc-i' + (d ? ' is-done' : '') + (act ? ' is-active' : '') + '" href="#/lesson/' + esc(ml.id) + '"' + (act ? ' aria-current="page"' : '') + '>' + dotHtml(d) + '<span>' + esc(ml.title) + '</span></a></li>';
    }).join('') + '<li><a class="toc-i" href="#/">' + '<span class="dot" aria-hidden="true">' + icon('arrowL', 'sm') + '</span><span>Course outline</span></a></li></ol></div>';
    return shell('lesson', h + '</article>', side, 'In this lesson');
  }

  function pageGlossary() {
    var g = (C.glossary || []).slice().sort(function (a, b) { return a.term.localeCompare(b.term); });
    var h = '<article>' + metaLine(['Glossary', g.length + ' terms']) + '<div class="row between" style="align-items:flex-end"><h1 class="title" style="margin:0">Glossary</h1>';
    if (C.flashcards && g.length) h += '<button type="button" class="btn" data-flashmode>' + (ui.flashMode ? 'Show the list' : 'Practise with flashcards') + '</button>';
    h += '</div><p class="lede" style="margin-top:14px">The terms this course uses, in plain words.</p>';
    if (ui.flashMode && g.length) {
      var i = ((ui.flashIndex % g.length) + g.length) % g.length, item = g[i];
      h += '<button type="button" class="flashcard' + (ui.flashBack ? ' back' : '') + '" data-flip aria-label="Flashcard ' + (i + 1) + ' of ' + g.length + '. Activate to flip.">' + (ui.flashBack ? inl(item.definition) : esc(item.term)) + '</button>' +
        '<div class="row between" style="margin-top:14px"><button type="button" class="btn ghost" data-fnav="-1">' + icon('arrowL', 'sm') + 'Previous</button><span class="muted small">' + (i + 1) + ' / ' + g.length + ' · select the card to flip</span><button type="button" class="btn ghost" data-fnav="1">Next' + icon('arrowR', 'sm') + '</button></div>';
    } else {
      h += '<input class="filter" type="search" data-gloss value="' + esc(ui.glossQuery) + '" placeholder="Filter terms" aria-label="Filter terms">';
      h += '<dl class="gloss" id="gloss-list" style="margin-top:10px">' + glossList(g) + '</dl>';
    }
    return shell('glossary', h + '</article>');
  }
  function glossList(g) {
    var q = ui.glossQuery.toLowerCase();
    var list = g.filter(function (x) { return !q || (x.term + ' ' + x.definition).toLowerCase().indexOf(q) >= 0; });
    return list.length ? list.map(function (x) { return '<div><dt>' + esc(x.term) + '</dt><dd>' + inl(x.definition) + '</dd></div>'; }).join('') : '<p class="muted">No terms match.</p>';
  }

  function pageCheat() {
    if (!C.cheatSheet) return pageMissing();
    return shell('cheatsheet', '<article>' + metaLine(['Cheat sheet', 'One page']) + '<div class="row between" style="align-items:flex-end"><h1 class="title" style="margin:0">Cheat sheet</h1><button type="button" class="btn ghost no-print" data-print>' + icon('print', 'sm') + 'Print</button></div><div class="card prose" style="margin-top:26px">' + md(C.cheatSheet.md) + '</div></article>');
  }

  function pageExam() {
    if (!hasExam) return pageMissing();
    var fx = C.finalExam, qs = fx.questions, pass = fx.passMark || 70;
    var h = '<article>' + metaLine(['Final exam', qs.length + ' questions', 'Pass mark ' + pass + '%', S.exam.best != null ? 'Best score ' + S.exam.best + '%' : '']) + '<h1 class="title">Final exam</h1>';
    if (S.exam.submitted) {
      var sc = S.exam.score, passed = sc >= pass;
      h += '<div class="card result" role="status" style="border-color:var(--' + (passed ? 'green' : 'amber') + '-line);background:var(--' + (passed ? 'green' : 'amber') + '-bg)"><div class="score">' + sc + '%</div><div style="flex:1"><strong>' + (passed ? 'Passed. Well done.' : 'Not passed yet.') + '</strong> ' + (passed ? 'Review any questions you missed below.' : 'Read the explanations below, revisit those lessons, then try again.') + '</div><button type="button" class="btn ghost" data-retake>' + icon('refresh', 'sm') + 'Retake</button></div>';
    } else {
      h += '<p class="lede">Answer every question, then submit. Explanations appear after you submit.</p>';
    }
    h += qs.map(function (q, i) { return renderQ(q, i + 1, qs.length, 'exam'); }).join('');
    if (!S.exam.submitted) h += '<div class="qfoot"><button type="button" class="btn primary lg" data-submit>Submit answers</button>' + (ui.examError ? '<p class="err" role="alert">' + esc(ui.examError) + '</p>' : '') + '</div>';
    return shell('exam', h + '</article>');
  }

  function pageSources() {
    var list = (C.sources || []).filter(function (s) { return s.role !== 'further-reading' && s.role !== 'primer'; });
    var h = '<article>' + metaLine(['Sources', list.length + ' sources']) + '<h1 class="title">Sources</h1><p class="lede">Everything in this course comes from these sources. Trust shows how much weight each one carries.</p>';
    h += '<div class="table-wrap"><table><thead><tr><th scope="col">Source</th><th scope="col">Publisher</th><th scope="col">Type</th><th scope="col">Trust</th></tr></thead><tbody>';
    h += list.map(function (s) {
      return '<tr><td>' + linkOrText(s.url, esc(s.title)) + (s.version ? '<div class="im">Version ' + esc(s.version) + '</div>' : '') + '</td><td>' + esc(s.publisher || '—') + '</td><td>' + esc(kindLabel(s.kind)) + '</td><td><span class="chip ' + (TRUST_CHIP[s.trust] || '') + '">' + esc(s.trust) + '</span></td></tr>';
    }).join('');
    h += '</tbody></table></div>';
    var mods = (C.modules || []).map(function (m, i) { return { m: m, i: i, rd: readingItems(m) }; }).filter(function (x) { return x.rd.length; });
    if (mods.length) {
      h += '<section class="sec"><h2 class="sec-h">Further reading</h2><p class="muted">Original papers, standards and books behind each module.</p>';
      mods.forEach(function (x) { h += '<h3 style="margin:22px 0 2px;font-size:1.05rem"><a href="#/module/' + esc(x.m.id) + '">Module ' + (x.i + 1) + ': ' + esc(x.m.title) + '</a></h3>' + readingList(x.rd); });
      h += '</section>';
    }
    if (primers.length) h += '<section class="sec"><h2 class="sec-h">Primers</h2><p class="muted">101 and refresher material for the tech stack. <a href="#/start">Before you start</a> has them by topic.</p><ul class="items">' + primers.map(function (p) { return primerItem(p, true); }).join('') + '</ul></section>';
    return shell('sources', h + '</article>');
  }

  // "Contributed by Asha Rao, Ben Ode and 1 other reader"
  function readerCredit(list, lead) {
    var names = [], anon = 0;
    list.forEach(function (p) { if (!p.name) anon++; else if (names.indexOf(p.name) < 0) names.push(p.name); });
    var parts = names.map(function (n) { return '<strong>' + esc(n) + '</strong>'; });
    if (anon) parts.push(anon + (names.length ? ' other' : '') + ' reader' + (anon === 1 ? '' : 's'));
    return lead + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]);
  }
  function pageNew() {
    var log = (C.changelog || []).slice().reverse();
    var h = '<article>' + metaLine(["What's new", log.length + ' versions']) + '<h1 class="title">What\'s new</h1><p class="lede">How this course has changed between versions.</p>';
    if (readers.length) h += '<div class="card"><div class="eyebrow">Contributors</div>' + (readerNames.length ? '<div class="row people">' + readerNames.map(function (n) { return '<span class="chip blue">' + esc(n) + '</span>'; }).join('') + '</div>' : '') +
      '<p class="muted small" style="margin:10px 0 0">' + (readerNames.length ? 'Thank you. ' : '') + readers.length + ' reader suggestion' + (readers.length === 1 ? ' is' : 's are') + ' part of this course so far. <a href="#/feedback/suggest">Add yours</a>.</p></div>';
    h += '<ol class="timeline">';
    log.forEach(function (c, i) {
      h += '<li><div class="row"><span class="chip' + (i === 0 ? ' blue' : '') + '">v' + esc(c.version) + '</span><span class="muted small">' + esc(c.date) + '</span></div><p style="margin:8px 0 6px;font-size:17px">' + inl(c.summary || '') + '</p>';
      if ((c.changes || []).length) h += '<ul class="items">' + c.changes.map(function (x) {
        var target = lessonById[x.target] ? '<a href="#/lesson/' + esc(x.target) + '">' + esc(lessonById[x.target].l.title) + '</a>' : esc(x.title || x.target);
        var kind = { update: 'blue', add: 'green', retire: 'red', merge: 'amber' }[x.action] || '';
        return '<li><span class="chip ' + kind + '">' + esc(x.action) + '</span><div style="flex:1"><div class="it">' + target + '</div>' + (x.why ? '<div class="im">' + inl(x.why) + '</div>' : '') + ((x.contributors || []).length ? '<div class="by">' + icon('pencil', 'sm') + '<span>' + readerCredit(x.contributors, 'Contributed by ') + '</span></div>' : '') + '</div></li>';
      }).join('') + '</ul>';
      h += '</li>';
    });
    return shell('whats-new', h + '</ol></article>');
  }

  function pageCapstone() {
    if (!C.capstone) return pageMissing();
    return shell('capstone', '<article>' + metaLine(['Capstone']) + '<h1 class="title">' + esc(C.capstone.title) + '</h1><div class="prose">' + md(C.capstone.md) + '</div></article>');
  }

  // ---------- certificate: unlocked when every lesson (for the learner's role) is done ----------
  function sealSvg(id, size) {
    var pts = [];
    for (var i = 0; i < 32; i++) { var r = i % 2 ? 46 : 52, a = (Math.PI * 2 * i) / 32 - Math.PI / 2; pts.push((60 + r * Math.cos(a)).toFixed(1) + ',' + (60 + r * Math.sin(a)).toFixed(1)); }
    return '<svg class="seal' + (size ? ' ' + size : '') + '" viewBox="0 0 120 150" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--accent-2)"/></linearGradient></defs>' +
      '<path d="M40 92 28 146l17-11 10 14 7-49Z" style="fill:var(--accent-2)" opacity=".9"/><path d="M80 92l12 54-17-11-10 14-7-49Z" style="fill:var(--accent)" opacity=".9"/>' +
      '<polygon points="' + pts.join(' ') + '" fill="url(#' + id + ')"/><circle cx="60" cy="60" r="37" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-dasharray="2 4"/>' +
      '<path d="M45 61l10 10 21-22" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function pageCertificate() {
    var v = visibleLessons(), p = progress();
    var h = '<article>' + metaLine(['Certificate of completion', v.length + ' lessons']);
    if (!allDone()) {
      var left = v.filter(function (e) { return !S.done[e.l.id]; });
      h += '<h1 class="title">Your certificate</h1><p class="lede">Finish every lesson to unlock your certificate of completion. A lesson counts as done when you have answered its questions.</p>';
      h += '<div class="card"><div class="row between"><strong>' + p.done + ' of ' + p.total + ' lessons done</strong><span class="muted small">' + p.pct + '%</span></div><div class="bar" style="height:6px;margin:10px 0 6px"><i style="width:' + p.pct + '%"></i></div>' +
        '<div class="eyebrow" style="margin-top:18px">Still to do</div><ol class="lrows" style="border-top:0;margin:0">' + left.map(function (e) { return '<li><a class="lrow" href="#/lesson/' + esc(e.l.id) + '">' + dotHtml(false) + '<span class="lrow-t">' + esc(e.l.title) + '</span><span class="lrow-m">Module ' + (e.mi + 1) + '</span></a></li>'; }).join('') + '</ol></div>';
      if (left[0]) h += '<div class="cta"><a class="btn primary" href="#/lesson/' + esc(left[0].l.id) + '">Continue' + icon('arrowR', 'sm') + '</a></div>';
      return shell('certificate', h + '</article>');
    }
    if (!S.completedAt) { S.completedAt = today(); save(); }
    h += '<h1 class="title">You did it</h1><p class="lede">Every lesson is done. ' + (S.name ? 'Here is your certificate of completion.' : 'Add your name, and your certificate of completion is ready.') + '</p>';
    if (!S.name || ui.editName) {
      h += '<form class="card namecard" data-name-form><label class="eyebrow" for="cert-name">Your name, as it should appear on the certificate</label><div class="row"><input class="filter" id="cert-name" name="name" maxlength="80" autocomplete="name" value="' + esc(S.name) + '" placeholder="Full name" required style="flex:1;min-width:220px;max-width:none">' +
        '<button type="submit" class="btn primary">Save name</button>' + (S.name ? '<button type="button" class="btn ghost" data-cancel-name>Cancel</button>' : '') + '</div><p class="muted small" style="margin:10px 0 0">Saved only in this browser.</p></form>';
    }
    var exam = hasExam && S.exam.best != null ? 'Final exam ' + S.exam.best + '%' : '';
    h += '<section class="cert" aria-label="Certificate of completion"><div class="cert-in">' + sealSvg('seal-cert') +
      '<div class="cert-kicker">Certificate of completion</div><p class="cert-small">This certifies that</p>' +
      '<div class="cert-name' + (S.name ? '' : ' empty') + '">' + esc(S.name || 'Your name') + '</div>' +
      '<p class="cert-small">has completed the course</p><div class="cert-course">' + esc(C.title) + '</div>' +
      '<div class="cert-meta">' + [v.length + ' lessons', minutesLabel(totalMinutes(v)), esc(DEPTH_LABEL[C.depth] || ''), version ? 'Version ' + esc(version) : '', exam].filter(Boolean).join('<span aria-hidden="true"> · </span>') + '</div>' +
      '<div class="cert-foot"><span class="brand">' + MARK + '<span>Course <em>Factory</em></span></span><span>Completed on ' + niceDate(S.completedAt) + '</span></div></div></section>';
    h += '<div class="cta">' + (S.name && !ui.editName ? '<button type="button" class="btn" data-edit-name>' + icon('pencil', 'sm') + 'Edit name</button>' : '') + '<button type="button" class="btn ghost" data-celebrate>' + icon('spark', 'sm') + 'Celebrate again</button></div>';
    return shell('certificate', h + '</article>');
  }

  // A one-time celebration when the last lesson is done: confetti and a ribbon (and, where the course has one, the way to the certificate)
  function celebrate() {
    closeCelebration();
    S.celebrated = true; save();
    var v = visibleLessons(), wrap = document.createElement('div');
    wrap.className = 'celebrate'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'cel-t');
    var bits = '';
    if (!reduceMotion()) {
      var colors = ['var(--accent)', 'var(--accent-2)', 'var(--green)', 'var(--amber)', 'var(--peach)', 'var(--red)'], r = rng(Date.now());
      for (var i = 0; i < 110; i++) {
        bits += '<i style="left:' + (r() * 100).toFixed(1) + '%;background:' + colors[i % colors.length] + ';animation-delay:' + (r() * 0.9).toFixed(2) + 's;animation-duration:' + (2.6 + r() * 2.2).toFixed(2) + 's;--dx:' + Math.round(r() * 160 - 80) + 'px;--rot:' + Math.round(r() * 900 - 450) + 'deg;width:' + Math.round(6 + r() * 6) + 'px;height:' + Math.round(10 + r() * 8) + 'px"></i>';
      }
    }
    wrap.innerHTML = '<div class="confetti" aria-hidden="true">' + bits + '</div><div class="cel-card"><div class="ribbon"><span>Course complete</span></div>' + sealSvg('seal-cel') +
      '<h2 id="cel-t">You finished the course!</h2><p>All ' + v.length + ' lessons of <strong>' + esc(C.title) + '</strong> are done.</p>' +
      '<div class="row" style="justify-content:center">' + (hasCert ? '<a class="btn primary" href="#/certificate" data-cel-close>' + icon('award', 'sm') + 'Get your certificate</a><button type="button" class="btn" data-cel-close>Keep browsing</button>' :
        '<button type="button" class="btn primary" data-cel-close>Done</button>') + '</div>' +
      '<p class="cel-fb"><a href="#/feedback" data-cel-close>Tell us how the course went</a> (2 minutes)</p></div>';
    document.body.appendChild(wrap);
    var first = wrap.querySelector('a, button'); if (first) first.focus();
  }
  function closeCelebration() { var w = document.querySelector('.celebrate'); if (w) w.remove(); }

  // ---------- feedback: kept in this browser, shared as a file the learner sends to the course owner ----------
  function lessonFeedback(lid) {
    var f = S.fb.lessons[lid] || {};
    var h = '<section class="card lfb" aria-labelledby="lfb-' + esc(lid) + '"><h2 class="lfb-h" id="lfb-' + esc(lid) + '">Was this lesson helpful?</h2><div class="row">' +
      '<button type="button" class="btn' + (f.helpful === true ? ' primary' : '') + '" data-lfb="' + esc(lid) + '" data-v="yes" aria-pressed="' + (f.helpful === true) + '">Yes</button>' +
      '<button type="button" class="btn' + (f.helpful === false ? ' primary' : '') + '" data-lfb="' + esc(lid) + '" data-v="no" aria-pressed="' + (f.helpful === false) + '">Not really</button></div>';
    if (f.helpful !== undefined) {
      h += '<label class="eyebrow" for="lfc-' + esc(lid) + '" style="display:block;margin-top:14px">' + (f.helpful ? 'Anything to add? (optional)' : 'What was unclear or missing? (optional)') + '</label>' +
        '<textarea class="filter fbtext" id="lfc-' + esc(lid) + '" data-lfc="' + esc(lid) + '" rows="2" maxlength="1000">' + esc(f.comment || '') + '</textarea>' +
        '<p class="muted small" style="margin:8px 0 0">Saved in this browser. <a href="#/feedback">Send your feedback</a> to the course owner when you are ready.</p>';
    }
    if (readersOf[lid]) h += '<p class="muted small lfb-more">' + readerCredit(readersOf[lid], 'This lesson includes content from ') + '.</p>';
    var open = ui.suggestFor === lid, n = S.contrib.items.filter(function (x) { return x.lesson === lid; }).length;
    h += '<div class="lfb-more"><button type="button" class="btn ghost" data-ct-open="' + esc(lid) + '" aria-expanded="' + open + '">' + icon('pencil', 'sm') + (n ? 'Suggest something else' : 'Suggest a correction or an addition') + '</button></div>';
    if (open) h += suggestForm(lid);
    if (n) h += '<p class="muted small" role="status" style="margin:10px 0 0">' + n + ' suggestion' + (n === 1 ? '' : 's') + ' for this lesson saved in this browser. <a href="#/feedback/suggest">Send ' + (n === 1 ? 'it' : 'them') + ' to the course owner</a> when you are ready.</p>';
    return h + '</section>';
  }
  function respondentId() { if (!S.rid) { S.rid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); save(); } return S.rid; }
  function feedbackData() {
    var v = visibleLessons(), quiz = {}, p = progress();
    Object.keys(S.first).forEach(function (qid) {
      var lid = quizOwner[qid]; if (!lid) return;
      var q = (lessonById[lid].l.quiz || []).filter(function (x) { return x.id === qid; })[0]; if (!q) return;
      quiz[qid] = { lesson: lid, first: S.first[qid], correct: (q.options || []).some(function (o) { return o.id === S.first[qid] && o.correct; }) };
    });
    var lessons = {};
    v.forEach(function (e) { var f = S.fb.lessons[e.l.id]; if (f || S.done[e.l.id]) lessons[e.l.id] = { done: !!S.done[e.l.id], helpful: f ? f.helpful : null, comment: f && f.comment ? f.comment : '' }; });
    return { kind: 'course-factory-feedback', format: 1, course: C.id, title: C.title, version: version || '', respondent: respondentId(), date: today(),
      role: S.role || '', progress: { done: p.done, total: p.total }, rating: S.fb.rating || null, worked: S.fb.worked || '', change: S.fb.change || '',
      lessons: lessons, quiz: quiz, exam: hasExam ? { first: S.exam.first == null ? null : S.exam.first, best: S.exam.best == null ? null : S.exam.best } : null };
  }
  function feedbackFileName() { return 'course-feedback-' + C.id + '-' + today() + '.json'; }
  function pageFeedback() {
    var d = feedbackData(), FB = C.feedback || {}, rated = Object.keys(d.lessons).filter(function (k) { return d.lessons[k].helpful !== null; }).length;
    var h = '<article>' + metaLine(['Feedback', 'about 2 minutes']) + '<h1 class="title">Help improve this course</h1>' +
      '<p class="lede">Tell the course owner what worked and what to change. Your feedback stays in this browser until you send it, and it never includes your name.</p>';
    h += '<form class="card stackf" data-fb-form><fieldset class="fbrate"><legend class="eyebrow">Overall, how useful was the course?</legend><div class="row">' +
      [1, 2, 3, 4, 5].map(function (n) { return '<label class="rate"><input type="radio" name="rating" value="' + n + '"' + (S.fb.rating === n ? ' checked' : '') + '><span>' + n + '</span></label>'; }).join('') +
      '<span class="muted small">1 = not useful, 5 = very useful</span></div></fieldset>' +
      '<label class="eyebrow" for="fb-worked">What worked well?</label><textarea class="filter fbtext" id="fb-worked" name="worked" rows="3" maxlength="2000">' + esc(S.fb.worked || '') + '</textarea>' +
      '<label class="eyebrow" for="fb-change">What should change, or what was missing?</label><textarea class="filter fbtext" id="fb-change" name="change" rows="3" maxlength="2000">' + esc(S.fb.change || '') + '</textarea></form>';
    h += '<div class="card"><div class="eyebrow">What the feedback file holds</div><ul class="fbsum">' +
      '<li>Your rating and comments above</li><li>' + rated + ' lesson rating' + (rated === 1 ? '' : 's') + ' ("Was this lesson helpful?" at the end of each lesson)</li>' +
      '<li>Your first answer to ' + Object.keys(d.quiz).length + ' quiz question' + (Object.keys(d.quiz).length === 1 ? '' : 's') + ', so the owner can see which questions are hard or unclear</li>' +
      '<li>Progress: ' + d.progress.done + ' of ' + d.progress.total + ' lessons done' + (S.role ? ', role: ' + esc(S.role) : '') + '</li><li>Not your name, and nothing else from this computer</li></ul>' +
      '<div class="cta" style="margin-top:14px"><button type="button" class="btn primary" data-fb-download>Download feedback file</button>' +
      '<button type="button" class="btn" data-fb-copy>Copy it instead</button>' +
      (FB.email ? '<a class="btn ghost" href="mailto:' + esc(FB.email) + '?subject=' + encodeURIComponent('Course feedback: ' + C.title) + '&body=' + encodeURIComponent('Hi,\n\nMy feedback file for "' + C.title + '" is attached (' + feedbackFileName() + ').\n') + '">Email the course owner</a>' : '') +
      '</div><p class="muted small" id="fb-status" role="status" style="margin:10px 0 0">' + (FB.email ? 'Download the file, then attach it to an email to ' + esc(FB.email) + '.' : 'Download the file and send it to whoever shared this course with you.') + '</p></div>';
    h += suggestSection();
    return shell('feedback', h + '</article>');
  }

  // ---------- suggest content, beside feedback: corrections and additions, sent as a file of their own, with the reader's name if they want credit ----------
  // The file has its own random id, so it cannot be matched to the same reader's anonymous feedback file.
  function contributionData() {
    var c = S.contrib;
    if (!c.id) { c.id = Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 6); save(); }
    var credit = c.credit !== false && !!String(c.name || '').trim();
    return { kind: 'course-factory-contribution', format: 1, course: C.id, title: C.title, version: version || '', date: today(),
      contributor: { id: c.id, name: credit ? String(c.name).replace(/\s+/g, ' ').trim() : '', credit: credit }, items: c.items };
  }
  function contributionFileName() { return 'course-contribution-' + C.id + '-' + today() + '.json'; }
  function lessonLabel(id) { var e = lessonById[id]; return e ? 'Module ' + (e.mi + 1) + ': ' + e.l.title : 'The whole course, or a new lesson'; }
  // In a lesson the form belongs to that lesson; on the feedback page the reader picks one
  function suggestForm(lid) {
    var d = S.contrib.draft, fix = d.type === 'correction';
    return '<form class="stackf' + (lid ? ' sg-in' : ' card') + '" data-contrib-form' + (lid ? ' data-lesson="' + esc(lid) + '"' : '') + '><fieldset class="fbrate"><legend class="eyebrow">What are you suggesting?</legend><div class="row">' +
      [['addition', 'An addition'], ['correction', 'A correction']].map(function (t) { return '<label class="rate wide"><input type="radio" name="type" value="' + t[0] + '"' + ((fix ? 'correction' : 'addition') === t[0] ? ' checked' : '') + '><span>' + t[1] + '</span></label>'; }).join('') + '</div></fieldset>' +
      (lid ? '' : '<label class="eyebrow" for="ct-lesson">Where does it belong?</label><select class="filter fbsel" id="ct-lesson" name="lesson"><option value="">The whole course, or a new lesson</option>' +
      lessons.map(function (e) { return '<option value="' + esc(e.l.id) + '"' + (d.lesson === e.l.id ? ' selected' : '') + '>' + esc(lessonLabel(e.l.id)) + '</option>'; }).join('') + '</select>') +
      '<div data-ct-current' + (fix ? '' : ' hidden') + '><label class="eyebrow" for="ct-current">What does the course say now? (optional)</label><textarea class="filter fbtext" id="ct-current" name="current" rows="2" maxlength="2000">' + esc(d.current || '') + '</textarea></div>' +
      '<label class="eyebrow" for="ct-text">Your suggestion</label><textarea class="filter fbtext" id="ct-text" name="text" rows="5" maxlength="4000" aria-describedby="ct-err">' + esc(d.text || '') + '</textarea>' +
      '<p class="err" id="ct-err" role="alert" hidden>Write your suggestion first.</p>' +
      '<label class="eyebrow" for="ct-source">Where can the owner check it? (optional)</label><input class="filter fbline" id="ct-source" name="source" maxlength="500" placeholder="A link, document or standard" value="' + esc(d.source || '') + '">' +
      '<p class="muted small" style="margin:8px 0 0">Every claim in the course cites a source, so a suggestion with one is easier to use.</p>' +
      '<div class="cta" style="margin-top:16px"><button type="submit" class="btn primary">Add suggestion</button></div></form>';
  }
  function suggestSection() {
    var c = S.contrib, FB = C.feedback || {}, n = c.items.length;
    var h = '<section class="sec" id="sec-suggest"><h2 class="sec-h">Suggest content</h2><p class="muted">Correct something, or add what you know. The course owner checks every suggestion, and the ones they use are credited to you in the course history.</p>' + suggestForm('');
    if (n) {
      h += '<h3 style="margin:30px 0 4px;font-size:1.1rem">Your suggestions</h3><ul class="items" style="margin-bottom:26px">' + c.items.map(function (it) {
        return '<li><span class="chip ' + (it.type === 'correction' ? 'amber' : 'green') + '">' + esc(it.type) + '</span><div style="flex:1;min-width:0"><div class="it">' + esc(lessonLabel(it.lesson)) + '</div><p class="iw ct-text">' + esc(it.text) + '</p>' + (it.source ? '<div class="im ct-text">Source: ' + esc(it.source) + '</div>' : '') + '</div>' +
          '<button type="button" class="btn ghost" data-ct-remove="' + esc(it.id) + '" aria-label="Remove the suggestion for ' + esc(lessonLabel(it.lesson)) + '">Remove</button></li>';
      }).join('') + '</ul>';
      h += '<div class="card stackf" data-contrib-who><h3 style="margin:0;font-size:1.1rem">Send ' + (n === 1 ? 'it' : 'them') + ' to the course owner</h3><label class="eyebrow" for="ct-name">Your name, as it should appear in the course history</label>' +
        '<input class="filter fbline" id="ct-name" name="name" maxlength="80" autocomplete="name" value="' + esc(c.name || '') + '">' +
        '<label class="ct-check"><input type="checkbox" name="credit"' + (c.credit === false ? '' : ' checked') + '><span>Credit me by name. Anyone who can open the course will see it. Untick this and your name is left out of the file.</span></label>' +
        '<p class="muted small" style="margin:12px 0 0">By sending, you confirm that you may share this content and that the owner may edit and publish it in the course.</p>' +
        '<div class="cta" style="margin-top:16px"><button type="button" class="btn primary" data-ct-download>Download ' + (n === 1 ? 'suggestion' : n + ' suggestions') + '</button><button type="button" class="btn" data-ct-copy>Copy instead</button>' +
        (FB.email ? '<a class="btn ghost" href="mailto:' + esc(FB.email) + '?subject=' + encodeURIComponent('Course suggestions: ' + C.title) + '&body=' + encodeURIComponent('Hi,\n\nMy suggestions for "' + C.title + '" are attached (' + contributionFileName() + ').\n') + '">Email the course owner</a>' : '') +
        '</div><p class="muted small" id="ct-status" role="status" style="margin:10px 0 0">' + (FB.email ? 'Download the file, then attach it to an email to ' + esc(FB.email) + '.' : 'Download the file and send it to whoever shared this course with you.') + ' Nothing is sent until you do.</p></div>';
    }
    return h + '</section>';
  }
  function saveFile(data, name, statusId) {
    try {
      var blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      fbStatus('Saved as ' + name + ' (usually in your Downloads folder). ' + ((C.feedback || {}).email ? 'Attach it to an email to ' + C.feedback.email + '.' : 'Send it to whoever shared this course with you.'), statusId);
    } catch (e) { fbStatus('This page cannot save files here. Copy it instead and paste it into an email.', statusId); }
  }
  function copyText(txt, statusId) {
    var done = function () { fbStatus('Copied. Paste it into an email or a message to the course owner.', statusId); };
    var fallback = function () { var ta2 = document.createElement('textarea'); ta2.value = txt; document.body.appendChild(ta2); ta2.select(); try { document.execCommand('copy'); done(); } catch (e) { fbStatus('Copy did not work in this browser.', statusId); } ta2.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
  }
  function fbStatus(msg, id) { var el = document.getElementById(id || 'fb-status'); if (el) el.textContent = msg; }

  function pageMissing() { return shell('missing', '<article><h1 class="title">Page not found</h1><p class="lede"><a href="#/">Back to the course</a></p></article>'); }

  // ---------- scroll: reading progress and the "In this lesson" list ----------
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var bar = document.getElementById('readbar');
    if (bar) bar.style.width = (max > 0 ? Math.min(100, (100 * window.scrollY) / max) : 0) + '%';
    var secs = document.querySelectorAll('[data-section]');
    if (!secs.length) return;
    var idx = 0;
    for (var i = 0; i < secs.length; i++) if (secs[i].getBoundingClientRect().top <= 140) idx = i;
    if (max > 0 && window.scrollY >= max - 4) idx = secs.length - 1;
    var items = document.querySelectorAll('[data-toc]');
    for (var j = 0; j < items.length; j++) {
      var done = j < idx, active = j === idx, it = items[j], dot = it.querySelector('.dot');
      it.classList.toggle('is-done', done); it.classList.toggle('is-active', active);
      if (active) it.setAttribute('aria-current', 'true'); else it.removeAttribute('aria-current');
      if (dot) dot.innerHTML = done ? CHECK_SVG : (it.getAttribute('data-n') || '');
    }
  }
  var ticking = false;
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; window.requestAnimationFrame(function () { ticking = false; onScroll(); }); } }, { passive: true });
  window.addEventListener('resize', onScroll);

  // ---------- router ----------
  var lastRoute = null;
  function render() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var page = parts[0] || '', arg = decodeURIComponent(parts[1] || '');
    var routeKey = page + '/' + arg;
    if (routeKey !== lastRoute) { ui.menuOpen = false; ui.suggestFor = ''; if (page !== 'certificate') ui.editName = false; }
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
      case 'certificate': html = hasCert ? pageCertificate() : pageMissing(); break;
      case 'feedback': html = pageFeedback(); break;
      default: html = pageMissing();
    }
    var keepScroll = routeKey === lastRoute ? window.scrollY : 0;
    app.innerHTML = html;
    if (page === 'lesson') markTerms(document.querySelector('article.lesson'));
    window.scrollTo(0, keepScroll);
    if (routeKey !== lastRoute) {
      var h1 = document.querySelector('main h1');
      document.title = (h1 && page ? h1.textContent + ' · ' : '') + C.title;
      if (lastRoute !== null) { var mainEl = document.getElementById('main'); if (mainEl) mainEl.focus({ preventScroll: true }); }
    }
    if (page === 'feedback' && arg === 'suggest' && routeKey !== lastRoute) { var sg = document.getElementById('sec-suggest'); if (sg) sg.scrollIntoView({ block: 'start' }); }
    lastRoute = routeKey;
    onScroll();
    renderDiagrams();
    if (ui.celebrateNow || (!S.celebrated && allDone())) { ui.celebrateNow = false; celebrate(); }
  }
  function goTo(id) {
    var el = document.getElementById('sec-' + id);
    if (el) el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  // ---------- events ----------
  document.addEventListener('click', function (ev) {
    if (ui.menuOpen && !ev.target.closest('.menu-wrap')) { ui.menuOpen = false; var mn = document.getElementById('menu'); if (mn) mn.hidden = true; var mb = document.querySelector('[data-menu]'); if (mb) mb.setAttribute('aria-expanded', 'false'); }
    var cel = ev.target.closest('[data-cel-close]');
    if (cel) { closeCelebration(); return; }
    if (ev.target.classList && ev.target.classList.contains('celebrate')) closeCelebration();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (document.querySelector('.celebrate')) { closeCelebration(); return; }
    if (ui.menuOpen) { ui.menuOpen = false; var mn = document.getElementById('menu'); if (mn) mn.hidden = true; var mb = document.querySelector('[data-menu]'); if (mb) { mb.setAttribute('aria-expanded', 'false'); mb.focus(); } }
  });
  app.addEventListener('click', function (ev) {
    var t = ev.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-goto')) { goTo(t.getAttribute('data-goto')); }
    else if (t.hasAttribute('data-menu')) {
      ui.menuOpen = !ui.menuOpen; var mn = document.getElementById('menu'); if (mn) mn.hidden = !ui.menuOpen; t.setAttribute('aria-expanded', String(ui.menuOpen));
      if (ui.menuOpen && mn) { var a = mn.querySelector('a'); if (a) a.focus(); }
    } else if (t.hasAttribute('data-theme-toggle')) {
      try { localStorage.setItem(THEME_KEY, isDark() ? 'light' : 'dark'); } catch (e) { /* storage off: the toggle lasts until reload */ document.documentElement.setAttribute('data-theme', isDark() ? 'light' : 'dark'); }
      applyTheme(); render(); var tb = document.querySelector('[data-theme-toggle]'); if (tb) tb.focus();
    } else if (t.hasAttribute('data-check')) {
      var qid = t.getAttribute('data-check');
      var picked = app.querySelector('input[data-mode="lesson"][data-q="' + (window.CSS && CSS.escape ? CSS.escape(qid) : qid) + '"]:checked');
      if (!picked) { var err = document.getElementById('err-' + qid); if (err) err.hidden = false; return; }
      S.answers[qid] = picked.value;
      if (!(qid in S.first)) S.first[qid] = picked.value;
      var lid = quizOwner[qid];
      if (lid && (lessonById[lid].l.quiz || []).every(function (q) { return S.answers[q.id]; })) markDone(lid); else save();
      render();
      var card = document.getElementById('q-' + qid); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest' });
    } else if (t.hasAttribute('data-complete')) {
      markDone(t.getAttribute('data-complete')); render();
    } else if (t.hasAttribute('data-reset')) {
      (lessonById[t.getAttribute('data-reset')].l.quiz || []).forEach(function (q) { delete S.answers[q.id]; }); save(); render(); goTo('quiz');
    } else if (t.hasAttribute('data-submit')) {
      var qs = C.finalExam.questions, missing = qs.filter(function (q) { return !S.exam.answers[q.id]; }).length;
      if (missing) { ui.examError = 'Answer every question first: ' + missing + ' still blank.'; render(); return; }
      ui.examError = '';
      var right = qs.filter(function (q) { return q.options.some(function (o) { return o.id === S.exam.answers[q.id] && o.correct; }); }).length;
      S.exam.score = Math.round((100 * right) / qs.length); S.exam.submitted = true;
      if (S.exam.first == null) S.exam.first = S.exam.score;
      S.exam.best = Math.max(S.exam.best || 0, S.exam.score); save(); render(); window.scrollTo(0, 0);
    } else if (t.hasAttribute('data-retake')) {
      S.exam = { answers: {}, submitted: false, best: S.exam.best, first: S.exam.first }; save(); render(); window.scrollTo(0, 0);
    } else if (t.hasAttribute('data-edit-name')) { ui.editName = true; render(); var inp = document.getElementById('cert-name'); if (inp) inp.focus(); }
    else if (t.hasAttribute('data-cancel-name')) { ui.editName = false; render(); }
    else if (t.hasAttribute('data-celebrate')) { celebrate(); }
    else if (t.hasAttribute('data-flashmode')) { ui.flashMode = !ui.flashMode; ui.flashBack = false; render(); }
    else if (t.hasAttribute('data-flip')) { ui.flashBack = !ui.flashBack; render(); var fc = app.querySelector('[data-flip]'); if (fc) fc.focus(); }
    else if (t.hasAttribute('data-fnav')) { ui.flashIndex += Number(t.getAttribute('data-fnav')); ui.flashBack = false; render(); }
    else if (t.hasAttribute('data-print')) { window.print(); }
    else if (t.hasAttribute('data-lfb')) {
      var flid = t.getAttribute('data-lfb'), fprev = S.fb.lessons[flid] || {};
      S.fb.lessons[flid] = { helpful: t.getAttribute('data-v') === 'yes', comment: fprev.comment || '' }; save(); render();
      var ta = document.getElementById('lfc-' + flid); if (ta) ta.focus();
    } else if (t.hasAttribute('data-fb-download')) { saveFile(feedbackData(), feedbackFileName()); }
    else if (t.hasAttribute('data-fb-copy')) { copyText(JSON.stringify(feedbackData(), null, 2)); }
    else if (t.hasAttribute('data-ct-download')) { saveFile(contributionData(), contributionFileName(), 'ct-status'); }
    else if (t.hasAttribute('data-ct-copy')) { copyText(JSON.stringify(contributionData(), null, 2), 'ct-status'); }
    else if (t.hasAttribute('data-ct-open')) {
      var sl = t.getAttribute('data-ct-open'); ui.suggestFor = ui.suggestFor === sl ? '' : sl; render();
      var sf = ui.suggestFor ? document.getElementById('ct-text') : app.querySelector('[data-ct-open]'); if (sf) sf.focus();
    }
    else if (t.hasAttribute('data-ct-remove')) {
      S.contrib.items = S.contrib.items.filter(function (x) { return x.id !== t.getAttribute('data-ct-remove'); }); save(); render();
      var fc2 = document.getElementById('ct-text'); if (fc2) fc2.focus({ preventScroll: true });
    }
  });
  app.addEventListener('submit', function (ev) {
    if (ev.target.matches('[data-contrib-form]')) {
      ev.preventDefault();
      var d = S.contrib.draft, txt = String(d.text || '').trim();
      if (!txt) { document.getElementById('ct-err').hidden = false; document.getElementById('ct-text').focus(); return; }
      var type = d.type === 'correction' ? 'correction' : 'addition', here = ev.target.getAttribute('data-lesson');
      S.contrib.items.push({ id: Math.random().toString(36).slice(2, 10), type: type, lesson: here || d.lesson || '', current: type === 'correction' ? String(d.current || '').trim() : '', text: txt, source: String(d.source || '').trim() });
      S.contrib.draft = {}; ui.suggestFor = ''; save(); render();
      var again = here && app.querySelector('[data-ct-open]'); if (again) again.focus();
      var who = app.querySelector('[data-contrib-who]'); if (who) { who.scrollIntoView({ block: 'nearest' }); document.getElementById('ct-name').focus({ preventScroll: true }); }
      return;
    }
    var f = ev.target.closest('[data-name-form]'); if (!f) return;
    ev.preventDefault();
    var name = String(f.elements.name.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!name) { f.elements.name.focus(); return; }
    S.name = name; ui.editName = false; save(); render();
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
    if (t.matches('textarea[data-lfc]')) { var fl = S.fb.lessons[t.getAttribute('data-lfc')]; if (fl) { fl.comment = t.value.slice(0, 1000); save(); } return; }
    if (t.closest('[data-fb-form]') && t.name) {
      if (t.name === 'rating') S.fb.rating = Number(t.value); else S.fb[t.name] = t.value.slice(0, 2000);
      save(); return;
    }
    if (t.closest('[data-contrib-form]') && t.name) {
      S.contrib.draft[t.name] = t.value.slice(0, 4000); save();
      if (t.name === 'type') app.querySelector('[data-ct-current]').hidden = t.value !== 'correction';
      if (t.name === 'text' && t.value.trim()) document.getElementById('ct-err').hidden = true;
      return;
    }
    if (t.closest('[data-contrib-who]') && t.name) { if (t.name === 'credit') S.contrib.credit = t.checked; else S.contrib.name = t.value.slice(0, 80); save(); return; }
    if (t.matches('input[data-gloss]')) {
      ui.glossQuery = t.value;
      document.getElementById('gloss-list').innerHTML = glossList((C.glossary || []).slice().sort(function (a, b) { return a.term.localeCompare(b.term); }));
    } else if (t.matches('input[data-side-search]')) {
      ui.sideQuery = t.value;
      document.getElementById('outline').innerHTML = outlineHtml();
    }
  });
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)'), onSys = function () { if (themeChoice() === 'auto') { applyTheme(); render(); } };
    if (mq.addEventListener) mq.addEventListener('change', onSys); else if (mq.addListener) mq.addListener(onSys);
  }
  window.addEventListener('hashchange', render);
  render();

  // ---------- drafts reload themselves when the factory rebuilds them ----------
  // cf build writes build-stamp.js next to a draft or sample site. An open tab checks it every 2 seconds
  // and reloads on the same page and scroll position when it changes, or when it is gone because the course
  // was published. Published sites have no stamp and never check.
  var RELOAD_KEY = 'course-factory:reload-scroll:' + C.id;
  try {
    var y = sessionStorage.getItem(RELOAD_KEY);
    if (y !== null) { sessionStorage.removeItem(RELOAD_KEY); setTimeout(function () { window.scrollTo(0, +y || 0); }, 0); }
  } catch (e) { /* storage off */ }
  if (C.draft && location.protocol === 'file:') {
    var stamp, misses = 0, timer;
    var reload = function () {
      try { sessionStorage.setItem(RELOAD_KEY, String(window.scrollY || 0)); } catch (e) { /* storage off */ }
      location.reload();
    };
    var check = function () {
      var s = document.createElement('script');
      s.src = 'build-stamp.js?t=' + Date.now();
      s.onload = function () {
        s.remove(); misses = 0;
        if (stamp === undefined) stamp = window.CF_BUILD_STAMP; else if (window.CF_BUILD_STAMP !== stamp) reload();
      };
      // A rebuild briefly removes the folder, so reload only after the stamp has been missing for a few checks
      // (a page that had no stamp to begin with, such as a single-file copy, stops checking).
      s.onerror = function () { s.remove(); if (stamp === undefined) clearInterval(timer); else if (++misses >= 3) reload(); };
      document.head.appendChild(s);
    };
    timer = setInterval(check, 2000);
    check();
  }
})();
