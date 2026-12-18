// Course Factory memory: plain Markdown files the person can read and edit.
//   courses/<id>/memory.md        one course: purpose, decisions, style rules from the sample gate, feedback, open questions, roadmap
//   courses/factory-memory.md     every course: author, audiences, standing preferences, lessons learned, course roadmap
// Memory holds preferences and decisions, never facts for lessons (those come from cited sources). It is never published.

import fs from 'node:fs';
import path from 'node:path';
import { today } from './util.mjs';

export const COURSE_SECTIONS = [
  ['purpose', 'Purpose', 'Why the course exists, who it is for and what learners should be able to do.'],
  ['decisions', 'Decisions', 'What was decided at each gate, and why.'],
  ['style', 'Style and format', 'Rules from the sample gate. Every writer and reviewer follows them for the rest of the course.'],
  ['feedback', 'Feedback log', 'What reviewers and learners said, and what changed because of it.'],
  ['questions', 'Open questions', 'Things to settle before the next build or review.'],
  ['roadmap', 'Roadmap', 'Planned additions and the focus of the next review.'],
];
export const FACTORY_SECTIONS = [
  ['about', 'About the author', 'Who builds these courses and for what purpose.'],
  ['audiences', 'Audiences', 'Who the courses are usually for.'],
  ['preferences', 'Standing preferences', 'Defaults for every new course: tone, depth, examples, question style. A brief can override them.'],
  ['lessons', 'Lessons learned', 'Feedback from past courses that applies to all of them.'],
  ['roadmap', 'Course roadmap', 'Courses planned next, with a target date or priority.'],
];

const HEADER = (title) => `# ${title}

> Memory for the Course Factory: preferences and decisions, never facts for lessons (those come from cited sources).
> Edit freely. Never put passwords, keys, tokens or personal data here.`;

export function factoryMemoryPath(root) { return path.join(path.resolve(root), 'factory-memory.md'); }
export function courseMemoryPath(dir) { return path.join(dir, 'memory.md'); }

function render(title, sections, filled = {}) {
  return [HEADER(title), ...sections.map(([key, name, help]) => `## ${name}\n_${help}_${(filled[key] || []).length ? `\n${filled[key].map((l) => `- ${l}`).join('\n')}` : ''}`)].join('\n\n') + '\n';
}

export function courseMemoryTemplate(brief, id) {
  const a = brief.audience || {};
  const kinds = (brief.sources || []).filter((s) => s.enabled).map((s) => s.kind).join(', ');
  const g = brief.governance || {};
  return render(`Course memory: ${brief.topic || id}`, COURSE_SECTIONS, {
    purpose: [
      `Outcome: ${brief.outcome || '(not given)'}`,
      `Audience: ${[a.role, a.level].filter(Boolean).join(', ') || '(not given)'}`,
      `Type and depth: ${brief.courseType}, ${brief.depth}`,
      `Why it exists: ${brief.purpose || '(ask the person and add it here)'}`,
      `Sources planned: ${kinds || '(none)'}`,
      `Sample gate: ${g.sampleGate || 'off'}; review every ${g.reviewEvery || '6m'}`,
    ],
  });
}
export function factoryMemoryTemplate() { return render('Factory memory', FACTORY_SECTIONS); }

export function ensureMemory(file, template) {
  if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, template); return true; }
  return false;
}

// Anything that looks like a credential is refused: memory files are plain text and often committed to git.
const SECRET = [
  /\b(api[_-]?key|secret|password|passwd|pwd|token|bearer)\b\s*[:=]\s*\S+/i,
  /\b(ghp_|gho_|github_pat_|xox[baprs]-|sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,})/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/]+:[^\s@/]+@/i,
];
export function looksSecret(text) { return SECRET.some((re) => re.test(String(text))); }

export function addNote(file, sections, key, text, template) {
  const sec = sections.find(([k]) => k === key);
  if (!sec) throw new Error(`unknown section "${key}": use ${sections.map(([k]) => k).join(', ')}`);
  if (looksSecret(text)) throw new Error('that note looks like it contains a credential; memory never stores secrets');
  ensureMemory(file, template);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const start = lines.findIndex((l) => l.trim() === `## ${sec[1]}`);
  const line = `- ${today()}: ${String(text).replace(/\s+/g, ' ').trim()}`;
  if (start < 0) { lines.push('', `## ${sec[1]}`, line); }
  else {
    let end = start + 1;
    while (end < lines.length && !lines[end].startsWith('## ')) end++;
    let at = end;
    while (at > start + 1 && !lines[at - 1].trim()) at--;
    lines.splice(at, 0, line);
  }
  fs.writeFileSync(file, lines.join('\n'));
  return line;
}

export function readSections(file, sections) {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  const out = {};
  for (const [key, name] of sections) {
    const m = text.split('\n## ').find((chunk) => chunk.startsWith(`${name}\n`) || chunk.startsWith(`## ${name}\n`));
    out[key] = m ? m.split('\n').filter((l) => /^\s*[-*]\s+\S/.test(l)).map((l) => l.replace(/^\s*[-*]\s+/, '')) : [];
  }
  return out;
}

// What the next agent needs: standing preferences and lessons learned, then this course's purpose, style rules,
// decisions, feedback and roadmap. Printed by cf memory and pasted into writer and reviewer prompts.
export function digest({ factory, course }) {
  const part = (title, items) => (items && items.length ? `### ${title}\n${items.map((i) => `- ${i}`).join('\n')}\n` : '');
  let out = '';
  if (factory) out += part('Standing preferences (all courses)', factory.preferences) + part('Lessons learned (all courses)', factory.lessons);
  if (course) out += part('Purpose', course.purpose) + part('Style and format (follow these)', course.style) + part('Decisions', course.decisions) + part('Feedback log', course.feedback) + part('Roadmap', course.roadmap) + part('Open questions', course.questions);
  return out || '(no memory yet)\n';
}
