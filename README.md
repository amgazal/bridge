# Bridge

**From “What am I supposed to do?” to “Done.”**

Bridge is an action navigator for international college students. It helps a student go from not
knowing what the process is, to understanding it, preparing what they need, and knowing their exact
next action.

Phase 1 covers one journey end to end: **a Cornell F-1 student who has just received their first
U.S. internship offer and needs to understand and prepare for CPT.**

> Bridge helps you prepare. Your university or international student adviser makes the official
> determination.

Bridge does not grant CPT, determine legal eligibility, authorize employment, submit anything to
Cornell, or replace an international student adviser.

## Running it

```bash
npm install
npm run dev
```

Then open **http://localhost:5173**.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type check (`tsc -b`) then production build |
| `npm run typecheck` | Type check only |
| `npm run lint` | oxlint |
| `npm run preview` | Serve the production build locally |

## Demo path (about two minutes)

1. **Landing** → *Get started*
2. **Situation** → *I received an internship offer* (the other three are marked Coming soon)
3. **Profile** → prefilled with Cornell University and F-1; add degree, major, year, semesters, graduation
4. **Internship** → employer, role, U.S. address, dates, hours, description, offer letter received
5. **Pathway** → the eight-stage journey with one *Your next action* card pinned at the top
6. **Offer letter** → *Try demo offer letter*. The sample is deliberately missing the employer's
   U.S. street address, so it scores **83%** and produces a real action to talk through
7. **CPT prep** → eleven questions with *What does this mean? / Why is this needed? / Where do I
   find this? / Does someone at Cornell need to confirm this?* on every one
8. **Dashboard** → every status in one view, plus the single strongest next action

## Phase 1 scope

No Anthropic API. All analysis is deterministic and runs in the browser:

- **Offer letter checker** — rule-based text analysis (`src/utils/offerLetterAnalyzer.ts`). Six
  checks, each returning `present` / `unclear` / `missing` with the evidence that triggered it, a
  weighted readiness score, and a cross-check against what the student entered into Bridge.
- **Pathway** — derived from state in `src/utils/pathway.ts`.
- **Next action** — an ordered rule set in `src/utils/nextAction.ts`. The pathway's "current" stage
  is derived from the same source, so the journey and the next-action card can never disagree.

State persists to `localStorage` under `bridge.state.v1`. *Clear my data* in the footer resets it.

## Structure

```
src/
  components/          Reusable UI kit — Button, Card, Form, Badge, Disclosure, ScoreDial…
  features/
    landing/           Landing page
    onboarding/        Situation selection, student profile, shared setup steps
    internship/        Internship information
    pathway/           Journey view, stage items, next-action card
    offer-checker/     Paste-and-check interface
    cpt-prep/          Preparation worksheet
    dashboard/         Status overview
  data/                Static content — situations, stages, worksheet, checks, demo letter
  hooks/               useBridge, useFormState
  state/               Context, provider, initial state and hydration
  types/               Shared domain types
  utils/               Analysis engines, validation, progress, formatting, storage
  styles/              Design tokens and base styles
```

## Privacy

Bridge never asks for a passport number, SSN, SEVIS ID, or any other sensitive identifier — none of
them are needed to prepare for CPT. Everything entered stays in the browser; nothing is uploaded.
