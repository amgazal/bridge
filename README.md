# Bridge

**From "What am I supposed to do?" to "Done."** Getting an internship offer as an international student is exciting, and then the paperwork starts. Bridge shows the whole process in order: what to prepare, who decides, and what to do next. It's written for F-1 students at Cornell.

**[Open Bridge](https://bridge-navigator.netlify.app/)** and choose **Try the demo** to look around without typing. There's also a [short video](https://vimeo.com/1220349547).

![Bridge's front page, with an example of what a student sees after checking an offer letter](docs/home.png)

I made Bridge for the Stellic Pathfinders hackathon challenge. It grew out of how overwhelming routine forms can feel when the whole system is new to you.

Bridge helps you prepare. Your university or international student adviser makes the official determination.

## What it does

| Journey | What you get |
| --- | --- |
| I received an internship offer (CPT) | Tracks you from the offer to your new I-20, with one next step at a time |
| I'm preparing for OPT | The dates you can apply between, counted from your I-20, and the steps in order |
| I'm starting an on-campus job | Adds up hours across jobs against the 20-hour limit, and the hiring paperwork in order |

The CPT journey includes:

- **An offer letter check** for the seven details a request needs, with the sentence each one came from
- **An email to your employer** that asks for whatever is missing
- **Your deadline**, three business weeks before you start, with a calendar file
- **Warnings** for things worth asking about: a start date that's too close, full-time hours during a semester, too few semesters, work that runs past graduation
- **A printable summary** to bring to your adviser

For travel, taxes, leave and enrollment, Bridge links to the right Cornell page.

## Keeping the rules current

Every deadline, limit and official link is in [`src/rules/cornell.ts`](src/rules/cornell.ts), with its source. When guidance changes, edit that file and move `RULES_CHECKED_ON`, which students see on the site.

This matters: federal CPT guidance was narrowed in August 2026 and the change was paused by a court that November. Read [Cornell's CPT page](https://international.globallearning.cornell.edu/employment-and-taxes/f-1-cpt) at the start of each semester, and check the case again before relying on the notice in that file.

## How the letter check works

```
letter -> ID numbers removed in the browser -> Netlify function -> Claude
       <- quotes checked against the letter  <- structured findings
```

- Claude is off until the student turns it on. Until then the letter stays in the browser and a rule-based checker reads it. [How well that checker does](docs/CHECKER.md)
- The same checker takes over if Claude is slow, unavailable or returns something unusable.
- A finding only counts as present if its quote is really in the letter. The score is worked out from the findings, not taken from the model.
- The function accepts requests from Bridge's own pages only, limits their size, and is limited to 8 requests a minute for each visitor.
- The check covers what the letter says. It never says whether someone is eligible.

## Privacy

There are no accounts, no database and no analytics. Answers are saved in the browser. **Clear my data** removes all of it. The site's own explanation is at [/privacy](https://bridge-navigator.netlify.app/privacy).

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

To use Claude locally, copy `.env.example` to `.env` and add a key. Without one, the rule-based checker runs.

| Command | What it does |
| --- | --- |
| `npm run check` | Types, lint and unit tests |
| `npm run test:e2e` | Browser tests on desktop and phone sizes, against the production build |
| `npm run build` | Production build in `dist/` |

The browser tests go through the whole CPT journey, confirm that nothing is sent when Claude is off, and check every page for accessibility problems up to WCAG AAA contrast. Run `npx playwright install chromium` once first.

## Deploy

Netlify builds `main` using [`netlify.toml`](netlify.toml), which also sets the security headers. Set these in Netlify's environment settings:

| Variable | |
| --- | --- |
| `ANTHROPIC_API_KEY` | Needed for Claude to read letters. Set a monthly spending limit on it in the Claude Console. |
| `ANTHROPIC_MODEL` | Optional. The default is in the function. |

## How the code is organized

```
src/rules/       every rule, deadline and official link
src/workflows/   the journeys: steps, wording, and the logic that picks the next one
src/features/    one folder per screen
src/components/  shared interface pieces
src/state/       saved answers, and upgrades for older ones
src/utils/       letter checker, dates, calendar file, identifier removal
netlify/         the function that calls Claude
tests/ e2e/      unit and browser tests
```

A journey is data: steps, who decides each, and official pages. Adding a guide means adding one file to `src/workflows/` and listing it in `registry.ts`. A journey that tracks progress also has an engine, like [`cpt/engine.ts`](src/workflows/cpt/engine.ts).

Bridge doesn't authorize work, decide anyone's status, give legal advice or file anything.
