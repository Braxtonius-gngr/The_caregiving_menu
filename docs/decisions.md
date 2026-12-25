# Design decisions — public summary

Code comments point to design notes by ID (for example `P-020`) or by file name (for example `step-c1-export-delete.md`). The full notes live in `docs/private/product/design/`, which is never committed because some of them hold health details about the person being cared for.

This page is the public side of those notes: what each decision is, in general terms, and where it shows up in the code. It is written from the code and its comments, not from the private notes, so it says what the code does and not the full reasoning behind it. When a decision changes, update the line here in the same pull request.

## Numbered decisions

| ID | Decision | Where it shows up |
| --- | --- | --- |
| **P-007** | The AI never suggests medicine times, doses or advice. For medicine timing it only drafts questions to ask a pharmacist; the family records who answered and what they said. | `supabase/functions/brain/index.ts` (timing questions schema), `assets/js/insights.js` (pharmacist question sheet) |
| **D-021** | An AI-drafted medicine schedule is a draft until an owner records that a pharmacist or doctor approved it. Drafts can be approved or declined, and only owners can do either. A medicine's time changes only when an owner taps **Update the medicine** on a recorded answer, and the note names who said so. | `assets/js/insights.js`, `supabase/migrations/0016_med_plans.sql` |
| **P-020** | The visual direction ("the teal look"). Colours, spacing and sizes come from design tokens in three layers (primitives, semantic, component), so dark mode swaps one block. Screens use line icons on a 24px grid, never emoji. Green means done. A short "menthol burst" animation plays only when something gets done (a dose ticked, a save, a tab change), and "reduce motion" turns it off. The active tab has a soft underglow that glides between tabs. Families who knew the old look see a one-time note. `scripts/check.js` fails the build on emoji or hard-coded colours. | `assets/css/tokens.css`, `assets/js/ui.js`, `assets/js/fx.js`, `assets/js/app.js`, `assets/js/today.js`, `scripts/check.js` |
| **P-027** | Phone notifications follow the same rules as Today's urgent card, for one person and one care day. Each alert has a key so it is sent once, and only readings past a care-team number may break quiet hours. A scheduled job runs the `notify` function every 10 minutes. | `assets/js/notify.js`, `assets/js/logic.js`, `supabase/functions/notify/index.ts`, `supabase/functions/_shared/carelogic.ts`, `sw.js`, `supabase/migrations/0026_notifications.sql` |
| **P-028** | UX/UI pass (v0.18.0). Below the urgent part of Today, each area is one folded row that shows its key numbers and opens in place. The app remembers which rows a person keeps open, and a row opens by itself when something in it needs attention. | `assets/js/today.js`, `assets/css/app.css` |
| **P-029** | One main thing per screen. Buttons carry their word, not only a picture. Today shows fluid in, blood pressure and weight as big numbers with when each was taken; a number from an earlier day is greyed and dated, and red still means only a number the care team gave. Lists of like things share one card. Amber is kept for things that need a look, so an ordinary appointment is not amber. | `assets/js/today.js`, `assets/js/file.js`, `assets/js/ui.js`, `assets/css/app.css` |
| **P-030** | Kitchen and Settings follow P-029. Kitchen leads with one recipe for tonight: cookable now, inside every diet rule, using food that needs using first. What is on hand is said in words, not a percentage ring. A green tick for a person means their rules were checked and passed: no rules shows nothing, and missing nutrition data shows "Can't check". Settings leads with the account, then one folded row per area; a row opens by itself only when someone is waiting to join or the family is set to be deleted. | `assets/js/ui.js`, `assets/js/yourdata.js`, `assets/css/app.css` |
| **P-031** | Recall check. A recall is shown only when its ingredients are the same as the saved medicine's; another strength, salt, form or an expired batch is listed separately with the reason, never hidden. A name that cannot be checked, or a check that failed, is never shown as clear. The words are always "check the bottle, ask the pharmacist", never "stop". It is amber on Today, because red is kept for care-team numbers (P-029). | `assets/js/recalls.js`, `assets/js/logic.js` (`recallsFor`), `supabase/functions/lookup/index.ts` |

## Step notes

These are the design notes for single features, named by file.

| Note | What it covers | Where it shows up |
| --- | --- | --- |
| `step-c1-export-delete.md` | Export everything, delete the family, and leave a family. A daily job erases families past their delete date. | `supabase/functions/account/index.ts`, `assets/js/yourdata.js`, `supabase/migrations/0021_export_delete.sql` |
| `step-c2-reports.md` | "This was wrong?" on AI results and "Something's wrong?" in help, so families can report problems. | `assets/js/reports.js`, `supabase/migrations/0023_reports.sql` |
| `step-c3` | The pharmacist question sheet (see P-007). | `assets/js/insights.js` |
| `step-c5-erase-deleted.md` | Entries deleted more than 30 days ago are erased for good. | `supabase/migrations/0025_erase_deleted_after_30_days.sql`, `supabase/functions/account/index.ts` |
| `step-note-highlights.md` | When a long note is saved, the AI pulls out a headline, a few tagged highlights and suggested additions to the file. The note itself never changes, suggestions only open the usual form filled in, and each person can turn highlights off. Everyone except the writer gets a notification about new notes. | `assets/js/highlights.js`, `supabase/functions/brain/index.ts`, `supabase/functions/notify/index.ts`, `assets/js/logic.js`, `supabase/functions/_shared/carelogic.ts`, `assets/css/app.css` |
| `step-notifications.md` | The full design for phone notifications (see P-027). | as P-027 |

## Decisions from the v0.20.0 scope review

Recorded on 2026-12-15, from the open questions in [design.md](design.md).

- **The name stays.** "The Caregiving Menu" keeps its name now that the menu is one part of the app, unless a clearly better name comes up.
- **Decision notes get a public summary.** This page.
- **Google sign-in setup is written out step by step** in the README under "Turning on the cloud".
- **Screens use neutral words for the person being cared for**, such as "Ask the file" and "Medicines" instead of "Ask her file" and "Her medicines". The AI prompts follow the same rule, so AI answers match the screens.
