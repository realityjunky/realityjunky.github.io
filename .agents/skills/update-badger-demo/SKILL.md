---
name: update-badger-demo
description: Refresh the portfolio’s read-only CQ workflow demo when Badger’s dashboard changes or a revised CQ manual is available.
---

# Update the Badger demo

From the portfolio root, use Git, npm and Node.js 22.12+ to rebuild from the default branch of `realityjunky/Badger`.

```sh
node tools/badger/update.mjs
```

This regenerates `projects/cq-workflow/` with the saved CQ example. For a specific Badger checkout or a revised manual, follow `tools/badger/README.md`. Keep the original dashboard styling and synthetic data. The older `cq-workflow.html` is a separate diagram.

Preview the homepage and follow **Live demo**. Open a map step, a question and a Run. Reload a deep link and verify that the demo makes no live API requests and cannot save changes. Review the generated diff, including the asset and license files. Report the Badger revision and any failed checks. Commit or deploy only when requested.
