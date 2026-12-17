import fs from 'node:fs';
import path from 'node:path';
import { sha256, listFiles } from './util.mjs';

// Kinds the script can check on its own. Confluence and Jira need the agent and its MCP tools.
export const AGENT_CHECKED = new Set(['confluence', 'jira']);

function normaliseHtml(text) {
  return text
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWeb(url, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'user-agent': 'course-factory/0.1 (source check)' },
    });
    const lastModified = res.headers.get('last-modified') || '';
    const etag = res.headers.get('etag') || '';
    if (res.status === 404 || res.status === 410) return { status: 'missing', httpStatus: res.status };
    if (!res.ok) return { status: 'unreachable', httpStatus: res.status, detail: `HTTP ${res.status}` };
    const type = res.headers.get('content-type') || '';
    let fingerprint;
    if (/text\/html|xml/.test(type)) fingerprint = sha256(normaliseHtml(await res.text()));
    else if (/^text\//.test(type) || /json/.test(type)) fingerprint = sha256((await res.text()).replace(/\s+/g, ' ').trim());
    else fingerprint = sha256(Buffer.from(await res.arrayBuffer()));
    return { status: 'ok', httpStatus: res.status, fingerprint, lastModified, etag };
  } catch (e) {
    return { status: 'unreachable', detail: e.name === 'AbortError' ? 'timed out' : String(e.message || e) };
  } finally {
    clearTimeout(t);
  }
}

function resolveLocal(loc, baseDir) {
  if (!loc) return loc;
  let p = loc.startsWith('file://') ? decodeURIComponent(loc.slice(7)) : loc;
  if (p.startsWith('~/')) p = path.join(process.env.HOME || process.env.USERPROFILE || '', p.slice(2));
  return path.isAbsolute(p) ? p : path.resolve(baseDir, p);
}

// Returns { status: ok|missing|unreachable|agent|skipped, fingerprint?, fileList?, lastModified?, detail? }
export async function fingerprintSource(src, { offline = false, baseDir = process.cwd(), timeoutMs = 15000 } = {}) {
  const kind = src.kind;
  if (AGENT_CHECKED.has(kind)) return { status: 'agent', detail: `${kind} pages are re-checked by the agent with its MCP tools` };
  const loc = src.location || '';
  if (/^https?:\/\//i.test(loc)) {
    if (offline) return { status: 'skipped', detail: 'offline' };
    return fetchWeb(loc, timeoutMs);
  }
  const p = resolveLocal(loc, baseDir);
  if (!p || !fs.existsSync(p)) return { status: 'missing', detail: `not found: ${p}` };
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    const files = listFiles(p, { max: 2000 });
    const parts = files.map((f) => {
      try {
        return `${f}:${sha256(fs.readFileSync(path.join(p, f)))}`;
      } catch {
        return `${f}:unreadable`;
      }
    });
    return { status: 'ok', fingerprint: sha256(parts.join('\n')), fileList: files, lastModified: st.mtime.toISOString().slice(0, 10) };
  }
  return { status: 'ok', fingerprint: sha256(fs.readFileSync(p)), lastModified: st.mtime.toISOString().slice(0, 10) };
}
