---
name: deploy-course
description: Share a published course with learners - check it is safe to share, then put it on EPAM OneHub Play, GitHub Pages, Vercel, Netlify, Cloudflare Pages, GitLab Pages, an intranet or LMS, or bundle it as one HTML file. Use after Gate 2, or when the person asks to deploy, host, publish online or send a course.
---

# Deploy a course

Use `CF` for `node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs"`. Rules and per-host facts: `${CLAUDE_PLUGIN_ROOT}/references/deploy.md`.

## Step 1 — Pick the course and check it

Find the course folder (ask, or use `CF status` and pick the published one). It must be published: if `course.json` status is not `published`, stop and send the person to the publish step (Gate 2). Do not deploy drafts or samples; for a preview to a reviewer, use `CF bundle --allow-draft` and say clearly that it is a draft.

Run `CF memory <courseDir>` and `CF memory factory` to see any deployment preferences (for example "we always use the intranet").

## Step 2 — Ask where it goes

Tell the person in one line whether the course is internal or public (from `course.json` `hosting` and `clientData`). Then ask with AskUserQuestion, recommended option first:

- Internal course: **EPAM OneHub Play** (`onehub`, for EPAM people; always behind the EPAM sign-in), **Intranet, SharePoint or LMS** (`static` or `zip`), **One HTML file** (`bundle`), **GitLab Pages with access control**, **Vercel or Netlify with protection on**, **GitHub Pages** (only with GitHub Enterprise Cloud private Pages).
- Public course: **GitHub Pages**, **Vercel**, **Netlify**, **One HTML file**.

Mention which tools `CF deploy-check` found (git, gh, vercel, netlify, wrangler, npx). If none are there, recommend the one HTML file or the zip.

## Step 3 — Check against that host

```
CF deploy-check <courseDir> --target <t>
```

Fix every ✘ before going on. If it blocks an internal course on a public-by-default host, explain the access options from `deploy.md` and ask the person to confirm access will be restricted before they share the link. Only on a clear yes, add `--access-controlled`. Never pass it to get past the check on your own. A course with client data stays off public hosting unless the person confirms access control is in place and the client allows it.

## Step 4 — Prepare it

- One HTML file: `CF bundle <courseDir>`. Add `--embed-mermaid` if learners may be offline and the course has diagrams. Send the file to the person with SendUserFile.
- EPAM OneHub Play: `CF package <courseDir> --target onehub`, plus `--embed-mermaid` if the course has diagrams. It writes one HTML file and the steps; ask who should see it ("Only me and invited", or "Everyone at EPAM"), and for a course with client data recommend "Only me and invited".
- Anything else: `CF package <courseDir> --target <t> [--access-controlled]`. It prints the folder (or the verified zip) and the steps, also saved to `deploy/<t>-DEPLOY.md`.

## Step 5 — Upload, with the person's go-ahead

Show the exact commands from the package steps and what they will do (for example "creates a public repository named <slug> on your GitHub account and turns on Pages"). Ask before running them: creating a repository, a project or a public URL is the person's call. On a yes, run them. If a tool needs a sign-in (`gh auth login`, `vercel login`), ask the person to sign in themselves; never handle their passwords or tokens.

For OneHub Play there is no CLI: with the person's go-ahead, upload the file in their browser (Upload project → name, description, file → Create), check the preview, Publish, and set the access they chose. If no browser tool is available, give them the file and the steps.

If no host tool works here, give the person the folder or zip and the steps from DEPLOY.md, and offer the one HTML file as the fallback.

## Step 6 — Check and record

1. Open the live URL (WebFetch, or ask the person) and check the home page loads with the course title and version.
2. For an internal course, ask the person to open it in a private window and confirm it asks for a sign-in.
3. Record it:
   ```
   CF log <courseDir> deployed "<target> <url> v<version>"
   CF note <courseDir> decisions "Deployed v<version> to <target> (<who can see it>)"
   CF note factory preferences "Deploys to <target>"   # only if the person says this is their usual place
   ```
4. Tell the person in two lines: the URL (or the file), who can open it, and that after the next update they deploy again.
