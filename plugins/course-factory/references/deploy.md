# Sharing a course with learners

A published course is a static site in `<courseDir>/site/`: an `index.html`, styles, `app.js` and `course-data.js`. It needs no server code, no database and no build step, so any static host can serve it. `cf` prepares what each host needs; the host's own tool does the upload, with the person's go-ahead.

```
CF deploy-check <courseDir> --target <t>        # is it safe to share there?
CF package <courseDir> --target <t>             # a ready-to-upload folder, or a verified zip
CF bundle <courseDir> [--embed-mermaid]         # the whole course as one HTML file
CF log <courseDir> deployed "<t> <url> v<x.y.z>"  # record where it is live
```

## What `deploy-check` blocks

- The course is not published (Gate 2 not passed), or `site/` is older than the published version, or the site still carries a draft or sample banner.
- Validation errors.
- Anything in the site data that looks like a credential, or a local file path (`/Users/...`, `C:\...`, `file:///`).
- **An internal course on a host that is public by default.** Courses are `hosting: internal` unless the brief says `public`; a course with `clientData: true` is always treated as internal. `--access-controlled` turns the block into a warning, and may be passed only after the person confirms access is restricted on that host (see the table).

For internal courses every package also gets a `robots.txt` that disallows crawling and a `noindex` tag. That keeps search engines out; it is not access control.

## Choosing a target

| Target | Who can see it by default | Restricting access | Needs |
|---|---|---|---|
| `github-pages` | Anyone with the link: GitHub Pages sites are public on GitHub Free, Pro and Team | Private sites (repository readers only) need GitHub Enterprise Cloud with a private or internal repository | `git`, `gh` signed in |
| `vercel` | Production URL is public | Vercel Authentication (Deployment Protection) is on every plan; Standard Protection covers all deployments except production domains, so protect "All deployments" for an internal course. Password protection is a paid add-on | `npx vercel` signed in |
| `netlify` | Public | Project visibility "Password" or "Private" (team login) needs Pro or above | `npx netlify-cli`, or drag the folder onto Netlify Drop |
| `cloudflare` | Public | Put a Cloudflare Access application in front of the project's domain | `npx wrangler` signed in |
| `gitlab-pages` | Public on GitLab.com unless Pages access control is on for the project | Settings → General → Visibility → Pages: "Only project members"; self-managed GitLab can keep it internal | `git` and a GitLab project |
| `static` | Whoever can reach the server | The server's or LMS's own permissions | A web server, an intranet site, SharePoint, or an LMS that accepts a web package |
| `zip` | Whoever receives the file | Who you send it to | Nothing: upload to an LMS or Netlify Drop, or hand to IT |
| `bundle` | Whoever receives the file | Who you send it to | Nothing: one `.html` file to email, post in Teams or Slack, attach in an LMS or open offline |
| `onehub` | EPAM people only: Play always needs the EPAM sign-in, never public | Per project: "Only me and invited" (people you add, or a distribution list) or "Everyone at EPAM". Sending the link to the Play Marketplace lists it for all of EPAM | An EPAM account and a browser: upload at onehub.epam.com/play |

Plan names and prices change. Before telling the person what a plan includes, check the host's current docs.

### When nothing else is available

Use `cf bundle`. It inlines the styles, the course data and the app into one HTML file and verifies that nothing still points to a local file. Learners double-click it; progress is saved in their own browser. Two things load from the web if they can: the Inter and JetBrains Mono fonts (it falls back to system fonts offline) and the Mermaid library for diagrams. `--embed-mermaid` downloads Mermaid once and puts it inside the file (about 3 MB more), so diagrams work fully offline. Where the CDN is blocked, pass `--mermaid-file <path>` with a copy of `mermaid.min.js` (for example from `npm pack mermaid@11`). Without either, diagrams show as text when offline.

## What each package contains

- `github-pages`: the site plus `.nojekyll` (so GitHub serves the files as they are).
- `vercel`: the site plus `vercel.json` with clean URLs and two safety headers.
- `netlify`, `cloudflare`: the site plus a `_headers` file with the same headers.
- `gitlab-pages`: the site in `public/` plus a `.gitlab-ci.yml` with a `pages` job.
- `static`: the site as it is.
- `zip`: `deploy/<id>-v<version>-site.zip`, read back after writing to check every file.
- `onehub`: `deploy/onehub/<id>-v<version>.html`, the single-file course (one file rather than a zip, because Play's "Update via Copilot" works on HTML projects). Pass `--embed-mermaid` (or `--mermaid-file`) when the course has diagrams, so they do not depend on Play loading a script from the web.

The steps for each target are written to `deploy/<target>-DEPLOY.md`, next to the package rather than inside it, because they mention local paths that must not be uploaded.

### EPAM OneHub Play

For EPAM courses, Play (onehub.epam.com/play) hosts the single-file course behind the EPAM sign-in. `CF package <courseDir> --target onehub --embed-mermaid` writes the file and the steps:

1. In Play, **Upload project**: name it after the course, add a one-line description, drop in the `.html`, **Create**. It opens as a draft while Play processes it (a minute or two).
2. Check the preview: home page, a lesson, a quiz, a diagram. Then **Publish**.
3. Access, in the project's sharing settings: **Only me and invited** (add people, or a distribution list with Share with a group) or **Everyone at EPAM**. For a course with client data the check recommends "Only me and invited"; use "Everyone at EPAM" only when the person confirms it.
4. Optional: **Show as a standalone app**, so the course opens without the OneHub menu. Do not send the link to the Marketplace unless the person wants it listed for all of EPAM.
5. After a Review & update, upload the new `.html` as a new version from the project card and publish it; the link stays the same.

## After deploying

1. Open the live URL and check the home page, one lesson, one quiz and the Sources page.
2. For an internal course, open the URL in a private window: it must ask for a sign-in.
3. `CF log <courseDir> deployed "<target> <url> v<version>"`. `cf status` and the course library then show where it is live.
4. After the next update (`review-course`), deploy again: hosts do not update themselves.
