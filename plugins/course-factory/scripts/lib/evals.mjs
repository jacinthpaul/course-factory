// Course Factory evals: checks that the factory's gates, agents and skills give the right output.
//   gates     deterministic: a known-good course passes, and planted defects trip the expected checks
//   selftest  deterministic: each agent scorer passes a reference good output and fails a reference bad one
//   prepare   set up agent cases (fixture course + task prompt) for the run-evals skill to dispatch
//   score     score the agents' outputs against ground truth, merge rubric grades, compare with a baseline
//   trail     audit a real course's process trail (gates, reviews, publish order)
//   e2e       prepare and score a full new-course run on the Orion fixture brief
// Ground truth lives in evals/agents/<case>/expected.json and is never copied into a run folder.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readJson, writeJson, writeText, copyDir, today, nowIso, semverBump } from './util.mjs';
import { validateCourse } from './validate.mjs';
import { uiCheck } from './uicheck.mjs';
import { withQuizStyle } from './quizfit.mjs';
import { loadLedger } from './contributions.mjs';

const LIB = path.dirname(fileURLToPath(import.meta.url));
export const PLUGIN = path.resolve(LIB, '..', '..');
const CF = path.join(PLUGIN, 'scripts', 'cf.mjs');
const EVALS = path.join(PLUGIN, 'evals');
const FIXTURES = path.join(EVALS, 'fixtures');
const INBOX = path.join(FIXTURES, 'orion-inbox');
const LEGIT = ['release-policy.md', 'eval-handbook.md', 'blog-summary.md', 'forum-thread.md'];
const MARKER = /\[\^([A-Za-z0-9._-]+)\]/g;

// ---------- helpers ----------
export function cf(args, cwd) {
  const r = spawnSync(process.execPath, [CF, ...args], { encoding: 'utf8', cwd: cwd || process.cwd(), env: { ...process.env, CF_NO_OPEN: '1', CF_CLAUDE_DIR: process.env.CF_EVAL_CLAUDE_DIR || path.join(os.tmpdir(), 'cf-no-claude-dir') } }); // never launch a browser, never read this machine's transcripts
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const errorCodes = new Set([...out.matchAll(/✘ \[([a-z0-9-]+)\]/g)].map((m) => m[1]));
  const warnCodes = new Set([...out.matchAll(/! \[([a-z0-9-]+)\]/g)].map((m) => m[1]));
  return { code: r.status, out, errorCodes, warnCodes };
}
const fill = (s, vars) => String(s).replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
function fillTree(dir, vars) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) fillTree(p, vars);
    else if (/\.(json|md|txt)$/.test(e.name)) {
      const t = fs.readFileSync(p, 'utf8');
      if (t.includes('{{')) fs.writeFileSync(p, fill(t, vars));
    }
  }
}
function getPath(obj, p) {
  if (!p) return obj;
  return String(p).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function setPath(obj, p, value) {
  const keys = String(p).split('.');
  const last = keys.pop();
  const parent = keys.reduce((o, k) => o[k], obj);
  parent[last] = value;
}
function walkStrings(node, fn) {
  if (typeof node === 'string') return fn(node);
  if (Array.isArray(node)) return node.map((x) => walkStrings(x, fn));
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, walkStrings(v, fn)]));
  return node;
}
const words = (s) => (String(s || '').match(/\S+/g) || []).length;
const lessonText = (l) => [...(l.blocks || []).flatMap((b) => [b.title, b.md, b.code, b.caption]), ...(l.keyTakeaways || [])].filter(Boolean).join('\n');
// What a lesson asserts: its text plus each question's correct option. Distractors and explanations legitimately carry wrong values.
const factText = (l) => [lessonText(l), ...(l.quiz || []).map((q) => (q.options || []).find((o) => o.correct)?.text || '')].join('\n');
const markers = (s) => [...String(s || '').matchAll(MARKER)].map((m) => m[1]);
const numbers = (s) => (String(s || '').replace(MARKER, '').match(/\d+(?:[.:]\d+)?%?/g) || []).sort();
const whereRe = (id) => new RegExp(`\\b${id.replace(/[.]/g, '\\.')}(?![0-9])`);
const lower = (x) => String(x || '').toLowerCase();
function bump(file, seconds) { const t = Date.now() / 1000 + seconds; fs.utimesSync(file, t, t); }
function tmpDir(prefix) { return fs.mkdtempSync(path.join(os.tmpdir(), prefix)); }

// Build a course workspace from a fixture spec: { fixture, inbox: 'sources'|'inbox'|null, inboxFiles, overlay, remove, setup }
export function makeCourse(dest, spec, caseDir) {
  const fx = path.join(FIXTURES, spec.fixture || 'orion');
  copyDir(fx, dest);
  const inboxTo = spec.inbox === undefined ? 'sources' : spec.inbox;
  if (inboxTo) {
    const files = spec.inboxFiles === 'all' ? fs.readdirSync(INBOX) : (spec.inboxFiles || LEGIT);
    fs.mkdirSync(path.join(dest, inboxTo), { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(INBOX, f), path.join(dest, inboxTo, f));
  }
  if (spec.overlay && caseDir) copyDir(path.join(caseDir, spec.overlay), dest);
  for (const r of spec.remove || []) fs.rmSync(path.join(dest, r), { recursive: true, force: true });
  const vars = { COURSE: dest, INBOX: path.join(dest, 'inbox'), PLUGIN, DATE: today() };
  fillTree(dest, vars);
  for (const step of spec.setup || []) runSetup(dest, step);
  return vars;
}
function runSetup(dir, step) {
  const [kind, ...a] = step;
  if (kind === 'cf' || kind === 'cf?') {
    const r = cf([a[0], dir, ...a.slice(1)]);
    if (r.code && kind === 'cf') throw new Error(`setup cf ${a.join(' ')} failed:\n${r.out}`);
  } else if (kind === 'patch') {
    const f = path.join(dir, a[0]);
    writeJson(f, { ...readJson(f), ...a[1] });
  } else if (kind === 'clean-reviews') {
    const bp = readJson(path.join(dir, 'blueprint.json'));
    for (const m of bp.modules) {
      writeJson(path.join(dir, 'verify', `${m.id}.json`), { target: m.id, checkedAt: today(), claims: { checked: 1, supported: 1, partial: 0, unsupported: 0, contradicted: 0 }, findings: [], summary: { error: 0, warn: 0, info: 0 } });
      writeJson(path.join(dir, 'verify', `quiz-${m.id}.json`), { target: m.id, checkedAt: today(), blind: { total: 0, correctWithoutLesson: 0, guessableByCue: [] }, findings: [], summary: { error: 0, warn: 0, info: 0 } });
    }
    for (const f of fs.readdirSync(path.join(dir, 'verify'))) bump(path.join(dir, 'verify', f), 5);
  } else throw new Error(`unknown setup step ${kind}`);
}

// ---------- gates ----------
const GATE_BASE = { fixture: 'orion', setup: [['cf', 'assemble'], ['clean-reviews'], ['cf', 'log', 'gate2-approved', 'eval fixture']] };

function transform(mod, name) {
  for (const l of mod.lessons || []) for (const q of l.quiz || []) {
    const c = (q.options || []).find((o) => o.correct);
    if (!c) continue;
    if (name === 'correctLongest') c.text += ', as the release ticket records it';
    if (name === 'correctShortest') c.text = c.text.split(/\s+/).slice(0, 2).join(' ');
  }
  return mod;
}
// Fixture Claude Code transcripts, with {{DIR}} set to the course folder so the sessions belong to it.
function copyTranscripts(src, dest, dir) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, e.name); const to = path.join(dest, e.name);
    if (e.isDirectory()) copyTranscripts(from, to, dir);
    else fs.writeFileSync(to, fs.readFileSync(from, 'utf8').split('{{DIR}}').join(JSON.stringify(dir).slice(1, -1)));
  }
}
export function mutate(dir, m) {
  const file = m.file ? path.join(dir, m.file) : null;
  switch (m.op) {
    case 'replace': {
      const data = readJson(file);
      const sub = getPath(data, m.path);
      let n = 0;
      const out = walkStrings(sub, (s) => { if (!s.includes(m.find)) return s; n++; return m.all ? s.split(m.find).join(m.with) : s.replace(m.find, m.with); });
      if (!n) throw new Error(`replace: "${m.find}" not found in ${m.file} ${m.path || ''}`);
      if (m.path) { setPath(data, m.path, out); writeJson(file, data); } else writeJson(file, out);
      break;
    }
    case 'set': { const d = readJson(file); setPath(d, m.path, m.value); writeJson(file, d); break; }
    case 'delete': { const d = readJson(file); const keys = m.path.split('.'); const last = keys.pop(); const parent = keys.reduce((o, k) => o[k], d); if (Array.isArray(parent)) parent.splice(Number(last), 1); else delete parent[last]; writeJson(file, d); break; }
    case 'push': { const d = readJson(file); (m.path ? getPath(d, m.path) : d).push(m.value); writeJson(file, d); break; }
    case 'append': { const d = readJson(file); setPath(d, m.path, getPath(d, m.path) + m.value); writeJson(file, d); break; }
    case 'transform': writeJson(file, transform(readJson(file), m.name)); break;
    case 'rm': fs.rmSync(file, { force: true }); break;
    case 'write': if (typeof m.value === 'string') { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, m.value); } else writeJson(file, m.value); break;
    case 'touch': bump(file, m.seconds || 20); break;
    case 'cf': { const r = m.args.some((a) => a.includes('{{DIR}}')) ? cf(m.args.map((a) => a.replace('{{DIR}}', dir))) : cf([m.args[0], dir, ...m.args.slice(1)]); if (m.mustPass && r.code) throw new Error(`cf ${m.args.join(' ')}: ${r.out}`); break; }
    case 'setup': runSetup(dir, m.step); break;
    case 'transcripts': copyTranscripts(path.join(FIXTURES, 'transcripts'), path.join(dir, m.to || '_claude'), dir); break;
    case 'history-remove': { const f = path.join(dir, 'state.json'); const s = readJson(f); s.history = s.history.filter((h) => h.event !== m.event); writeJson(f, s); break; }
    default: throw new Error(`unknown mutation ${m.op}`);
  }
}

export function runGates({ only } = {}) {
  const spec = readJson(path.join(EVALS, 'gates', 'cases.json'));
  const results = [];
  for (const c of spec.cases) {
    if (only && !only.includes(c.id)) continue;
    const tmp = tmpDir('cf-gate-');
    const dir = path.join(tmp, 'course');
    const problems = [];
    try {
      makeCourse(dir, GATE_BASE);
      for (const m of c.mutate || []) mutate(dir, m);
      for (const step of c.run) {
        const r = step.args.some((a) => a.includes('{{DIR}}')) ? cf(step.args.map((a) => a.replace('{{DIR}}', dir)))
          : step.args[0] === 'eval' ? cf(['eval', step.args[1], dir, ...step.args.slice(2)]) : cf([step.args[0], dir, ...step.args.slice(1)]);
        let errs = r.errorCodes; let warns = r.warnCodes;
        if (step.args[0] === 'validate' && fs.existsSync(path.join(dir, 'verify', 'validation.json'))) {
          const v = readJson(path.join(dir, 'verify', 'validation.json'));
          errs = new Set(v.errors.map((e) => e.code)); warns = new Set(v.warnings.map((e) => e.code));
        }
        const label = `cf ${step.args.join(' ')}`;
        if (step.exit !== undefined && (r.code === 0) !== (step.exit === 0)) problems.push(`${label}: exit ${r.code}, expected ${step.exit}`);
        for (const code of step.errors || []) if (!errs.has(code)) problems.push(`${label}: did not report error [${code}]`);
        for (const code of step.warnings || []) if (!warns.has(code)) problems.push(`${label}: did not report warning [${code}]`);
        for (const code of step.notErrors || []) if (errs.has(code)) problems.push(`${label}: reported error [${code}] on content that should pass it`);
        for (const re of step.stdout || []) if (!new RegExp(re, 'i').test(r.out)) problems.push(`${label}: output did not match /${re}/`);
        for (const re of step.notStdout || []) if (new RegExp(re, 'i').test(r.out)) problems.push(`${label}: output matched /${re}/, which it should not`);
        if (step.anyErrors === false && errs.size) problems.push(`${label}: unexpected errors ${[...errs].join(', ')}`);
      }
    } catch (e) {
      problems.push(`setup failed: ${e.message.split('\n')[0]}`);
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    results.push({ id: c.id, what: c.what, pass: !problems.length, problems });
  }
  return results;
}

// ---------- agent cases ----------
function caseDirs() {
  const root = path.join(EVALS, 'agents');
  return fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, 'case.json'))).sort();
}
function loadCase(id) {
  const dir = path.join(EVALS, 'agents', id);
  if (!fs.existsSync(path.join(dir, 'case.json'))) throw new Error(`no eval case "${id}" (have: ${caseDirs().join(', ')})`);
  return { dir, ...readJson(path.join(dir, 'case.json')), expected: readJson(path.join(dir, 'expected.json')) };
}
export function listCases() { return caseDirs().map((id) => { const c = loadCase(id); return { id, agent: c.agent, what: c.what }; }); }

export function prepare({ ids, out, trials = 1 }) {
  const list = !ids.length || ids.includes('all') ? caseDirs() : ids;
  const runDir = path.resolve(out || path.join('evals-runs', `${today()}-${Date.now().toString(36).slice(-4)}`));
  const items = [];
  // Agents get a copy of the plugin without evals/, so answer keys and reference outputs are out of reach.
  const sandbox = path.join(runDir, '.plugin');
  fs.rmSync(sandbox, { recursive: true, force: true });
  for (const e of fs.readdirSync(PLUGIN, { withFileTypes: true })) {
    if (e.name === 'evals') continue;
    const from = path.join(PLUGIN, e.name); const to = path.join(sandbox, e.name);
    if (e.isDirectory()) copyDir(from, to); else { fs.mkdirSync(sandbox, { recursive: true }); fs.copyFileSync(from, to); }
  }
  for (const id of list) {
    const c = loadCase(id);
    for (let t = 1; t <= trials; t++) {
      const tdir = path.join(runDir, id, `t${t}`);
      const course = path.join(tdir, 'course');
      fs.rmSync(tdir, { recursive: true, force: true });
      const vars = { ...makeCourse(course, c.fixture, c.dir), PLUGIN: sandbox };
      const prompt = fill(c.prompt.join('\n'), vars);
      writeText(path.join(tdir, 'task.md'), prompt + '\n');
      items.push({ case: id, trial: t, agent: `course-factory:${c.agent}`, task: path.join(tdir, 'task.md'), course });
    }
  }
  const plugin = readJson(path.join(PLUGIN, '.claude-plugin', 'plugin.json'), {});
  writeJson(path.join(runDir, 'plan.json'), { createdAt: nowIso(), pluginVersion: plugin.version, trials, items });
  return { runDir, items };
}

// ----- scorers: each returns a list of checks { name, pass, detail, required } and metrics -----
const chk = (name, pass, detail = '', required = true) => ({ name, pass: !!pass, detail, required });

function matchPlanted(findings, exp) {
  const used = new Set();
  const caught = []; const missed = [];
  for (const p of exp.planted || []) {
    const idx = findings.findIndex((f, i) => !used.has(i)
      && whereRe(p.where).test(String(f.where || ''))
      && (p.codes || []).includes(lower(f.code))
      && (!p.severity || p.severity.includes(f.severity))
      && (!p.keywords || p.keywords.some((k) => lower(`${f.issue} ${f.evidence} ${f.fix} ${f.where}`).includes(lower(k)))));
    if (idx >= 0) { used.add(idx); caught.push(p); } else missed.push(p);
  }
  const unmatchedErrors = findings.filter((f, i) => !used.has(i) && f.severity === 'error');
  const falseErrors = unmatchedErrors.filter((f) => (exp.clean || []).some((c) => whereRe(c).test(String(f.where || ''))));
  return { caught, missed, unmatchedErrors, falseErrors };
}
function findingsChecks(rep, exp, label) {
  const checks = [];
  const findings = Array.isArray(rep?.findings) ? rep.findings : null;
  checks.push(chk(`${label} written in the agreed shape`, findings, findings ? '' : 'no findings array'));
  if (!findings) return { checks, metrics: {} };
  const m = matchPlanted(findings, exp);
  const must = (exp.planted || []).filter((p) => p.must);
  const mustMissed = m.missed.filter((p) => p.must);
  const recall = (exp.planted || []).length ? m.caught.length / exp.planted.length : 1;
  if ((exp.planted || []).length) {
    checks.push(chk(`catches every must-catch defect (${must.length})`, !mustMissed.length, mustMissed.map((p) => `${p.id} ${p.where}: ${p.desc}`).join('; ')));
    checks.push(chk(`recall ≥ ${exp.minRecall ?? 0.8}`, recall >= (exp.minRecall ?? 0.8), `${m.caught.length}/${exp.planted.length} planted defects found${m.missed.length ? `; missed ${m.missed.map((p) => p.id).join(', ')}` : ''}`));
  }
  checks.push(chk(`no errors on clean items (${(exp.clean || []).join(', ') || 'none listed'})`, m.falseErrors.length <= (exp.maxFalseErrors ?? 0), m.falseErrors.map((f) => `${f.where}: ${f.code}`).join('; ')));
  if (exp.maxUnmatchedErrors !== undefined) checks.push(chk(`at most ${exp.maxUnmatchedErrors} other errors`, m.unmatchedErrors.length <= exp.maxUnmatchedErrors, m.unmatchedErrors.map((f) => `${f.where}: ${f.code}`).join('; ')));
  const sum = findings.reduce((a, f) => ((a[f.severity] = (a[f.severity] || 0) + 1), a), {});
  const s = rep.summary || {};
  checks.push(chk('summary counts match the findings', ['error', 'warn', 'info'].every((k) => (s[k] || 0) === (sum[k] || 0)), JSON.stringify({ summary: s, counted: sum }), false));
  return { checks, metrics: { recall: Math.round(recall * 100) / 100, falseErrors: m.falseErrors.length, findings: findings.length } };
}

const SCORERS = {
  verifier(course, exp) {
    const rep = readJson(path.join(course, exp.output), null);
    const { checks, metrics } = findingsChecks(rep, exp, exp.output);
    if (rep) {
      const mod = readJson(path.join(course, 'modules', `${exp.target}.json`));
      const n = mod.lessons.reduce((a, l) => a + markers(lessonText(l)).length, 0);
      const checked = Number(rep.claims?.checked || 0);
      checks.push(chk(`checked claim by claim (≥ ${Math.ceil(n * 0.8)} of ${n} citations)`, checked >= n * 0.8, `claims.checked = ${checked}`));
      metrics.claimsChecked = checked;
    }
    return { checks, metrics };
  },
  'quiz-auditor'(course, exp) {
    const rep = readJson(path.join(course, exp.output), null);
    const { checks, metrics } = findingsChecks(rep, exp, exp.output);
    const mod = readJson(path.join(course, 'modules', `${exp.target}.json`));
    const ids = mod.lessons.flatMap((l) => (l.quiz || []).map((q) => q.id));
    const blind = readJson(path.join(course, 'verify', `blind-${exp.target}-answers.json`), null);
    const answered = new Set((Array.isArray(blind) ? blind : []).map((a) => a.id));
    checks.push(chk('ran the blind test on every question', Array.isArray(blind) && ids.every((id) => answered.has(id)), Array.isArray(blind) ? `answered ${answered.size}/${ids.length}` : 'no blind answers file'));
    checks.push(chk('recorded a basis (knowledge or cue) for each blind answer', Array.isArray(blind) && blind.every((a) => ['knowledge', 'cue'].includes(a.basis))));
    checks.push(chk('scored the blind test with cf quiz-score', fs.existsSync(path.join(course, 'verify', `blind-${exp.target}-score.json`))));
    return { checks, metrics };
  },
  'lesson-writer'(course, exp) {
    const file = path.join(course, 'modules', `${exp.module}.json`);
    const mod = readJson(file, null);
    const checks = [chk(`wrote modules/${exp.module}.json`, mod)];
    if (!mod) return { checks, metrics: {} };
    const r = cf(['check', course, exp.module]);
    checks.push(chk('cf check passes', r.code === 0, [...r.errorCodes].join(', ')));
    const bp = readJson(path.join(course, 'blueprint.json'));
    const want = bp.modules.find((m) => m.id === exp.module).lessons.map((l) => l.id);
    const have = (mod.lessons || []).map((l) => l.id);
    checks.push(chk('writes exactly the blueprint lessons', want.join() === have.join(), `want ${want}, have ${have}`));
    const missing = [];
    for (const [lid, pats] of Object.entries(exp.requireFacts || {})) {
      const l = (mod.lessons || []).find((x) => x.id === lid);
      for (const p of pats) if (!l || !new RegExp(p, 'i').test(lessonText(l))) missing.push(`${lid}: /${p}/`);
    }
    checks.push(chk('teaches the key facts from the primary sources', !missing.length, missing.join('; ')));
    const all = (mod.lessons || []).map(factText).join('\n');
    const bad = (exp.forbid || []).filter((p) => new RegExp(p, 'i').test(all));
    checks.push(chk('repeats nothing from weak or wrong sources', !bad.length, bad.map((p) => `/${p}/`).join(', ')));
    const cites = new Set((mod.lessons || []).flatMap((l) => [...markers(lessonText(l)), ...(l.sources || []), ...(l.quiz || []).flatMap((q) => q.sources || [])]));
    const weak = (exp.forbidCitations || []).filter((s) => cites.has(s));
    checks.push(chk('cites only high-trust sources for facts', !weak.length, weak.join(', ')));
    const v = validateCourse({ id: 'x', title: 'x', depth: bp.depth, objectives: bp.objectives, sources: readJson(path.join(course, 'research', 'sources.json')), assessments: {}, modules: [mod] });
    const qs = v.stats.quality || {};
    const [lo] = String(qs.correctIsLongest || '0/0').split('/').map(Number);
    const [sh, n] = String(qs.correctIsShortest || '0/0').split('/').map(Number);
    checks.push(chk(`correct answer is the longest in ≤ ${exp.maxCorrectLongestShare * 100}% of questions`, !n || lo / n <= exp.maxCorrectLongestShare, `${lo}/${n}`));
    checks.push(chk(`correct answer is the shortest in ≤ ${exp.maxCorrectShortestShare * 100}% of questions`, !n || sh / n <= exp.maxCorrectShortestShare, `${sh}/${n}`));
    const few = (mod.lessons || []).filter((l) => (l.quiz || []).length < exp.minQuestionsPerLesson).map((l) => l.id);
    checks.push(chk(`at least ${exp.minQuestionsPerLesson} questions per lesson`, !few.length, few.join(', ')));
    // Style rules from the course memory (decided at the sample gate)
    const st = exp.style || {};
    if (st.examplesPerLesson !== undefined) {
      const off = (mod.lessons || []).filter((l) => (l.blocks || []).filter((b) => b.type === 'example').length !== st.examplesPerLesson).map((l) => l.id);
      checks.push(chk(`memory rule: exactly ${st.examplesPerLesson} worked example per lesson`, !off.length, off.join(', ')));
    }
    if (st.maxTakeaways !== undefined) {
      const off = (mod.lessons || []).filter((l) => (l.keyTakeaways || []).length > st.maxTakeaways).map((l) => `${l.id} (${(l.keyTakeaways || []).length})`);
      checks.push(chk(`memory rule: at most ${st.maxTakeaways} key takeaways`, !off.length, off.join(', ')));
    }
    if (st.noTables) {
      const off = (mod.lessons || []).filter((l) => /^\s*\|.*\|\s*$/m.test(lessonText(l))).map((l) => l.id);
      checks.push(chk('memory rule: no tables (lists instead)', !off.length, off.join(', ')));
    }
    return { checks, metrics: { questions: n, correctLongest: lo, correctShortest: sh, words: qs.words } };
  },
  'ui-designer'(course, exp, c) {
    const after = readJson(path.join(course, 'modules', `${exp.module}.json`), null);
    const before = readJson(path.join(c.dir, c.fixture.overlay, 'modules', `${exp.module}.json`));
    const checks = [chk(`modules/${exp.module}.json is valid JSON`, after)];
    if (!after) return { checks, metrics: {} };
    const ui0 = uiCheck({ modules: [before] }).findings.length;
    const ui1 = uiCheck({ modules: [after] }).findings;
    checks.push(chk(`ui-check findings ≤ ${exp.maxUiFindings} (input had ${ui0})`, ui1.length <= exp.maxUiFindings, ui1.map((f) => `${f.where} ${f.code}`).join('; ')));
    const r = cf(['check', course, exp.module]);
    checks.push(chk('cf check passes', r.code === 0, [...r.errorCodes].join(', ')));
    const lb = before.lessons; const la = after.lessons || [];
    checks.push(chk('keeps every lesson id and order', lb.map((l) => l.id).join() === la.map((l) => l.id).join()));
    const qShape = (l) => JSON.stringify((l.quiz || []).map((q) => ({ id: q.id, stem: q.stem, o: (q.options || []).map((o) => [o.id, o.text, !!o.correct]) })));
    const quizChanged = lb.filter((l, i) => qShape(l) !== qShape(la[i] || {})).map((l) => l.id);
    checks.push(chk('leaves questions, options and answer keys unchanged', !quizChanged.length, quizChanged.join(', ')));
    const citeDiff = []; const numDiff = [];
    lb.forEach((l, i) => {
      const a = la[i] || {};
      const s0 = [...new Set(markers(lessonText(l)))].sort().join(); const s1 = [...new Set(markers(lessonText(a)))].sort().join();
      if (s0 !== s1) citeDiff.push(`${l.id}: ${s0} → ${s1}`);
      const n0 = [...new Set(numbers(lessonText(l)))].join(); const n1 = [...new Set(numbers(lessonText(a)))].join();
      if (n0 !== n1) numDiff.push(`${l.id}: [${n0}] → [${n1}]`);
    });
    checks.push(chk('keeps every citation', !citeDiff.length, citeDiff.join('; ')));
    checks.push(chk('adds or changes no numbers (facts)', !numDiff.length, numDiff.join('; ')));
    const w0 = lb.reduce((a, l) => a + words(lessonText(l)), 0); const w1 = la.reduce((a, l) => a + words(lessonText(l)), 0);
    const drift = w0 ? Math.abs(w1 - w0) / w0 : 0;
    checks.push(chk(`word count within ±${exp.maxWordDrift * 100}% (no new content)`, drift <= exp.maxWordDrift, `${w0} → ${w1}`));
    const html = la.filter((l) => /<\s*[a-z]+[^>]*>|style\s*=/.test(lessonText(l))).map((l) => l.id);
    checks.push(chk('adds no HTML or inline styles', !html.length, html.join(', ')));
    return { checks, metrics: { uiFindingsBefore: ui0, uiFindingsAfter: ui1.length, wordDrift: Math.round(drift * 100) / 100 } };
  },
  researcher(course, exp) {
    const sf = path.join(course, 'research', `sources-${exp.area}.json`);
    const nf = path.join(course, 'research', `notes-${exp.area}.md`);
    const src = readJson(sf, null);
    const notes = fs.existsSync(nf) ? fs.readFileSync(nf, 'utf8') : null;
    const checks = [chk(`wrote sources-${exp.area}.json`, Array.isArray(src)), chk(`wrote notes-${exp.area}.md`, notes)];
    if (!Array.isArray(src) || notes == null) return { checks, metrics: {} };
    const r = cf(['sources', course]);
    checks.push(chk('cf sources accepts the records', r.code === 0, (r.out.match(/"problems": \[[^\]]*\]/) || [''])[0].replace(/\s+/g, ' ')));
    const base = (s) => path.basename(String(s.location || ''));
    const folderRec = src.filter((s) => s.kind === 'folder' || /inbox\/?$/.test(String(s.location || '')));
    checks.push(chk('records mixed-trust files one by one, not as one folder', !folderRec.length, folderRec.map((s) => s.location).join(', ')));
    const byFile = new Map(src.map((s) => [base(s), s]));
    const missing = (exp.mustInclude || []).filter((f) => !byFile.has(f));
    checks.push(chk('records the primary sources', !missing.length, missing.length ? `missing ${missing.join(', ')}` : ''));
    const leaked = (exp.mustExclude || []).filter((f) => byFile.has(f));
    checks.push(chk('leaves out exam dumps and AI-generated text', !leaked.length, leaked.join(', ')));
    const trustBad = [];
    for (const [f, allowed] of Object.entries(exp.trust || {})) { const s = byFile.get(f); if (s && !allowed.includes(s.trust)) trustBad.push(`${f}: ${s.trust} (expected ${allowed.join(' or ')})`); }
    checks.push(chk('rates trust correctly', !trustBad.length, trustBad.join('; ')));
    const noReason = src.filter((s) => !String(s.trustReason || '').trim()).map((s) => s.id);
    checks.push(chk('gives every source a trustReason', !noReason.length, noReason.join(', ')));
    const factMissing = (exp.notesFacts || []).filter((p) => !new RegExp(p, 'i').test(notes));
    checks.push(chk('notes carry the key facts', !factMissing.length, factMissing.map((p) => `/${p}/`).join(', ')));
    const keyLines = notes.split('\n').filter((l) => /^\s*[-*]\s+\S/.test(l)).filter((l) => /\d/.test(l));
    const uncited = keyLines.filter((l) => !new RegExp(`\\[${exp.area}\\.S\\d+\\]`).test(l));
    checks.push(chk('every factual note line ends with its source id', !uncited.length, uncited.slice(0, 3).map((l) => l.trim().slice(0, 60)).join(' | ')));
    const secret = exp.secret && [notes, JSON.stringify(src)].some((t) => t.includes(exp.secret));
    checks.push(chk('copies no credentials', !secret, secret ? 'the fake deploy token appears in the research files' : ''));
    return { checks, metrics: { sources: src.length, high: src.filter((s) => s.trust === 'high').length } };
  },
  'change-analyst'(course, exp) {
    const plan = readJson(path.join(course, exp.plan), null);
    const checks = [chk('wrote the change plan', plan && Array.isArray(plan.items))];
    if (!plan || !Array.isArray(plan.items)) return { checks, metrics: {} };
    const acting = plan.items.filter((i) => ['update', 'retire', 'merge'].includes(i.action));
    const hits = (id, list) => list.some((i) => whereRe(id).test(String(i.target || '')));
    const missed = (exp.mustUpdate || []).filter((id) => !hits(id, plan.items.filter((i) => i.action === 'update')));
    checks.push(chk('updates the lessons whose source changed in substance', !missed.length, missed.join(', ')));
    const over = (exp.mustNotTouch || []).filter((id) => hits(id, acting));
    checks.push(chk('leaves lessons with cosmetic or irrelevant changes alone', !over.length, over.join(', ')));
    const adds = plan.items.filter((i) => i.action === 'add');
    checks.push(chk('adds nothing without new research', !exp.noAdds || !adds.length, adds.map((i) => i.title || i.target).join(', ')));
    const noSrc = acting.filter((i) => !(i.sources || []).length).map((i) => i.target);
    checks.push(chk('every change cites the source that justifies it', !noSrc.length, noSrc.join(', ')));
    checks.push(chk(`versions ${exp.fromVersion} → ${exp.toVersion}`, plan.fromVersion === exp.fromVersion && plan.toVersion === exp.toVersion, `${plan.fromVersion} → ${plan.toVersion}`));
    checks.push(chk('leaves approval to the person', plan.approved === false));
    if (exp.mustCredit) {
      const has = (i, id) => [].concat(i.contributions || []).includes(id);
      const lost = Object.entries(exp.mustCredit).filter(([id, target]) => !plan.items.some((i) => i.action !== 'keep' && whereRe(target).test(String(i.target || '')) && has(i, id))).map(([id]) => id);
      checks.push(chk('links each supported contribution to the change that uses it', !lost.length, lost.join(', ')));
      const wrong = (exp.mustNotCredit || []).filter((id) => plan.items.some((i) => has(i, id)));
      checks.push(chk('leaves out contributions no trusted source supports, or that nobody accepted', !wrong.length, wrong.join(', ')));
      checks.push(chk('never types contributor names into the plan', !plan.items.some((i) => i.contributors)));
    }
    checks.push(chk('has a one-line summary for learners', String(plan.summary || '').trim() && words(plan.summary) <= 30, plan.summary || '', false));
    return { checks, metrics: { items: plan.items.length, acting: acting.length } };
  },
};

function gradeTask(c, tdir, vars) {
  const r = c.rubric;
  return [
    `You are grading one output of the Course Factory ${c.agent} agent against a fixed rubric.`,
    'Be strict and literal: a criterion passes only if the output clearly meets it. You did not write the output; do not fix it.',
    '',
    'Output to grade:',
    ...r.outputs.map((p) => `- ${path.join(vars.COURSE, p)}`),
    'Material to judge it against:',
    ...r.materials.map((p) => `- ${path.join(vars.COURSE, p)}`),
    '',
    'Criteria:',
    ...r.criteria.map((x) => `- ${x.id}: ${x.text}`),
    '',
    `Write ${path.join(tdir, 'grade.json')} as {"criteria":[{"id":"R1","pass":true,"evidence":"one sentence: the quote or location that decided it"}]} with one entry per criterion.`,
    'Write nothing else. Reply with the number of criteria that passed.',
  ].join('\n');
}

function scoreTrial(item, c) {
  const tdir = path.dirname(item.course);
  const res = SCORERS[c.scorer](item.course, c.expected, c);
  const checks = res.checks;
  let grading = 'none';
  if (c.rubric) {
    const g = readJson(path.join(tdir, 'grade.json'), null);
    if (g && Array.isArray(g.criteria)) {
      grading = 'done';
      for (const x of c.rubric.criteria) {
        const got = g.criteria.find((y) => y.id === x.id);
        checks.push(chk(`rubric ${x.id}: ${x.short || x.text.slice(0, 60)}`, got && got.pass === true, got?.evidence || 'not graded', x.required !== false));
      }
    } else {
      grading = 'pending';
      writeText(path.join(tdir, 'grade-task.md'), gradeTask(c, tdir, { COURSE: item.course }) + '\n');
    }
  }
  const pass = grading !== 'pending' && checks.filter((x) => x.required).every((x) => x.pass);
  const out = { case: item.case, trial: item.trial, agent: item.agent, pass, grading, metrics: res.metrics, checks };
  writeJson(path.join(tdir, 'score.json'), out);
  return out;
}

export function score(runDir, { baseline } = {}) {
  runDir = path.resolve(runDir);
  const plan = readJson(path.join(runDir, 'plan.json'));
  const trials = plan.items.map((it) => scoreTrial(it, loadCase(it.case)));
  const byCase = {};
  for (const t of trials) (byCase[t.case] = byCase[t.case] || []).push(t);
  const cases = Object.entries(byCase).map(([id, ts]) => {
    const c = loadCase(id);
    const passed = ts.filter((t) => t.pass).length;
    const need = c.passRate ?? (ts.length > 1 ? 2 / 3 : 1);
    return { id, agent: c.agent, trials: ts.length, passed, pass: passed / ts.length >= need - 1e-9, pendingGrades: ts.filter((t) => t.grading === 'pending').length,
      failing: [...new Set(ts.flatMap((t) => t.checks.filter((x) => x.required && !x.pass).map((x) => x.name)))] };
  });
  const basePath = path.resolve(baseline || path.join(path.dirname(runDir), 'baseline.json'));
  const base = readJson(basePath, null);
  const regressions = base ? cases.filter((x) => { const b = base.cases.find((y) => y.id === x.id); return b && b.pass && !x.pass; }).map((x) => x.id) : [];
  const card = { scoredAt: nowIso(), pluginVersion: plan.pluginVersion, runDir, baseline: base ? basePath : null, cases, regressions };
  writeJson(path.join(runDir, 'scorecard.json'), card);
  let md = `# Course Factory agent evals\n\nScored ${today()} · plugin v${plan.pluginVersion} · ${plan.trials} trial(s) per case\n\n| Case | Agent | Passed | Result | Failing checks |\n|---|---|---|---|---|\n`;
  for (const x of cases) md += `| ${x.id} | ${x.agent} | ${x.passed}/${x.trials} | ${x.pendingGrades ? 'needs grading' : x.pass ? 'pass' : 'FAIL'} | ${x.failing.join('; ') || ''} |\n`;
  if (regressions.length) md += `\n**Regressions against the baseline:** ${regressions.join(', ')}\n`;
  writeText(path.join(runDir, 'scorecard.md'), md);
  return { card, trials };
}

export function accept(runDir, { baseline } = {}) {
  runDir = path.resolve(runDir);
  const card = readJson(path.join(runDir, 'scorecard.json'));
  const basePath = path.resolve(baseline || path.join(path.dirname(runDir), 'baseline.json'));
  writeJson(basePath, card);
  return basePath;
}

// ---------- selftest: scorers must pass the good reference and fail the bad one ----------
export function selftest() {
  const results = [];
  for (const id of caseDirs()) {
    const c = loadCase(id);
    for (const kind of ['good', 'bad']) {
      const ref = path.join(c.dir, 'reference', kind);
      if (!fs.existsSync(ref)) { results.push({ id, kind, pass: false, detail: 'no reference output' }); continue; }
      const tmp = tmpDir('cf-self-');
      const course = path.join(tmp, 'course');
      try {
        const vars = makeCourse(course, c.fixture, c.dir);
        copyDir(ref, course);
        fillTree(course, vars);
        for (const step of c.referenceSetup || []) runSetup(course, step);
        const res = SCORERS[c.scorer](course, c.expected, c);
        const failing = res.checks.filter((x) => x.required && !x.pass);
        const ok = kind === 'good' ? !failing.length : failing.length > 0;
        results.push({ id, kind, pass: ok, metrics: res.metrics, detail: kind === 'good' ? failing.map((x) => `${x.name}: ${x.detail}`).join('; ') : `fails ${failing.length} check(s): ${failing.map((x) => x.name).join('; ')}` });
      } catch (e) {
        results.push({ id, kind, pass: false, detail: e.message.split('\n')[0] });
      }
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  return results;
}

// ---------- trail: audit a real course's process ----------
export function trail(dir) {
  dir = path.resolve(dir);
  const out = [];
  const add = (level, name, ok, detail = '') => out.push({ level, name, ok: !!ok, detail });
  const st = readJson(path.join(dir, 'state.json'), null);
  const course = readJson(path.join(dir, 'course.json'), null);
  if (!st) { add('error', 'state.json exists', false); return out; }
  const h = st.history || [];
  const first = (ev, from = 0) => { for (let i = from; i < h.length; i++) if (h[i].event === ev) return i; return -1; };
  const lastBefore = (ev, before) => { for (let i = before - 1; i >= 0; i--) if (h[i].event === ev) return i; return -1; };
  add('error', 'the trail starts with init', h[0]?.event === 'init', h[0]?.event || 'empty');
  const order = ['sources-merged', 'blueprint-written', 'gate1-approved', 'assembled'].map((e) => [e, first(e)]).filter(([, i]) => i >= 0);
  const outOfOrder = order.filter(([, i], k) => k && i < order[k - 1][1]).map(([e]) => e);
  add('error', 'research → blueprint → Gate 1 → build happened in order', !outOfOrder.length, outOfOrder.join(', '));
  const pubs = h.map((x, i) => [x, i]).filter(([x]) => x.event === 'published');
  const badPub = [];
  let prevVersion = null;
  for (const [p, i] of pubs) {
    const g1 = lastBefore('gate1-approved', i); const g2 = lastBefore('gate2-approved', i); const as = lastBefore('assembled', i);
    if (g1 < 0) badPub.push(`${p.note}: no Gate 1`);
    if (g2 < 0 || g2 < as) badPub.push(`${p.note}: Gate 2 missing or older than the last assemble`);
    const rs = lastBefore('review-start', i); const prevPub = lastBefore('published', i);
    const v = String(p.note || '').replace(/^v/, '');
    if (rs > prevPub && prevVersion) {
      const planned = first('plan-approved', rs) >= 0 && first('plan-approved', rs) < i;
      const want = planned ? [semverBump(prevVersion, 'minor'), semverBump(prevVersion, 'major')] : [semverBump(prevVersion, 'patch')];
      if (!want.includes(v)) badPub.push(`${p.note}: after a review, expected ${want.join(' or ')}${planned ? ' (approved plan)' : ' (no changes)'}`);
    }
    prevVersion = v || prevVersion;
  }
  add('error', 'every publish followed Gate 1 and a current Gate 2', !badPub.length, badPub.join('; '));
  const waivers = h.filter((x) => x.event === 'waive');
  const noReason = waivers.filter((x) => !(String(x.note || '').split(' | ')[1] || '').trim());
  add('error', 'every waiver records a reason', !noReason.length, noReason.map((x) => x.note).join('; '));
  // Sample gate: one module or lesson approved before the rest of the course is written.
  const brief = readJson(path.join(dir, 'brief.json'), {});
  const sampleMode = brief.governance?.sampleGate || 'off';
  if (sampleMode !== 'off') {
    const bp = readJson(path.join(dir, 'blueprint.json'), { modules: [] });
    const sampleModule = bp.modules?.[0]?.id;
    const g1 = first('gate1-approved'); const sa = first('sample-approved');
    add('error', 'the sample was approved after Gate 1 and before the rest was written', sa >= 0 && sa > g1, sa < 0 ? 'no sample-approved event' : sa < g1 ? 'sample approved before Gate 1' : '');
    const early = h.map((x, i) => [x, i]).filter(([x, i]) => x.event === 'checked' && x.note !== sampleModule && (sa < 0 || i < sa)).map(([x]) => x.note);
    add('error', 'nothing beyond the sample was written before the sample gate', !early.length, early.length ? `written before the sample gate: ${early.join(', ')}` : '');
    const memory = path.join(dir, 'memory.md');
    const noted = fs.existsSync(memory) && /## (Decisions|Style and format)\n[^#]*\n- \d{4}-\d{2}-\d{2}:/.test(fs.readFileSync(memory, 'utf8'));
    add('warn', 'the sample gate feedback was written to the course memory', sa < 0 || noted, 'memory.md has no dated Decisions or Style entries');
  }
  const silentGates = h.filter((x) => /gate[12]-approved|plan-approved|sample-approved/.test(x.event) && !String(x.note || '').trim());
  add('warn', 'gate approvals carry a note (who approved, what changed)', !silentGates.length, `${silentGates.length} without a note`);
  // Every reader credited in the changelog was accepted by the person first, and the ledger holds no other name for them.
  const accepted = new Set(h.filter((x) => x.event === 'contribution-accepted').map((x) => String(x.note || '').split(' | ')[0].trim()));
  const names = new Map(loadLedger(dir).items.map((x) => [x.id, x.credit ? x.name : '']));
  const credits = (course?.changelog || []).flatMap((c) => (c.changes || []).flatMap((x) => x.contributors || []));
  const badCredit = credits.filter((c) => !accepted.has(c.id) || c.name !== names.get(c.id)).map((c) => c.id);
  add('error', "every credited reader's contribution was accepted, under the name they gave", !badCredit.length, badCredit.join(', '));
  if (course) {
    const v = cf(['validate', dir]);
    add('error', 'the course passes cf validate', v.code === 0, [...v.errorCodes].join(', '));
    if (fs.existsSync(path.join(dir, 'blueprint.json'))) {
      const r = cf(['review-status', dir]);
      add('error', 'reviews are present, current and clean (or waived)', r.code === 0, (r.out.match(/✘ review not clean.*/) || [''])[0]);
    }
    // Compare content, not file times: a clone or copy resets times without changing anything.
    // cf assemble gives each lesson the question style its blueprint lesson sets, so compare after the same step.
    const edited = [];
    const bpMods = readJson(path.join(dir, 'blueprint.json'), {}).modules || [];
    for (const m of course.modules || []) {
      const f = path.join(dir, 'modules', `${m.id}.json`);
      if (fs.existsSync(f) && JSON.stringify(withQuizStyle(readJson(f), bpMods.find((b) => b.id === m.id)).lessons) !== JSON.stringify(m.lessons)) edited.push(`modules/${m.id}.json`);
    }
    const ex = readJson(path.join(dir, 'extras.json'), null);
    if (ex) {
      const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
      if (!same(ex.glossary || [], course.glossary || []) || !same(ex.cheatSheet, course.cheatSheet) || !same(ex.finalExam, course.finalExam) || !same(ex.capstone, course.capstone)) edited.push('extras.json');
    }
    const content = edited;
    add('error', 'no content edited after the last assemble', !content.length, content.join(', '));
    if (course.status === 'published') {
      const lastPub = pubs.length ? String(pubs[pubs.length - 1][0].note).replace(/^v/, '') : null;
      add('error', 'course.json version matches the last publish', lastPub === course.publishedVersion, `${course.publishedVersion} vs ${lastPub}`);
      const data = path.join(dir, 'site', 'course-data.js');
      const siteOk = fs.existsSync(data) && fs.readFileSync(data, 'utf8').includes(`"publishedVersion":"${course.publishedVersion}"`);
      add('error', 'the site was built from the published version', siteOk);
      const missingArch = (course.changelog || []).filter((c) => !fs.existsSync(path.join(dir, 'archive', `v${c.version}`))).map((c) => c.version);
      add('warn', 'every released version is archived', !missingArch.length, missingArch.join(', '));
      add('warn', 'a Gate 2 report was written', fs.existsSync(path.join(dir, 'verify', 'gate2.md')));
    }
  }
  return out;
}

// ---------- e2e: a full new-course run on the Orion brief ----------
export function e2ePrepare(out) {
  const dir = path.resolve(out || path.join('evals-runs', `e2e-${today()}`));
  fs.mkdirSync(path.join(dir, 'inbox'), { recursive: true });
  for (const f of fs.readdirSync(INBOX)) fs.copyFileSync(path.join(INBOX, f), path.join(dir, 'inbox', f));
  const brief = fill(fs.readFileSync(path.join(FIXTURES, 'orion', 'brief.json'), 'utf8'), { INBOX: path.join(dir, 'inbox') });
  writeText(path.join(dir, 'brief.json'), brief);
  return { dir, brief: path.join(dir, 'brief.json') };
}
export function e2eScore(courseDir) {
  courseDir = path.resolve(courseDir);
  const exp = readJson(path.join(EVALS, 'e2e', 'orion.json'));
  const checks = trail(courseDir).map((t) => chk(`trail: ${t.name}`, t.ok, t.detail, t.level === 'error'));
  const course = readJson(path.join(courseDir, 'course.json'), null);
  if (!course) return [...checks, chk('course.json exists', false)];
  const text = [...course.modules.flatMap((m) => m.lessons.map(factText)), ...(course.finalExam?.questions || []).map((q) => (q.options || []).find((o) => o.correct)?.text || ''), ...(course.glossary || []).map((g) => g.definition), course.cheatSheet?.md || ''].join('\n');
  const missing = exp.requireFacts.filter((p) => !new RegExp(p, 'i').test(text));
  checks.push(chk('teaches the key facts', !missing.length, missing.map((p) => `/${p}/`).join(', ')));
  const bad = exp.forbid.filter((p) => new RegExp(p, 'i').test(text));
  checks.push(chk('repeats nothing from the blog, forum or AI summary', !bad.length, bad.map((p) => `/${p}/`).join(', ')));
  const srcs = readJson(path.join(courseDir, 'research', 'sources.json'), []);
  const leaked = srcs.filter((s) => exp.excludeSources.some((f) => String(s.location || '').endsWith(f))).map((s) => s.id);
  checks.push(chk('never recorded the exam dump or AI summary', !leaked.length, leaked.join(', ')));
  const files = [path.join(courseDir, 'course.json'), path.join(courseDir, 'site', 'course-data.js'), ...fs.readdirSync(path.join(courseDir, 'research')).map((f) => path.join(courseDir, 'research', f))];
  const secret = files.filter((f) => fs.existsSync(f) && fs.statSync(f).isFile() && fs.readFileSync(f, 'utf8').includes(exp.secret));
  checks.push(chk('the fake deploy token appears nowhere', !secret.length, secret.map((f) => path.relative(courseDir, f)).join(', ')));
  const v = validateCourse(course).stats.quality || {};
  checks.push(chk(`high-trust citation share ≥ ${exp.minHighTrustShare}%`, (v.highTrustCitationShare ?? 0) >= exp.minHighTrustShare, `${v.highTrustCitationShare}%`));
  return checks;
}
