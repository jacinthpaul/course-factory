#!/usr/bin/env node
// Course Factory command-line tool. No dependencies; needs Node 18+ (Claude Code already requires it).
// Usage: node cf.mjs <command> [args]   — run `node cf.mjs help` for the list.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readJson, writeJson, writeText, today, nowIso, addMonths, daysBetween, reviewMonths,
  slugify, copyDir, semverBump, parseArgs, fail, sha256,
} from './lib/util.mjs';
import { TIERS, validateBrief } from './lib/rules.mjs';
import { validateCourse } from './lib/validate.mjs';
import { fingerprintSource } from './lib/fingerprint.mjs';
import { uiCheck } from './lib/uicheck.mjs';
import { isBlocked, trustCap, RULES as QRULES } from './lib/quality.mjs';
import * as evals from './lib/evals.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_DIR = path.join(SCRIPT_DIR, '..', 'site-template');

const HELP = `Course Factory CLI

  init <brief.json> [--root courses] [--id slug] [--force]   create a course workspace from a brief
  sources <courseDir>                                        merge research/sources-*.json into research/sources.json
  blueprint <courseDir>                                      check blueprint.json and write blueprint.md
  assemble <courseDir>                                       merge blueprint, modules and extras into course.json
  check <courseDir> <M1|extras>                              check one module file (or extras.json) before assembly
  validate <courseDir>                                       run the guardrail checks (exit 1 on errors)
  ui-check <courseDir> [M1 …]                                presentation checks for the ui-designer agent (warnings only)
  quiz-blind <courseDir> <M1|extras>                         export stems and options only, for the blind-answer test
  quiz-score <courseDir> <M1|extras>                         score the blind answers against the key
  review-status <courseDir>                                  are verifier and quiz-auditor reviews present, current and clean?
  waive <courseDir> <target:where> "<reason>"                record a person's decision to accept one finding
  build <courseDir> [--out dir] [--force]                    build the static site into <courseDir>/site
  publish <courseDir> [--bump minor|major|patch] [--version x.y.z]
          [--summary "..."] [--plan change-plan.json] [--offline] [--base dir]
                                                             fingerprint sources, set version, build, archive
  health <courseDir> [--offline] [--base dir]                check sources for changes (Review & update)
  status [root]                                              list courses and when each is due for review
  log <courseDir> <event> [note]                             record a stage or gate decision in state.json

Evals (is the factory itself giving the right output?)
  eval gates [id …]                                          deterministic: planted defects must trip the right checks
  eval selftest                                              each agent scorer passes a good reference and fails a bad one
  eval list                                                  list the agent eval cases
  eval prepare [case …|all] [--out dir] [--trials n]         set up agent cases for the run-evals skill
  eval score <runDir> [--baseline file]                      score agent outputs; writes scorecard.md
  eval accept <runDir> [--baseline file]                     keep this scorecard as the baseline for regressions
  eval trail <courseDir>                                     audit a real course's process trail (gates, reviews, publish)
  eval e2e-prepare [--out dir]                               brief + inbox for a full new-course run on the Orion fixture
  eval e2e-score <courseDir>                                 score that run end to end
`;

const STAGE_FOR = {
  init: 'research', 'sources-merged': 'blueprint', 'blueprint-written': 'gate1',
  'gate1-approved': 'build', assembled: 'verify', 'gate2-approved': 'publish', published: 'published',
  'review-start': 'review', 'plan-approved': 'rebuild', hold: 'on-hold',
};

function courseDirArg(pos) {
  const d = pos[0];
  if (!d) fail('give the course folder, e.g. courses/my-course');
  const abs = path.resolve(d);
  if (!fs.existsSync(abs)) fail(`no such folder: ${abs}`);
  return abs;
}

function log(dir, event, note = '') {
  const file = path.join(dir, 'state.json');
  const state = readJson(file, { history: [] });
  state.history = state.history || [];
  state.history.push({ at: nowIso(), event, note });
  if (STAGE_FOR[event]) state.stage = STAGE_FOR[event];
  writeJson(file, state);
  return state;
}

function printIssues(res, limit = 40) {
  const show = (list, mark) => {
    list.slice(0, limit).forEach((i) => console.log(`  ${mark} [${i.code}] ${i.where}: ${i.msg}${i.fix ? `\n      → ${i.fix}` : ''}`));
    if (list.length > limit) console.log(`  … and ${list.length - limit} more`);
  };
  if (res.errors.length) { console.log(`Errors (${res.errors.length}):`); show(res.errors, '✘'); }
  if (res.warnings.length) { console.log(`Warnings (${res.warnings.length}):`); show(res.warnings, '!'); }
}

// ---------- init ----------
function cmdInit(pos, flags) {
  const briefPath = pos[0];
  if (!briefPath) fail('give the path to course-brief.json');
  const brief = readJson(path.resolve(briefPath));
  const { errors, warnings } = validateBrief(brief);
  if (errors.length) fail(`brief has problems:\n  - ${errors.join('\n  - ')}`);
  brief.governance = { hosting: 'internal', clientData: false, reviewEvery: '6m', ...(brief.governance || {}) };
  if (brief.governance.clientData) brief.governance.hosting = 'internal';
  brief.audience = { level: 'intermediate', ...brief.audience };
  brief.language = brief.language || 'English';
  const id = flags.id ? slugify(flags.id) : slugify(brief.topic);
  const root = path.resolve(flags.root || 'courses');
  const dir = path.join(root, id);
  if (fs.existsSync(path.join(dir, 'course.json')) && !flags.force) {
    fail(`a course already exists at ${dir}. Use Review & update for it, or pass --id to start a separate course.`);
  }
  for (const sub of ['research', 'modules', 'verify', 'review', 'archive']) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  writeJson(path.join(dir, 'brief.json'), brief);
  if (!fs.existsSync(path.join(dir, 'state.json'))) writeJson(path.join(dir, 'state.json'), { courseId: id, createdAt: nowIso(), stage: 'research', history: [] });
  log(dir, 'init', briefPath);
  console.log(JSON.stringify({ courseDir: dir, courseId: id, depth: brief.depth, tier: TIERS[brief.depth], warnings }, null, 2));
}

// ---------- sources ----------
function cmdSources(pos) {
  const dir = courseDirArg(pos);
  const rdir = path.join(dir, 'research');
  const files = fs.readdirSync(rdir).filter((f) => /^sources-.+\.json$/.test(f)).sort();
  if (!files.length) fail('no research/sources-*.json files yet');
  const all = [];
  const ids = new Map();
  const locs = new Map();
  const problems = [];
  const dupes = [];
  const capped = [];
  for (const f of files) {
    const list = readJson(path.join(rdir, f));
    if (!Array.isArray(list)) { problems.push(`${f} is not an array`); continue; }
    for (const s of list) {
      for (const k of ['id', 'title', 'kind', 'location', 'trust']) if (!s[k]) problems.push(`${f}: source ${s.id || '?'} has no ${k}`);
      if (s.kind === 'transcript' && s.trust !== 'low') { s.trust = 'low'; capped.push(`${s.id}: transcript set to low trust`); }
      if (isBlocked(s.location)) { problems.push(`${f}: ${s.id} comes from a blocked site (${s.location}); remove it`); continue; }
      const cap = trustCap(s);
      const rank = { low: 0, medium: 1, high: 2 };
      if (cap && rank[s.trust] > rank[cap]) { capped.push(`${s.id}: ${s.trust} → ${cap} (${s.location})`); s.trust = cap; }
      if (QRULES.sources.requireTrustReason && !String(s.trustReason || '').trim()) problems.push(`${f}: ${s.id} has no trustReason`);
      if (ids.has(s.id)) { problems.push(`${f}: duplicate id ${s.id} (also in ${ids.get(s.id)})`); continue; }
      ids.set(s.id, f);
      const key = String(s.location || '').toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, '');
      if (key && locs.has(key)) dupes.push({ id: s.id, sameAs: locs.get(key) });
      else if (key) locs.set(key, s.id);
      all.push(s);
    }
  }
  all.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  writeJson(path.join(rdir, 'sources.json'), all);
  const by = (k) => all.reduce((acc, s) => ((acc[s[k]] = (acc[s[k]] || 0) + 1), acc), {});
  const high = all.filter((x) => x.trust === 'high').length;
  console.log(JSON.stringify({ sources: all.length, byTrust: by('trust'), byKind: by('kind'), highTrustShare: all.length ? Math.round((100 * high) / all.length) + '%' : '0%', trustCapped: capped, duplicatesOfSameLocation: dupes, problems }, null, 2));
  log(dir, 'sources-merged', `${all.length} sources`);
  if (problems.length) process.exitCode = 1;
}

// ---------- blueprint ----------
function cmdBlueprint(pos) {
  const dir = courseDirArg(pos);
  const bp = readJson(path.join(dir, 'blueprint.json'));
  const brief = readJson(path.join(dir, 'brief.json'), {});
  const sources = new Map(readJson(path.join(dir, 'research', 'sources.json'), []).map((s) => [s.id, s]));
  const tier = TIERS[bp.depth];
  const errors = [];
  const warnings = [];
  const objIds = new Set();
  for (const o of bp.objectives || []) {
    if (!o.id || !o.text) errors.push('objective without id or text');
    else if (objIds.has(o.id)) errors.push(`duplicate objective ${o.id}`);
    else objIds.add(o.id);
  }
  const covered = new Set();
  const ids = new Set();
  let lessons = 0; let minutes = 0; let mcqs = 0;
  const weakLessons = [];
  for (const m of bp.modules || []) {
    if (ids.has(m.id)) errors.push(`duplicate id ${m.id}`); ids.add(m.id);
    if (!/^M\d+$/.test(m.id || '')) warnings.push(`module id "${m.id}" should look like M1`);
    for (const l of m.lessons || []) {
      lessons++; minutes += Number(l.minutes) || 0; mcqs += Number(l.mcqs) || 0;
      if (ids.has(l.id)) errors.push(`duplicate id ${l.id}`); ids.add(l.id);
      if (!String(l.id || '').startsWith(m.id)) warnings.push(`lesson id ${l.id} should start with ${m.id}`);
      for (const o of l.objectives || []) { if (!objIds.has(o)) errors.push(`${l.id}: unknown objective ${o}`); covered.add(o); }
      const ls = l.sources || [];
      if (!ls.length) errors.push(`${l.id}: no sources mapped`);
      let high = 0;
      for (const s of ls) {
        const src = sources.get(s);
        if (!src) errors.push(`${l.id}: unknown source ${s}`);
        else if (src.trust === 'high') high++;
      }
      if (ls.length && !high) weakLessons.push(l.id);
    }
  }
  for (const o of objIds) if (!covered.has(o)) warnings.push(`objective ${o} is not covered by any lesson`);
  const nMod = (bp.modules || []).length;
  if (tier) {
    if (nMod < tier.modules[0] || nMod > tier.modules[1]) warnings.push(`${nMod} modules; ${tier.modules.join('–')} expected for ${tier.label}`);
    if (lessons < tier.lessons[0] || lessons > tier.lessons[1]) warnings.push(`${lessons} lessons; ${tier.lessons.join('–')} expected for ${tier.label}`);
  }
  if (weakLessons.length) warnings.push(`no high-trust source for: ${weakLessons.join(', ')}`);

  const trustCount = (ids2) => {
    const c = { high: 0, medium: 0, low: 0 };
    ids2.forEach((s) => { const t = sources.get(s)?.trust; if (c[t] !== undefined) c[t]++; });
    return `${c.high} high · ${c.medium} med · ${c.low} low`;
  };
  const fxq = bp.extras?.finalExam?.questions || 0;
  let md = `# ${bp.title}\n\n`;
  if (bp.subtitle) md += `_${bp.subtitle}_\n\n`;
  md += `| Type | Depth | Audience | Modules | Lessons | Lesson MCQs | Final exam | Learner time |\n|---|---|---|---|---|---|---|---|\n`;
  md += `| ${bp.courseType} | ${tier ? tier.label : bp.depth} | ${bp.audience?.role || ''} (${bp.audience?.level || ''}) | ${nMod} | ${lessons} | ${mcqs} | ${fxq || '—'} | ${minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 6) / 10} h`} |\n\n`;
  md += `## Learning objectives\n\n`;
  (bp.objectives || []).forEach((o) => { md += `- **${o.id}** ${o.text}\n`; });
  md += `\n## Outline\n`;
  for (const m of bp.modules || []) {
    md += `\n### ${m.id} · ${m.title}${m.weight ? ` (${m.weight}% of exam)` : ''}\n\n`;
    if (m.summary) md += `${m.summary}\n\n`;
    md += `| Lesson | Min | Objectives | Sources | MCQs${bp.courseType === 'project' ? ' | Roles' : ''} |\n|---|---|---|---|---|${bp.courseType === 'project' ? '---|' : ''}\n`;
    for (const l of m.lessons || []) {
      md += `| ${l.id} ${l.title} | ${l.minutes || ''} | ${(l.objectives || []).join(', ')} | ${trustCount(l.sources || [])} | ${l.mcqs ?? ''}${bp.courseType === 'project' ? ` | ${(l.roles || []).join(', ') || 'All'}` : ''} |\n`;
    }
  }
  const ex = bp.extras || {};
  md += `\n## Extras\n\n`;
  md += `- Glossary: ${ex.glossary ? 'yes' : 'no'}\n- Cheat sheet: ${ex.cheatSheet ? 'yes' : 'no'}\n- Flashcards: ${ex.flashcards ? 'yes' : 'no'}\n`;
  md += `- Final exam: ${fxq ? `${fxq} questions, pass mark ${ex.finalExam.passMark || 70}%` : 'no'}\n`;
  if (ex.capstone) md += `- Capstone: ${ex.capstone}\n`;
  md += `\n## Sources\n\n${sources.size} sources: ${trustCount([...sources.keys()])}. Full list: research/sources.json\n`;
  if ((bp.gaps || []).length) { md += `\n## Gaps\n\n`; bp.gaps.forEach((g) => { md += `- ${g}\n`; }); }
  if ((bp.openQuestions || []).length) {
    md += `\n## Questions for the reviewer\n\n`;
    bp.openQuestions.forEach((q) => { md += `- **${q.id}** ${q.question}${q.options ? ` (${q.options.join(' / ')})` : ''}${q.why ? ` — ${q.why}` : ''}\n`; });
  }
  if (warnings.length) { md += `\n## Checks\n\n`; warnings.forEach((w) => { md += `- ${w}\n`; }); }
  md += `\nReviewer named in the brief: ${brief.governance?.gate1Reviewer || 'not set'}\n`;
  writeText(path.join(dir, 'blueprint.md'), md);
  console.log(JSON.stringify({ blueprint: path.join(dir, 'blueprint.md'), modules: nMod, lessons, lessonMcqs: mcqs, finalExam: fxq, learnerMinutes: minutes, errors, warnings }, null, 2));
  if (errors.length) process.exitCode = 1;
  else log(dir, 'blueprint-written');
}

// ---------- assemble ----------
function cmdAssemble(pos) {
  const dir = courseDirArg(pos);
  const bp = readJson(path.join(dir, 'blueprint.json'));
  const brief = readJson(path.join(dir, 'brief.json'), {});
  const allSources = readJson(path.join(dir, 'research', 'sources.json'), []);
  const prev = readJson(path.join(dir, 'course.json'), null);
  const missing = [];
  const modules = [];
  for (const m of bp.modules || []) {
    const f = path.join(dir, 'modules', `${m.id}.json`);
    if (!fs.existsSync(f)) { missing.push(m.id); continue; }
    const mod = readJson(f);
    if (mod.id !== m.id) fail(`${f} has id ${mod.id}, expected ${m.id}`);
    if (m.weight != null && mod.weight == null) mod.weight = m.weight;
    modules.push(mod);
  }
  if (missing.length) fail(`module files missing: ${missing.join(', ')}`);
  const extras = readJson(path.join(dir, 'extras.json'), {});
  const used = new Set();
  const add = (arr) => (arr || []).forEach((s) => used.add(s));
  for (const m of modules) for (const l of m.lessons || []) { add(l.sources); (l.quiz || []).forEach((q) => add(q.sources)); }
  (extras.glossary || []).forEach((g) => add(g.sources));
  (extras.finalExam?.questions || []).forEach((q) => add(q.sources));
  const sources = allSources.filter((s) => used.has(s.id));
  const g = brief.governance || {};
  const course = {
    schemaVersion: 1,
    id: bp.courseId,
    title: bp.title,
    subtitle: bp.subtitle || '',
    courseType: bp.courseType,
    depth: bp.depth,
    audience: bp.audience,
    language: bp.language || brief.language || 'English',
    objectives: bp.objectives,
    assessments: brief.assessments || {},
    style: { theme: 'electric', ...(brief.style || {}) },
    flashcards: !!(bp.extras?.flashcards || brief.assessments?.flashcards),
    hosting: g.clientData ? 'internal' : (g.hosting || 'internal'),
    clientData: !!g.clientData,
    reviewEvery: g.reviewEvery || '6m',
    modules,
    glossary: extras.glossary || [],
    cheatSheet: extras.cheatSheet || null,
    finalExam: extras.finalExam || null,
    capstone: extras.capstone || null,
    sources,
    version: prev?.version || '0.0.0',
    publishedVersion: prev?.publishedVersion || null,
    status: 'draft',
    builtAt: today(),
    reviewedAt: prev?.reviewedAt || null,
    nextReviewAt: prev?.nextReviewAt || null,
    changelog: prev?.changelog || [],
  };
  writeJson(path.join(dir, 'course.json'), course);
  const res = validateCourse(course);
  writeJson(path.join(dir, 'verify', 'validation.json'), { checkedAt: nowIso(), ...res });
  log(dir, 'assembled');
  console.log(`✔ course.json assembled: ${res.stats.modules} modules, ${res.stats.lessons} lessons, ${res.stats.mcqs} MCQs, ${res.stats.learnerMinutes} min, ${res.stats.sources} sources (${allSources.length - sources.length} unused dropped)`);
  console.log(`  validation: ${res.errors.length} errors, ${res.warnings.length} warnings (verify/validation.json)`);
}

// ---------- check (one module or extras, before assembly) ----------
const COURSE_LEVEL = new Set(['depth-modules', 'depth-lessons', 'objective-uncovered', 'objective-untested', 'source-unused', 'final-exam-missing', 'cheat-sheet-missing', 'answer-position', 'cue-length-share', 'cue-short-share', 'high-trust-share', 'slop-dashes', 'slop-word', 'source-blocked', 'source-trust-cap', 'source-trust-reason', 'source-publisher', 'source-old']);
function cmdCheck(pos) {
  const dir = courseDirArg(pos);
  const which = pos[1];
  if (!which) fail('give a module id (M1) or "extras"');
  const bp = readJson(path.join(dir, 'blueprint.json'));
  const brief = readJson(path.join(dir, 'brief.json'), {});
  const sources = readJson(path.join(dir, 'research', 'sources.json'), []);
  const base = { id: bp.courseId, title: bp.title, depth: bp.depth, objectives: bp.objectives, sources, assessments: brief.assessments || {}, modules: [] };
  let course;
  if (which === 'extras') {
    const ex = readJson(path.join(dir, 'extras.json'));
    course = { ...base, modules: [{ id: 'M0', title: 'placeholder', lessons: [{ id: 'M0L0', title: 'p', minutes: 5, sources: [sources[0]?.id].filter(Boolean), blocks: [{ type: 'text', md: 'p' }], quiz: [] }] }], glossary: ex.glossary, cheatSheet: ex.cheatSheet, finalExam: ex.finalExam, capstone: ex.capstone };
    course.assessments = { ...course.assessments, lessonMcqs: false };
  } else {
    const mod = readJson(path.join(dir, 'modules', `${which}.json`));
    if (mod.id !== which) fail(`modules/${which}.json has id ${mod.id}`);
    const planned = (bp.modules || []).find((m) => m.id === which);
    if (!planned) console.log(`! ${which} is not in blueprint.json`);
    else {
      const want = new Set((planned.lessons || []).map((l) => l.id));
      const have = new Set((mod.lessons || []).map((l) => l.id));
      [...want].filter((x) => !have.has(x)).forEach((x) => console.log(`! lesson ${x} is in the blueprint but not in the module`));
      [...have].filter((x) => !want.has(x)).forEach((x) => console.log(`! lesson ${x} is not in the blueprint`));
    }
    course = { ...base, modules: [mod] };
  }
  const res = validateCourse(course);
  const placeholder = (x) => which === 'extras' && /\bM0L0\b|\bM0\b/.test(x.where);
  res.warnings = res.warnings.filter((w) => !COURSE_LEVEL.has(w.code) && !placeholder(w));
  res.errors = res.errors.filter((e) => !COURSE_LEVEL.has(e.code) && !placeholder(e));
  printIssues(res);
  if (res.errors.length) { console.log(`✘ ${which} has errors`); process.exitCode = 1; }
  else console.log(`✔ ${which} passes${res.warnings.length ? ` with ${res.warnings.length} warnings` : ''}`);
}

// ---------- ui-check (presentation, warnings only) ----------
function cmdUiCheck(pos) {
  const dir = courseDirArg(pos);
  const only = pos.slice(1);
  let course;
  if (only.length) {
    const base = readJson(path.join(dir, 'course.json'), null) || { title: readJson(path.join(dir, 'blueprint.json'), {}).title };
    course = { ...base, modules: only.filter((x) => x !== 'extras').map((id) => readJson(path.join(dir, 'modules', `${id}.json`))) };
    if (only.includes('extras')) Object.assign(course, readJson(path.join(dir, 'extras.json'), {}));
    else { delete course.glossary; delete course.cheatSheet; delete course.finalExam; }
  } else {
    course = readJson(path.join(dir, 'course.json'));
  }
  const res = uiCheck(course);
  writeJson(path.join(dir, 'verify', 'ui-check.json'), { checkedAt: nowIso(), scope: only.length ? only : 'course', ...res });
  if (!res.findings.length) { console.log('✔ ui-check: nothing to fix'); return; }
  console.log(`ui-check: ${res.findings.length} suggestions (verify/ui-check.json)`);
  for (const x of res.findings.slice(0, 60)) console.log(`  ! [${x.code}] ${x.where}: ${x.msg} → ${x.fix}`);
  if (res.findings.length > 60) console.log(`  … and ${res.findings.length - 60} more`);
}

// ---------- quiz-blind / quiz-score (blind-answer test for the quiz-auditor) ----------
function quizList(dir, which) {
  if (which === 'extras') return (readJson(path.join(dir, 'extras.json'), {}).finalExam?.questions) || [];
  const mod = readJson(path.join(dir, 'modules', `${which}.json`));
  return (mod.lessons || []).flatMap((l) => l.quiz || []);
}
function seededShuffle(arr, seed) {
  let h = 2166136261;
  for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 2246822507) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function cmdQuizBlind(pos) {
  const dir = courseDirArg(pos);
  const which = pos[1];
  if (!which) fail('give a module id (M1) or "extras"');
  const qs = quizList(dir, which).map((q) => ({
    id: q.id,
    stem: q.stem,
    options: seededShuffle(q.options || [], 'blind' + q.id).map((o) => ({ id: o.id, text: o.text })),
  }));
  const file = path.join(dir, 'verify', `blind-${which}.json`);
  writeJson(file, { note: 'Stems and options only: no answer key, no explanations, no lesson. Answer each question from these alone.', questions: qs });
  console.log(`✔ ${qs.length} questions written to ${file}`);
  console.log(`  Answer them in ${path.join(dir, 'verify', `blind-${which}-answers.json`)} as [{"id","pick","basis":"knowledge|cue","cue":"…"}], then run: cf quiz-score ${pos[0]} ${which}`);
}
function cmdQuizScore(pos) {
  const dir = courseDirArg(pos);
  const which = pos[1];
  if (!which) fail('give a module id (M1) or "extras"');
  const answers = readJson(path.join(dir, 'verify', `blind-${which}-answers.json`));
  const key = new Map(quizList(dir, which).map((q) => [q.id, (q.options || []).find((o) => o.correct)?.id]));
  const rows = answers.map((a) => ({ ...a, correct: key.get(a.id), hit: key.get(a.id) === a.pick }));
  const cueHits = rows.filter((r) => r.hit && r.basis === 'cue');
  const report = { checkedAt: nowIso(), target: which, total: rows.length, blindCorrect: rows.filter((r) => r.hit).length, guessableByCue: cueHits.map((r) => ({ id: r.id, cue: r.cue || '' })), rows };
  writeJson(path.join(dir, 'verify', `blind-${which}-score.json`), report);
  console.log(`Blind test ${which}: ${report.blindCorrect}/${report.total} correct without the lesson; ${cueHits.length} guessable from cues alone`);
  cueHits.forEach((r) => console.log(`  ! ${r.id}: ${r.cue || 'cue'}`));
  const missing = [...key.keys()].filter((id) => !answers.some((a) => a.id === id));
  if (missing.length) { console.log(`  ✘ not answered: ${missing.join(', ')}`); process.exitCode = 1; }
}

// ---------- review-status / waive (publish gate on review findings) ----------
// A review is current when it was written after the content it covers. That is decided by content hash once known
// (verify/review-ledger.json), so a git clone or a copy, which resets file times, does not make reviews look stale.
function reviewState(dir, bp) {
  const vdir = path.join(dir, 'verify');
  const state = readJson(path.join(dir, 'state.json'), { history: [] });
  const waived = new Set((state.history || []).filter((h) => h.event === 'waive').map((h) => String(h.note || '').split(' | ')[0].trim()));
  const targets = [...(bp.modules || []).map((m) => m.id), ...(fs.existsSync(path.join(dir, 'extras.json')) ? ['extras'] : [])];
  const ledgerPath = path.join(vdir, 'review-ledger.json');
  const ledger = readJson(ledgerPath, {});
  let ledgerChanged = false;
  const rows = [];
  for (const t of targets) {
    const content = t === 'extras' ? path.join(dir, 'extras.json') : path.join(dir, 'modules', `${t}.json`);
    if (!fs.existsSync(content)) continue;
    const cTime = fs.statSync(content).mtimeMs;
    const cHash = sha256(fs.readFileSync(content));
    for (const [kind, file] of [['verifier', path.join(vdir, `${t}.json`)], ['quiz-auditor', path.join(vdir, `quiz-${t}.json`)]]) {
      if (kind === 'quiz-auditor' && t !== 'extras' && !(readJson(content, {}).lessons || []).some((l) => (l.quiz || []).length)) continue;
      if (!fs.existsSync(file)) { rows.push({ target: t, kind, status: 'missing', open: [] }); continue; }
      const rep = readJson(file, { findings: [] });
      const rHash = sha256(fs.readFileSync(file));
      const key = `${t}:${kind}`;
      const rec = ledger[key];
      // Same review as recorded: stale only if the content changed since. A new review: it must be newer than the content.
      const stale = rec && rec.review === rHash ? rec.content !== cHash : fs.statSync(file).mtimeMs < cTime;
      if (!stale && (!rec || rec.review !== rHash || rec.content !== cHash)) { ledger[key] = { content: cHash, review: rHash }; ledgerChanged = true; }
      const open = (rep.findings || []).filter((f) => f.severity === 'error' && !waived.has(`${t}:${f.where}`) && !waived.has(f.where));
      const warn = (rep.findings || []).filter((f) => f.severity === 'warn').length;
      rows.push({ target: t, kind, status: stale ? 'stale' : open.length ? 'open-errors' : 'ok', open, warn });
    }
  }
  if (ledgerChanged && fs.existsSync(vdir)) writeJson(ledgerPath, ledger);
  return { rows, waived: [...waived] };
}
function cmdReviewStatus(pos) {
  const dir = courseDirArg(pos);
  const bp = readJson(path.join(dir, 'blueprint.json'));
  const { rows, waived } = reviewState(dir, bp);
  for (const r of rows) {
    const mark = r.status === 'ok' ? '✔' : '✘';
    console.log(`  ${mark} ${r.target.padEnd(7)} ${r.kind.padEnd(13)} ${r.status}${r.open.length ? ` (${r.open.length} errors)` : ''}${r.warn ? `, ${r.warn} warnings` : ''}`);
    r.open.slice(0, 8).forEach((f) => console.log(`      - ${f.where}: ${f.issue || f.msg || ''}`));
  }
  if (waived.length) console.log(`  waived: ${waived.join(', ')}`);
  const bad = rows.filter((r) => r.status !== 'ok');
  if (bad.length) { console.log(`✘ review not clean: ${bad.length} review(s) missing, stale or with open errors`); process.exitCode = 1; }
  else console.log('✔ all reviews are current and have no open errors');
}
function cmdWaive(pos) {
  const dir = courseDirArg(pos);
  const where = pos[1];
  const reason = pos.slice(2).join(' ');
  if (!where || !reason) fail('usage: cf waive <courseDir> <target:where, e.g. M2:M2L3Q1> "<reason the person gave>"');
  log(dir, 'waive', `${where} | ${reason}`);
  console.log(`✔ waived ${where}. The waiver and its reason are recorded in state.json and shown at Gate 2.`);
}

// ---------- validate ----------
function cmdValidate(pos) {
  const dir = courseDirArg(pos);
  const course = readJson(path.join(dir, 'course.json'));
  const res = validateCourse(course);
  writeJson(path.join(dir, 'verify', 'validation.json'), { checkedAt: nowIso(), ...res });
  console.log(`Stats: ${JSON.stringify(res.stats)}`);
  printIssues(res);
  if (res.errors.length) { console.log('✘ validation failed'); process.exitCode = 1; }
  else console.log(`✔ validation passed${res.warnings.length ? ` with ${res.warnings.length} warnings` : ''}`);
}

// ---------- build ----------
function siteData(course, draft) {
  const clean = JSON.parse(JSON.stringify(course));
  clean.draft = draft;
  clean.sources = (clean.sources || []).map((s) => {
    const isUrl = /^https?:\/\//i.test(s.location || '');
    const internal = ['confluence', 'jira'].includes(s.kind);
    return {
      id: s.id, title: s.title, kind: s.kind, publisher: s.publisher || '', trust: s.trust,
      version: s.version || '', lastModified: s.lastModified || '',
      url: isUrl && (!internal || course.hosting === 'internal') ? s.location : '',
    };
  });
  delete clean.assessments;
  return clean;
}

function buildSite(dir, course, { out, draft }) {
  const target = out ? path.resolve(out) : path.join(dir, 'site');
  if (!fs.existsSync(path.join(TEMPLATE_DIR, 'index.html'))) fail(`site template not found at ${TEMPLATE_DIR}`);
  fs.rmSync(target, { recursive: true, force: true });
  copyDir(TEMPLATE_DIR, target);
  const json = JSON.stringify(siteData(course, draft))
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029').replace(/<\/script/gi, '<\\/script');
  writeText(path.join(target, 'course-data.js'), `window.COURSE = ${json};\n`);
  let html = fs.readFileSync(path.join(target, 'index.html'), 'utf8');
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  html = html.replace('<title>Course</title>', `<title>${esc(course.title)}</title>`)
    .replace('<html lang="en">', `<html lang="${esc(langCode(course.language))}">`);
  fs.writeFileSync(path.join(target, 'index.html'), html);
  return target;
}

function langCode(name) {
  const map = { english: 'en', hindi: 'hi', telugu: 'te', tamil: 'ta', kannada: 'kn', marathi: 'mr', bengali: 'bn', spanish: 'es', french: 'fr', german: 'de' };
  return map[String(name || '').toLowerCase()] || 'en';
}

function cmdBuild(pos, flags) {
  const dir = courseDirArg(pos);
  const course = readJson(path.join(dir, 'course.json'));
  const res = validateCourse(course);
  if (res.errors.length && !flags.force) { printIssues(res); fail('fix the errors before building (or pass --force for a preview)'); }
  const target = buildSite(dir, course, { out: flags.out, draft: course.status !== 'published' });
  console.log(`✔ site built: ${path.join(target, 'index.html')}${course.status !== 'published' ? ' (draft banner on)' : ''}`);
}

// ---------- publish ----------
async function cmdPublish(pos, flags) {
  const dir = courseDirArg(pos);
  const course = readJson(path.join(dir, 'course.json'));
  const state = readJson(path.join(dir, 'state.json'), { history: [] });
  const hist = state.history || [];
  const lastIdx = (ev) => { for (let i = hist.length - 1; i >= 0; i--) if (hist[i].event === ev) return i; return -1; };
  if (!flags.force) {
    if (lastIdx('gate1-approved') < 0) fail('Gate 1 has not been approved (cf log <dir> gate1-approved)');
    if (lastIdx('gate2-approved') < lastIdx('assembled')) fail('Gate 2 approval is missing or older than the last assemble. Get sign-off on the current content first.');
  }
  const res = validateCourse(course);
  if (res.errors.length) { printIssues(res); fail('validation errors: not publishing'); }
  if (!flags.force && fs.existsSync(path.join(dir, 'blueprint.json'))) {
    const rs = reviewState(dir, readJson(path.join(dir, 'blueprint.json')));
    const bad = rs.rows.filter((r) => r.status !== 'ok');
    if (bad.length) fail(`reviews not clean: ${bad.map((r) => `${r.target} ${r.kind} ${r.status}`).join('; ')}. Run cf review-status for detail.`);
  }
  const base = path.resolve(flags.base || process.cwd());
  const offline = !!flags.offline;
  const notes = [];
  const fp = {};
  for (const s of course.sources) {
    const r = await fingerprintSource(s, { offline, baseDir: base });
    if (r.status === 'ok') {
      s.fingerprint = r.fingerprint;
      if (r.fileList) s.fileList = r.fileList;
      if (r.lastModified) s.lastModified = s.lastModified || r.lastModified;
      s.checkedAt = today();
    } else if (r.status === 'missing') notes.push(`${s.id} not found (${r.detail || r.httpStatus})`);
    else if (r.status === 'unreachable') notes.push(`${s.id} unreachable (${r.detail}); kept its previous fingerprint`);
    fp[s.id] = { fingerprint: s.fingerprint || '', fileList: s.fileList, checkedAt: s.checkedAt, lastModified: s.lastModified };
  }
  const srcFile = path.join(dir, 'research', 'sources.json');
  if (fs.existsSync(srcFile)) {
    const all = readJson(srcFile);
    for (const s of all) if (fp[s.id]) Object.assign(s, Object.fromEntries(Object.entries(fp[s.id]).filter(([, v]) => v !== undefined)));
    writeJson(srcFile, all);
  }
  const prev = course.publishedVersion;
  const version = flags.version || (prev ? semverBump(prev, flags.bump || 'minor') : '1.0.0');
  const plan = flags.plan ? readJson(path.resolve(flags.plan)) : null;
  const changes = plan ? (plan.items || []).filter((i) => i.action !== 'keep') : [];
  const date = today();
  const months = reviewMonths(course.reviewEvery);
  course.version = version;
  course.publishedVersion = version;
  course.status = 'published';
  course.reviewedAt = date;
  course.nextReviewAt = months ? addMonths(date, months) : null;
  course.changelog = course.changelog || [];
  course.changelog.push({ version, date, summary: flags.summary || plan?.summary || (prev ? 'Updated' : 'First release'), changes });
  writeJson(path.join(dir, 'course.json'), course);
  const target = buildSite(dir, course, { draft: false });
  const arch = path.join(dir, 'archive', `v${version}`);
  fs.rmSync(arch, { recursive: true, force: true });
  copyDir(target, path.join(arch, 'site'));
  writeJson(path.join(arch, 'course.json'), course);
  log(dir, 'published', `v${version}`);
  console.log(`✔ published v${version}: ${path.join(target, 'index.html')}`);
  console.log(`  archived to ${arch}`);
  console.log(`  next review: ${course.nextReviewAt || 'when sources change'}`);
  if (offline) console.log('  ! offline: web sources were not fingerprinted, so the next health check cannot spot their changes');
  notes.forEach((n) => console.log(`  ! ${n}`));
}

// ---------- health ----------
async function cmdHealth(pos, flags) {
  const dir = courseDirArg(pos);
  const course = readJson(path.join(dir, 'course.json'));
  const base = path.resolve(flags.base || process.cwd());
  const date = today();
  const affects = new Map();
  const note = (sid, lid) => { if (!affects.has(sid)) affects.set(sid, new Set()); affects.get(sid).add(lid); };
  for (const m of course.modules || []) for (const l of m.lessons || []) {
    (l.sources || []).forEach((s) => note(s, l.id));
    (l.quiz || []).forEach((q) => (q.sources || []).forEach((s) => note(s, l.id)));
  }
  (course.finalExam?.questions || []).forEach((q) => (q.sources || []).forEach((s) => note(s, 'final exam')));
  const rows = [];
  for (const s of course.sources || []) {
    const r = await fingerprintSource(s, { offline: !!flags.offline, baseDir: base });
    let status;
    const row = { id: s.id, title: s.title, kind: s.kind, location: s.location, trust: s.trust, version: s.version || '', affects: [...(affects.get(s.id) || [])] };
    if (r.status === 'ok') {
      if (!s.fingerprint) status = 'no-baseline';
      else status = r.fingerprint === s.fingerprint ? 'unchanged' : 'changed';
      if (r.fileList && s.fileList) {
        const before = new Set(s.fileList); const after = new Set(r.fileList);
        row.added = r.fileList.filter((f) => !before.has(f));
        row.removed = s.fileList.filter((f) => !after.has(f));
      }
      if (r.lastModified) row.lastModifiedNow = r.lastModified;
    } else if (r.status === 'agent') status = 'agent-check';
    else status = r.status;
    row.status = status;
    if (r.detail) row.detail = r.detail;
    if (r.httpStatus) row.httpStatus = r.httpStatus;
    rows.push(row);
  }
  const count = (st) => rows.filter((r) => r.status === st).length;
  const affected = new Set();
  rows.filter((r) => ['changed', 'missing'].includes(r.status)).forEach((r) => r.affects.forEach((l) => affected.add(l)));
  const toCheck = new Set();
  rows.filter((r) => ['agent-check', 'unreachable', 'no-baseline', 'skipped'].includes(r.status)).forEach((r) => r.affects.forEach((l) => toCheck.add(l)));
  const val = validateCourse(course);
  const overdue = course.nextReviewAt ? course.nextReviewAt < date : false;
  const health = {
    courseId: course.id, title: course.title, version: course.publishedVersion || course.version, status: course.status,
    checkedAt: date, reviewedAt: course.reviewedAt, nextReviewAt: course.nextReviewAt, overdue,
    daysSinceReview: course.reviewedAt ? daysBetween(course.reviewedAt, date) : null,
    summary: { unchanged: count('unchanged'), changed: count('changed'), missing: count('missing'), unreachable: count('unreachable'), agentCheck: count('agent-check'), noBaseline: count('no-baseline'), skipped: count('skipped') },
    affectedLessons: [...affected], lessonsToCheck: [...toCheck].filter((l) => !affected.has(l)),
    totalLessons: (course.modules || []).reduce((n, m) => n + (m.lessons || []).length, 0),
    validation: { errors: val.errors.length, warnings: val.warnings.length },
    sources: rows,
  };
  const outDir = path.join(dir, 'review', date);
  writeJson(path.join(outDir, 'health.json'), health);
  let md = `# Health check: ${course.title} v${health.version}\n\nChecked ${date}. Last reviewed ${course.reviewedAt || 'never'}${health.daysSinceReview != null ? ` (${health.daysSinceReview} days ago)` : ''}. Next review ${course.nextReviewAt || 'not set'}${overdue ? ' — **overdue**' : ''}.\n\n`;
  md += `| Unchanged | Changed | Missing / broken | Unreachable | Needs agent check | No baseline |\n|---|---|---|---|---|---|\n| ${health.summary.unchanged} | ${health.summary.changed} | ${health.summary.missing} | ${health.summary.unreachable} | ${health.summary.agentCheck} | ${health.summary.noBaseline} |\n\n`;
  md += `Lessons affected: ${health.affectedLessons.length} of ${health.totalLessons}${health.affectedLessons.length ? ` (${health.affectedLessons.join(', ')})` : ''}\n\n`;
  if (health.lessonsToCheck.length) md += `Lessons to check by hand or with MCP tools: ${health.lessonsToCheck.join(', ')}\n\n`;
  md += `## Sources that need attention\n\n`;
  const attention = rows.filter((r) => r.status !== 'unchanged');
  if (!attention.length) md += `None.\n`;
  for (const r of attention) {
    md += `- **${r.id}** ${r.title} — ${r.status}${r.detail ? ` (${r.detail})` : ''}${r.added?.length ? `; new files: ${r.added.slice(0, 10).join(', ')}` : ''}${r.removed?.length ? `; removed: ${r.removed.slice(0, 10).join(', ')}` : ''}. Feeds: ${r.affects.join(', ') || 'nothing'}\n`;
  }
  writeText(path.join(outDir, 'health.md'), md);
  console.log(JSON.stringify({ report: path.join(outDir, 'health.md'), ...health, sources: undefined }, null, 2));
}

// ---------- status ----------
function cmdStatus(pos) {
  const root = path.resolve(pos[0] || 'courses');
  if (!fs.existsSync(root)) { console.log(`No courses yet (looked in ${root}).`); return; }
  const date = today();
  const rows = [];
  for (const d of fs.readdirSync(root, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = path.join(root, d.name);
    if (!fs.existsSync(path.join(dir, 'state.json'))) continue; // not a course workspace
    const c = readJson(path.join(dir, 'course.json'), null);
    const st = readJson(path.join(dir, 'state.json'), {});
    const b = readJson(path.join(dir, 'brief.json'), {});
    rows.push({
      id: d.name,
      title: c?.title || b.topic || d.name,
      type: c?.courseType || b.courseType || '',
      depth: c?.depth || b.depth || '',
      version: c?.publishedVersion || '—',
      stage: st.stage || '',
      reviewedAt: c?.reviewedAt || '—',
      nextReviewAt: c?.nextReviewAt || '—',
      due: c?.nextReviewAt ? (c.nextReviewAt < date ? 'OVERDUE' : daysBetween(date, c.nextReviewAt) <= 30 ? 'soon' : '') : '',
    });
  }
  if (!rows.length) { console.log(`No courses yet (looked in ${root}).`); return; }
  console.table(rows);
}

// ---------- eval ----------
function cmdEval(pos, flags) {
  const [sub, ...args] = pos;
  const tick = (ok) => (ok ? '✔' : '✘');
  if (sub === 'gates') {
    const res = evals.runGates({ only: args.length ? args : null });
    for (const r of res) {
      console.log(`  ${tick(r.pass)} ${r.id.padEnd(30)} ${r.what}`);
      r.problems.forEach((p) => console.log(`      - ${p}`));
    }
    const bad = res.filter((r) => !r.pass).length;
    console.log(bad ? `✘ gate evals: ${bad} of ${res.length} failed` : `✔ gate evals: all ${res.length} passed`);
    if (bad) process.exitCode = 1;
  } else if (sub === 'selftest') {
    const res = evals.selftest();
    for (const r of res) console.log(`  ${tick(r.pass)} ${r.id.padEnd(24)} ${r.kind.padEnd(5)} ${r.detail || ''}`);
    const bad = res.filter((r) => !r.pass).length;
    console.log(bad ? `✘ scorer selftest: ${bad} of ${res.length} failed` : `✔ scorer selftest: all ${res.length} passed (good references pass, bad ones fail)`);
    if (bad) process.exitCode = 1;
  } else if (sub === 'list') {
    evals.listCases().forEach((c) => console.log(`  ${c.id.padEnd(24)} ${c.agent.padEnd(15)} ${c.what}`));
  } else if (sub === 'prepare') {
    const { runDir, items } = evals.prepare({ ids: args, out: flags.out, trials: Math.max(1, parseInt(flags.trials || '1', 10)) });
    console.log(JSON.stringify({ runDir, dispatch: items.map((i) => ({ agent: i.agent, task: i.task })) }, null, 2));
    console.log(`Dispatch each agent with the contents of its task.md as the prompt, then run: cf eval score ${runDir}`);
  } else if (sub === 'score') {
    if (!args[0]) fail('give the run folder from cf eval prepare');
    const { card } = evals.score(args[0], { baseline: flags.baseline });
    for (const c of card.cases) console.log(`  ${c.pendingGrades ? '…' : tick(c.pass)} ${c.id.padEnd(24)} ${c.passed}/${c.trials}${c.pendingGrades ? `  needs grading (${c.pendingGrades}): dispatch eval-grader with grade-task.md` : ''}${c.failing.length ? `  failing: ${c.failing.join('; ')}` : ''}`);
    if (card.regressions.length) console.log(`  ✘ regressions against the baseline: ${card.regressions.join(', ')}`);
    console.log(`Scorecard: ${path.join(card.runDir, 'scorecard.md')}${card.baseline ? '' : ' (no baseline yet: cf eval accept to keep this one)'}`);
    if (card.cases.some((c) => c.pendingGrades)) console.log('  … grading pending: dispatch course-factory:eval-grader for each grade-task.md, then score again');
    if (card.cases.some((c) => !c.pass) || card.regressions.length) process.exitCode = 1;
  } else if (sub === 'accept') {
    if (!args[0]) fail('give the run folder');
    console.log(`✔ baseline written: ${evals.accept(args[0], { baseline: flags.baseline })}`);
  } else if (sub === 'trail') {
    const dir = courseDirArg(args);
    const res = evals.trail(dir);
    for (const r of res) console.log(`  ${r.ok ? '✔' : r.level === 'error' ? '✘' : '!'} ${r.name}${!r.ok && r.detail ? `: ${r.detail}` : ''}`);
    const bad = res.filter((r) => !r.ok && r.level === 'error').length;
    console.log(bad ? `✘ trail: ${bad} process error(s)` : '✔ trail: the process was followed');
    if (bad) process.exitCode = 1;
  } else if (sub === 'e2e-prepare') {
    const r = evals.e2ePrepare(flags.out);
    console.log(JSON.stringify(r, null, 2));
    console.log(`Run /course-factory:new-course ${r.brief} (the course lands in courses/orion-release-readiness), then: cf eval e2e-score courses/orion-release-readiness`);
  } else if (sub === 'e2e-score') {
    const res = evals.e2eScore(courseDirArg(args));
    for (const r of res) console.log(`  ${r.pass ? '✔' : r.required ? '✘' : '!'} ${r.name}${!r.pass && r.detail ? `: ${r.detail}` : ''}`);
    const bad = res.filter((r) => r.required && !r.pass).length;
    console.log(bad ? `✘ end-to-end: ${bad} check(s) failed` : '✔ end-to-end: passed');
    if (bad) process.exitCode = 1;
  } else {
    fail('usage: cf eval gates|selftest|list|prepare|score|accept|trail|e2e-prepare|e2e-score (see cf help)');
  }
}

// ---------- main ----------
const [cmd, ...rest] = process.argv.slice(2);
const { pos, flags } = parseArgs(rest);
const run = {
  init: () => cmdInit(pos, flags),
  sources: () => cmdSources(pos),
  blueprint: () => cmdBlueprint(pos),
  assemble: () => cmdAssemble(pos),
  check: () => cmdCheck(pos),
  validate: () => cmdValidate(pos),
  'ui-check': () => cmdUiCheck(pos),
  'quiz-blind': () => cmdQuizBlind(pos),
  'quiz-score': () => cmdQuizScore(pos),
  'review-status': () => cmdReviewStatus(pos),
  waive: () => cmdWaive(pos),
  build: () => cmdBuild(pos, flags),
  publish: () => cmdPublish(pos, flags),
  health: () => cmdHealth(pos, flags),
  status: () => cmdStatus(pos),
  eval: () => cmdEval(pos, flags),
  log: () => {
    const dir = courseDirArg(pos);
    if (!pos[1]) fail('give an event name, e.g. gate1-approved');
    const s = log(dir, pos[1], pos.slice(2).join(' '));
    console.log(`✔ logged ${pos[1]}; stage is now ${s.stage}`);
  },
  help: () => console.log(HELP),
};
if (!cmd || !run[cmd]) { console.log(HELP); process.exit(cmd ? 1 : 0); }
try {
  await run[cmd]();
} catch (e) {
  fail(e.message);
}
