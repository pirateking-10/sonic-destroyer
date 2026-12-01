# Portfolio

Personal portfolio site, built with [Astro](https://astro.build) and deployed to GitHub Pages.

## Run it locally

```bash
npm install
npm run dev
```

Then open the address it prints (http://localhost:4321/sonic-destroyer/).

## Add or edit a project

Each case study is one file in `src/content/projects/`. The file name becomes the URL:
`ledger-stax.md` → `/work/ledger-stax`.

1. Copy an existing file and rename it.
2. Edit the details at the top (between the `---` lines):

   | Field | What it is |
   |---|---|
   | `title` | Project name |
   | `company` | Company it was for |
   | `role` | Your role |
   | `year` | e.g. `'2023'` or `'2022 — 2024'` |
   | `summary` | One line, shown on the home page |
   | `metric` | Optional headline outcome, e.g. `+18% activation` |
   | `order` | Position on the home page (lower = higher) |
   | `draft` | `true` hides it from the live site |

3. Write the case study below the second `---` in Markdown.
4. Commit and push to `main`. The site rebuilds and goes live in about a minute.

## Where things live

| Path | Purpose |
|---|---|
| `src/content/projects/` | Case studies |
| `src/lib/site.ts` | Name, role, description, booking and social links |
| `src/pages/` | Pages (home, project template, 404) |
| `src/styles/global.css` | Colours, type scale, spacing |
| `astro.config.mjs` | Site address (change here when the custom domain is ready) |
| `.github/workflows/deploy.yml` | Automatic deployment |
