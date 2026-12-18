// Course Factory deployment: check a published course is safe to share, package it for a host, or bundle it into one HTML file.
// Nothing here uploads anything. The deploy-course skill runs the host's own CLI, with the person's go-ahead.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { readJson, writeJson, writeText, copyDir, today } from './util.mjs';
import { validateCourse } from './validate.mjs';
import { looksSecret } from './memory.mjs';

// visibility: public = anyone with the link (and search engines) unless you add access control on the host;
// configurable = the host has access control you can turn on; depends = wherever you put it.
export const TARGETS = {
  'github-pages': { name: 'GitHub Pages', visibility: 'public', tools: ['git', 'gh'],
    access: 'Public on GitHub Free, Pro and Team. Private publishing needs GitHub Enterprise Cloud (a private or internal repository).' },
  vercel: { name: 'Vercel', visibility: 'public', tools: ['vercel', 'npx'],
    access: 'Production URLs are public by default. Vercel Authentication can protect deployments on all plans; password protection is a paid add-on.' },
  netlify: { name: 'Netlify', visibility: 'public', tools: ['netlify', 'npx'],
    access: 'Public by default. Project visibility "Password" or "Private" (team login) needs the Pro plan or above.' },
  cloudflare: { name: 'Cloudflare Pages', visibility: 'public', tools: ['wrangler', 'npx'],
    access: 'Public by default. Put Cloudflare Access in front of the project to limit it to your people.' },
  'gitlab-pages': { name: 'GitLab Pages', visibility: 'configurable', tools: ['git'],
    access: 'On GitLab.com sites are public unless Pages access control is turned on for the project; self-managed GitLab can keep them internal.' },
  static: { name: 'Any web server, intranet or LMS', visibility: 'depends', tools: [],
    access: 'Whoever can reach that server or LMS course. Upload the folder or the zip.' },
  zip: { name: 'Zip of the site', visibility: 'depends', tools: [],
    access: 'Whoever receives the file. Use for drag-and-drop hosts, LMS uploads or handing to an IT team.' },
  bundle: { name: 'Single HTML file', visibility: 'depends', tools: [],
    access: 'Whoever receives the file. Share it only through internal channels for an internal course.' },
  // EPAM's own hosting for small web apps: always behind the EPAM sign-in, never public.
  onehub: { name: 'EPAM OneHub Play', visibility: 'sso', tools: [],
    access: 'EPAM sign-in only, never public. Each Play project is either "Only me and invited" (you, plus the people and groups you add) or "Everyone at EPAM" (anyone at EPAM with the link). Sending the link to the Play Marketplace lists it for all of EPAM.' },
};

const which = (cmd) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' }).status === 0;
// A JSON string that starts with a local path (in course-data.js a Windows backslash is escaped, so C:\\ appears as C:\\\\)
const LOCAL_PATH = /"(\/Users\/|\/home\/|\/tmp\/|[A-Za-z]:\\\\|file:\/\/\/)[^"]*"/;
function siteFiles(dir, base = dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...siteFiles(p, base)); else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}

export function deployCheck(dir, target, { accessControlled = false, allowDraft = false } = {}) {
  const t = TARGETS[target];
  const errors = []; const warnings = []; const info = [];
  if (!t) return { ok: false, errors: [`unknown target "${target}": use ${Object.keys(TARGETS).join(', ')}`], warnings, info };
  const course = readJson(path.join(dir, 'course.json'), null);
  if (!course) return { ok: false, errors: ['no course.json: build and publish the course first'], warnings, info };
  const brief = readJson(path.join(dir, 'brief.json'), {});
  const internal = (course.hosting || brief.governance?.hosting || 'internal') !== 'public' || course.clientData;
  if (course.status !== 'published') (allowDraft ? warnings : errors).push(`the course is ${course.status || 'not published'}: run the publish step (Gate 2) first${allowDraft ? '; sharing a draft as a preview' : ''}`);
  const site = path.join(dir, 'site');
  const data = path.join(site, 'course-data.js');
  if (!fs.existsSync(path.join(site, 'index.html')) || !fs.existsSync(data)) errors.push('no built site: run cf build or cf publish');
  else {
    const text = fs.readFileSync(data, 'utf8');
    if (course.status === 'published' && !text.includes(`"publishedVersion":"${course.publishedVersion}"`)) errors.push(`site/ does not match published v${course.publishedVersion}: run cf build`);
    if (/"draft":(true|"sample")/.test(text) && !allowDraft) errors.push('the site still carries a draft or sample banner: rebuild after publishing');
    const lines = text.split(/(?<=[,{}[\]])/);
    const secret = lines.find((l) => looksSecret(l));
    if (secret) errors.push(`the site data contains something that looks like a credential: ${secret.trim().slice(0, 60)}…`);
    const local = text.match(LOCAL_PATH);
    if (local) errors.push(`the site data contains a local file path (${local[0].slice(0, 50)}): remove it from the course before sharing`);
    const bytes = siteFiles(site).reduce((a, f) => a + fs.statSync(path.join(site, f)).size, 0);
    info.push(`site: ${siteFiles(site).length} files, ${Math.round(bytes / 1024)} KB`);
  }
  const v = validateCourse(course);
  if (v.errors.length) errors.push(`${v.errors.length} validation error(s): run cf validate`);
  if (internal) {
    if (t.visibility === 'public') {
      if (accessControlled) warnings.push(`internal course on ${t.name}: confirm access control is on before you share the link. ${t.access}`);
      else errors.push(`this is an internal course${course.clientData ? ' with client data' : ''}, and ${t.name} sites are public by default. ${t.access} Use an internal target, or pass --access-controlled once the person confirms access is restricted.`);
    } else if (t.visibility === 'configurable') warnings.push(`internal course: turn on access control before sharing. ${t.access}`);
    else if (t.visibility === 'sso') warnings.push(course.clientData
      ? `internal course with client data: on ${t.name} choose "Only me and invited" and add the project team, unless the person confirms everyone at EPAM may see it. ${t.access}`
      : `internal course: ${t.access}`);
    else warnings.push(`internal course: share it only through internal channels. ${t.access}`);
    info.push('search engines are asked not to index internal courses (robots.txt and a noindex tag are added to packages)');
  }
  info.push('needs internet for web fonts (falls back to system fonts) and for diagrams, unless a bundle is built with --embed-mermaid');
  const tools = Object.fromEntries((t.tools || []).map((c) => [c, which(c)]));
  return { ok: !errors.length, target, host: t.name, visibility: t.visibility, internal, errors, warnings, info, tools,
    course: { id: course.id, title: course.title, version: course.publishedVersion || course.version } };
}

// ---------- single-file bundle ----------
const inlineScript = (js) => js.replace(/<\/script/gi, () => '<\\/script');
export async function bundle(dir, { out, embedMermaid = false, mermaidFile = '', noindex = false } = {}) {
  const site = path.join(dir, 'site');
  const course = readJson(path.join(dir, 'course.json'));
  const read = (f) => fs.readFileSync(path.join(site, f), 'utf8');
  let html = read('index.html');
  const css = ['styles.css'].filter((f) => fs.existsSync(path.join(site, f)));
  // Always replace with a function: a replacement string would treat $& and $' inside the inlined code as patterns.
  const put = (tag, text) => { if (!html.includes(tag)) throw new Error(`index.html has no ${tag}`); html = html.replace(tag, () => text); };
  for (const f of css) put(`<link rel="stylesheet" href="${f}">`, `<style>\n${read(f).replace(/<\/style/gi, () => '<\\/style')}\n</style>`);
  let mermaidNote = 'diagrams load from the web when opened online';
  let mermaid = '';
  if (embedMermaid || mermaidFile) {
    try {
      let js;
      if (mermaidFile) js = fs.readFileSync(path.resolve(mermaidFile), 'utf8');
      else {
        const r = await fetch('https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js');
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        js = await r.text();
      }
      if (!/mermaid/.test(js.slice(0, 5000)) || js.length < 100000) throw new Error('that does not look like mermaid.min.js');
      mermaid = `<script>\n${inlineScript(js)}\n</script>\n`;
      mermaidNote = 'diagrams embedded: works fully offline';
    } catch (e) { mermaidNote = `could not embed Mermaid (${e.message}); diagrams load from the web when opened online (or pass --mermaid-file <path to mermaid.min.js>)`; }
  }
  put('<script src="course-data.js"></script>', `<script>\n${inlineScript(read('course-data.js'))}\n</script>`);
  put('<script src="app.js"></script>', `${mermaid}<script>\n${inlineScript(read('app.js'))}\n</script>`);
  if (noindex) put('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">');
  put('<!doctype html>', `<!doctype html>\n<!-- ${String(course.title).replace(/--/g, '-')} v${course.publishedVersion || course.version}, single-file course built by Course Factory on ${today()} -->`);
  // Look for leftover local references only in the page's own tags, not inside the inlined code.
  const tags = html.match(/<(link|script)\b[^>]*>/gi) || [];
  const leftovers = tags.filter((t) => /(href|src)="(?!https:)[^"]+"/i.test(t));
  if (leftovers.length) throw new Error(`bundle still points to local files: ${leftovers.join(', ')}`);
  const file = path.resolve(out || path.join(dir, 'deploy', `${course.id}-v${course.publishedVersion || course.version}.html`));
  writeText(file, html);
  return { file, bytes: Buffer.byteLength(html), mermaid: mermaidNote };
}

// ---------- EPAM OneHub Play: one HTML file plus the upload and access steps ----------
// One file rather than a zip, because Play's "Update via Copilot" works on HTML projects, not archives.
export async function packageOneHub(dir, { internal, embedMermaid = false, mermaidFile = '' } = {}) {
  const course = readJson(path.join(dir, 'course.json'));
  const v = course.publishedVersion || course.version;
  const root = path.join(dir, 'deploy', 'onehub');
  fs.rmSync(root, { recursive: true, force: true });
  const b = await bundle(dir, { out: path.join(root, `${course.id}-v${v}.html`), embedMermaid, mermaidFile, noindex: internal });
  const mb = b.bytes / 1048576;
  const steps = [
    `File: ${b.file} (${mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(b.bytes / 1024) + ' KB'}; ${b.mermaid})`,
    'Open https://onehub.epam.com/play, choose Upload project (or Create project), drop the file in, name the project and save.',
    course.clientData
      ? 'Access: the course has client data, so keep "Only me and invited" and add the project team (Share with a group takes a distribution list). Use "Everyone at EPAM" only if the person confirms it.'
      : 'Access: "Only me and invited" (add people, or a distribution list with Share with a group), or "Everyone at EPAM" if the whole company may take it.',
    'Optional: turn on "Show as a standalone app" in Sharing settings, so the course opens without the OneHub menu.',
    'Do not send the link to the Play Marketplace unless the person wants it listed for all of EPAM.',
    'After a Review & update: on the project card, upload the new .html as a new version and publish it. The link stays the same.',
    'Then open the link and check a lesson, a quiz, a diagram (if the course has one), and that progress is kept after a reload.',
  ];
  writeText(path.join(dir, 'deploy', 'onehub-DEPLOY.md'), `# Deploy ${course.title} v${v} to ${TARGETS.onehub.name}\n\nPrepared by Course Factory on ${today()}.\n\nAccess: ${TARGETS.onehub.access}\n\n## Steps\n\n${steps.map((s) => `- ${s}`).join('\n')}\n\nAfterwards, record it: \`cf log <courseDir> deployed "onehub <url> v${v}"\`\n`);
  return { file: b.file, bytes: b.bytes, mermaid: b.mermaid, steps, stepsFile: path.join(dir, 'deploy', 'onehub-DEPLOY.md') };
}

// ---------- zip (no dependencies) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export function zipDir(src, file, prefix = '') {
  const locals = []; const central = []; let offset = 0;
  const d = new Date(); const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const rel of siteFiles(src)) {
    const data = fs.readFileSync(path.join(src, rel)); const comp = zlib.deflateRawSync(data); const name = Buffer.from(prefix + rel, 'utf8'); const crc = crc32(data);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8); lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10); ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, name, comp); central.push(ch, name); offset += lh.length + name.length + comp.length;
  }
  const cd = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([...locals, cd, end]));
  return verifyZip(file);
}
// Read the archive back and check every entry inflates to its recorded size and checksum.
export function verifyZip(file) {
  const buf = fs.readFileSync(file); const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const names = [];
  for (let i = 0; i < n; i++) {
    const size = buf.readUInt32LE(p + 24); const nameLen = buf.readUInt16LE(p + 28); const extra = buf.readUInt16LE(p + 30); const comment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42); const crc = buf.readUInt32LE(p + 16); const comp = buf.readUInt32LE(p + 20); const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    const lNameLen = buf.readUInt16LE(local + 26); const lExtra = buf.readUInt16LE(local + 28); const start = local + 30 + lNameLen + lExtra;
    const data = zlib.inflateRawSync(buf.slice(start, start + comp));
    if (data.length !== size || crc32(data) !== crc) throw new Error(`zip entry ${name} is damaged`);
    names.push(name); p += 46 + nameLen + extra + comment;
  }
  return { file, entries: names.length, names };
}

// ---------- packages per host ----------
const HEADERS = '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n';
export function packageFor(dir, target, { internal }) {
  const course = readJson(path.join(dir, 'course.json'));
  const v = course.publishedVersion || course.version;
  const root = path.join(dir, 'deploy', target);
  fs.rmSync(root, { recursive: true, force: true });
  const webRoot = target === 'gitlab-pages' ? path.join(root, 'public') : root;
  if (target !== 'zip') copyDir(path.join(dir, 'site'), webRoot);
  const steps = [];
  if (target !== 'zip' && internal) {
    writeText(path.join(webRoot, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
    const idx = path.join(webRoot, 'index.html');
    fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace('<meta charset="utf-8">', () => '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">'));
  }
  const slug = `${course.id}`.slice(0, 50);
  switch (target) {
    case 'github-pages':
      writeText(path.join(root, '.nojekyll'), '');
      steps.push(`cd "${root}"`, 'git init -b main && git add -A && git commit -m "Course site v' + v + '"',
        `gh repo create ${slug} --${internal ? 'private' : 'public'} --source . --push`,
        `gh api -X POST "repos/{owner}/${slug}/pages" -f "source[branch]=main" -f "source[path]=/"`,
        `Site: https://<owner>.github.io/${slug}/ (a private repository publishes only on GitHub Enterprise Cloud, as a private site)`);
      break;
    case 'vercel':
      writeJson(path.join(root, 'vercel.json'), { cleanUrls: true, headers: [{ source: '/(.*)', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] }] });
      steps.push(`npx vercel deploy "${root}" --prod`, 'Internal course: turn on Deployment Protection for all deployments in the project settings before sharing the URL.');
      break;
    case 'netlify':
      writeText(path.join(root, '_headers'), HEADERS);
      steps.push(`npx netlify-cli deploy --dir "${root}" --prod`, `No CLI: drag the folder "${root}" onto https://app.netlify.com/drop`, 'Internal course: set Project visibility to Password or Private before sharing.');
      break;
    case 'cloudflare':
      writeText(path.join(root, '_headers'), HEADERS);
      steps.push(`npx wrangler pages deploy "${root}" --project-name ${slug}`, 'Internal course: add a Cloudflare Access application for the project domain before sharing.');
      break;
    case 'gitlab-pages':
      writeText(path.join(root, '.gitlab-ci.yml'), 'pages:\n  stage: deploy\n  script:\n    - echo "Publishing the course site from public/"\n  artifacts:\n    paths:\n      - public\n  rules:\n    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH\n');
      steps.push(`cd "${root}"`, 'git init -b main && git add -A && git commit -m "Course site v' + v + '"', 'git remote add origin <your GitLab project URL> && git push -u origin main',
        'In the project: Settings > General > Visibility > Pages, set access control (Only project members, for an internal course).');
      break;
    case 'static':
      steps.push(`Upload everything in "${root}" to the web server, intranet site or LMS as a static site; index.html is the entry page.`);
      break;
    case 'zip': {
      const file = path.join(dir, 'deploy', `${course.id}-v${v}-site.zip`);
      const z = zipDir(path.join(dir, 'site'), file);
      steps.push(`Zip: ${file} (${z.entries} files, verified)`, 'Upload it to Netlify Drop, an LMS as a web package, or hand it to IT; learners open index.html.');
      fs.rmSync(root, { recursive: true, force: true });
      return { root: null, zip: file, entries: z.entries, steps };
    }
    default: throw new Error(`unknown target ${target}`);
  }
  // The steps file sits next to the package, never inside it: it names local paths and must not be uploaded.
  writeText(path.join(dir, 'deploy', `${target}-DEPLOY.md`), `# Deploy ${course.title} v${v} to ${TARGETS[target].name}\n\nPrepared by Course Factory on ${today()}.\n\nAccess: ${TARGETS[target].access}\n\n## Steps\n\n${steps.map((s) => `- ${s}`).join('\n')}\n\nAfterwards, record it: \`cf log <courseDir> deployed "${target} <url> v${v}"\`\n`);
  return { root, files: siteFiles(root).length, steps, stepsFile: path.join(dir, 'deploy', `${target}-DEPLOY.md`) };
}
