# Bridge Phase 1

This guide supersedes the earlier README descriptions of document storage and automatic AI submission. The existing README draft is preserved for separate review.

## Personal data and demo sessions

Personal progress is local to the browser origin. Anyone using the same browser profile can see it. Use synthetic data on shared devices. Bridge has no accounts, database or cross-device backup.

The full demo runs in memory. Exiting restores the previous personal session. Reloading ends the demo. A sample letter outside the demo opens a temporary result. Choose **Exit sample** to return to the previous personal result. Editing the letter starts a new draft and invalidates the old check. Saving changed internship details also invalidates the check.

**Check locally** runs in the browser without sending the document anywhere. The sample also runs locally. **Send to Claude** sends the entire textarea to Bridge’s analysis function for processing by Anthropic when configured. Remove personal details before sending. A failed external request can fall back to local analysis. That fallback cannot undo transmission. Clearing browser data does not delete anything already sent to a service.

## Storage migration

On load Bridge reads the current localStorage key `bridge.state` first, then `bridge.state.v2` and `bridge.state.v1` when the newer keys are absent. Records are never merged across sessions. Version 1 has top-level internship and worksheet fields. Versions 2 and 3 use a CPT object.

The first successful save rewrites supported personal records in version 4, then removes both versioned legacy keys. This migration deliberately discards all legacy letter text, quoted excerpts and analysis results. A user needs to paste and recheck the original document. Old scores could be inconsistent or tied to stale inputs. Valid profile, internship, review, worksheet and adviser flag fields are retained. Obsolete demo records and unreadable records are reset. Invalid fields fall back to defaults where possible.

Version 4 saves the seven statuses, check source, timestamp, sample indicator and a mismatch indicator for personal results. Scores are derived on read. No document text, excerpts, model prose or free-form mismatch details are saved with a check. Profile, internship and worksheet fields are still stored as entered. Avoid pasting a letter into those fields. A reload removes in-memory excerpts. Recheck the letter to see them again.

**Clear my data** in personal mode removes all three keys and invalidates outstanding work. If browser storage is blocked or full, Bridge displays a warning. Changes may be temporary and older records may remain. Restore site storage access before retrying the save or deletion.

## Workflow boundaries

The interactive pilot accepts F-1 profiles for Cornell or Cornell University. Other profiles are directed to their university adviser. Progress counts four preparation stages. Completing them does not establish eligibility, authorization or university approval. An uncertain or flagged answer still leads to adviser follow-up. Replace uncertain answers and remove flags only after resolving the questions.

AI and local findings use the same scoring rule. An unclear detail earns half credit but prevents an all-details-found label. Bridge checks quoted AI evidence against the submitted text with whitespace normalized. This does not prove that a quote supports the model’s interpretation. Review the original letter and consult the relevant authority.

## Verification

Use Node 24 and npm. From the project root run the following commands.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

With Chrome already installed, macOS and Linux users can run `BRIDGE_BROWSER=chrome npm run test:e2e` instead of installing Chromium. The browser suite starts an isolated Vite server on loopback port 4178 with the provider key disabled. Vitest mocks the SDK and HTTP responses. All fixtures are fictional. The mobile axe checks supplement the drawer keyboard test. They do not cover all browsers, assistive technologies or application states.

For manual review run `npm run dev` in a fresh browser profile. Enter a synthetic Cornell F-1 profile and complete internship setup. Save a worksheet answer, reload and revisit the dashboard. Try both previews. Return to the landing page, enter the demo and exit. Check that personal progress is intact. In the checker try the sample, verify 86% with one missing address, then edit the document and check locally. Inspect the Network panel and browser storage for the differences between local and external checks. Test the latter only with synthetic data and no configured provider. Clear personal data and reload.

## Deployment checks still required

The workflow file runs local quality commands on pushes and pull requests. The repository declares a Netlify function limit of ten requests per IP in a 60-second window and static response headers in `public/_headers`. These require deployment verification. Shared campus IP addresses may need different limits. Before enabling paid analysis, verify enforcement, provider availability, response headers and the fallback in an authorized staging environment. No credentials are required for local tests.
