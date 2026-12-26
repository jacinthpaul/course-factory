// Depth tiers, enums and brief validation. Keep in step with references/depth-and-types.md.

import { validateOnboarding } from './onboarding.mjs';
import { designFindings } from './design.mjs';
import { looksSecret } from './memory.mjs';
import { labelSettingErrors } from './frameworks.mjs';

// demo is for showing or testing the factory: its limits are hard (errors, not warnings) and it has a time cap.
export const TIERS = {
  demo: { label: 'Demo', modules: [1, 1], lessons: [1, 2], minutes: [3, 8], mcqs: [2, 3], finalExam: 0, options: [3, 4], maxMinutes: 10, strict: true },
  quick: { label: 'Quick primer', modules: [2, 3], lessons: [4, 9], minutes: [5, 8], mcqs: [2, 3], finalExam: 10, options: [3, 4] },
  standard: { label: 'Standard', modules: [4, 6], lessons: [12, 30], minutes: [6, 12], mcqs: [3, 4], finalExam: 20, options: [4, 4] },
  deep: { label: 'Deep dive', modules: [8, 12], lessons: [30, 60], minutes: [8, 15], mcqs: [4, 5], finalExam: 40, options: [4, 4] },
};

export const COURSE_TYPES = ['certification', 'project', 'general'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const SOURCE_KINDS = ['web', 'confluence', 'jira', 'file', 'folder', 'transcript', 'upload'];
export const BRIEF_SOURCE_KINDS = ['web', 'confluence', 'folder', 'file', 'jira', 'transcripts', 'upload'];
export const TRUST = ['high', 'medium', 'low'];
export const BLOCK_TYPES = ['text', 'callout', 'example', 'code', 'diagram', 'practice'];
export const REVIEW_EVERY = ['3m', '6m', '12m', 'on-change'];
export const SAMPLE_GATE = ['module', 'lesson', 'off'];

export function validateBrief(b) {
  const errors = [];
  const warnings = [];
  if (!b || typeof b !== 'object') return { errors: ['Brief is not a JSON object'], warnings };
  if (!COURSE_TYPES.includes(b.courseType)) errors.push(`courseType must be one of ${COURSE_TYPES.join(', ')}`);
  if (!b.topic || !String(b.topic).trim()) errors.push('topic is required');
  if (!TIERS[b.depth]) errors.push(`depth must be one of ${Object.keys(TIERS).join(', ')}`);
  if (!b.audience || !b.audience.role) errors.push('audience.role is required');
  if (b.assessments?.certificate === true && !['standard', 'deep'].includes(b.depth)) warnings.push('only Standard and Deep dive courses have a certificate of completion: assessments.certificate is ignored');
  if (b.depth === 'demo') {
    if (b.assessments?.finalExam) warnings.push('a demo has no final exam: turned off');
    if (b.assessments?.exercises) warnings.push('a demo has no exercises: turned off');
  }
  if (b.audience && b.audience.level && !LEVELS.includes(b.audience.level)) errors.push(`audience.level must be one of ${LEVELS.join(', ')}`);
  if (!b.outcome || !String(b.outcome).trim()) warnings.push('outcome is empty: objectives will be drafted from the topic alone');
  const enabled = (b.sources || []).filter((s) => s && s.enabled);
  if (!enabled.length) errors.push('at least one source kind must be enabled');
  for (const s of b.sources || []) {
    if (s && !BRIEF_SOURCE_KINDS.includes(s.kind)) errors.push(`unknown source kind "${s.kind}"`);
  }
  const g = b.governance || {};
  if (g.hosting && !['internal', 'public'].includes(g.hosting)) errors.push('governance.hosting must be internal or public');
  if (g.clientData && g.hosting === 'public') errors.push('clientData is true, so hosting must be internal');
  if (g.reviewEvery && !REVIEW_EVERY.includes(g.reviewEvery)) errors.push(`governance.reviewEvery must be one of ${REVIEW_EVERY.join(', ')}`);
  if (b.feedback?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(b.feedback.email).trim())) errors.push('feedback.email is not an email address');
  if (g.sampleGate && !SAMPLE_GATE.includes(g.sampleGate)) errors.push(`governance.sampleGate must be one of ${SAMPLE_GATE.join(', ')}`);
  if (b.courseType === 'project' && g.hosting === 'public') warnings.push('project onboarding course set to public hosting: confirm no internal content is included');
  // Look and feel (brief form step 06): named options, readable colours, a short site name; notes go to memory
  for (const f of designFindings(b.style || {})) errors.push(`${f.where}: ${f.msg}. ${f.fix}`);
  if (b.style?.uiNotes && looksSecret(b.style.uiNotes)) errors.push('style.uiNotes looks like it contains a credential; memory never stores secrets');
  errors.push(...labelSettingErrors(b.frameworkLabels));
  validateOnboarding(b, errors, warnings);
  return { errors, warnings };
}
