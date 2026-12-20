// Course site design preferences: brief.style.accent, font, textSize, motion, siteName and uiNotes.
// The person picks them in the brief form (or later with `cf design`); the site template applies them.
// Every colour is checked for contrast (WCAG 2.1, 4.5:1 for text) in both light and dark before a site is built.

// Fixed backgrounds from site-template/styles.css (light and dark): accent text must read on every one.
const LIGHT_BGS = ['#fafafa', '#ffffff', '#f2f2f4'];
const DARK_BGS = ['#111114', '#18181c', '#1c1c21'];
const LIGHT_ON_ACCENT = '#ffffff';
const DARK_ON_ACCENT = '#0b0b0e';
export const MIN_CONTRAST = 4.5;

// Light-theme accent for each preset. Dark-theme colours, the second gradient colour and the soft tints are derived.
// blue is the template's own palette, so a course without an accent looks exactly as before.
export const ACCENTS = {
  blue: '#2f63f0',
  violet: '#6a3fd6',
  teal: '#0b7468',
  green: '#1d7a3e',
  amber: '#9a5200',
  rose: '#c0265a',
  slate: '#475569',
};
export const DESIGN_OPTIONS = {
  font: ['sans', 'serif', 'system'],
  textSize: ['standard', 'large'],
  motion: ['full', 'reduced'],
};
export const SITE_NAME_MAX = 30;
const HEX = /^#[0-9a-f]{6}$/i;

// ---------- colour maths ----------
const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const mix = (a, b, t) => { const p = toRgb(a); const q = toRgb(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); };
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min; const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToHex([h, s, l]) {
  const k = (n) => (n + h / 30) % 12; const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex([f(0), f(8), f(4)].map((v) => v * 255));
}
const minContrast = (fg, bgs) => Math.min(...bgs.map((b) => contrast(fg, b)));
// The same hue, lightened until it reads on every dark background
function forDark(hex) {
  const [h, s, l] = rgbToHsl(toRgb(hex));
  for (let L = l; L <= 0.95; L += 0.01) { const c = hslToHex([h, Math.min(1, s * 1.05), L]); if (minContrast(c, DARK_BGS) >= MIN_CONTRAST + 0.3 && contrast(c, DARK_ON_ACCENT) >= MIN_CONTRAST) return c; }
  return '#ffffff';
}
// Darken a colour toward black until it reads on every light background (used to suggest a fix)
function forLight(hex) {
  for (let t = 0; t <= 1.0001; t += 0.02) { const c = mix(hex, '#000000', t); if (minContrast(c, LIGHT_BGS) >= MIN_CONTRAST && contrast(c, LIGHT_ON_ACCENT) >= MIN_CONTRAST) return c; }
  return '#000000';
}
// The gradient partner: the same colour turned 30 degrees round the wheel, darkened until it reads too
function partner(hex) {
  const [h, s, l] = rgbToHsl(toRgb(hex));
  return forLight(hslToHex([(h >= 15 && h < 90 ? h + 330 : h + 30) % 360, s, l])); // warm yellows turn toward red, not olive
}

const glow = (hex, a) => `rgba(${toRgb(hex).join(', ')}, ${a})`;

// ---------- checks ----------
// Returns findings as { code, where, msg, fix } for validate, or plain strings for the brief.
export function designFindings(style = {}) {
  const out = [];
  const s = style || {};
  if (s.accent !== undefined && s.accent !== '') {
    const a = String(s.accent);
    if (!ACCENTS[a.toLowerCase()] && !HEX.test(a)) {
      out.push({ code: 'design-option', where: 'style.accent', msg: `accent "${a}" is not one of ${Object.keys(ACCENTS).join(', ')} or a colour like #1a73e8`, fix: 'Pick a named accent, or give a six-digit hex colour.' });
    } else if (HEX.test(a)) {
      const onBg = minContrast(a, LIGHT_BGS); const onIt = contrast(a, LIGHT_ON_ACCENT);
      if (onBg < MIN_CONTRAST || onIt < MIN_CONTRAST) {
        out.push({ code: 'design-contrast', where: 'style.accent', msg: `accent ${a} has a contrast of ${Math.min(onBg, onIt).toFixed(2)}:1 on the light page (links, buttons and white button text need ${MIN_CONTRAST}:1)`, fix: `Use a darker shade, such as ${forLight(a)}, or a named accent.` });
      }
    }
  }
  for (const [k, allowed] of Object.entries(DESIGN_OPTIONS)) {
    if (s[k] !== undefined && s[k] !== '' && !allowed.includes(s[k])) out.push({ code: 'design-option', where: `style.${k}`, msg: `${k} "${s[k]}" is not one of ${allowed.join(', ')}`, fix: `Use ${allowed.join(', ')}.` });
  }
  if (s.siteName !== undefined && s.siteName !== '') {
    const n = String(s.siteName);
    if (n.length > SITE_NAME_MAX) out.push({ code: 'design-site-name', where: 'style.siteName', msg: `site name is ${n.length} characters; at most ${SITE_NAME_MAX} fit the top bar`, fix: 'Shorten it, or leave it empty to show Course Factory.' });
    if (/[<>{}]/.test(n) || /https?:\/\//i.test(n)) out.push({ code: 'design-site-name', where: 'style.siteName', msg: 'site name holds markup or a link', fix: 'Use plain words, such as a team name.' });
  }
  return out;
}

// ---------- tokens for the site ----------
// null when the template's own palette applies (no accent, or blue).
export function designTokens(style = {}) {
  const a = String(style?.accent || '').toLowerCase();
  if (!a || a === 'blue') return null;
  const base = ACCENTS[a] || (HEX.test(a) ? a : null);
  if (!base) return null;
  const a2 = partner(base);
  const dark = forDark(base);
  const dark2 = forDark(a2);
  return {
    light: { '--accent': base, '--accent-2': a2, '--accent-soft': mix(base, '#ffffff', 0.9), '--on-accent': LIGHT_ON_ACCENT, '--glow': glow(base, 0.07) },
    dark: { '--accent': dark, '--accent-2': dark2, '--accent-soft': mix(base, '#111114', 0.78), '--on-accent': DARK_ON_ACCENT, '--glow': glow(dark, 0.1) },
  };
}

// The design as the site reads it (course-data.js), and a one-line summary for build output
export function siteDesign(style = {}) {
  const s = style || {};
  const d = {
    accent: s.accent ? String(s.accent).toLowerCase() : 'blue',
    font: DESIGN_OPTIONS.font.includes(s.font) ? s.font : 'sans',
    textSize: DESIGN_OPTIONS.textSize.includes(s.textSize) ? s.textSize : 'standard',
    motion: DESIGN_OPTIONS.motion.includes(s.motion) ? s.motion : 'full',
    siteName: s.siteName ? String(s.siteName).trim() : '',
    tokens: designTokens(s),
  };
  return d;
}
export function designSummary(style = {}) {
  const d = siteDesign(style);
  return `accent ${d.accent}, ${d.font} font, ${d.textSize} text, ${d.motion} motion${d.siteName ? `, site name "${d.siteName}"` : ''}`;
}
