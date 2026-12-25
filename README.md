# Bridge

Bridge is an action navigator for international students. It turns unfamiliar university and administrative processes into clear journeys: understand the process, prepare what you need, complete the steps you control, and know what comes next.

Built for the Stellic Pathfinders Challenge.

[Live prototype](https://bridge-navigator.netlify.app/) · [GitHub](https://github.com/amgazal/bridge) · [Challenge demo](https://vimeo.com/1220349547)

## Why Bridge

International students often navigate processes that involve several offices, requirements, deadlines, and unfamiliar terms. Information may exist across websites, PDFs, and university forms, but knowing where to start, what applies to your situation, and what to prepare can still be difficult.

Bridge was designed around that gap: make the sequence visible, explain each step, and identify who is responsible for what happens next.

## Current scope

The interactive prototype focuses on internship and Curricular Practical Training (CPT) preparation for F-1 students at Cornell University. Its guidance remains Cornell-specific even if a student enters another university in their profile.

| Journey | Implementation |
| --- | --- |
| Internship offer / CPT | Interactive profile and internship setup, pathway, offer-letter checker, preparation worksheet, and dashboard |
| On-campus employment | Preview pathway, requirements, sources, and responsibilities; no guided tools or progress tracking |
| Optional Practical Training (OPT) | Preview pathway and preparation context; no filing-window calculator or document checker |
| Travel, tax preparation, graduation, and other university processes | Catalog listings marked coming soon |

## How it works

1. Choose a journey. The CPT journey collects study and internship details to organize the preparation steps.
2. Review the pathway: what to understand, what to prepare, and where an adviser or university takes over.
3. Paste an offer letter to check seven details, including dates, hours, duties, work address, and a signature block. Results distinguish present, missing, and unclear details and suggest what to ask the employer for.
4. Complete the preparation worksheet. Accept suggested answers from earlier entries, open explanations for unfamiliar questions, and flag items to discuss with an adviser.
5. Use the dashboard to review progress, document gaps, and the next action. Official requests are completed outside Bridge.

To explore with fictional data, select **Try the demo** on the landing page, open **I received an internship offer**, and continue through the prefilled setup. In **Offer letter**, select **Try demo offer letter** to load and analyze a sample that deliberately omits a full U.S. work address. Then explore **Worksheet** and **Dashboard**.

## Product boundaries

Bridge organizes information and preparation steps. It does not provide legal advice, determine immigration status, authorize employment, approve CPT or OPT, prepare or file tax returns, submit government forms, or replace university advisers. Official decisions remain with the relevant university staff or authorities.

## Engineering

- **Shared workflow model.** Typed journey definitions separate stages, requirements, sources, and responsible authorities from the shared pathway and next-action components. The CPT journey adds an engine; previews supply static pathway data. See [workflows](src/workflows/).
- **State-driven next actions.** The [CPT engine](src/workflows/cpt/engine.ts) uses ordered rules to select the next action from profile completeness, internship details, document findings, and worksheet answers. University review and authorization stages are never marked complete by Bridge.
- **Reusable preparation forms.** The [guided form](src/components/GuidedForm.tsx) renders worksheet definitions with suggested answers and contextual help. React Context stores a shared profile and a separate CPT state slice; versioned browser storage includes migration from the previous state format.
- **Validated analysis with a fallback.** A [Netlify function](netlify/functions/analyze-offer-letter.mts) requests structured offer-letter findings. Shared validation checks requirement IDs, statuses, and score bounds on the server and client. Failed requests fall back to a deterministic local analyzer; comparisons with entered internship details stay local.
- **Responsive interface.** Custom CSS uses shared design tokens and layouts that collapse for smaller screens. Form controls associate labels and errors, and the interface includes visible focus styles and reduced-motion rules.

## Product decisions

- **Start with one complete preparation journey.** CPT provides the working example; preview and coming-soon labels make the broader scope visible without presenting planned tools as available.
- **Show the process and its handoffs.** The pathway pairs steps with responsibilities, while the next-action card gives the student a concrete place to continue.
- **Make the source of information explicit.** “You provided,” “Bridge checked,” and “Authority confirms” distinguish student entries, application checks, and decisions made elsewhere.
- **Explain questions where they arise.** Worksheet help covers what a question means, why it matters, where to find the answer, and who must confirm it.

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React, TypeScript, React Router, Vite |
| Styling | Custom CSS with shared design tokens |
| Offer-letter analysis | Anthropic SDK / Claude API, Zod for structured output, local rule-based fallback |
| Deployment | Netlify static hosting and Netlify Functions |
| Checks | TypeScript and oxlint |

## Running locally

Use Node.js 24 and npm. Read the [operations and release runbook](docs/phase-8.md) before enabling account services. Docker Desktop can publish IPv6 wildcard ports even on the requested loopback network. The database launcher refuses that configuration.

```bash
git clone https://github.com/amgazal/bridge.git
cd bridge
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://127.0.0.1:5173`.

AI analysis is optional. To enable it, copy the environment template:

```bash
cp .env.example .env
```

Set `ANTHROPIC_API_KEY` in `.env` and restart the development server. The optional `ANTHROPIC_MODEL` variable overrides the model configured in the function. The [Vite configuration](vite.config.ts) serves the analysis endpoint locally, so the Netlify CLI is not required. Without a working API configuration, the offer-letter checker uses its local fallback.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite and the local analysis endpoint |
| `npm run build` | Type-check the app, Vite configuration, and function; build the frontend into `dist/` |
| `npm run typecheck` | Run the TypeScript project checks |
| `npm run eval:analysis` | Evaluate synthetic documents and mocked responses offline |
| `npm run lint` | Run oxlint |
| `npm run preview` | Serve the built frontend locally; does not run the analysis function |

## Data and deployment

Guest progress uses browser storage. Signed-in accounts can save progress and reminders in Supabase. The offer checker saves statuses and analysis metadata without the draft or evidence. **Check locally** and **Try demo offer letter** run on the device. **Send to Claude** submits the full text to Bridge’s server, which masks common contact and identifier patterns before forwarding the remaining text to Anthropic. Remove sensitive details first. See [analysis, evaluation and retention](docs/phase-6.md).

[netlify.toml](netlify.toml) configures `npm run build`, the `dist/` publish directory, functions in `netlify/functions/`, and the single-page application routing fallback. Set `ANTHROPIC_API_KEY` in the Netlify server environment to enable hosted AI analysis.
