# Phase 7 • Student experience, accessibility and performance

Baseline [59e28f4](https://github.com/amgazal/bridge/commit/59e28f44a63b3cd7d7262d925a9c39bb8a8e28a5). This was a walkthrough and engineering review using fictional data. No student interviews or production telemetry informed the results.

## Audit and decisions

| Audience and task | Friction observed | Change |
| --- | --- | --- |
| First visit | The first screen suggested broad coverage. The actual pilot was below the fold. | Name the Cornell F-1 pilot early, show the four preparation activities and explain the decision boundary. |
| Returning student | Starting again or finding the dashboard through the logo were the obvious choices. | Resume from home or the catalog. An incomplete profile still passes through the existing route guard. |
| Recruiter demo | The demo appeared to require walking through prefilled forms. | Offer direct dashboard access alongside the walkthrough. Keep the fictional and temporary data notice. |
| Choosing a journey | The catalog counted previews as open. Preview pages lacked a direct return to active work. | Separate available and preview counts and add a dashboard return without changing the selected journey. |
| Profile and internship | Long setup copy and errors far above the submit button slowed corrections. | Shorten setup, focus the first invalid control, associate group errors and expose the current step. |
| Dashboard | On mobile the next action, reminders and journey description pushed blockers far down the page. | Keep the action first. Group preparation progress with blockers ahead of reminders. |
| Document checker | On small screens the result was below a tall editor. Local fallback shared the ordinary local badge. | Shorten the mobile editor, add a results link and announce source, score and gaps. Keep explicit consent, masking limitations and cancellation warnings. |
| Worksheet and adviser | The required count lost its label on mobile. Flagged answers were spread across sections. | Keep the label, add links to flagged and uncertain items, and collapse the explanation of sources. Keep the official form warning visible. |
| Reminders | Opening the editor displaced its trigger and status labels had little visual separation. | Focus the editor when opened and its heading on close. Group actions by title and distinguish delivery, withdrawal, failure and cancellation in text and color. |
| Account and guest import | The replacement warning omitted its possible effect on reminders. Account deletion resembled routine actions. | Warn about reminder removal, separate destructive actions, announce work in progress and preserve the explicit consent steps. |
| Offline and conflicting edits | Raw JSON was the primary comparison. Recovery actions were difficult to scan. | Show summaries before optional full sanitized records, move focus to comparison and clarify tab-only recovery. The two replacement choices still require confirmation. |
| Narrow displays | The main navigation exceeded the 320px viewport's available navigation width by 70px with a hidden scrollbar. | Use two rows at the smallest width. Remove sticky layers where they obscured the worksheet. |

## Screenshot gallery

Full-page Chrome captures use a 900 CSS pixel viewport height, reduced motion and the same fictional fixture. Landing is a fresh guest. Remaining screens use a returning guest and the checker displays the built-in sample. Select a link for the full image. The hosted authenticated tests use disposable accounts and do not publish account screenshots.

| Screen | 390px phone | 1440px desktop |
| --- | --- | --- |
| Home | [Before](phase-7/before/390-landing.webp) · [After](phase-7/after/390-landing.webp) | [Before](phase-7/before/1440-landing.webp) · [After](phase-7/after/1440-landing.webp) |
| Catalog | [Before](phase-7/before/390-journeys.webp) · [After](phase-7/after/390-journeys.webp) | [Before](phase-7/before/1440-journeys.webp) · [After](phase-7/after/1440-journeys.webp) |
| Preview | [Before](phase-7/before/390-journeys-opt.webp) · [After](phase-7/after/390-journeys-opt.webp) | [Before](phase-7/before/1440-journeys-opt.webp) · [After](phase-7/after/1440-journeys-opt.webp) |
| Profile | [Before](phase-7/before/390-profile.webp) · [After](phase-7/after/390-profile.webp) | [Before](phase-7/before/1440-profile.webp) · [After](phase-7/after/1440-profile.webp) |
| Internship | [Before](phase-7/before/390-internship.webp) · [After](phase-7/after/390-internship.webp) | [Before](phase-7/before/1440-internship.webp) · [After](phase-7/after/1440-internship.webp) |
| Pathway | [Before](phase-7/before/390-pathway.webp) · [After](phase-7/after/390-pathway.webp) | [Before](phase-7/before/1440-pathway.webp) · [After](phase-7/after/1440-pathway.webp) |
| Dashboard | [Before](phase-7/before/390-dashboard.webp) · [After](phase-7/after/390-dashboard.webp) | [Before](phase-7/before/1440-dashboard.webp) · [After](phase-7/after/1440-dashboard.webp) |
| Offer checker | [Before](phase-7/before/390-offer-letter.webp) · [After](phase-7/after/390-offer-letter.webp) | [Before](phase-7/before/1440-offer-letter.webp) · [After](phase-7/after/1440-offer-letter.webp) |
| Worksheet | [Before](phase-7/before/390-cpt-prep.webp) · [After](phase-7/after/390-cpt-prep.webp) | [Before](phase-7/before/1440-cpt-prep.webp) · [After](phase-7/after/1440-cpt-prep.webp) |

Additional dashboard comparisons at 320px ( [Before](phase-7/before/320-dashboard.webp) · [After](phase-7/after/320-dashboard.webp) ) and 768px ( [Before](phase-7/before/768-dashboard.webp) · [After](phase-7/after/768-dashboard.webp) ).

## Accessibility checks

The target is WCAG 2.2 AA. Browser regressions exercise a keyboard skip link, page title and route focus, dialog containment and restoration, invalid field descriptions, reduced motion, adviser flagging, fallback announcements, progress, restoration and navigation width. The dialog now cycles through every enabled control because WebKit and Firefox skipped the checkbox during initial testing. WCAG-tagged axe checks supplement functional assertions on forms, conflict comparison, account recovery and deletion. CI runs the complete suite on Chromium and the eight new browser tests on Firefox and WebKit. Authentication and database work run only in the disposable hosted environment.

At 720×450 and 360×225 CSS pixels, corresponding to 200% and 400% zoom on a 1440×900 viewport, a separate local Chrome traversal checked 152 Tab stops at each size. No focused target fell completely outside the viewport after settling. This check cannot detect all partial obstruction. It does not exercise native browser zoom, a hardware screen reader, forced colors or physical touch. Inspect focus manually, including when long content or a virtual keyboard changes the available height.

## Production build measurements

Local, synthetic, Chrome 159, Node 24, Vite preview on loopback. Run the same commands on each revision. Use a fresh preview server after rebuilding. Lighthouse 13.9.1 used the default mobile simulation on the landing route with performance and accessibility selected. No production users were measured.

| Landing metric | Phase 6 | Phase 7 |
| --- | ---: | ---: |
| JavaScript loaded, gzip kB | 138.62 | 131.22 |
| CSS loaded, gzip kB | 8.14 | 7.51 |
| JavaScript requests | 1 | 4 |
| All emitted JavaScript, gzip kB | 141.79 | 148.80 |
| Lighthouse estimated unused JavaScript | 78 KiB | 70 KiB |
| Lighthouse performance / accessibility | 100 / 100 | 100 / 100 |
| Simulated first / largest contentful paint | 0.8 / 0.8 s | 0.8 / 0.8 s |
| Total blocking time / layout shift | 0 ms / 0 | 0 ms / 0 |

The screenshot and timing runs preceded the authenticated comparison focus fix. Size totals include that fix. The landing total sums the gzip sizes of all chunks requested by the landing document, including module preloads. Dashboard, worksheet and checker load on demand. The trade-off is more requests and higher aggregate bundle weight. Previously unvisited tools require connectivity for their first load. A failed download preserves the shell and advises reconnecting and checking save status before refresh. There is no offline asset cache. The landing trace only requested HTML, scripts, CSS and a small favicon. There was no large image or measured long-task bottleneck to justify image tooling, new dependencies or broad component memoization. React render counts were not profiled.

For navigation use five fresh 1440×900 Chrome contexts per revision with no artificial throttling. Read the landing paint entry, seed a synthetic personal copy of DEMO_STATE, then open the dashboard. Activate each main navigation link in order. Time from link activation until the previous heading has been replaced and one additional animation frame has elapsed. Medians in milliseconds follow.

| Measurement | Phase 6 | Phase 7 |
| --- | ---: | ---: |
| Landing first contentful paint | 92 | 84 |
| Dashboard to offer check | 29 | 34 |
| Offer check to worksheet | 33 | 32 |
| Worksheet to dashboard | 33 | 33 |

The first offer check cost an extra 5 ms in this sample. Small timing changes can reflect frame timing and background activity. Treat these as development observations. No real-user Core Web Vitals or general speedup is inferred.

## Reproduction

Run Node 24 with installed Playwright browsers. Keep both development Docker stacks stopped. The browser suite disables provider credentials. The database-backed portion of the workflow uses isolated GitHub runners.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run eval:analysis
npm run build
npm run test:e2e
npx playwright test --browser=firefox tests/browser/refinement.spec.ts --workers=1
npx playwright test --browser=webkit tests/browser/refinement.spec.ts --workers=1
npm run preview -- --host 127.0.0.1 --port 4189 --strictPort
```

In a second terminal, use a temporary Lighthouse installation.

```sh
npx --yes lighthouse@13.9.1 http://127.0.0.1:4189 --only-categories=performance,accessibility --chrome-flags="--headless --disable-background-networking" --output=json --output-path=/tmp/bridge-lighthouse.json
```

Manual review should cover a fresh profile with invalid answers, a saved return visit, demo exit, preview return, local and unavailable-provider document checks, keyboard-only adviser flagging, resolution and subsequent edits. In an isolated authenticated test environment also verify consent before guest import, comparison of concurrent drafts, an offline save and reconnect, reminder withdrawal and cancellation, export, and password-confirmed deletion using only synthetic accounts.
