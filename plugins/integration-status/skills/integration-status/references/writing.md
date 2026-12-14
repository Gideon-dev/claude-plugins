# Writing integration status

The page and the doc exist to make the state of the integration clearer, not foggier. They are read by backend engineers deciding what to fix, by frontend engineers deciding what to wire, and by product managers, QA and support staff who never open the code. Write every module note, ask, checklist item, history event, check intent and gap so that all of them can act on it.

## The rule

**Say what is true, for whom, and what happens next, in plain words a non-technical reader follows, with every fact a technical reader needs to act.**

There is no word limit. A field is as long as the facts need: an ask that explains which screens crash, why, and what would fix it is better than one cut to a slogan. What is not allowed is fog: words that sound informative and say nothing.

## Do

- **Name things the way the reader sees them.** The screen ("Settings › Profile", "the lecturer dashboard"), the person ("learners", "staff on the support desk"), then the technical name in backticks where an engineer needs it (`PATCH /api/users/me`, `department`).
- **Be concrete.** Numbers, fields, dates, routes: "2 of 122 users have no email", "33 of 715 operations are missing", "since 2026-01-15". Not "some", "several", "sometimes".
- **Say who acts and what's next.** Every ask says what the backend (or product) should do, as something they can do: "Return 404, not 500, when the id does not exist." Every module note says what works, what doesn't, and what it waits on.
- **Say what breaks for people in `why`.** "Learners see a crash page instead of 'Course not found'", not "because the API is wrong".
- **Separate what was checked from what was assumed.** "Checked on test on 2026-01-20: …" vs "Should work; nobody has tried it with a real invite." Never mark anything fixed on someone's word.
- **Write checklist items (`accept`) as observable facts**, each one a result someone can see: "A ticket comes with its `reference` and `attachments`", "Saving the profile without `phone` succeeds". Not tasks ("Fix the ticket endpoint"). Word each exactly as its probe's `criterion` step, so the page can tick it.
- **Write history newest first**, one or two sentences per event, with the date and what it showed: "Re-checked on test: still 500 for any body without `phone`." Logged, re-checked, claimed, reopened, a probe run that changed the picture.
- **Write product questions as decisions with options.** Say what the screen does today, what it assumes until someone decides, and the options on the table: "Show the rating on the course card, on the course page, or both?" Their checklist items are the decisions that close them: "Product picks where the average rating appears."
- **Link dependencies with `dependsOn`**, not only in prose, so the page shows "Depends on" and "Waiting on this".
- **Be honest in a check's `gaps`.** What the test does not cover ("Only the first record is read", "The 429 at the limit is not tried: it would spend real AI credit") is as important as what it does.

## Don't

- **Don't name test accounts, emails or people.** Say "the test lecturer", "a second learner account", "staff". Account names and addresses end up on a page with no sign-in and in commits.
- **Don't paste bodies, tokens or passwords** anywhere: not in an ask, a note, a history event or a check message.
- **Don't write fog**: "various issues", "doesn't work properly", "needs improvement", "some endpoints". Say which, and how.
- **Don't write status in prose that the data already says.** The badge says "Fix not on test yet"; the text says what was found and when.
- **Don't turn an app's `summary` into a log.** It describes the app (who uses it, what it covers, what mainly holds it back), not counts, status rules, dated QA runs or file links the page shows elsewhere.
- **Don't shorten until the meaning goes.** "Profile broken" helps nobody; "Saving a profile without a phone number fails with a 500, so people can't change their name" does.
- **Don't let jargon stand alone.** "BFF", "DTO", "enum" are fine next to plain words ("the app's server route (BFF)"), never instead of them.

## Before and after

Fog:

> **what:** Fix the tickets API. **why:** Contract mismatch causes errors.

Clear:

> **what:** Send `reference` and `attachments` on a support ticket's detail, for the learner who raised it and for staff, as the spec says.
> **why:** Without them the ticket page can't show the ticket number people quote to support, or the files they attached, so every ticket page shows an error in all three apps.
> **accept:** "A ticket comes with its `reference` and `attachments`, for the learner who raised it and for staff"

Fog:

> **history:** 2026-01-20: Rechecked, still broken.

Clear:

> **history:** 2026-01-20: Re-checked on test after the backend's deploy: the detail now has `reference`, but `attachments` is still missing for staff.
