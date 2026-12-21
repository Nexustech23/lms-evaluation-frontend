# Outcome attainment heatmap UI

Refined on 16 December 2026. The CO/PO/PSO source calculations, saved values, revision checks, export scope and evidence endpoints remain unchanged.

Stale snapshots show unavailable target verdicts as a dash, never as a zero-outcome success count. Saved cells awaiting update are separate from missing evidence/target, hidden coverage and unmapped cells. Fresh publishable zero counts remain zero. On phones, redundant unavailable target cards are omitted when the stale-status explanation already states that current verdicts cannot be issued.

The title/actions, filters and summary are compact. Download options and reading guidance use disclosures. Course names and values have larger type, heatmap cells remain keyboard buttons, and repeated Saved captions are visually removed while accessible cell labels and the snapshot notice retain their meaning. Saved stale cells retain neutral colouring. The source update link opens and focuses its disclosure; it does not request a rebuild automatically.

The heatmap route uses the compact tablet sidebar path so a previously expanded desktop sidebar does not cover the phone report. Search, course evidence, family selection, scope changes, pagination and pinned export parameters remain available.

Validation: 27 focused frontend checks covering heatmap rendering/units/zeroes/suppression, stale-vs-current summary semantics, source-pinned exports, shared report loading and overview regressions. Authenticated DU browser review covers CO/PO/PSO, DS 2023–2027 scope, search, cell evidence, Escape closing, update disclosure, download choices, mobile/tablet overflow and closed mobile navigation. Screenshots and results are under `C:\Users\vimal\Downloads\heatmap-polish-20261216`. The original DU saved snapshots remain stale; this UI work does not republish them or change source data.
