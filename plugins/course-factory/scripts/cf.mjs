#!/usr/bin/env node
// Course Factory command-line tool. No dependencies; needs Node 18+ (Claude Code already requires it).
// Usage: node cf.mjs <command> [args]   — run `node cf.mjs help` for the list.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import {
  readJson, writeJson, writeText, today, nowIso, addMonths, daysBetween, reviewMonths,
  slugify, copyDir, semverBump, parseArgs, fail, sha256,
} from './lib/util.mjs';
import { TIERS, validateBrief } from './lib/rules.mjs';
import * as design from './lib/design.mjs';
import { validateCourse } from './lib/validate.mjs';
import { fingerprintSource } from './lib/fingerprint.mjs';
import { uiCheck } from './lib/uicheck.mjs';
import { isBlocked, trustCap, RULES as QRULES } from './lib/quality.mjs';
import * as evals from './lib/evals.mjs';
import * as mem from './lib/memory.mjs';
import * as dep from './lib/deploy.mjs';
import * as onb from './lib/onboarding.mjs';
import * as usage from './lib/usage.mjs';
import * as contrib from './lib/contributions.mjs';
import { quizFitFindings, quizLabel, withQuizStyle } from './lib/quizfit.mjs';
import * as gen from './lib/generic.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_DIR = path.join(SCRIPT_DIR, '..', 'site-template');

const HELP = `Course Factory CLI

  init <brief.json> [--root courses] [--id slug] [--force]   create a course workspace from a brief
  sources <courseDir>                                        merge research/sources-*.json into research/sources.json
  blueprint <courseDir>                                      check blueprint.json and write blueprint.md
  assemble <courseDir> [--sample]                            merge blueprint, modules and extras into course.json
                                                             (--sample: only the sample, for the sample gate preview)
  check <courseDir> <M1|extras>                              check one module file (or extras.json) before assembly
  validate <courseDir>                                       run the guardrail checks (exit 1 on errors)
  ui-check <courseDir> [M1 …]                                presentation checks for the ui-designer agent (warnings only)
  quiz-blind <courseDir> <M1|extras>                         export stems and options only, for the blind-answer test
  quiz-score <courseDir> <M1|extras>                         score the blind answers against the key
  review-status <courseDir>                                  are verifier and quiz-auditor reviews present, current and clean?
  waive <courseDir> <target:where> "<reason>"                record a person's decision to accept one finding
  design <courseDir> [--accent blue|violet|teal|green|amber|rose|slate|#hex] [--font sans|serif|system]
         [--text-size standard|large] [--motion full|reduced] [--site-name "Team name"] [--notes "layout wishes"]
                                                             show or change the site's look (checked for contrast);
                                                             notes go to the course memory's style rules
  generic-notes <courseDir> [--on | --off] [--company "Contoso"] [--ask "your delivery lead"]
                                                             show or change the notes on generic content in a course for one
                                                             company or need: each lesson is judged, and a generic one says
                                                             so and who to ask; the rule is saved in memory
  build <courseDir> [--out dir] [--force] [--open [--lesson ID]]
                                                             build the static site into <courseDir>/site; --open opens it
                                                             (an open draft tab reloads by itself on every rebuild)
  publish <courseDir> [--bump minor|major|patch] [--version x.y.z]
          [--summary "..."] [--plan change-plan.json] [--offline] [--base dir] [--no-open]
                                                             fingerprint sources, set version, build, archive,
                                                             then open the published site in the browser
  health <courseDir> [--offline] [--base dir]                check sources for changes (Review & update)
  feedback <courseDir> [file.json|folder …]                  add learners' feedback files (from the site's "Give feedback"
                                                             page) and write feedback/summary.md for Review & update
  contributions <courseDir> [file.json|folder …]             add readers' suggestions (the site's "Suggest content" form)
                                                             and list them; writes contributions/inbox.md
  contributions <courseDir> accept|decline|later C1 ["why"]  record the person's decision (declining needs a reason)
  contributions <courseDir> check --plan change-plan.json    is every accepted suggestion used and credited? (publish runs it too)
  contributions <courseDir> uncredit C1                      take a contributor's name off, also from released versions' history
  status [root]                                              list courses and when each is due for review
  usage <courseDir> [--inr-rate 92] [--since ISO] [--until ISO] [--claude-dir dir] [--json]
                                                             tokens used and approximate cost (USD and INR) for this build,
                                                             or the latest Review & update run, by phase, agent and model,
                                                             from Claude Code's transcripts on this machine (publish prints it too)
  log <courseDir> <event> [note]                             record a stage or gate decision in state.json
                                                             (gates: gate1-approved, sample-approved, gate2-approved, plan-approved)

Project onboarding
  intake [--topic T] [--type general|certification|project] [--depth demo|quick|standard|deep] [--browser chrome|default] [--no-open] [--out dir]
                                                             open the course brief form (the default way to start), prefilled
  intake --find [--in dir]                                   the newest saved course-brief-*.json (Downloads by default)
  open <courseDir|file.html> [--lesson ID | --page route] [--browser chrome|default] [--no-open]
                                                             open a course preview for review: Chrome if installed, else the
                                                             default browser (COURSE_FACTORY_BROWSER=default skips Chrome)
  materials <brief.json|courseDir>                           the materials checklist: what was given, what to ask for,
                                                             recordings that need transcripts, the tech stack for primers

Share (after publishing; nothing is uploaded by these commands)
  deploy-check <courseDir> [--target t] [--access-controlled] [--allow-draft]
                                                             is it safe to share there? published, clean, no secrets or
                                                             local paths, hosting policy vs the host's visibility
  bundle <courseDir> [--out file.html] [--embed-mermaid | --mermaid-file mermaid.min.js]
                                                             the whole course as one HTML file (email, Teams, LMS, offline)
  package <courseDir> --target github-pages|vercel|netlify|cloudflare|gitlab-pages|static|zip [--access-controlled]
                                                             a ready-to-upload folder (or a verified zip) with DEPLOY.md
  log <courseDir> deployed "<target> <url> v<version>"       record where the course is live

Memory (preferences and decisions, never facts; plain Markdown you can edit)
  note <courseDir> <section> "text"                          add to the course's memory.md
                                                             sections: purpose, decisions, style, feedback, questions, roadmap
  note factory <section> "text" [--root courses]             add to factory-memory.md (all courses)
                                                             sections: about, audiences, preferences, lessons, roadmap
  memory <courseDir> | memory factory [--root courses]       print the digest agents get in their prompts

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
  'sample-approved': 'build', 'review-start': 'review', 'plan-approved': 'rebuild', hold: 'on-hold',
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
  brief.governance = { hosting: 'internal', clientData: false, reviewEvery: '6m', sampleGate: 'module', ...(brief.governance || {}) };
  if (brief.governance.clientData) brief.governance.hosting = 'internal';
  brief.audience = { level: 'intermediate', ...brief.audience };
  brief.assessments = { furtherReading: true, ...(brief.assessments || {}) };
  // Demo: one short module for showing the factory. No final exam or exercises, and no Sample gate on the whole course
  // (Gate 2 reviews it); a lesson-level Sample gate still works on a two-lesson demo.
  if (brief.depth === 'demo') {
    brief.assessments = { ...brief.assessments, finalExam: false, exercises: false };
    if (brief.governance.sampleGate === 'module') { brief.governance.sampleGate = 'off'; warnings.push('demo: the Sample gate is off, because the one module is the whole course; Gate 2 reviews it'); }
  }
  brief.language = brief.language || 'English';
  if (brief.courseType === 'project') brief.onboarding = onb.onboardingDefaults(brief);
  const id = flags.id ? slugify(flags.id) : slugify(brief.topic);
  const root = path.resolve(flags.root || 'courses');
  // Generic-content notes: on for a course about one company, client or need, unless the brief or factory memory says off
  if (typeof brief.genericNotes?.on !== 'boolean' && !gen.isCompanySpecific(brief)) warnings.push('generic-content notes are off: if the topic, outcome or notes are about one company or a special need, turn them on with cf generic-notes <courseDir> --on --company "<name>"');
  brief.genericNotes = gen.noteDefaults(brief, gen.notePreference(mem.readSections(mem.factoryMemoryPath(root), mem.FACTORY_SECTIONS)?.preferences));
  const dir = path.join(root, id);
  if (fs.existsSync(path.join(dir, 'course.json')) && !flags.force) {
    fail(`a course already exists at ${dir}. Use Review & update for it, or pass --id to start a separate course.`);
  }
  for (const sub of ['research', 'modules', 'verify', 'review', 'archive']) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  writeJson(path.join(dir, 'brief.json'), brief);
  if (!fs.existsSync(path.join(dir, 'state.json'))) writeJson(path.join(dir, 'state.json'), { courseId: id, createdAt: nowIso(), stage: 'research', history: [] });
  log(dir, 'init', briefPath);
  const madeCourseMem = mem.ensureMemory(mem.courseMemoryPath(dir), mem.courseMemoryTemplate(brief, id));
  const factoryMem = mem.factoryMemoryPath(root);
  const madeFactoryMem = mem.ensureMemory(factoryMem, mem.factoryMemoryTemplate());
  // UI and layout wishes from the brief form become style rules that the ui-designer and writers follow
  if (madeCourseMem && String(brief.style?.uiNotes || '').trim()) mem.addNote(mem.courseMemoryPath(dir), mem.COURSE_SECTIONS, 'style', `From the brief (look and layout): ${brief.style.uiNotes}`, mem.courseMemoryTemplate(brief, id));
  if (brief.genericNotes.on) saveNoteRule(dir, brief, factoryMem);
  const ob = brief.onboarding ? { timeBudgetHours: brief.onboarding.timeBudgetHours, techStack: brief.onboarding.techStack, primers: brief.onboarding.primers !== false, materials: onb.materialsReport(brief) } : undefined;
  console.log(JSON.stringify({ courseDir: dir, courseId: id, depth: brief.depth, tier: TIERS[brief.depth], sampleGate: brief.governance.sampleGate, design: design.designSummary(brief.style || {}), genericNotes: brief.genericNotes.on ? gen.noteHeading(brief.genericNotes) : 'off', onboarding: ob,
    memory: { course: mem.courseMemoryPath(dir), factory: factoryMem, created: [madeCourseMem && 'course', madeFactoryMem && 'factory'].filter(Boolean) }, warnings }, null, 2));
}

// ---------- onboarding materials checklist ----------
// ---------- intake: the brief form is the default way to start a course ----------
const INTAKE_FORM = path.join(SCRIPT_DIR, '..', 'ui', 'intake.html');
// Opens a local file with the system's default app, without a shell (paths may hold spaces or &)
function openFile(file) {
  const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [file]] : process.platform === 'darwin' ? ['open', [file]] : ['xdg-open', [file]];
  const r = spawnSync(cmd, args, { stdio: 'ignore', timeout: 8000, windowsHide: true });
  return !r.error; // explorer.exe exits 1 even when it opened the file
}
// Pages the person looks at (the brief form, previews for review) open in Chrome when it is installed,
// otherwise in the default browser. --browser default (or COURSE_FACTORY_BROWSER=default) skips Chrome.
function findChrome() {
  const env = process.env;
  if (process.platform === 'win32') {
    return [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean)
      .map((d) => path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe')).find((p) => fs.existsSync(p)) || '';
  }
  if (process.platform === 'darwin') {
    return ['/Applications/Google Chrome.app', path.join(os.homedir(), 'Applications', 'Google Chrome.app')].find((p) => fs.existsSync(p)) || '';
  }
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const r = spawnSync('which', [name], { encoding: 'utf8' });
    if (!r.error && r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return '';
}
function openPage(file, { hash = '', browser } = {}) {
  if (process.env.CF_NO_OPEN) return { opened: false, skipped: true }; // tests and scheduled checks never launch a browser
  const want = String(browser || process.env.COURSE_FACTORY_BROWSER || 'chrome').toLowerCase();
  const chrome = want === 'default' ? '' : findChrome();
  if (chrome) {
    const url = pathToFileURL(file).href + (hash ? `#${hash}` : ''); // Chrome keeps the #page; the system opener may drop it
    if (process.platform === 'darwin') {
      const r = spawnSync('open', ['-a', chrome, url], { stdio: 'ignore', timeout: 8000 });
      if (!r.error && r.status === 0) return { opened: true, via: 'Chrome', withPage: !!hash };
    } else {
      try {
        const child = spawn(chrome, [url], { detached: true, stdio: 'ignore', windowsHide: false });
        child.on('error', () => {}); child.unref();
        return { opened: true, via: 'Chrome', withPage: !!hash };
      } catch { /* fall back to the default browser */ }
    }
  }
  return { opened: openFile(file), via: want === 'default' ? 'the default browser' : 'the default browser (Chrome not found)', withPage: false };
}

// cf open <courseDir|file> [--lesson ID | --page route]: open a built course site (or any page) for review
function cmdOpen(pos, flags) {
  const p = pos[0] ? path.resolve(pos[0]) : fail('give a course folder (opens its site) or an .html file');
  let file = p;
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
    file = path.join(p, 'site', 'index.html');
    if (!fs.existsSync(file)) fail(`no site yet in ${p}: run cf build ${pos[0]} first`);
  } else if (!fs.existsSync(p)) fail(`not found: ${p}`);
  openSite(file, flags);
}
// Opens a built site (or page) on a lesson or route: shared by cf open, cf build --open and cf publish
function openSite(file, flags) {
  const hash = flags.lesson ? `/lesson/${flags.lesson}` : flags.page ? `/${String(flags.page).replace(/^#?\/?/, '')}` : '';
  const r = flags['no-open'] ? { skipped: true } : openPage(file, { hash, browser: flags.browser });
  if (r.skipped) { console.log(`Open in a browser: ${pathToFileURL(file).href}${hash ? `#${hash}` : ''}`); return; }
  if (!r.opened) { console.log(`Could not open a browser. Open this file: ${file}${hash ? ` (then go to ${hash.slice(1)})` : ''}`); return; }
  console.log(`✔ opened in ${r.via}: ${file}`);
  if (hash && !r.withPage) console.log(`  it opens on the home page: go to ${flags.lesson ? `lesson ${flags.lesson}` : hash.slice(1)} from there`);
}

function cmdIntake(pos, flags) {
  if (flags.find) {
    const dirs = flags.in ? [path.resolve(String(flags.in))] : [path.join(os.homedir(), 'Downloads'), process.cwd(), path.resolve('courses', '_briefs')];
    const found = [];
    for (const d of dirs) {
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d)) if (/^course-brief-.*\.json$/i.test(f)) { const p = path.join(d, f); found.push({ p, t: fs.statSync(p).mtimeMs }); }
    }
    if (!found.length) { console.log(`No saved brief (course-brief-*.json) in ${dirs.join(', ')}. Ask the person where they saved it.`); return; }
    found.sort((a, b) => b.t - a.t);
    console.log(`✔ newest brief: ${found[0].p} (saved ${new Date(found[0].t).toISOString().replace('T', ' ').slice(0, 16)} UTC)`);
    if (found.length > 1) console.log(`  older: ${found.slice(1, 4).map((x) => path.basename(x.p)).join(', ')}`);
    return;
  }
  if (!fs.existsSync(INTAKE_FORM)) fail(`intake form not found at ${INTAKE_FORM}`);
  const pre = {};
  if (flags.topic) pre.topic = String(flags.topic);
  if (flags.type) { if (!['general', 'certification', 'project'].includes(flags.type)) fail('--type is general, certification or project'); pre.courseType = flags.type; }
  if (flags.depth) { if (!TIERS[flags.depth]) fail(`--depth is ${Object.keys(TIERS).join(', ')}`); pre.depth = flags.depth; }
  // A prefilled copy beside the briefs: Windows drops ?query and #hash when it opens a local file
  const outDir = path.resolve(String(flags.out || path.join('courses', '_briefs')));
  fs.mkdirSync(outDir, { recursive: true });
  const target = path.join(outDir, 'intake.html');
  const html = fs.readFileSync(INTAKE_FORM, 'utf8').replace('</head>', `<script>window.CF_PREFILL = ${JSON.stringify(pre).replace(/</g, '\\u003c')};</script>\n</head>`);
  fs.writeFileSync(target, html);
  const r = flags['no-open'] ? { opened: false } : openPage(target, { browser: flags.browser });
  console.log(r.opened ? `✔ opened the course brief form in ${r.via}: ${target}` : `Open the course brief form in a browser: ${target}`);
  if (Object.keys(pre).length) console.log(`  prefilled: ${Object.keys(pre).join(', ')}`);
  console.log('  When the person has saved it, run: cf intake --find  (looks for the newest course-brief-*.json in Downloads)');
}

function cmdMaterials(pos) {
  const p = pos[0] ? path.resolve(pos[0]) : fail('give a course folder or a brief.json');
  const brief = readJson(fs.statSync(p).isDirectory() ? path.join(p, 'brief.json') : p);
  const r = onb.materialsReport(brief);
  const o = brief.onboarding || {};
  console.log(`Onboarding materials for "${brief.topic}"${o.timeBudgetHours ? ` · time budget ${onb.minutesLabel(Math.round(o.timeBudgetHours * 60))}` : ''}`);
  console.log('\nHave:');
  if (!r.have.length && !r.other.length) console.log('  (nothing listed yet)');
  r.have.forEach((h) => h.items.forEach((i) => console.log(`  ✔ ${h.label}: ${i.title ? `${i.title} — ` : ''}${i.location} [${i.format}]`)));
  r.other.forEach((i) => console.log(`  ✔ Other: ${i.title ? `${i.title} — ` : ''}${i.location} [${i.format}]`));
  console.log('\nAsk for (not given yet):');
  r.missing.forEach((m) => console.log(`  ☐ ${m.label}  (${m.why})`));
  if (r.recordingsWithoutTranscript.length) console.log(`\nRecordings the factory cannot watch: ${r.recordingsWithoutTranscript.join('; ')}. Ask for their transcripts (.vtt from Teams, Zoom or Stream); the course can still link to them.`);
  console.log(`\nTech stack for primers: ${(o.techStack || []).join(', ') || '(none listed)'}${o.primers === false ? ' (primers off)' : ''}`);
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
      if (contrib.isContributionSource(s.location)) { problems.push(`${f}: ${s.id} is a reader's contribution (${s.location}); find the source behind it and cite that`); continue; }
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
  // Question style per lesson: scenario, direct or none, decided lesson by lesson and shown at Gate 1
  const fit = quizFitFindings((bp.modules || []).flatMap((m) => (m.lessons || []).map((l) => ({ id: l.id, title: l.title, quizStyle: l.quizStyle, quizWhy: l.quizWhy, count: Number(l.mcqs) || 0 }))), { assessments: brief.assessments || {}, requireStyle: true });
  fit.errors.forEach((e) => errors.push(`${e.where}: ${e.msg}. ${e.fix}`)); fit.warnings.forEach((w) => warnings.push(`${w.where}: ${w.msg}`));
  // Generic or company-specific content, judged lesson by lesson and shown at Gate 1
  const gn = brief.genericNotes?.on === true ? brief.genericNotes : null;
  const bpLessons = (bp.modules || []).flatMap((m) => m.lessons || []);
  gen.scopeFindings(bpLessons, sources, gn).forEach((e) => errors.push(`${e.where}: ${e.msg}. ${e.fix}`));
  const scopeCount = Object.fromEntries(gen.SCOPES.map((s) => [s, bpLessons.filter((l) => l.scope === s).length]));
  const styleCount = { scenario: 0, direct: 0, none: 0 };
  for (const m of bp.modules || []) for (const l of m.lessons || []) if (styleCount[l.quizStyle] !== undefined) styleCount[l.quizStyle]++;
  const nMod = (bp.modules || []).length;
  if (tier) {
    const sizeOut = tier.strict ? errors : warnings;
    if (nMod < tier.modules[0] || nMod > tier.modules[1]) sizeOut.push(`${nMod} modules; ${tier.modules[0] === tier.modules[1] ? tier.modules[0] : tier.modules.join('–')} ${tier.strict ? 'allowed' : 'expected'} for ${tier.label}`);
    if (lessons < tier.lessons[0] || lessons > tier.lessons[1]) sizeOut.push(`${lessons} lessons; ${tier.lessons.join('–')} ${tier.strict ? 'allowed' : 'expected'} for ${tier.label}`);
    if (tier.maxMinutes) {
      const total = onb.coreMinutesFromBlueprint(bp);
      if (total > tier.maxMinutes) errors.push(`a ${tier.label.toLowerCase()} takes at most ${tier.maxMinutes} minutes (reading plus one minute per question); this plan takes ${total}. Shorten the lesson or drop a question`);
    }
    if (tier.finalExam === 0 && Number(bp.extras?.finalExam?.questions) > 0) errors.push(`a ${tier.label.toLowerCase()} has no final exam`);
  }
  if (weakLessons.length) warnings.push(`no high-trust source for: ${weakLessons.join(', ')}`);
  if (brief.assessments?.furtherReading) {
    for (const m of bp.modules || []) {
      const fr = m.furtherReading || [];
      if (fr.length < 1 || fr.length > 2) warnings.push(`${m.id}: pick 1-2 further-reading sources (original works) in furtherReading; it has ${fr.length}`);
      for (const id of fr) {
        const s = sources.get(id);
        if (!s) errors.push(`${m.id}: further-reading source ${id} is not in research/sources.json`);
        else if (s.trust !== 'high') warnings.push(`${m.id}: further-reading source ${id} is ${s.trust} trust; it should be an original, high-trust work`);
      }
    }
  }

  // Project onboarding: fit the time budget; primers are 101 or refresher links for the tech stack.
  const ob = brief.onboarding;
  const coreMin = onb.coreMinutesFromBlueprint(bp);
  let primerRes = null;
  if (ob) {
    const e2 = []; const w2 = [];
    onb.budgetCheck(coreMin, ob.timeBudgetHours, 'blueprint', e2, w2);
    e2.forEach((x) => errors.push(x.msg)); w2.forEach((x) => warnings.push(x.msg));
    if (ob.primers !== false) {
      primerRes = onb.checkPrimers(bp.primers || [], sources, { techStack: ob.techStack || [], moduleIds: new Set((bp.modules || []).map((m) => m.id)) });
      primerRes.errors.forEach((x) => errors.push(`${x.where}: ${x.msg}`)); primerRes.warnings.forEach((x) => warnings.push(`${x.where}: ${x.msg}`));
    }
  }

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
  md += `**Questions by lesson:** ${styleCount.scenario} scenario, ${styleCount.direct} direct, ${styleCount.none} with none. Change any lesson's style here at Gate 1.\n\n`;
  if (gn) md += `**Generic content:** ${scopeCount.generic} lessons are generic, ${scopeCount.mixed} mix both, ${scopeCount.specific} are ${gn.notSpecificTo}-specific, ${scopeCount.neutral} need no note. Generic and mixed lessons will say "${gen.noteHeading(gn)}" (or similar) and point learners to ${gn.ask}. Change any lesson's call here at Gate 1.\n\n`;
  md += `## Learning objectives\n\n`;
  (bp.objectives || []).forEach((o) => { md += `- **${o.id}** ${o.text}\n`; });
  md += `\n## Outline\n`;
  for (const m of bp.modules || []) {
    md += `\n### ${m.id} · ${m.title}${m.weight ? ` (${m.weight}% of exam)` : ''}\n\n`;
    if (m.summary) md += `${m.summary}\n\n`;
    md += `| Lesson | Min | Objectives | Sources | Questions${gn ? ' | Content' : ''}${bp.courseType === 'project' ? ' | Roles' : ''} |\n|---|---|---|---|---|${gn ? '---|' : ''}${bp.courseType === 'project' ? '---|' : ''}\n`;
    for (const l of m.lessons || []) {
      md += `| ${l.id} ${l.title} | ${l.minutes || ''} | ${(l.objectives || []).join(', ')} | ${trustCount(l.sources || [])} | ${quizLabel(l)}${gn ? ` | ${l.scope || '?'}${l.scope === 'neutral' && l.scopeWhy ? `: ${l.scopeWhy}` : ''}` : ''}${bp.courseType === 'project' ? ` | ${(l.roles || []).join(', ') || 'All'}` : ''} |\n`;
    }
    if ((m.furtherReading || []).length) {
      md += `\n**Further reading:** ${m.furtherReading.map((id) => { const s = sources.get(id); return s ? `${s.title}${s.authors ? `, ${s.authors}` : ''}${s.published ? ` (${String(s.published).slice(0, 4)})` : ''}` : id; }).join('; ')}\n`;
    }
  }
  if (ob) {
    const rep = onb.materialsReport(brief);
    md += `\n## Onboarding\n\n`;
    md += `- **Time:** the core course takes about ${onb.minutesLabel(coreMin)} (reading plus questions); the budget is ${ob.timeBudgetHours ? onb.minutesLabel(Math.round(ob.timeBudgetHours * 60)) : 'not set'}.`;
    if (primerRes) md += ` Primers add ${onb.minutesLabel(primerRes.minutes)} for learners who need them.`;
    md += `\n- **Materials used:** ${rep.have.map((h) => `${h.label.split(':')[0]} (${h.items.length})`).join(', ') || 'none listed'}${rep.other.length ? `, other (${rep.other.length})` : ''}\n`;
    if (rep.missing.length) md += `- **Not given** (the course will not cover these unless you add them): ${rep.missing.map((m) => m.label.split(':')[0]).join('; ')}\n`;
    if (rep.recordingsWithoutTranscript.length) md += `- **Recordings without transcripts** (linked, not used for content): ${rep.recordingsWithoutTranscript.join('; ')}\n`;
    if ((bp.primers || []).length) {
      md += `\n### Before you start: primers\n\n| Topic | Level | Resource | Time | Why |\n|---|---|---|---|---|\n`;
      for (const p of bp.primers) { const s = sources.get(p.source); md += `| ${p.topic} | ${p.level} | ${s ? `${s.title}${s.publisher ? ` (${s.publisher})` : ''}` : p.source} | ${p.minutes ? onb.minutesLabel(Number(p.minutes)) : '?'} | ${p.why || ''} |\n`; }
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
  console.log(JSON.stringify({ blueprint: path.join(dir, 'blueprint.md'), modules: nMod, lessons, lessonMcqs: mcqs, questionStyles: styleCount, ...(gn ? { content: scopeCount } : {}), finalExam: fxq, learnerMinutes: minutes,
    ...(ob ? { coreMinutes: coreMin, timeBudgetMinutes: Math.round((ob.timeBudgetHours || 0) * 60), primers: (bp.primers || []).length, primerMinutes: primerRes?.minutes || 0 } : {}), errors, warnings }, null, 2));
  if (errors.length) process.exitCode = 1;
  else log(dir, 'blueprint-written');
}

// ---------- assemble ----------
// ---------- sample gate ----------
// After Gate 1, one module (or one lesson) is written, laid out and reviewed, and the person approves it before the rest is written.
function sampleInfo(dir) {
  const brief = readJson(path.join(dir, 'brief.json'), {});
  const mode = brief.governance?.sampleGate || 'off';
  const bp = readJson(path.join(dir, 'blueprint.json'), { modules: [] });
  const m = (bp.modules || [])[0];
  const hist = readJson(path.join(dir, 'state.json'), { history: [] }).history || [];
  return { mode, module: m?.id, lesson: m?.lessons?.[0]?.id, approved: hist.some((h) => h.event === 'sample-approved') };
}
function sampleGateErrors(dir, which, mod) {
  const s = sampleInfo(dir);
  if (s.mode === 'off' || s.approved) return [];
  const msg = `the sample gate is not approved yet: write and review ${s.mode === 'lesson' ? `lesson ${s.lesson}` : `module ${s.module}`} first, then log sample-approved once the person signs off`;
  if (which !== s.module) return [{ code: 'sample-gate', where: which, msg }];
  if (s.mode === 'lesson') {
    const extra = (mod?.lessons || []).map((l) => l.id).filter((id) => id !== s.lesson);
    if (extra.length) return [{ code: 'sample-gate', where: which, msg: `only ${s.lesson} may be written before the sample gate; found ${extra.join(', ')}` }];
  }
  return [];
}

function cmdAssemble(pos, flags = {}) {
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
    if (flags.sample && m.id !== sampleInfo(dir).module) continue;
    const mod = readJson(f);
    if (mod.id !== m.id) fail(`${f} has id ${mod.id}, expected ${m.id}`);
    if (m.weight != null && mod.weight == null) mod.weight = m.weight;
    withQuizStyle(mod, m);
    gen.withScope(mod, m);
    modules.push(mod);
  }
  const sample = sampleInfo(dir);
  if (flags.sample) {
    if (sample.mode === 'off') fail('this course has no sample gate (brief governance.sampleGate is off)');
    if (!modules.length) fail(`write modules/${sample.module}.json first`);
  } else {
    if (sample.mode !== 'off' && !sample.approved) fail(`the sample gate is not approved: build the preview with cf assemble ${dir} --sample, show it, then log sample-approved`);
    if (missing.length) fail(`module files missing: ${missing.join(', ')}`);
  }
  const extras = flags.sample ? {} : readJson(path.join(dir, 'extras.json'), {});
  const used = new Set();
  const add = (arr) => (arr || []).forEach((s) => used.add(s));
  for (const m of modules) for (const l of m.lessons || []) { add(l.sources); (l.quiz || []).forEach((q) => add(q.sources)); }
  for (const m of modules) add((m.furtherReading || []).map((r) => r.source));
  const primers = flags.sample ? [] : (bp.primers || []);
  add(primers.map((p) => p.source));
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
    // uiNotes are layout wishes for the writers (copied to memory), not something the site shows
    style: Object.fromEntries(Object.entries({ theme: 'auto', ...(brief.style || {}) }).filter(([k]) => k !== 'uiNotes')),
    ...(brief.genericNotes ? { genericNotes: brief.genericNotes } : {}),
    flashcards: !!(bp.extras?.flashcards || brief.assessments?.flashcards),
    hosting: g.clientData ? 'internal' : (g.hosting || 'internal'),
    clientData: !!g.clientData,
    reviewEvery: g.reviewEvery || '6m',
    // Where learners send the feedback file from the site's "Give feedback" page (optional)
    ...(brief.feedback?.email ? { feedback: { email: String(brief.feedback.email).trim() } } : {}),
    modules,
    glossary: extras.glossary || [],
    cheatSheet: extras.cheatSheet || null,
    finalExam: extras.finalExam || null,
    capstone: extras.capstone || null,
    ...(primers.length ? { primers } : {}),
    ...(brief.onboarding ? { onboarding: {
      timeBudgetHours: brief.onboarding.timeBudgetHours || null,
      primers: brief.onboarding.primers !== false,
      techStack: brief.onboarding.techStack || [],
      // Links learners keep open while they work: only web links, never local paths.
      links: (brief.onboarding.materials || []).filter((m) => /^https:\/\//i.test(m.location || '')).map((m) => ({ kind: m.kind, title: m.title || '', url: m.location, format: onb.materialFormat(m) })),
    } } : {}),
    sources,
    version: prev?.version || '0.0.0',
    publishedVersion: prev?.publishedVersion || null,
    status: flags.sample ? 'sample' : 'draft',
    builtAt: today(),
    reviewedAt: prev?.reviewedAt || null,
    nextReviewAt: prev?.nextReviewAt || null,
    changelog: prev?.changelog || [],
  };
  writeJson(path.join(dir, 'course.json'), course);
  const res = validateCourse(course);
  if (flags.sample) { res.errors = res.errors.filter((e) => !COURSE_LEVEL.has(e.code)); res.warnings = res.warnings.filter((w) => !COURSE_LEVEL.has(w.code)); }
  writeJson(path.join(dir, 'verify', 'validation.json'), { checkedAt: nowIso(), ...res });
  log(dir, flags.sample ? 'sample-assembled' : 'assembled', flags.sample ? sample.module : '');
  if (flags.sample) console.log(`  sample preview: ${sample.mode === 'lesson' ? `lesson ${sample.lesson}` : `module ${sample.module}`} only; course-level checks wait for the full build`);
  console.log(`✔ course.json assembled: ${res.stats.modules} modules, ${res.stats.lessons} lessons, ${res.stats.mcqs} MCQs, ${res.stats.learnerMinutes} min, ${res.stats.sources} sources (${allSources.length - sources.length} unused dropped)`);
  console.log(`  validation: ${res.errors.length} errors, ${res.warnings.length} warnings (verify/validation.json)`);
}

// ---------- check (one module or extras, before assembly) ----------
const COURSE_LEVEL = new Set(['quiz-none-share', 'primer-missing', 'primer-total', 'near-time-budget', 'depth-modules', 'depth-lessons', 'objective-uncovered', 'objective-untested', 'source-unused', 'final-exam-missing', 'cheat-sheet-missing', 'answer-position', 'cue-length-share', 'cue-short-share', 'high-trust-share', 'slop-dashes', 'slop-word', 'source-blocked', 'source-trust-cap', 'source-trust-reason', 'source-publisher', 'source-old']);
function cmdCheck(pos) {
  const dir = courseDirArg(pos);
  const which = pos[1];
  if (!which) fail('give a module id (M1) or "extras"');
  const bp = readJson(path.join(dir, 'blueprint.json'));
  const brief = readJson(path.join(dir, 'brief.json'), {});
  const sources = readJson(path.join(dir, 'research', 'sources.json'), []);
  const base = { id: bp.courseId, title: bp.title, depth: bp.depth, objectives: bp.objectives, sources, assessments: brief.assessments || {}, genericNotes: brief.genericNotes, modules: [] };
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
      withQuizStyle(mod, planned);
      gen.withScope(mod, planned);
    }
    course = { ...base, modules: [mod] };
  }
  const res = validateCourse(course);
  res.errors.push(...sampleGateErrors(dir, which, course.modules[0]));
  const placeholder = (x) => which === 'extras' && /\bM0L0\b|\bM0\b/.test(x.where);
  res.warnings = res.warnings.filter((w) => !COURSE_LEVEL.has(w.code) && !placeholder(w));
  res.errors = res.errors.filter((e) => !COURSE_LEVEL.has(e.code) && !placeholder(e));
  printIssues(res);
  if (res.errors.length) { console.log(`✘ ${which} has errors`); process.exitCode = 1; }
  else {
    console.log(`✔ ${which} passes${res.warnings.length ? ` with ${res.warnings.length} warnings` : ''}`);
    const hist = readJson(path.join(dir, 'state.json'), { history: [] }).history || [];
    if (!hist.some((h) => h.event === 'checked' && h.note === which)) log(dir, 'checked', which);
  }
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
// The quiz audit reads only lessons and questions, so its record also keeps a hash of the lessons: an edit elsewhere in the
// module (further reading, the summary) leaves it current, while the verifier, which checks everything, must look again.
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
      const lHash = kind === 'quiz-auditor' && t !== 'extras' ? sha256(JSON.stringify(readJson(content, {}).lessons || [])) : null;
      // Same review as recorded: stale only if the content it covers changed since. A new review: it must be newer than the content.
      const stale = rec && rec.review === rHash ? rec.content !== cHash && !(lHash && rec.lessons === lHash) : fs.statSync(file).mtimeMs < cTime;
      if (!stale && (!rec || rec.review !== rHash || rec.content !== cHash || (lHash && rec.lessons !== lHash))) {
        ledger[key] = { content: cHash, review: rHash, ...(lHash ? { lessons: lHash } : {}) };
        ledgerChanged = true;
      }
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
// Certificate of completion: Standard (2-4 hours) and Deep dive (8+ hours) courses have one; assessments.certificate: false turns it off
const CERT_DEPTHS = ['standard', 'deep'];
const hasCertificate = (course) => CERT_DEPTHS.includes(course.depth) && course.assessments?.certificate !== false;
function siteData(course, draft) {
  const clean = JSON.parse(JSON.stringify(course));
  clean.draft = draft;
  clean.sources = (clean.sources || []).map((s) => {
    const isUrl = /^https?:\/\//i.test(s.location || '');
    const internal = ['confluence', 'jira'].includes(s.kind);
    return {
      id: s.id, title: s.title, kind: s.kind, publisher: s.publisher || '', trust: s.trust,
      authors: s.authors || '', published: s.published || '', role: s.role || '',
      version: s.version || '', lastModified: s.lastModified || '',
      url: isUrl && (!internal || course.hosting === 'internal') ? s.location : '',
    };
  });
  clean.certificate = hasCertificate(course);
  clean.design = design.siteDesign(course.style || {});
  delete clean.assessments;
  if (clean.onboarding && course.hosting === 'public') clean.onboarding.links = [];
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
  // Drafts and samples reload themselves in an open tab when they are rebuilt (app.js watches this stamp).
  // Published sites carry no stamp, so an open draft tab also switches to the published site.
  if (draft) writeText(path.join(target, 'build-stamp.js'), `window.CF_BUILD_STAMP = ${JSON.stringify(`${new Date().toISOString()}-${Math.random().toString(36).slice(2, 8)}`)};\n`);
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
  if (course.status === 'sample') res.errors = res.errors.filter((e) => !COURSE_LEVEL.has(e.code));
  if (res.errors.length && !flags.force) { printIssues(res); fail('fix the errors before building (or pass --force for a preview)'); }
  const draft = course.status === 'sample' ? 'sample' : course.status !== 'published';
  const target = buildSite(dir, course, { out: flags.out, draft });
  console.log(`✔ site built: ${path.join(target, 'index.html')}${draft === 'sample' ? ' (sample preview for the sample gate)' : draft ? ' (draft banner on)' : ''}`);
  console.log(`  design: ${design.designSummary(course.style || {})}`);
  if (hasCertificate(course)) console.log('  certificate of completion: on (unlocks when every lesson is done)');
  else if (CERT_DEPTHS.includes(course.depth)) console.log('  certificate of completion: off (the brief turns it off)');
  if (draft) console.log('  a tab already showing this draft reloads by itself, on the same page');
  if (flags.open) openSite(path.join(target, 'index.html'), flags);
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
    const sm = sampleInfo(dir);
    if (sm.mode !== 'off' && !sm.approved) fail('the Sample gate has not been approved (cf log <dir> sample-approved after the person signs off on the sample)');
    if (course.status === 'sample') fail('course.json is a sample preview: run cf assemble without --sample first');
    if (lastIdx('gate2-approved') < lastIdx('assembled')) fail('Gate 2 approval is missing or older than the last assemble. Get sign-off on the current content first.');
  }
  const res = validateCourse(course);
  if (res.errors.length) { printIssues(res); fail('validation errors: not publishing'); }
  const plan = flags.plan ? readJson(path.resolve(flags.plan)) : null;
  const ledger = contrib.loadLedger(dir);
  const credit = contrib.planFindings(ledger, plan);
  if (credit.length) { printIssues({ errors: credit, warnings: [] }); fail('reader contributions are not settled: not publishing'); }
  if (!flags.force && fs.existsSync(path.join(dir, 'blueprint.json'))) {
    const rs = reviewState(dir, readJson(path.join(dir, 'blueprint.json')));
    const bad = rs.rows.filter((r) => r.status !== 'ok');
    if (bad.length) fail(`reviews not clean: ${bad.map((r) => `${r.target} ${r.kind} ${r.status}`).join('; ')}. Run cf review-status for detail.`);
  }
  // The process trail audit (cf eval trail) runs before every publish: research → blueprint → gates → clean reviews
  if (!flags.force) {
    const audit = evals.trail(dir);
    const bad = audit.filter((t) => !t.ok && t.level === 'error');
    audit.filter((t) => !t.ok && t.level === 'warn').forEach((t) => console.log(`  ! trail: ${t.name}${t.detail ? ` (${t.detail})` : ''}`));
    if (bad.length) { bad.forEach((t) => console.log(`  ✘ trail: ${t.name}${t.detail ? ` (${t.detail})` : ''}`)); fail('the process trail is not clean: not publishing. Fix the steps above (cf eval trail <courseDir> shows the full audit).'); }
    console.log(`✔ process trail: ${audit.filter((t) => t.ok).length} of ${audit.length} checks pass${bad.length ? '' : ', no errors'}`);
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
  const changes = contrib.creditChanges(ledger, plan ? (plan.items || []).filter((i) => i.action !== 'keep') : []);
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
  contrib.markPublished(dir, course, changes, version);
  const credited = changes.flatMap((c) => c.contributors || []);
  log(dir, 'published', `v${version}`);
  console.log(`✔ published v${version}: ${path.join(target, 'index.html')}`);
  console.log(`  archived to ${arch}`);
  if (credited.length) console.log(`  credited in What's new: ${credited.map((c) => `${c.name || 'a reader'} (${c.id})`).join(', ')}`);
  console.log(`  next review: ${course.nextReviewAt || 'when sources change'}`);
  if (offline) console.log('  ! offline: web sources were not fingerprinted, so the next health check cannot spot their changes');
  notes.forEach((n) => console.log(`  ! ${n}`));
  usageReport(dir, flags, version); // for the course creator's reference; never blocks publishing
  openSite(path.join(target, 'index.html'), flags); // the finished course opens by itself (--no-open skips it)
}

// ---------- usage ----------
function usageReport(dir, flags, version) {
  try {
    const pricing = usage.loadPricing();
    if (flags['inr-rate'] !== undefined && !(Number(flags['inr-rate']) > 0)) fail('--inr-rate must be a positive number, e.g. --inr-rate 92');
    pricing.usdToInr = { ...pricing.usdToInr, ...usage.inrRate(pricing, flags['inr-rate']) };
    const r = usage.collect(dir, { claudeDir: usage.claudeDir(flags['claude-dir']), since: flags.since, until: flags.until, pricing });
    const { dir: out, md } = usage.writeReport(dir, r, { version });
    if (flags.json) console.log(JSON.stringify(r, null, 2));
    else console.log(`\n${md}\n\n  report saved to ${path.join(out, version ? `v${version}.md` : 'latest.md')}`);
    return r;
  } catch (e) {
    console.log(`  ! token and cost report skipped: ${e.message}`);
    return null;
  }
}
function cmdUsage(pos, flags) {
  const dir = courseDirArg(pos);
  usageReport(dir, flags);
}

// The .json files named on the command line, and those directly inside any folder named
function jsonFiles(inputs) {
  const files = [];
  for (const p of inputs.map((x) => path.resolve(x))) {
    if (!fs.existsSync(p)) { console.log(`  ! not found: ${p}`); continue; }
    if (fs.statSync(p).isDirectory()) fs.readdirSync(p).filter((f) => /\.json$/i.test(f)).forEach((f) => files.push(path.join(p, f)));
    else files.push(p);
  }
  return files;
}

// ---------- contributions: readers' corrections and additions from the site's "Suggest content" form ----------
function cmdContributions(pos, flags) {
  const dir = courseDirArg(pos);
  const course = readJson(path.join(dir, 'course.json'));
  const [action, id, ...rest] = pos.slice(1);
  if (contrib.DECISIONS[action]) {
    if (!id) fail(`which one? e.g. cf contributions <courseDir> ${action} C1`);
    const it = contrib.decide(dir, course, action, id, rest.join(' '));
    log(dir, `contribution-${it.status}`, `${id}${rest.length ? ` | ${rest.join(' ')}` : ''}`);
    console.log(`✔ ${id} ${it.status}${it.status === 'accepted' ? `: add "contributions": ["${id}"] to the change-plan item that uses it, ${it.name ? `so ${it.name} is credited` : "so the history says a reader suggested it"}` : ''}`);
    return;
  }
  if (action === 'uncredit') {
    if (!id) fail('which one? e.g. cf contributions <courseDir> uncredit C1');
    const published = contrib.uncredit(dir, course, id);
    log(dir, 'contribution-uncredited', id);
    console.log(`✔ ${id}: name removed${published ? '. Run cf build and share the site again to take it off the live copy; archive/ and copies already shared still hold it' : ''}`);
    return;
  }
  if (action === 'check') {
    if (flags.plan === true) fail('give the plan file: --plan review/<date>/change-plan.json');
    const errors = contrib.planFindings(contrib.loadLedger(dir), flags.plan ? readJson(path.resolve(flags.plan)) : null);
    printIssues({ errors, warnings: [] });
    if (errors.length) { console.log('✘ contributions are not settled'); process.exitCode = 1; } else console.log('✔ every accepted contribution is used and credited');
    return;
  }
  const inputs = pos.slice(1);
  const r = contrib.importFiles(dir, course, jsonFiles(inputs));
  r.skipped.forEach((x) => console.log(`  ! ${x}`));
  if (r.added || r.updated) log(dir, 'contributions', `${r.added} new, ${r.updated} updated`);
  const n = (s) => r.ledger.items.filter((x) => x.status === s).length;
  console.log(`✔ contributions: ${r.ledger.items.length}${inputs.length ? ` (${r.added} new, ${r.updated} updated)` : ''}: ${n('new')} to decide, ${n('accepted')} accepted, ${n('later')} for later, ${n('published')} published, ${n('declined')} declined`);
  for (const c of r.ledger.items.filter((x) => x.status === 'new')) console.log(`  ${c.id} ${c.type}${c.lesson ? ` ${c.lesson}` : ''} from ${c.name || 'a reader (no credit asked)'}: ${c.text.replace(/\s+/g, ' ').slice(0, 100)}`);
  console.log(`  read them in ${path.join(dir, 'contributions', 'inbox.md')}`);
}

// ---------- feedback: learners' feedback files from the site's "Give feedback" page ----------
// cf feedback <courseDir> [file.json|folder …]: copy new files into feedback/responses/, then summarise them all
function cmdFeedback(pos, flags) {
  const dir = courseDirArg(pos);
  const course = readJson(path.join(dir, 'course.json'));
  const respDir = path.join(dir, 'feedback', 'responses');
  fs.mkdirSync(respDir, { recursive: true });
  const inputs = pos.slice(1);
  const files = jsonFiles(inputs);
  let added = 0, updated = 0;
  const skipped = [];
  for (const f of files) {
    let r;
    try { r = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { skipped.push(`${path.basename(f)}: not JSON`); continue; }
    if (r?.kind !== 'course-factory-feedback') { skipped.push(`${path.basename(f)}: not a course feedback file`); continue; }
    if (r.course !== course.id) { skipped.push(`${path.basename(f)}: for another course (${r.course})`); continue; }
    const rid = String(r.respondent || '').replace(/[^a-z0-9]/gi, '').slice(0, 24) || sha256(JSON.stringify(r)).slice(0, 12);
    const target = path.join(respDir, `${rid}.json`);
    const old = readJson(target, null);
    if (old && String(old.date || '') > String(r.date || '')) continue; // keep the newer file from the same learner
    if (old) updated++; else added++;
    writeJson(target, r);
  }
  skipped.forEach((x) => console.log(`  ! skipped ${x}`));
  const all = fs.readdirSync(respDir).filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(respDir, f)));
  const sum = feedbackSummary(course, all);
  writeJson(path.join(dir, 'feedback', 'summary.json'), sum);
  writeText(path.join(dir, 'feedback', 'summary.md'), feedbackMarkdown(course, sum));
  if (added || updated) log(dir, 'feedback', `${all.length} responses (${added} new${updated ? `, ${updated} updated` : ''})`);
  console.log(`✔ feedback: ${all.length} response(s)${inputs.length ? ` (${added} new, ${updated} updated)` : ''}. Summary: ${path.join(dir, 'feedback', 'summary.md')}`);
  if (sum.rating.n) console.log(`  overall rating ${sum.rating.avg} / 5 from ${sum.rating.n}`);
  sum.flags.forEach((x) => console.log(`  ! ${x.where}: ${x.issue}`));
}
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
function feedbackSummary(course, all) {
  const qIndex = {}, lIndex = {};
  for (const m of course.modules || []) for (const l of m.lessons || []) {
    lIndex[l.id] = { module: m.id, title: l.title };
    for (const q of l.quiz || []) qIndex[q.id] = { lesson: l.id, stem: q.stem || q.question || '', correct: (q.options || []).filter((o) => o.correct).map((o) => o.id) };
  }
  const ratings = all.map((r) => Number(r.rating)).filter((n) => n >= 1 && n <= 5);
  const lessons = {}, quiz = {};
  for (const r of all) {
    for (const [lid, f] of Object.entries(r.lessons || {})) {
      const L = (lessons[lid] = lessons[lid] || { title: lIndex[lid]?.title || '(no longer in the course)', done: 0, yes: 0, no: 0, comments: [] });
      if (f.done) L.done++;
      if (f.helpful === true) L.yes++; else if (f.helpful === false) L.no++;
      if (f.comment) L.comments.push({ helpful: f.helpful, text: String(f.comment).slice(0, 1000) });
    }
    for (const [qid, a] of Object.entries(r.quiz || {})) {
      const known = qIndex[qid];
      const Q = (quiz[qid] = quiz[qid] || { lesson: known?.lesson || a.lesson || '', stem: known?.stem || '', n: 0, right: 0, picks: {} });
      Q.n++;
      const right = known ? known.correct.includes(a.first) : !!a.correct; // score against today's answer key when the question still exists
      if (right) Q.right++;
      Q.picks[a.first] = (Q.picks[a.first] || 0) + 1;
    }
  }
  const flags = [];
  for (const [lid, L] of Object.entries(lessons)) {
    const n = L.yes + L.no;
    if (n >= 3 && L.yes / n < 0.6) flags.push({ where: lid, kind: 'lesson', issue: `only ${pct(L.yes, n)}% found it helpful (${L.yes} of ${n})` });
  }
  for (const [qid, Q] of Object.entries(quiz)) {
    Q.firstTryPct = pct(Q.right, Q.n);
    if (Q.n >= 3 && Q.right / Q.n < 0.4) {
      const top = Object.entries(Q.picks).sort((a, b) => b[1] - a[1])[0];
      const wrongTop = top && !(qIndex[qid]?.correct || []).includes(top[0]);
      flags.push({ where: qid, kind: 'question', issue: `only ${Q.firstTryPct}% right first time (${Q.right} of ${Q.n})${wrongTop ? `; most picked ${top[0]}: check the lesson covers it and the key is right` : ': unclear, or not covered in the lesson'}` });
    } else if (Q.n >= 5 && Q.right === Q.n) flags.push({ where: qid, kind: 'question', issue: `everyone got it right first time (${Q.n}): may be too easy to guess` });
  }
  const exams = all.map((r) => r.exam?.first).filter((n) => typeof n === 'number');
  const versions = [...new Set(all.map((r) => r.version).filter(Boolean))];
  return {
    course: course.id, updated: today(), responses: all.length, versions,
    completed: all.filter((r) => r.progress && r.progress.total && r.progress.done >= r.progress.total).length,
    rating: { n: ratings.length, avg: ratings.length ? Math.round((10 * ratings.reduce((a, b) => a + b, 0)) / ratings.length) / 10 : null },
    exam: { n: exams.length, avgFirst: exams.length ? Math.round(exams.reduce((a, b) => a + b, 0) / exams.length) : null },
    worked: all.map((r) => r.worked).filter(Boolean).map((t) => String(t).slice(0, 2000)),
    change: all.map((r) => r.change).filter(Boolean).map((t) => String(t).slice(0, 2000)),
    lessons, quiz, flags,
  };
}
function feedbackMarkdown(course, s) {
  let md = `# Learner feedback: ${course.title}\n\nUpdated ${s.updated}. ${s.responses} response(s)${s.versions.length ? ` on version ${s.versions.join(', ')}` : ''}; ${s.completed} finished every lesson.\n`;
  md += `Overall rating: ${s.rating.n ? `${s.rating.avg} / 5 from ${s.rating.n}` : 'none given'}.${s.exam.n ? ` Final exam, first attempt: ${s.exam.avgFirst}% on average (${s.exam.n}).` : ''}\n\n`;
  md += `## Needs attention\n\n${s.flags.length ? s.flags.map((f) => `- **${f.where}** (${f.kind}): ${f.issue}`).join('\n') : '- Nothing flagged yet. Flags need at least 3 answers or ratings on the same item.'}\n\n`;
  md += '## What should change (learners\' words)\n\n' + (s.change.length ? s.change.map((t) => `- ${t.replace(/\s+/g, ' ')}`).join('\n') : '- (none)') + '\n\n';
  md += '## What worked\n\n' + (s.worked.length ? s.worked.map((t) => `- ${t.replace(/\s+/g, ' ')}`).join('\n') : '- (none)') + '\n\n';
  md += '## Lessons\n\n| Lesson | Done | Helpful | Comments |\n|---|---|---|---|\n';
  for (const [lid, L] of Object.entries(s.lessons)) md += `| ${lid} ${L.title.replace(/\|/g, '/')} | ${L.done} | ${L.yes + L.no ? `${L.yes} of ${L.yes + L.no}` : '–'} | ${L.comments.map((c) => c.text.replace(/\s+/g, ' ').replace(/\|/g, '/')).join(' / ') || ''} |\n`;
  md += '\n## Quiz questions, first attempt\n\n| Question | Lesson | Right first time | Answers |\n|---|---|---|---|\n';
  for (const [qid, Q] of Object.entries(s.quiz).sort((a, b) => a[1].firstTryPct - b[1].firstTryPct)) md += `| ${qid} | ${Q.lesson} | ${Q.firstTryPct}% | ${Q.n} |\n`;
  return md;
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
// Where the course was last deployed, from `cf log <dir> deployed "<target> <url> v<version>"`; flags a live copy older than the published version.
function liveAt(st, c) {
  const last = [...(st.history || [])].reverse().find((h) => h.event === 'deployed');
  if (!last) return '—';
  const [target, where, ver] = String(last.note || '').split(/\s+/);
  const v = (ver || '').replace(/^v/, '');
  const stale = c?.publishedVersion && v && v !== c.publishedVersion ? ` (v${v}, update it)` : '';
  return `${where || target || 'yes'}${stale}`;
}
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
      live: liveAt(st, c),
    });
  }
  if (!rows.length) { console.log(`No courses yet (looked in ${root}).`); return; }
  console.table(rows);
}

// ---------- memory ----------
function memTarget(pos, flags) {
  if (pos[0] === 'factory') return { file: mem.factoryMemoryPath(flags.root || 'courses'), sections: mem.FACTORY_SECTIONS, template: mem.factoryMemoryTemplate(), rest: pos.slice(1) };
  const dir = courseDirArg(pos);
  const brief = readJson(path.join(dir, 'brief.json'), {});
  return { file: mem.courseMemoryPath(dir), sections: mem.COURSE_SECTIONS, template: mem.courseMemoryTemplate(brief, path.basename(dir)), rest: pos.slice(1), dir };
}
// ---------- design: change the look of a course after the brief (accent, font, text size, motion, site name) ----------
const DESIGN_FLAGS = { accent: 'accent', font: 'font', 'text-size': 'textSize', motion: 'motion', 'site-name': 'siteName', notes: 'uiNotes' };
function cmdDesign(pos, flags) {
  const dir = courseDirArg(pos);
  const briefFile = path.join(dir, 'brief.json');
  const brief = readJson(briefFile);
  const next = { ...(brief.style || {}) };
  let changed = 0;
  for (const [flag, key] of Object.entries(DESIGN_FLAGS)) if (flags[flag] !== undefined && flags[flag] !== true) { next[key] = String(flags[flag]); changed++; }
  if (changed) {
    const bad = design.designFindings(next);
    if (bad.length) { printIssues({ errors: bad, warnings: [] }); fail('design not changed'); }
    if (next.uiNotes && mem.looksSecret(next.uiNotes)) fail('those notes look like they contain a credential; memory never stores secrets');
    brief.style = next;
    writeJson(briefFile, brief);
    if (flags.notes && flags.notes !== true) mem.addNote(mem.courseMemoryPath(dir), mem.COURSE_SECTIONS, 'style', `Look and layout: ${flags.notes}`, mem.courseMemoryTemplate(brief, path.basename(dir)));
    log(dir, 'design', design.designSummary(next));
    console.log(`✔ design updated: ${design.designSummary(next)}`);
    console.log('  run cf assemble, then cf build, to see it (an open draft tab reloads by itself); after Gate 2 the new look needs Gate 2 again');
  } else {
    console.log(`Design: ${design.designSummary(next)}`);
    console.log(`  accents: ${Object.keys(design.ACCENTS).join(', ')}, or a hex colour with ${design.MIN_CONTRAST}:1 contrast`);
    for (const [k, v] of Object.entries(design.DESIGN_OPTIONS)) console.log(`  ${k}: ${v.join(', ')}`);
  }
}

// ---------- generic-content notes ----------
// Saves the rule where later sessions look for it: the course's style rules, and factory memory for company-specific courses.
// A rule already there is left alone, so a line the person edited wins.
function saveNoteRule(dir, brief, factoryFile) {
  const courseFile = mem.courseMemoryPath(dir);
  const rule = gen.courseRule(brief.genericNotes);
  const saved = [];
  const before = gen.latestRule(mem.readSections(courseFile, mem.COURSE_SECTIONS)?.style);
  if (!before?.startsWith(rule)) {
    mem.addNote(courseFile, mem.COURSE_SECTIONS, 'style', before ? `${rule} (Replaces the earlier rule.)` : rule, mem.courseMemoryTemplate(brief, path.basename(dir)));
    saved.push('course memory');
  }
  if (!gen.notePreference(mem.readSections(factoryFile, mem.FACTORY_SECTIONS)?.preferences)) {
    mem.addNote(factoryFile, mem.FACTORY_SECTIONS, 'preferences', gen.FACTORY_RULE, mem.factoryMemoryTemplate());
    saved.push('factory memory');
  }
  return saved;
}
function cmdGenericNotes(pos, flags) {
  const dir = courseDirArg(pos);
  const briefFile = path.join(dir, 'brief.json');
  const brief = readJson(briefFile);
  if (flags.on && flags.off) fail('use --on or --off, not both');
  for (const f of ['company', 'ask']) if (flags[f] === true) fail(`--${f} needs a value`);
  if (['on', 'off', 'company', 'ask'].some((f) => flags[f] !== undefined)) {
    const given = { ...(brief.genericNotes || {}) };
    if (flags.off) given.on = false;
    else if (flags.on || given.on === undefined) given.on = true;
    if (flags.company !== undefined) given.notSpecificTo = String(flags.company);
    if (flags.ask !== undefined) given.ask = String(flags.ask);
    const next = gen.noteDefaults({ ...brief, genericNotes: given });
    const bad = gen.noteSettingErrors(next);
    if (bad.length) fail(bad.join('\n  - '));
    brief.genericNotes = next;
    writeJson(briefFile, brief);
    let saved = [];
    if (next.on) saved = saveNoteRule(dir, brief, mem.factoryMemoryPath(path.dirname(dir)));
    else if (gen.latestRule(mem.readSections(mem.courseMemoryPath(dir), mem.COURSE_SECTIONS)?.style)) {
      mem.addNote(mem.courseMemoryPath(dir), mem.COURSE_SECTIONS, 'style', `${gen.MEMORY_KEY} off for this course (replaces the earlier rule).`, mem.courseMemoryTemplate(brief, path.basename(dir)));
      saved = ['course memory'];
    }
    log(dir, 'generic-notes', next.on ? gen.noteHeading(next) : 'off');
    console.log(`✔ generic-content notes updated${saved.length ? `; saved in ${saved.join(' and ')}` : ''}`);
  }
  const gn = brief.genericNotes;
  if (!gn?.on) { console.log(`Generic-content notes: off${!gn && gen.isCompanySpecific(brief) ? ' (this course is company-specific and predates the rule: turn it on with --on)' : ''}`); return; }
  console.log(`Generic-content notes: on\n  heading: ${gen.noteHeading(gn)}\n  who to ask: ${gn.ask}`);
  const mods = path.join(dir, 'modules');
  const sources = readJson(path.join(dir, 'research', 'sources.json'), []);
  const planned = new Map((readJson(path.join(dir, 'blueprint.json'), {}).modules || []).map((m) => [m.id, m]));
  const modules = fs.existsSync(mods) ? fs.readdirSync(mods).filter((f) => /^M\d+\.json$/.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((f) => readJson(path.join(mods, f))) : [];
  modules.forEach((m) => gen.withScope(m, planned.get(m.id)));
  const todo = gen.genericFindings({ genericNotes: gn, sources, modules });
  if (todo.length) printIssues({ errors: todo, warnings: [] });
  else if (modules.length) console.log('✔ every lesson written so far is judged, and the generic ones carry a note');
}

function cmdNote(pos, flags) {
  const t = memTarget(pos, flags);
  const [key, ...words] = t.rest;
  if (!key || !words.length) fail(`usage: cf note <courseDir|factory> <section> "text"   sections: ${t.sections.map(([k]) => k).join(', ')}`);
  try {
    const line = mem.addNote(t.file, t.sections, key, words.join(' '), t.template);
    console.log(`✔ noted in ${path.relative(process.cwd(), t.file) || t.file} (${key}): ${line.slice(2)}`);
  } catch (e) { fail(e.message); }
}
function cmdMemory(pos, flags) {
  let factoryFile; let course = null; let courseFile = null;
  if (pos[0] === 'factory') factoryFile = mem.factoryMemoryPath(flags.root || 'courses');
  else {
    const dir = courseDirArg(pos);
    courseFile = mem.courseMemoryPath(dir);
    course = mem.readSections(courseFile, mem.COURSE_SECTIONS);
    factoryFile = mem.factoryMemoryPath(flags.root || path.dirname(dir));
  }
  const factory = mem.readSections(factoryFile, mem.FACTORY_SECTIONS);
  console.log(`Memory digest (files: ${[courseFile, factoryFile].filter((f) => f && fs.existsSync(f)).join(', ') || 'none yet'})\n`);
  process.stdout.write(mem.digest({ factory, course }));
  if (pos[0] === 'factory' && factory?.roadmap?.length) console.log(`\n### Course roadmap\n${factory.roadmap.map((r) => `- ${r}`).join('\n')}`);
}

// ---------- deploy ----------
function printCheck(r) {
  console.log(`Deploy check: ${r.course ? `${r.course.title} v${r.course.version}` : ''} → ${r.host || r.target} (${r.visibility || '?'}${r.internal ? ', internal course' : ''})`);
  r.errors.forEach((e) => console.log(`  ✘ ${e}`));
  r.warnings.forEach((w) => console.log(`  ! ${w}`));
  r.info.forEach((i) => console.log(`  · ${i}`));
  if (r.tools && Object.keys(r.tools).length) console.log(`  tools: ${Object.entries(r.tools).map(([k, v]) => `${k} ${v ? 'found' : 'not found'}`).join(', ')}`);
}
function deployGuard(dir, target, flags) {
  const r = dep.deployCheck(dir, target, { accessControlled: !!flags['access-controlled'], allowDraft: !!flags['allow-draft'] });
  printCheck(r);
  if (!r.ok) fail('not ready to share: fix the items above');
  return r;
}
function cmdDeployCheck(pos, flags) {
  const dir = courseDirArg(pos);
  const r = dep.deployCheck(dir, flags.target || 'bundle', { accessControlled: !!flags['access-controlled'], allowDraft: !!flags['allow-draft'] });
  printCheck(r);
  console.log(r.ok ? '✔ ready to share' : '✘ not ready to share');
  if (!r.ok) process.exitCode = 1;
}
async function cmdBundle(pos, flags) {
  const dir = courseDirArg(pos);
  const r = deployGuard(dir, 'bundle', flags);
  const b = await dep.bundle(dir, { out: flags.out, embedMermaid: !!flags['embed-mermaid'], mermaidFile: flags['mermaid-file'], noindex: r.internal });
  console.log(`✔ single-file course: ${b.file} (${Math.round(b.bytes / 1024)} KB; ${b.mermaid}; verified: no local file references)`);
}
async function cmdPackage(pos, flags) {
  const dir = courseDirArg(pos);
  const target = flags.target;
  if (!target || target === 'bundle') fail(`give --target ${Object.keys(dep.TARGETS).filter((t) => t !== 'bundle').join('|')} (for one HTML file use cf bundle)`);
  const r = deployGuard(dir, target, flags);
  const p = dep.packageFor(dir, target, { internal: r.internal });
  if (p.zip) console.log(`✔ zip verified: ${p.entries} files → ${p.zip}`);
  else console.log(`✔ package for ${r.host}: ${p.root} (${p.files} files; next steps in ${p.stepsFile})`);
  p.steps.forEach((s) => console.log(`  - ${s}`));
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
  design: () => cmdDesign(pos, flags),
  sources: () => cmdSources(pos),
  blueprint: () => cmdBlueprint(pos),
  assemble: () => cmdAssemble(pos, flags),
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
  usage: () => cmdUsage(pos, flags),
  eval: () => cmdEval(pos, flags),
  note: () => cmdNote(pos, flags),
  'generic-notes': () => cmdGenericNotes(pos, flags),
  'deploy-check': () => cmdDeployCheck(pos, flags),
  bundle: () => cmdBundle(pos, flags),
  intake: () => cmdIntake(pos, flags),
  open: () => cmdOpen(pos, flags),
  feedback: () => cmdFeedback(pos, flags),
  contributions: () => cmdContributions(pos, flags),
  materials: () => cmdMaterials(pos),
  package: () => cmdPackage(pos, flags),
  memory: () => cmdMemory(pos, flags),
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
