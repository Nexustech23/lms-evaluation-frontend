# Bounded login and redirect recovery

The reported login remained on “Redirecting…”. The inspected local backend log
showed `/login` completing in 1270.91 ms and `/me` in 881.94 ms, with no subsequent
institute dashboard request in that captured sequence. This points to a stalled
frontend transition after authentication; it does not establish a universal
backend latency or prove every reported occurrence has the same cause.

Both login entry points now share bounded request/session handling:

- Login fetch aborts after 15 seconds. Session verification has an eight-second
  timeout and must succeed before navigation starts.
- A cancelled/stale initial session lookup cannot overwrite a newer login.
- Dashboard prefetch overlaps session verification. Roles map to fixed local
  destinations, including numeric string roles; unsupported roles show an error.
- If the SPA transition has not changed the pathname after four seconds, a
  normal same-origin page navigation opens the dashboard. Unmount cancels it.
- Failure resets the redirect state and re-enables the form. FastAPI `detail`
  errors, including invalid credentials, are shown rather than silently ignored.

No password hashing, cookie settings, backend authorization, report calculations,
or login appearance changed. The MyCareerGuru door retains its self-learner
destination. The existing backend still verifies every protected API request.

Verification: 33 frontend checks passed (seven login checks plus 26 report
regressions). Chromium with fake API responses passed successful login, wrong
password, failed session verification and aborted SPA navigation, with no
JavaScript errors. Evidence is in
`D:/LMS github/output/login-flow-verification/verification.json`. Browser timing
in that file is fixture timing, not real DU account/backend performance. No real
credentials were submitted by these tests.
