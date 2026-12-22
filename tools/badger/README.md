# Badger portfolio demo

The portfolio links to `projects/cq-workflow/index.html`. The folder contains a standalone build of Badger’s web dashboard. GitHub Pages can serve it directly. The older `cq-workflow.html` diagram keeps its original address.

## Update from GitHub

Use Git, npm and Node.js 22.12+ from the portfolio root.

```sh
node tools/badger/update.mjs
```

The command builds the default branch of `realityjunky/Badger` in a temporary checkout, checks the sample records against that version and regenerates `projects/cq-workflow/`. It removes the temporary checkout on exit. It does not deploy. If the hosted dashboard runs a different revision, use the matching local checkout below.

## Use a local checkout or a new manual

Run `npm ci` and `npm run build` in Badger after changing its revision. In the portfolio, run the first command to use the saved CQ example or the second to import the manual again. The second command needs Chrome Headless Shell from `npx playwright install --only-shell chromium` in Badger.

```sh
node tools/badger/refresh.mjs /path/to/Badger
node tools/badger/refresh.mjs /path/to/Badger /path/to/cq-workflow-manual.html
```

The importer reads only the manual's node descriptions and ten Skill summaries with scripts and network access disabled. Review `tools/badger/cq.json` before publishing changes. If the manual changes the steps or branches, review the routes and example outputs in `workflow.mjs`. Those routes illustrate the paths described in the manual. The demo does not implement the executable protocol.

## Preview and check

Serve the portfolio root with `python -m http.server 8000 --bind 127.0.0.1`. Open `http://127.0.0.1:8000/#projects`, choose **Badger**, then **Live demo**. Select a map step, open a question and inspect a Run. Check a deep link after a reload and try the language and theme controls. Publish the whole generated folder together, including the license notices.

The project page at `projects/badger/index.html` uses static dashboard previews. If the map layout changes, refresh `assets/badger-map-en.webp` and `assets/badger-map-zh.webp` from the read-only demo in dark mode at 1120 × 684.

The dashboard reads synthetic parcel records, public Badger sample responses and defaults from an isolated local test service used at build time. No account, private deployment, saved session or live data export is needed. Browser requests for records are answered in memory. Unknown paths and writes fail locally. A content security policy blocks connections and form submissions. UI preferences last until reload. The real dashboard's source, groups, prompts, notifications and settings may differ.

If a Badger update moves a component, changes a response shape or renames a stage, the exporter reports the affected path. Adapt the relevant entry in `refresh.mjs` or `records.mjs` and retry. Keep the read-only checks in place.
