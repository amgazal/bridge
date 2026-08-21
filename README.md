# Bridge

**From “What am I supposed to do?” to “Done.”**

Bridge is a personalized action navigator for international college students. It turns fragmented,
unexplained university, employment, immigration-adjacent, financial, and travel processes into clear
personalized journeys: understand the process, prepare what you need, complete the steps you
control, and always know what comes next.

> Bridge helps you prepare. Your university or international student adviser makes the official
> determination.

Bridge does not authorize employment, grant CPT or OPT, determine immigration status, provide legal
advice, prepare or submit tax returns, replace university staff, or file government forms.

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

## Journeys

Journeys live in a registry, grouped into four categories. Adding one means adding a
`WorkflowDefinition` — not new pages.

| Journey | Category | Status |
| --- | --- | --- |
| I received an internship offer (CPT) | Work & career | **Available** — built end to end |
| I’m starting an on-campus job | Work & career | Preview |
| I’m preparing for OPT | Work & career | Preview |
| I’m preparing for graduation | Work & career | Coming soon |
| I’m traveling internationally | Travel & status | Coming soon |
| I need to update an immigration document | Travel & status | Coming soon |
| I’m filing U.S. taxes for the first time | Money & taxes | Coming soon |
| I need help understanding a tax document | Money & taxes | Coming soon |
| I’m considering changing my enrollment | College life | Coming soon |
| I’m taking a leave of absence | College life | Coming soon |
| I need help navigating a university process | College life | Coming soon |

**Available** journeys are interactive, with a live engine and tools. **Preview** journeys have a
real pathway, authorities, requirements, and trust model, but no tooling — they are labelled as
previews everywhere they appear. **Coming soon** journeys are catalogued only.

## Trust model

Every piece of information falls into exactly one of three states, rendered by a single
`TrustBadge` component so the distinction is never ambiguous:

- **You provided** — information the student entered.
- **Bridge checked** — Bridge inspected, organized, or compared it against a known requirement.
  Never an official determination.
- **Authority confirms** — a university, adviser, employer, government agency, or tax professional
  decides. Shown as “Cornell confirms”, “USCIS confirms”, and so on where the authority is known.

## Demo (about two minutes)

1. **Landing** → *Try the demo*. Seeds a fictional student (Amara Okonkwo) and employer.
2. Lands on **Journeys** — 11 journeys across 4 categories. This is the first thing you see, so it
   is immediately clear CPT is one example, not the product.
3. Open a **preview** (on-campus job or OPT) to show the engine generalizes.
4. Open **I received an internship offer** → the CPT pathway, prefilled.
5. **Offer letter** → *Try demo offer letter*. Deliberately missing the employer street address, so
   it scores **86%** (6 of 7 present) and produces a real action.
6. **Worksheet** → 11 questions, each with one *Need help?* panel.
7. **Dashboard** → next action, current journey, progress, blockers, what Bridge checked, what an
   authority must confirm.

## Architecture

```
src/
  workflows/
    types.ts           WorkflowDefinition, Stage, Requirement, Authority, Source, TrustLevel…
    registry.ts        The catalog, categories, and lookup helpers
    cpt/               definition · engine · worksheet · progress
    campus-job/        preview definition
    opt/               preview definition
  components/          WorkflowCard · Pathway · NextAction · TrustBadge · SourceReference
                       GuidedForm · HelpDrawer · DocumentChecker · AppShell · form primitives
  features/
    landing/ journeys/ onboarding/ internship/ pathway/ offer-checker/ cpt-prep/ dashboard/
  state/               Context, provider, versioned state + hydration
  hooks/               useBridge · useActiveWorkflow · useFormState
  data/                Offer-check definitions, demo scenario, demo letter, options
  utils/               Deterministic analyzer, validation, formatting, storage
  styles/              Design tokens, base, workflow components
```

A `WorkflowDefinition` describes id, title, category, availability, stages, the responsible party
per stage, requirements, authorities, sources, tools, and whether human confirmation is required.
Interactive journeys add a `WorkflowEngine` (pathway, next action, progress, blockers, what Bridge
checked, what an authority confirms). Preview journeys ship a static `preview` instead, and the same
components render both.

State is namespaced per journey (`state.cpt`) so future journeys have somewhere to live. It persists
to `localStorage` under `bridge.state.v2`.

## Phase 1.5 scope

No Anthropic API, no endpoints, no API key. All analysis is deterministic and runs in the browser:

- **Offer letter checker** — rule-based text analysis over seven checks (employer document, start
  date, end date, hours, duties, U.S. address, signature), each returning present / unclear /
  missing with the evidence that triggered it, plus cross-checks against what the student entered.
- **Pathway and next action** — derived from the same rule set, so the journey and the next-action
  card cannot disagree.

## Privacy

Bridge never asks for a passport number, SSN, SEVIS ID, or any other sensitive identifier.
Everything entered stays in the browser; nothing is uploaded.
