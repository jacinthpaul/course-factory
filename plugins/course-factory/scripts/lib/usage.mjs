// Token and cost report for one course build (or one Review & update run).
// Reads the transcripts Claude Code keeps on this machine (~/.claude/projects, or CLAUDE_CONFIG_DIR):
// the main conversation in <session>.jsonl and each subagent in <session>/subagents/agent-*.jsonl.
// Counts only sessions that ran in a folder holding the course, and only messages inside the course's
// time window, then prices them with references/pricing.json. Nothing leaves the machine.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readJson, writeJson, writeText, nowIso } from './util.mjs';

const PRICING_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'references', 'pricing.json');
export const MAIN = 'Main conversation';

export function loadPricing(file = PRICING_FILE) { return readJson(file); }

export function claudeDir(flag) {
  if (flag && flag !== true) return path.resolve(flag);
  if (process.env.CF_CLAUDE_DIR) return path.resolve(process.env.CF_CLAUDE_DIR);
  if (process.env.CLAUDE_CONFIG_DIR) return path.resolve(process.env.CLAUDE_CONFIG_DIR);
  return path.join(os.homedir(), '.claude');
}

// ---------- window and phases ----------
const ms = (t) => Date.parse(t);
// Which event starts which phase. A gate approval ends the phase before it.
const PHASE_AFTER = {
  'gate1-approved': 'Sample module',
  'sample-approved': 'Writing, UI pass and reviews',
  'plan-approved': 'Rebuild and reviews',
  'gate2-approved': 'Gate 2 and publish',
};

export function windowFor(state, { since, until } = {}) {
  const hist = state.history || [];
  const lastIdx = (ev) => { for (let i = hist.length - 1; i >= 0; i--) if (hist[i].event === ev) return i; return -1; };
  // A Review & update run starts at its latest review-start; a new course at init.
  const r = lastIdx('review-start');
  const init = Math.max(0, lastIdx('init'));
  const mode = r > init ? 'review' : 'build';
  const startIdx = mode === 'review' ? r : init;
  let start = mode === 'review' ? hist[r].at : (state.createdAt || hist[init]?.at || nowIso());
  if (since) start = new Date(since).toISOString();
  const end = until ? new Date(until).toISOString() : nowIso();
  // Phases: the first phase runs from the start; each later gate event opens the next one.
  const phases = [{ name: mode === 'review' ? 'Review and change plan' : 'Research and blueprint', at: start }];
  const seen = new Set([phases[0].name]);
  for (const h of hist.slice(startIdx)) {
    let name = PHASE_AFTER[h.event];
    if (!name || ms(h.at) < ms(start) || ms(h.at) > ms(end)) continue;
    if (h.event === 'gate1-approved' && !hist.slice(startIdx).some((x) => x.event === 'sample-approved')) name = 'Writing, UI pass and reviews';
    if (seen.has(name)) continue;
    seen.add(name);
    phases.push({ name, at: h.at });
  }
  return { start, end, mode, phases };
}

function phaseOf(phases, t) {
  let name = phases[0].name;
  for (const p of phases) if (ms(p.at) <= t) name = p.name;
  return name;
}

// ---------- transcripts ----------
const norm = (p) => { const r = path.resolve(String(p)); return process.platform === 'win32' ? r.toLowerCase() : r; };
function within(child, parent) {
  const c = norm(child); const p = norm(parent);
  return c === p || c.startsWith(p.endsWith(path.sep) ? p : p + path.sep);
}
function firstCwd(lines) {
  for (const l of lines) {
    if (!l.includes('"cwd"')) continue;
    try { const d = JSON.parse(l); if (d.cwd) return d.cwd; } catch { /* skip */ }
  }
  return null;
}
function readLines(file) {
  try { return fs.readFileSync(file, 'utf8').split('\n'); } catch { return []; }
}
const agentLabel = (t) => String(t || 'subagent').replace(/^course-factory:/, '');

// Every transcript file changed since the window started, with the agent it belongs to.
function transcriptFiles(root, startMs) {
  const projects = path.join(root, 'projects');
  const out = [];
  if (!fs.existsSync(projects)) return out;
  const recent = (f) => { try { return fs.statSync(f).mtimeMs >= startMs - 60_000; } catch { return false; } };
  for (const proj of fs.readdirSync(projects, { withFileTypes: true })) {
    if (!proj.isDirectory()) continue;
    const pdir = path.join(projects, proj.name);
    for (const e of fs.readdirSync(pdir, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith('.jsonl')) {
        const session = e.name.slice(0, -6);
        const main = path.join(pdir, e.name);
        const subDir = path.join(pdir, session, 'subagents');
        const subs = fs.existsSync(subDir) ? fs.readdirSync(subDir).filter((n) => n.endsWith('.jsonl')).map((n) => path.join(subDir, n)) : [];
        if (!recent(main) && !subs.some(recent)) continue;
        out.push({ session, main, subs: subs.filter(recent) });
      }
    }
  }
  return out;
}

// ---------- pricing ----------
export function priceKey(model, pricing) {
  const id = String(model || '').toLowerCase()
    .replace(/^(global\.|us\.|eu\.|apac\.)?anthropic\./, '')
    .replace(/\[1m\]$/, '')
    .replace(/@.*$/, '')
    .replace(/-\d{8}(-v\d+(:\d+)?)?$/, '');
  const keys = Object.keys(pricing.models).filter((k) => id === k || id.startsWith(`${k}-`)).sort((a, b) => b.length - a.length);
  return keys[0] || null;
}

function costOf(u, model, pricing) {
  const key = priceKey(model, pricing);
  if (!key) return null;
  let p = pricing.models[key];
  const prompt = u.input + u.cacheWrite5m + u.cacheWrite1h + u.cacheRead;
  if (p.longContext && prompt > p.longContext.overPromptTokens) p = p.longContext;
  let usd = (u.input * p.input + u.cacheWrite5m * p.cacheWrite5m + u.cacheWrite1h * p.cacheWrite1h + u.cacheRead * p.cacheRead + u.output * p.output) / 1e6;
  if (u.speed === 'fast') usd *= pricing.fastMode?.[key] || 1;
  if (u.geo === 'us') usd *= pricing.usInferenceMultiplier || 1;
  return usd;
}

function readUsage(raw) {
  const u = raw || {};
  const cw = u.cache_creation_input_tokens || 0;
  const split = u.cache_creation || {};
  const w1h = split.ephemeral_1h_input_tokens || 0;
  const w5m = split.ephemeral_5m_input_tokens !== undefined || split.ephemeral_1h_input_tokens !== undefined ? (split.ephemeral_5m_input_tokens || 0) : cw;
  return {
    input: u.input_tokens || 0,
    cacheWrite5m: w5m,
    cacheWrite1h: w1h,
    cacheRead: u.cache_read_input_tokens || 0,
    output: u.output_tokens || 0,
    speed: u.speed,
    geo: u.inference_geo,
  };
}

const blank = () => ({ input: 0, cacheWrite: 0, cacheRead: 0, output: 0, tokens: 0, usd: 0, unpriced: 0, messages: 0 });
function add(row, u, usd) {
  row.input += u.input; row.cacheWrite += u.cacheWrite5m + u.cacheWrite1h; row.cacheRead += u.cacheRead; row.output += u.output;
  const t = u.input + u.cacheWrite5m + u.cacheWrite1h + u.cacheRead + u.output;
  row.tokens += t; row.messages += 1;
  if (usd === null) row.unpriced += t; else row.usd += usd;
}

// ---------- the report ----------
export function collect(courseDir, { claudeDir: root, since, until, pricing = loadPricing() } = {}) {
  const state = readJson(path.join(courseDir, 'state.json'), { history: [] });
  const win = windowFor(state, { since, until });
  const startMs = ms(win.start); const endMs = ms(win.end);
  const seen = new Set();
  const total = blank();
  const byPhase = new Map(win.phases.map((p) => [p.name, blank()]));
  const byAgent = new Map();
  const byModel = new Map();
  const sessions = new Set();
  const unknownModels = new Set();

  const take = (d, agent, sessionId) => {
    if (d.type !== 'assistant' || !d.message?.usage) return;
    const t = ms(d.timestamp);
    if (!(t >= startMs && t <= endMs)) return;
    const model = d.message.model || '';
    if (model === '<synthetic>') return;
    const key = `${d.message.id || ''}:${d.requestId || ''}`;
    if (key !== ':') { if (seen.has(key)) return; seen.add(key); } // one API response can be written on several lines
    const u = readUsage(d.message.usage);
    const usd = costOf(u, model, pricing);
    if (usd === null) unknownModels.add(model || 'unknown');
    add(total, u, usd);
    add(byPhase.get(phaseOf(win.phases, t)), u, usd);
    if (!byAgent.has(agent)) byAgent.set(agent, blank());
    add(byAgent.get(agent), u, usd);
    const mk = priceKey(model, pricing) || model || 'unknown';
    if (!byModel.has(mk)) byModel.set(mk, blank());
    add(byModel.get(mk), u, usd);
    sessions.add(sessionId);
  };

  for (const f of transcriptFiles(root, startMs)) {
    const mainLines = readLines(f.main);
    const cwd = firstCwd(mainLines);
    const parentOk = cwd ? within(courseDir, cwd) || within(cwd, courseDir) : false;
    if (parentOk) for (const l of mainLines) {
      if (!l.includes('"usage"')) continue;
      let d; try { d = JSON.parse(l); } catch { continue; }
      take(d, d.isSidechain ? agentLabel(d.attributionAgent) : MAIN, f.session);
    }
    for (const sf of f.subs) {
      const lines = readLines(sf);
      const sc = firstCwd(lines) || cwd;
      if (!(sc && (within(courseDir, sc) || within(sc, courseDir)))) continue;
      const meta = readJson(sf.replace(/\.jsonl$/, '.meta.json'), {});
      for (const l of lines) {
        if (!l.includes('"usage"')) continue;
        let d; try { d = JSON.parse(l); } catch { continue; }
        take(d, agentLabel(meta.agentType || d.attributionAgent || d.agentType), f.session);
      }
    }
  }
  const inr = inrRate(pricing);
  return {
    courseId: state.courseId || path.basename(courseDir),
    mode: win.mode,
    window: { start: win.start, end: win.end },
    sessions: sessions.size,
    pricing: { asOf: pricing.asOf, source: pricing.source },
    usdToInr: inr,
    total,
    phases: [...byPhase.entries()].map(([name, r]) => ({ name, ...r })),
    agents: [...byAgent.entries()].map(([name, r]) => ({ name, ...r })).sort((a, b) => (a.name === MAIN ? -1 : b.name === MAIN ? 1 : b.tokens - a.tokens)),
    models: [...byModel.entries()].map(([name, r]) => ({ name, ...r })).sort((a, b) => b.tokens - a.tokens),
    unknownModels: [...unknownModels],
    generatedAt: nowIso(),
  };
}

export function inrRate(pricing, flag) {
  const f = flag ?? process.env.COURSE_FACTORY_INR_RATE;
  const n = Number(f);
  if (f !== undefined && f !== true && Number.isFinite(n) && n > 0) return { rate: n, asOf: 'set by you' };
  return { rate: pricing.usdToInr.rate, asOf: pricing.usdToInr.asOf };
}

// ---------- formatting ----------
export function fmtTokens(n) {
  if (n >= 1e6) return `~${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `~${Math.round(n / 1e3)}k`;
  return String(n);
}
export function fmtUsd(n) { return n > 0 && n < 0.005 ? '<$0.01' : `$${n.toFixed(2)}`; }
export function fmtInr(n) { return n > 0 && n < 0.5 ? '<₹1' : `₹${Math.round(n).toLocaleString('en-IN')}`; }

function table(head, rows) {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (cells) => `| ${cells.map((c, i) => (i ? String(c).padStart(w[i]) : String(c).padEnd(w[i]))).join(' | ')} |`;
  return [line(head), `| ${w.map((n, i) => (i ? `${'-'.repeat(n - 1)}:` : '-'.repeat(n))).join(' | ')} |`, ...rows.map(line)].join('\n');
}

export function render(r) {
  const rate = r.usdToInr.rate;
  const costCells = (x) => (x.unpriced === x.tokens ? [fmtTokens(x.tokens), 'no price*', 'no price*']
    : [fmtTokens(x.tokens), fmtUsd(x.usd) + (x.unpriced ? '*' : ''), fmtInr(x.usd * rate) + (x.unpriced ? '*' : '')]);
  const title = r.mode === 'review' ? 'Review & update run' : 'Course build';
  const out = [];
  out.push(`## Token usage and approximate cost: ${r.courseId}`);
  out.push('');
  if (!r.total.messages) {
    out.push(`No Claude Code usage was found for this course between ${r.window.start} and ${r.window.end}.`);
    out.push('Claude Code keeps its transcripts in ~/.claude/projects on the machine that ran the build; if the build ran elsewhere (another computer, the web or a cloud session), run `cf usage` there.');
    return out.join('\n');
  }
  out.push(`${title}, ${r.window.start.slice(0, 16).replace('T', ' ')} to ${r.window.end.slice(0, 16).replace('T', ' ')} UTC, ${r.sessions} session${r.sessions === 1 ? '' : 's'}: about **${fmtTokens(r.total.tokens).slice(1)} tokens**, **${fmtUsd(r.total.usd)}** (**${fmtInr(r.total.usd * rate)}**).`);
  out.push('');
  out.push(table(['Phase', 'Tokens (approx.)', 'USD', 'INR'], [...r.phases.filter((p) => p.messages).map((p) => [p.name, ...costCells(p)]), ['**Total**', ...costCells(r.total).map((c) => `**${c}**`)]]));
  out.push('');
  out.push(table(['Who used them', 'Tokens (approx.)', 'USD', 'INR'], r.agents.map((a) => [a.name, ...costCells(a)])));
  out.push('');
  out.push(table(['Model', 'Tokens (approx.)', 'USD', 'INR'], r.models.map((m) => [m.name, ...costCells(m)])));
  out.push('');
  const t = r.total;
  out.push(`Token mix: ${fmtTokens(t.input).replace('~', '')} input, ${fmtTokens(t.cacheWrite).replace('~', '')} cache writes, ${fmtTokens(t.cacheRead).replace('~', '')} cache reads, ${fmtTokens(t.output).replace('~', '')} output. Cache reads are the cheapest kind, so a large count of them costs little.`);
  out.push('');
  out.push('How to read this:');
  out.push(`- Costs are at Anthropic API list prices as of ${r.pricing.asOf} (${r.pricing.source}), converted at 1 USD = ₹${rate} (${r.usdToInr.asOf}). On a Claude Pro or Max plan you are not billed per token; this is what the same work would cost through the API.`);
  out.push('- Counted: the main conversation and every subagent that ran in this course\'s folder between the start and now, including anything else done in that folder at the same time.');
  if (r.unknownModels.length) out.push(`- * Some tokens are not priced: no price is known for ${r.unknownModels.join(', ')}. Add it to references/pricing.json.`);
  return out.join('\n');
}

export function writeReport(courseDir, r, { version } = {}) {
  const dir = path.join(courseDir, 'usage');
  writeJson(path.join(dir, 'latest.json'), r);
  const md = render(r);
  writeText(path.join(dir, 'latest.md'), `${md}\n`);
  if (version) {
    writeJson(path.join(dir, `v${version}.json`), r);
    writeText(path.join(dir, `v${version}.md`), `${md}\n`);
  }
  return { dir, md };
}
