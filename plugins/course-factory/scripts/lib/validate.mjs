import { TIERS, BLOCK_TYPES, TRUST, SOURCE_KINDS } from './rules.mjs';
import { qualityChecks } from './quality.mjs';
import { designFindings } from './design.mjs';
import { checkPrimers, coreMinutesFromCourse, budgetCheck } from './onboarding.mjs';
import { quizFitFindings } from './quizfit.mjs';
import { isContributionSource } from './contributions.mjs';
import { genericFindings } from './generic.mjs';

const BANNED_OPTION = /\b(all|none) of the (above|options)\b|\bboth [a-d] and [a-d]\b/i;
const RAW_HTML = /<\s*(script|iframe|object|embed|style)\b/i;

function norm(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function checkMcq(q, where, ctx, out) {
  const { errors, warnings } = out;
  if (!q || typeof q !== 'object') {
    errors.push({ code: 'mcq-shape', where, msg: 'question is not an object' });
    return;
  }
  if (!q.id) errors.push({ code: 'mcq-id', where, msg: 'question has no id' });
  else if (ctx.ids.has(q.id)) errors.push({ code: 'dup-id', where, msg: `duplicate id ${q.id}` });
  else ctx.ids.add(q.id);
  const w = `${where} ${q.id || ''}`.trim();
  if (!q.stem || !String(q.stem).trim()) errors.push({ code: 'mcq-stem', where: w, msg: 'empty stem' });
  const opts = Array.isArray(q.options) ? q.options : [];
  const [minO, maxO] = ctx.tier ? ctx.tier.options : [3, 5];
  if (opts.length < 3 || opts.length > 5) errors.push({ code: 'mcq-options', where: w, msg: `has ${opts.length} options (3–5 allowed)` });
  else if (opts.length < minO || opts.length > maxO) warnings.push({ code: 'mcq-options-tier', where: w, msg: `has ${opts.length} options; ${minO}–${maxO} expected for this depth` });
  const correct = opts.filter((o) => o && o.correct === true);
  if (correct.length !== 1) errors.push({ code: 'mcq-correct', where: w, msg: `has ${correct.length} correct options (exactly 1 required)` });
  const optIds = new Set();
  opts.forEach((o, i) => {
    if (!o || !String(o.text || '').trim()) errors.push({ code: 'mcq-option-text', where: w, msg: `option ${i + 1} has no text` });
    if (!o || !String(o.why || '').trim()) errors.push({ code: 'mcq-why', where: w, msg: `option ${o && o.id ? o.id : i + 1} has no "why"` });
    if (o && o.id) {
      if (optIds.has(o.id)) errors.push({ code: 'mcq-option-id', where: w, msg: `duplicate option id ${o.id}` });
      optIds.add(o.id);
    }
    if (o && BANNED_OPTION.test(o.text || '')) errors.push({ code: 'mcq-banned', where: w, msg: `option "${o.text}" is not allowed (options are shuffled)` });
  });
  if (q.objective && !ctx.objectives.has(q.objective)) errors.push({ code: 'ref-objective', where: w, msg: `unknown objective ${q.objective}` });
  if (!q.objective) warnings.push({ code: 'mcq-objective', where: w, msg: 'not mapped to an objective' });
  if (Array.isArray(q.sources) && q.sources.length) {
    for (const s of q.sources) if (!ctx.sources.has(s)) errors.push({ code: 'ref-source', where: w, msg: `unknown source ${s}` });
  } else {
    warnings.push({ code: 'mcq-sources', where: w, msg: 'cites no sources' });
  }
  if (q.objective) ctx.objQuestions.add(q.objective);
  const key = norm(q.stem);
  if (key) {
    if (ctx.stems.has(key)) warnings.push({ code: 'mcq-dup-stem', where: w, msg: `same stem as ${ctx.stems.get(key)}` });
    else ctx.stems.set(key, q.id);
  }
  if (correct.length === 1 && opts.length >= 3) {
    const idx = opts.indexOf(correct[0]);
    ctx.positions[idx] = (ctx.positions[idx] || 0) + 1;
    const lens = opts.map((o) => String(o.text || '').length);
    const cLen = lens[idx];
    if (lens.every((l, i) => i === idx || cLen > l * 1.25)) ctx.longestCorrect++;
    ctx.mcqCount++;
  }
}

function checkBlock(b, where, out) {
  const { errors, warnings } = out;
  if (!b || !BLOCK_TYPES.includes(b.type)) {
    errors.push({ code: 'block-type', where, msg: `unknown block type "${b && b.type}"` });
    return;
  }
  if (b.type === 'code') {
    if (!String(b.code || '').trim()) errors.push({ code: 'block-empty', where, msg: 'code block is empty' });
  } else if (b.type === 'diagram') {
    if (!String(b.mermaid || '').trim()) errors.push({ code: 'block-empty', where, msg: 'diagram block has no mermaid source' });
  } else if (b.type !== 'generic') { // a generic-content note is checked by genericFindings
    if (!String(b.md || '').trim()) errors.push({ code: 'block-empty', where, msg: `${b.type} block is empty` });
    if (RAW_HTML.test(b.md || '')) warnings.push({ code: 'raw-html', where, msg: 'contains raw HTML; it will be shown as text' });
  }
  if (b.type === 'callout' && b.tone && !['tip', 'note', 'warning'].includes(b.tone)) warnings.push({ code: 'callout-tone', where, msg: `unknown tone "${b.tone}"` });
}

export function validateCourse(course) {
  const errors = [];
  const warnings = [];
  const out = { errors, warnings };
  const tier = TIERS[course.depth];
  if (!course.id) errors.push({ code: 'course-id', where: 'course', msg: 'missing id' });
  if (!course.title) errors.push({ code: 'course-title', where: 'course', msg: 'missing title' });
  if (!tier) errors.push({ code: 'course-depth', where: 'course', msg: `unknown depth "${course.depth}"` });
  if (course.clientData && course.hosting === 'public') errors.push({ code: 'hosting', where: 'course', msg: 'clientData is true but hosting is public' });

  const sources = new Map();
  for (const s of course.sources || []) {
    if (!s.id) { errors.push({ code: 'source-id', where: 'sources', msg: 'source without id' }); continue; }
    if (sources.has(s.id)) errors.push({ code: 'dup-id', where: 'sources', msg: `duplicate source ${s.id}` });
    sources.set(s.id, s);
    if (!s.location) errors.push({ code: 'source-location', where: s.id, msg: 'source has no location' });
    if (isContributionSource(s.location)) errors.push({ code: 'contribution-as-source', where: s.id, msg: "a reader's contribution is cited as a source", fix: 'find the source behind the suggestion and cite that' });
    if (!TRUST.includes(s.trust)) warnings.push({ code: 'source-trust', where: s.id, msg: `trust "${s.trust}" should be high, medium or low` });
    if (!SOURCE_KINDS.includes(s.kind)) warnings.push({ code: 'source-kind', where: s.id, msg: `unknown kind "${s.kind}"` });
  }

  const objectives = new Map();
  for (const o of course.objectives || []) {
    if (!o.id || !o.text) errors.push({ code: 'objective', where: 'objectives', msg: 'objective needs id and text' });
    else if (objectives.has(o.id)) errors.push({ code: 'dup-id', where: 'objectives', msg: `duplicate objective ${o.id}` });
    else objectives.set(o.id, o);
  }
  if (!objectives.size) errors.push({ code: 'objectives', where: 'course', msg: 'no learning objectives' });

  const ctx = {
    tier, sources, objectives: new Set(objectives.keys()), ids: new Set(), stems: new Map(),
    objQuestions: new Set(), positions: {}, longestCorrect: 0, mcqCount: 0,
  };
  const objLessons = new Set();
  const modules = course.modules || [];
  let lessonCount = 0;
  let minutes = 0;
  if (!modules.length) errors.push({ code: 'modules', where: 'course', msg: 'no modules' });

  for (const m of modules) {
    const mw = `module ${m.id || '?'}`;
    if (!m.id || !m.title) errors.push({ code: 'module', where: mw, msg: 'module needs id and title' });
    if (m.id) {
      if (ctx.ids.has(m.id)) errors.push({ code: 'dup-id', where: mw, msg: `duplicate id ${m.id}` });
      ctx.ids.add(m.id);
    }
    const lessons = m.lessons || [];
    if (!lessons.length) errors.push({ code: 'lessons', where: mw, msg: 'module has no lessons' });
    for (const l of lessons) {
      lessonCount++;
      const lw = `lesson ${l.id || '?'}`;
      if (!l.id || !l.title) errors.push({ code: 'lesson', where: lw, msg: 'lesson needs id and title' });
      if (l.id) {
        if (ctx.ids.has(l.id)) errors.push({ code: 'dup-id', where: lw, msg: `duplicate id ${l.id}` });
        ctx.ids.add(l.id);
      }
      const mins = Number(l.minutes) || 0;
      minutes += mins;
      if (!mins) warnings.push({ code: 'lesson-minutes', where: lw, msg: 'no reading time' });
      else if (tier && (mins < tier.minutes[0] - 1 || mins > tier.minutes[1] + 2)) warnings.push({ code: 'lesson-minutes-tier', where: lw, msg: `${mins} min; ${tier.minutes[0]}–${tier.minutes[1]} expected for ${tier.label}` });
      for (const o of l.objectives || []) {
        if (!objectives.has(o)) errors.push({ code: 'ref-objective', where: lw, msg: `unknown objective ${o}` });
        objLessons.add(o);
      }
      const ls = l.sources || [];
      if (!ls.length) errors.push({ code: 'lesson-sources', where: lw, msg: 'cites no sources' });
      let strong = 0;
      for (const s of ls) {
        const src = sources.get(s);
        if (!src) errors.push({ code: 'ref-source', where: lw, msg: `unknown source ${s}` });
        else if (src.trust === 'high' || src.trust === 'medium') strong++;
      }
      const blocks = l.blocks || [];
      if (!blocks.length) errors.push({ code: 'blocks', where: lw, msg: 'lesson has no content blocks' });
      blocks.forEach((b, i) => checkBlock(b, `${lw} block ${i + 1}`, out));
      const quiz = l.quiz || [];
      if (course.assessments?.lessonMcqs !== false && l.quizStyle !== 'none') {
        // A lesson that says its style is checked by quizFitFindings (quiz-missing is an error there)
        if (!quiz.length) { if (!l.quizStyle) warnings.push({ code: 'lesson-quiz', where: lw, msg: 'no questions' }); }
        else if (tier && (quiz.length < tier.mcqs[0] || quiz.length > tier.mcqs[1] + 1)) warnings.push({ code: 'lesson-quiz-tier', where: lw, msg: `${quiz.length} questions; ${tier.mcqs[0]}–${tier.mcqs[1]} expected for ${tier.label}` });
      }
      quiz.forEach((q) => checkMcq(q, lw, ctx, out));
    }
    if (m.exercise && (!m.exercise.title || !m.exercise.md)) warnings.push({ code: 'exercise', where: mw, msg: 'exercise needs title and md' });
  }

  // Question style per lesson (scenario, direct or none): the factory's case-by-case call, checked here
  const fit = quizFitFindings(modules.flatMap((m) => (m.lessons || []).map((l) => ({ id: l.id, title: l.title, quizStyle: l.quizStyle, quizWhy: l.quizWhy, count: (l.quiz || []).length }))), { assessments: course.assessments || {} });
  errors.push(...fit.errors); warnings.push(...fit.warnings);

  // Courses for one company or need: every lesson is judged generic or specific, and generic ones say so
  errors.push(...genericFindings(course));

  if (tier) {
    const sizeOut = tier.strict ? errors : warnings;
    if (tier.maxMinutes) {
      const total = coreMinutesFromCourse(course);
      if (total > tier.maxMinutes) errors.push({ code: 'demo-too-long', where: 'course', msg: `a ${tier.label.toLowerCase()} takes at most ${tier.maxMinutes} minutes (reading plus one minute per question); this course takes ${total}` });
    }
    if (tier.finalExam === 0 && (course.finalExam?.questions || []).length) errors.push({ code: 'demo-final-exam', where: 'final exam', msg: `a ${tier.label.toLowerCase()} has no final exam` });
    if (modules.length < tier.modules[0] || modules.length > tier.modules[1]) sizeOut.push({ code: 'depth-modules', where: 'course', msg: `${modules.length} modules; ${tier.modules[0]}–${tier.modules[1]} expected for ${tier.label}` });
    if (lessonCount < tier.lessons[0] || lessonCount > tier.lessons[1]) sizeOut.push({ code: 'depth-lessons', where: 'course', msg: `${lessonCount} lessons; ${tier.lessons[0]}–${tier.lessons[1]} expected for ${tier.label}` });
  }
  for (const id of objectives.keys()) {
    if (!objLessons.has(id)) warnings.push({ code: 'objective-uncovered', where: id, msg: 'no lesson teaches this objective' });
  }

  const fx = course.finalExam;
  if (fx && Array.isArray(fx.questions)) {
    fx.questions.forEach((q) => checkMcq(q, 'final exam', ctx, out));
    if (tier && tier.finalExam && course.depth !== 'quick' && fx.questions.length < tier.finalExam * 0.75) warnings.push({ code: 'final-exam-size', where: 'final exam', msg: `${fx.questions.length} questions; about ${tier.finalExam} expected for ${tier.label}` });
    if (fx.passMark !== undefined && (fx.passMark < 1 || fx.passMark > 100)) errors.push({ code: 'pass-mark', where: 'final exam', msg: 'passMark must be 1–100' });
  } else if (course.assessments?.finalExam && course.depth !== 'quick' && tier?.finalExam !== 0) {
    warnings.push({ code: 'final-exam-missing', where: 'course', msg: 'brief asks for a final exam but there is none' });
  }
  for (const id of objectives.keys()) {
    if (!ctx.objQuestions.has(id) && course.assessments?.lessonMcqs !== false) warnings.push({ code: 'objective-untested', where: id, msg: 'no question tests this objective' });
  }

  for (const g of course.glossary || []) {
    if (!g.term || !g.definition) errors.push({ code: 'glossary', where: 'glossary', msg: 'entry needs term and definition' });
    for (const s of g.sources || []) if (!sources.has(s)) warnings.push({ code: 'ref-source', where: `glossary "${g.term}"`, msg: `unknown source ${s}` });
  }
  if (course.assessments?.cheatSheet && !course.cheatSheet?.md) warnings.push({ code: 'cheat-sheet-missing', where: 'course', msg: 'brief asks for a cheat sheet but there is none' });

  if (ctx.mcqCount >= 8) {
    for (const [pos, n] of Object.entries(ctx.positions)) {
      if (n / ctx.mcqCount > 0.5) warnings.push({ code: 'answer-position', where: 'questions', msg: `${Math.round((100 * n) / ctx.mcqCount)}% of correct answers are option ${'abcde'[pos]}` });
    }
  }

  const used = new Set();
  const collect = (arr) => (arr || []).forEach((s) => used.add(s));
  for (const m of modules) for (const l of m.lessons || []) { collect(l.sources); (l.quiz || []).forEach((q) => collect(q.sources)); }
  for (const m of modules) collect((m.furtherReading || []).map((r) => r.source));
  collect((course.primers || []).map((p) => p.source));
  // Project onboarding: the core course must fit the time budget; primers are optional links, checked like sources.
  const ob = course.onboarding;
  let coreMinutes = null; let primerMinutes = 0;
  if (ob) {
    coreMinutes = coreMinutesFromCourse(course);
    budgetCheck(coreMinutes, ob.timeBudgetHours, 'course', errors, warnings);
  }
  if ((course.primers || []).length || (ob && ob.primers !== false && (ob.techStack || []).length)) {
    const pr = checkPrimers(course.primers || [], sources, { techStack: ob?.techStack || [], moduleIds: new Set(modules.map((m) => m.id)) });
    errors.push(...pr.errors); warnings.push(...pr.warnings); primerMinutes = pr.minutes;
  }
  for (const s of sources.keys()) if (!used.has(s)) warnings.push({ code: 'source-unused', where: s, msg: 'listed but never cited' });

  errors.push(...designFindings(course.style || {}));
  const q = qualityChecks(course);
  errors.push(...q.errors);
  warnings.push(...q.warnings);
  const stats = {
    modules: modules.length,
    lessons: lessonCount,
    mcqs: ctx.mcqCount,
    finalExamQuestions: fx?.questions?.length || 0,
    learnerMinutes: minutes,
    ...(coreMinutes !== null ? { coreMinutes, primerMinutes, timeBudgetMinutes: Math.round((ob.timeBudgetHours || 0) * 60) } : {}),
    sources: sources.size,
    sourcesByTrust: Object.fromEntries(TRUST.map((t) => [t, [...sources.values()].filter((s) => s.trust === t).length])),
    quality: q.stats,
  };
  return { errors, warnings, stats };
}
