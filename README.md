# Bridge

### From “What am I supposed to do?” to “Done.”

**Bridge is an action navigator for international students.** It turns fragmented university, employment, immigration-adjacent, financial, and travel processes into clear journeys that show students what to understand, what to prepare, who decides, and what to do next.

**Live prototype:** https://bridge-navigator.netlify.app/  
**Pathfinders demo:** https://vimeo.com/1220349547

> Bridge helps you prepare. Your university or international student adviser makes the official determination.

Bridge does not authorize employment, grant CPT or OPT, determine immigration status, provide legal advice, prepare or submit tax returns, replace university staff, or file government forms.

---

## The problem

International students are often given important information across university offices, government websites, PDFs, forms, and different people.

The information usually exists. The harder part is understanding:

- which requirements apply to you
- what order the steps happen in
- what you can complete yourself
- what an institution or government agency must decide
- what information or documents you need
- what you should do next

Bridge turns that fragmented experience into a guided path rather than another collection of links.

---

## Current prototype

Bridge is designed for international students across universities. The current prototype pilots the complete workflow with **F-1 students at Cornell University**.

| Journey | Category | Status |
| --- | --- | --- |
| I received an internship offer (CPT) | Work & career | **Available** — built end to end |
| I’m starting an on-campus job | Work & career | **Preview** |
| I’m preparing for OPT | Work & career | **Preview** |
| I’m preparing for graduation | Work & career | Coming soon |
| I’m traveling internationally | Travel & status | Coming soon |
| I need to update an immigration document | Travel & status | Coming soon |
| I’m filing U.S. taxes for the first time | Money & taxes | Coming soon |
| I need help understanding a tax document | Money & taxes | Coming soon |
| I’m considering changing my enrollment | College life | Coming soon |
| I’m taking a leave of absence | College life | Coming soon |
| I need help navigating a university process | College life | Coming soon |

**Available** journeys include a live workflow engine and guided tools.

**Preview** journeys have a real pathway, responsibilities, requirements, authorities, and trust model, but their guided tools are not yet implemented. They are clearly labelled as previews throughout the product.

**Coming soon** journeys demonstrate the broader roadmap for Bridge.

---

## How Bridge works

Bridge is built around three ideas:

### 1. Understand the whole process

Students see the pathway before filling anything out: what happens, who is responsible, what is coming next, and where an official decision is required.

### 2. Prepare what you need

Bridge gathers relevant information, explains unfamiliar terms, checks documents where appropriate, and helps students prepare before opening an official university or government process.

### 3. Always know the next action

Rather than showing a long checklist and leaving the student to interpret it, Bridge identifies the most relevant next step based on the current journey state.

---

## Trust model

Bridge deliberately separates preparation from official decision-making.

Every important piece of information falls into one of three states:

- **You provided** — information entered by the student.
- **Bridge checked** — Bridge inspected, organized, extracted, or compared information against a known requirement. This is never presented as an official determination.
- **Authority confirms** — a university, adviser, employer, government agency, or other appropriate authority makes the decision.

Where the authority is known, Bridge identifies it directly, such as **Cornell confirms**, **USCIS confirms**, or **SSA confirms**.

Official sources remain visible throughout the experience so students can verify important information themselves.

---

## Claude-powered offer letter analysis

The Internship / CPT journey includes an AI-powered offer letter checker.

A student can paste an internship offer letter and Bridge analyzes seven document details:

1. identifiable employer
2. internship start date
3. internship end date
4. hours per week
5. duties or responsibilities
6. full U.S. work address
7. signature and date

Each requirement is returned as:

- **Present**
- **Missing**
- **Unclear**

Bridge also shows supporting evidence from the document and provides a concrete next action when something needs attention.

For example, the demo offer letter contains six of the seven details but does not include a complete U.S. street address. Bridge identifies that gap and tells the student exactly what to request from the employer.

The AI does **not** determine CPT eligibility, predict university approval, or make an immigration decision. It checks **document readiness only**.

If the AI service is unavailable, Bridge gracefully falls back to a deterministic local checker instead of breaking.

---

## Demo

A complete demo can be run directly from the landing page using **Try the demo**.

The seeded scenario follows a fictional student through the Internship / CPT journey:

1. Explore **Journeys** to see the broader Bridge platform.
2. Open **On-campus employment** or **OPT** to see how the workflow model generalizes.
3. Open **I received an internship offer** to enter the fully built CPT journey.
4. Review the personalized **Pathway** and responsibility handoffs.
5. Open **Offer letter** and select **Try demo offer letter**.
6. Run the Claude-powered analysis.
7. See the letter score **86% — 6 present, 1 missing**.
8. Review the missing U.S. work address and Bridge’s recommended next action.
9. Use the **Worksheet** to prepare information for the university process.
10. Review the **Dashboard** for progress, blockers, next action, Bridge-checked information, and authority-confirmed information.

---

## Architecture

Bridge uses a reusable workflow architecture rather than separate hard-coded pages for every student process.

```text
src/
  workflows/
    types.ts              WorkflowDefinition, Stage, Requirement,
                          Authority, Source, TrustLevel
    registry.ts           Journey catalog, categories, lookup helpers
    cpt/                  Full CPT definition, engine, worksheet, progress
    campus-job/           On-campus employment preview definition
    opt/                  OPT preview definition

  components/
    WorkflowCard
    Pathway
    NextAction
    TrustBadge
    SourceReference
    GuidedForm
    HelpDrawer
    DocumentChecker
    AppShell
    form primitives

  features/
    landing/
    journeys/
    onboarding/
    internship/
    pathway/
    offer-checker/
    cpt-prep/
    dashboard/

  state/
    Context, provider, versioned state, hydration

  hooks/
    useBridge
    useActiveWorkflow
    useFormState

  data/
    Offer-check definitions
    Demo scenario
    Demo offer letter
    Form options

  types/
    aiAnalysis.ts         Typed AI analysis response

  utils/
    aiAnalysisAdapter.ts
    aiOfferLetterClient.ts
    deterministic analyzer
    validation
    formatting
    storage

  styles/
    Design tokens
    Base styles
    Workflow components

netlify/
  functions/
    analyze-offer-letter.mts
```

A `WorkflowDefinition` describes the journey ID, title, category, availability, stages, responsible party per stage, requirements, authorities, sources, tools, and where human confirmation is required.

Interactive journeys add a `WorkflowEngine` that determines:

- current pathway state
- next action
- progress
- blockers
- what Bridge checked
- what an authority must confirm

Preview journeys use the same shared components and trust model, allowing Bridge to expand without rebuilding the product architecture for every new process.

State is namespaced by journey and stored locally under the current versioned `bridge.state` storage model.

---

## AI architecture

The Anthropic API key is never exposed to the browser.

```text
Student's offer letter
        ↓
Bridge frontend
        ↓
Netlify serverless function
        ↓
Claude API
        ↓
Validated structured response
        ↓
Bridge results + next action
```

The frontend sends only the offer-letter text required for analysis.

The server function requests structured output, validates the response before it reaches the interface, and rejects malformed results rather than allowing them to crash the application.

Failure cases including an unavailable API, missing configuration, timeout, malformed response, or network failure fall back to the local deterministic analyzer.

---

## Privacy and safety

Bridge does not ask students for passport numbers, Social Security numbers, SEVIS IDs, or other highly sensitive identifiers.

Profile, journey, and worksheet information is stored locally in the browser.

Offer-letter text is sent for server-side analysis only when the student explicitly chooses **Check my letter**.

The Anthropic API key remains server-side and is never exposed to the browser or committed to the repository.

Bridge is a preparation tool. Universities, advisers, employers, government agencies, and other appropriate authorities remain the official decision-makers.

---

## Tech stack

- **React**
- **TypeScript**
- **Vite**
- **Claude API**
- **Netlify Functions**
- **Netlify**
- **Git / GitHub**
- **Playwright** for responsive and interaction QA
- **oxlint**
- **Custom CSS**

---

## Running locally

### 1. Install dependencies

```bash
npm install
```

### 2. Optional: enable Claude analysis

Create a local `.env` file:

```env
ANTHROPIC_API_KEY=your_key_here
```

Never commit this file.

Without an API key, Bridge can still use its deterministic fallback analysis.

### 3. Start the development server

```bash
npm run dev
```

Then open:

**http://localhost:5173**

---

## Available commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Type check and create the production build |
| `npm run typecheck` | Run TypeScript checks only |
| `npm run lint` | Run oxlint |
| `npm run preview` | Serve the production build locally |

---

## Deployment

The production application is deployed through **Netlify** from the `main` branch of this repository.

The Claude integration runs through a Netlify serverless function with `ANTHROPIC_API_KEY` configured as a server-side environment variable.

**Live application:**  
https://bridge-navigator.netlify.app/

---

## Built for Stellic Pathfinders

Bridge was built for the **Stellic Pathfinders** challenge around a simple idea:

> The difficult part of many international-student processes is not finding one rule. It is understanding the entire path, knowing who decides what, and knowing what to do next.

The Internship / CPT journey is the first complete implementation of that idea. On-campus employment and OPT demonstrate how the same workflow system can extend to other high-friction student processes, with additional journeys planned across work, travel, finances, and college life.
