# How well does the built-in letter check work?

Bridge checks an offer letter inside the browser unless the student asks Claude to read it. That makes the built-in rules the ones most students rely on, so they need measuring.

The worst mistake is false reassurance: saying a detail is there when it isn't. A student could file with a letter that gets sent back. Asking for something that's already there only costs an email.

## Results

Each set has 80 made-up letters with 7 details to find, so 560 answers.

| Letters | Rules | Right | False reassurance | Asked without need |
| --- | --- | ---: | ---: | ---: |
| Ordinary | Before | 402 | 27 | 131 |
| Ordinary | After the first round of fixes | 558 | 2 | 0 |
| Awkward | Before | 239 | 131 | 190 |
| Awkward | After the first round, never seen before | **226** | **146** | 188 |
| Awkward | After fixing what they showed | 404 | 0 | 156 |

**The row to believe is the fourth one.** The rules looked nearly perfect on ordinary letters and then got only 40% of answers right on awkward ones. The last row is better because the rules were changed after seeing those letters, so it doesn't predict how they'd do on new ones.

What went wrong was ordinary: an end date for health insurance read as the last day of work, the hours an office is open read as the student's hours, a mailing address read as the workplace.

## What changed because of this

- When a rule isn't sure, it now says so instead of guessing yes.
- The page tells students to check that the quote under each "present" really says it.
- Students can still ask Claude to read the letter. They're told it may cope better with unusual wording and that the letter has to be sent.

## What this can't say

- The letters are made up, and they were written by the same hand as the rules. Real letters will differ.
- The letters are mixed from about 90 short passages, so the 560 answers aren't 560 separate tests.
- Claude's reading hasn't been measured on these letters yet. Checking that a quote is in the letter doesn't prove the quote means what Claude says it means.

The letters are in [`tests/letters.ts`](../tests/letters.ts), and `npm test` runs the measurement.
