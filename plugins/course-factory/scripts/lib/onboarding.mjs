// Project onboarding: the materials checklist, the time budget, and primers (101 or refresher links for the tech stack).
// Keep in step with references/depth-and-types.md (Project onboarding) and references/schemas.md.

import { RULES as QRULES } from './quality.mjs';

const QR = () => QRULES.onboarding || {};

// What a team usually has. The intake asks for each; Gate 1 shows what is missing.
export const MATERIALS = [
  { kind: 'kickoff', label: 'Kickoff meeting: transcript, recording or notes', why: 'goals, scope, the client and what success looks like' },
  { kind: 'decks', label: 'Decks: kickoff, client, solution or architecture', why: 'the big picture in the team\'s own words' },
  { kind: 'kt-sessions', label: 'KT (knowledge transfer) sessions: recordings or transcripts', why: 'how things really work, from the people handing over' },
  { kind: 'architecture', label: 'Architecture and design docs, ADRs', why: 'components, data flow, and why decisions were made' },
  { kind: 'repos', label: 'Code repositories: README, CONTRIBUTING, setup scripts', why: 'how to build, run and change the code' },
  { kind: 'setup', label: 'Environment and access setup guide', why: 'the first-day blockers: access requests, VPN, tools, accounts' },
  { kind: 'wiki', label: 'Wiki or Confluence space', why: 'the team\'s living documentation' },
  { kind: 'tracker', label: 'Jira or board: workflow, definition of done', why: 'how work moves from ticket to release' },
  { kind: 'team', label: 'Team structure and roles (RACI)', why: 'who owns what, by role' },
  { kind: 'glossary', label: 'Glossary of project and client terms', why: 'the acronyms everyone else already knows' },
  { kind: 'release', label: 'Release, deployment and support runbooks', why: 'how changes reach production and what to do when they break' },
  { kind: 'standards', label: 'Coding standards, PR and review guidelines', why: 'what a good change looks like here' },
  { kind: 'other', label: 'Anything else', why: '' },
];
const KINDS = new Set(MATERIALS.map((m) => m.kind));
export const PRIMER_LEVELS = ['101', 'refresher'];

// What the factory can do with a material, from its location. Recordings cannot be read: learners get the link,
// and the content needs a transcript (Teams, Zoom and Stream can export .vtt).
export function materialFormat(m) {
  if (m.format) return m.format;
  const loc = String(m.location || '').toLowerCase().replace(/[?#].*$/, '');
  if (/^\(.*\)$/.test(loc.trim())) return 'to-confirm'; // ticked in the form, location still to be asked
  if (/\.(mp4|mov|m4v|webm|wmv|avi|mkv|mp3|m4a|wav)$/.test(loc) || /(stream\.microsoft|\/video\/|youtube\.com|youtu\.be|vimeo\.com|zoom\.us\/rec)/.test(loc)) return 'recording';
  if (/\.(vtt|srt)$/.test(loc) || /transcript/.test(loc)) return 'transcript';
  if (/\.(pptx?|key|odp)$/.test(loc)) return 'deck';
  if (/\.(docx?|pdf|md|txt|rtf|odt|html?)$/.test(loc)) return 'document';
  if (/^https?:\/\//.test(loc)) return 'link';
  return 'folder';
}

export function onboardingDefaults(brief) {
  if (brief.courseType !== 'project') return brief.onboarding;
  return { timeBudgetHours: QR().defaultHours || 3, primers: true, materials: [], techStack: [], ...(brief.onboarding || {}) };
}

export function validateOnboarding(b, errors, warnings) {
  const o = b.onboarding;
  if (!o) {
    if (b.courseType === 'project') warnings.push('no project materials listed: ask for the kickoff transcript, decks, KT recordings, docs and repos (cf materials shows the checklist), and the tech stack for primers');
    return;
  }
  if (b.courseType !== 'project') warnings.push('onboarding settings are used only for project onboarding courses');
  const h = o.timeBudgetHours;
  if (h !== undefined && !(typeof h === 'number' && h >= 0.5 && h <= (QR().maxHours || 8))) errors.push(`onboarding.timeBudgetHours must be a number from 0.5 to ${QR().maxHours || 8}`);
  if (o.materials !== undefined && !Array.isArray(o.materials)) errors.push('onboarding.materials must be a list');
  (o.materials || []).forEach((m, i) => {
    if (!m || !KINDS.has(m.kind)) errors.push(`onboarding.materials ${i + 1}: kind must be one of ${[...KINDS].join(', ')}`);
    if (!m || !String(m.location || '').trim()) errors.push(`onboarding.materials ${i + 1}: give where it is (a path, a link, or a space or board key)`);
    else if (materialFormat(m) === 'recording') warnings.push(`onboarding.materials ${i + 1} (${m.title || m.location}) is a recording: learners get the link, but the factory cannot watch it. Add its transcript (a .vtt from Teams, Zoom or Stream) to use what it says.`);
  });
  if (o.techStack !== undefined && !(Array.isArray(o.techStack) && o.techStack.every((t) => typeof t === 'string' && t.trim()))) errors.push('onboarding.techStack must be a list of names, for example ["React", "GitHub Actions"]');
  if (o.primers !== false && b.courseType === 'project' && !(o.techStack || []).length) warnings.push('no tech stack listed, so no 101 or refresher links can be picked. Add the main languages, frameworks and tools.');
  if (b.courseType === 'project' && !(o.materials || []).length) warnings.push('no project materials listed: ask for the kickoff transcript, decks, KT recordings, docs and repos (cf materials shows the checklist)');
}

// The checklist with what was given and what is missing, for intake and Gate 1.
export function materialsReport(brief) {
  const given = (brief.onboarding?.materials || []);
  const rows = MATERIALS.filter((m) => m.kind !== 'other').map((m) => ({ ...m, items: given.filter((g) => g.kind === m.kind) }));
  const other = given.filter((g) => g.kind === 'other');
  return {
    have: rows.filter((r) => r.items.length).map((r) => ({ kind: r.kind, label: r.label, items: r.items.map((i) => ({ title: i.title || '', location: i.location, format: materialFormat(i) })) })),
    other: other.map((i) => ({ title: i.title || '', location: i.location, format: materialFormat(i) })),
    missing: rows.filter((r) => !r.items.length).map((r) => ({ kind: r.kind, label: r.label, why: r.why })),
    recordingsWithoutTranscript: given.filter((g) => materialFormat(g) === 'recording').map((g) => g.title || g.location),
  };
}

export function minutesLabel(n) { if (n < 60) return `${n} min`; const h = Math.floor(n / 60); const m = n % 60; return `${h} h${m ? ` ${m} min` : ''}`; }

// Core time: lesson reading plus one minute per question (lesson quizzes and the final exam). Primers are optional and counted apart.
export function coreMinutesFromBlueprint(bp) {
  const per = QR().minutesPerQuestion ?? 1;
  let m = 0;
  for (const mod of bp.modules || []) for (const l of mod.lessons || []) m += (Number(l.minutes) || 0) + per * (Number(l.mcqs) || 0);
  return m + per * (Number(bp.extras?.finalExam?.questions) || 0);
}
export function coreMinutesFromCourse(c) {
  const per = QR().minutesPerQuestion ?? 1;
  let m = 0;
  for (const mod of c.modules || []) for (const l of mod.lessons || []) m += (Number(l.minutes) || 0) + per * (l.quiz || []).length;
  return m + per * ((c.finalExam?.questions || []).length);
}
export function budgetCheck(minutes, hours, where, errors, warnings) {
  if (!hours) return;
  const cap = Math.round(hours * 60);
  if (minutes > cap) errors.push({ code: 'over-time-budget', where, msg: `the core course takes about ${minutesLabel(minutes)}; the onboarding budget is ${minutesLabel(cap)}. Cut or merge lessons, or link to the material (a primer, the wiki, a KT recording) instead of teaching it` });
  else if (minutes > cap * 0.9) warnings.push({ code: 'near-time-budget', where, msg: `the core course takes about ${minutesLabel(minutes)}, close to the ${minutesLabel(cap)} budget` });
}

// Primers: [{ topic, level: '101' | 'refresher', source, minutes, why, modules? }]
export function checkPrimers(primers, sources, { techStack = [], moduleIds = null, where = 'primers' } = {}) {
  const r = QR().primers || {};
  const errors = []; const warnings = [];
  const e = (code, w, msg) => errors.push({ code, where: w, msg });
  const wn = (code, w, msg) => warnings.push({ code, where: w, msg });
  const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
  const perTopic = new Map();
  const seen = new Set();
  (primers || []).forEach((p, i) => {
    const w = `${where} ${i + 1}${p?.topic ? ` (${p.topic})` : ''}`;
    if (!p || !String(p.topic || '').trim()) { e('primer-topic', w, 'needs a topic (a technology from the tech stack)'); return; }
    const key = p.topic.trim().toLowerCase();
    perTopic.set(key, (perTopic.get(key) || 0) + 1);
    if (!(r.levels || PRIMER_LEVELS).includes(String(p.level))) e('primer-level', w, `level must be ${(r.levels || PRIMER_LEVELS).join(' or ')}: a primer is for the basics, not a full course`);
    const s = sources.get(p.source);
    if (!s) { e('primer-unknown', w, `source ${p.source || '(none)'} is not in the sources`); }
    else {
      if (seen.has(p.source)) e('primer-duplicate', w, `${p.source} is listed twice`);
      seen.add(p.source);
      if (!(r.trust || ['high', 'medium']).includes(s.trust)) e('primer-trust', w, `${p.source} is ${s.trust} trust; use official docs, the vendor's own training, or a well-known course`);
      if (!/^https:\/\//i.test(s.location || '')) e('primer-link', w, `${p.source} needs an https link learners can open`);
      if (s.role && s.role !== 'primer') wn('primer-role', w, `${p.source} has role "${s.role}"; record primers with role "primer"`);
    }
    const mins = Number(p.minutes);
    if (!mins || mins < 1) e('primer-minutes', w, 'say how long it takes (minutes), so learners can plan');
    else if (mins > (r.maxMinutes || 240)) wn('primer-long', w, `${minutesLabel(mins)} is long for onboarding: link the 101 chapter, quickstart or module that covers what the project uses`);
    const n = words(p.why);
    if (n < (r.minWhyWords || 6)) e('primer-why', w, 'say in one sentence what the learner needs it for on this project');
    else if (n > (r.maxWhyWords || 40)) wn('primer-why', w, `the reason is ${n} words; keep it to one sentence`);
    if (techStack.length && !techStack.some((t) => t.trim().toLowerCase() === key)) wn('primer-off-stack', w, `"${p.topic}" is not in the tech stack (${techStack.join(', ')})`);
    if (moduleIds) for (const m of p.modules || []) if (!moduleIds.has(m)) e('primer-module', w, `unknown module ${m}`);
  });
  for (const [t, n] of perTopic) if (n > (r.maxPerTopic || 2)) errors.push({ code: 'primer-count', where, msg: `${n} primers for "${t}"; at most ${r.maxPerTopic || 2} (one 101 and one refresher)` });
  if ((primers || []).length > (r.maxTotal || 12)) warnings.push({ code: 'primer-total', where, msg: `${primers.length} primers; keep it to ${r.maxTotal || 12} or fewer so the list stays usable` });
  for (const t of techStack) if (!(primers || []).some((p) => String(p.topic || '').trim().toLowerCase() === t.trim().toLowerCase())) warnings.push({ code: 'primer-missing', where, msg: `no primer for ${t}` });
  return { errors, warnings, minutes: (primers || []).reduce((a, p) => a + (Number(p.minutes) || 0), 0) };
}
