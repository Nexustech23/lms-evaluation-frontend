# Faculty teaching performance

The page keeps the existing reports theme and uses a compact filter row, four scope totals, a faculty comparison chart beside selected-faculty details, and a six-row course table. Pass rate, feedback and offering count are separate chart modes; feedback is not blended into pass rate or presented as a teaching-quality score.

The backend comparison projection covers all matching faculty, while detailed courses remain paginated. Chart selection carries the faculty ID and its detail-page number in the URL. Scope changes disable selection until the new report is available. Missing percentages stay unavailable, and explicit zero stays zero. Course-result totals are labelled separately from unique students; underlying exclusions and synthetic feedback provenance remain in Evidence.

The page checks for refreshed data every 15 seconds (3 while rebuilding, 60 when hidden) and on visibility return, with no overlapping requests. An interrupted update retains a saved report from the same account and academic scope. Three bounded retries precede manual Retry; changing scope aborts old requests. Outdated v1 reports are visibly rebuilding until v2 is available.

Validation: backend course-result/faculty/feedback suite, actual DU source/snapshot checks, browser faculty selection across pages, chart switching, search, course pagination, scope switching, interrupted refresh and recovery, Excel download and responsive-layout screenshots. A full production build was attempted but is blocked by existing unresolved mathjax-full imports in src/lib/equation.js.
