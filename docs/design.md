# The Caregiving Menu — design document

A phone-first, build-free PWA for a family caring for someone at home. It keeps one shared record of medicines, drinks and output, readings, visits, papers and meals. Photos, voice and typed notes become drafts that a person checks before anything saves. The kitchen (recipes, pantry, diet profiles, food diary) that the app started as is still here, as one part of the day.

This document describes v0.20.0 as it is in the code. Lines marked *(inferred)* are my reading of where the project is heading, not something the code or the app states. Earlier versions of this document were titled "Pantry & Plate" and described the kitchen only.

Health details about the person being cared for never go in this file. They live in `docs/private/`, which is not committed.

---

## 1. The model

Everything in the app is one of a few nouns, grouped in three parts.

**The family**

| Noun | What it is |
|---|---|
| **Family** (`households`) | The group sharing care. Has a care-day start hour (default 6 am). |
| **Member** | A login in the family, with a role: owner, caregiver (can log) or viewer (read only), and a display name. |
| **Person** (`diet_profiles`) | Someone the family cares for or cooks for. Can exist without ever logging in. Carries diet rules and daily targets. |

**The care record**

| Noun | What it is | Where it comes from |
|---|---|---|
| **Record** | One item in a person's file, by kind: condition, allergy, medication, directive, contact, lab, visit, document, update, event, dose, plan, exercise, exercise log | Typed, Snap it, Say it, Scribe, or a suggestion from a highlight |
| **Measurement** | A reading: weight, blood pressure (with pulse and rhythm), glucose, oxygen, temperature | Typed, read from a photo, or sent by a Bluetooth cuff |
| **Diary entry** | A meal, a drink or an output, with amounts, who logged it and when | Typed, a meal photo, "I ate this" on a recipe, Say it |

**The kitchen**

| Noun | What it is |
|---|---|
| **Ingredient** | A canonical thing with nutrition per 100 g and tags |
| **Recipe** | Title, steps, photo, and a list of ingredients with amounts |
| **Pantry item** | An ingredient you have now, with amount, location and expiry |

Most features are a join of two of these:

- **Due now** is medication records × dose records × the clock.
- **Fluid balance** is drinks + fluid in food − output, over one care day.
- **Catch me up** is everything changed since this member last looked.
- **Ask the file** is records + measurements + doses, as numbered sources.
- **For the doctor** is a person's file over a date range, ready to share.
- **What can I cook** is Recipe × Pantry. **Fits** is Recipe × Person's rules.

---

## 2. Principles

1. **Draft, then check.** Anything read from a photo, a voice note or a long note is a draft. Nothing saves until a person ticks it. A photo that can't be read well asks for a retake instead of guessing.
2. **One shared record.** Every entry shows who logged it. Every change keeps a history that can be restored. Deleted items wait 30 days in the trash.
3. **Decision support, not advice.** The app flags, compares and drafts questions to bring to the care team. It never changes a medicine on its own (see D-021 in section 13).
4. **The app only repeats what the family or care team set.** Flags on Today come from rules and plans that people entered, not from the app's own judgment.
5. **Private by default.** Row-level security on the family, a private photo bucket, and names left out of what is sent to the AI for handoffs and file questions.
6. **Works on the phone first.** Logging, the Today screen, meds, fluids and the kitchen work offline. The cloud adds sharing and the AI features.
7. **Plain words, big targets.** Written for a tired person at 3 am on a phone, and for the cared-for person on a large-text screen.

---

## 3. Architecture

```
 phone / tablet / desktop browser
 ┌──────────────────────────────────────────────┐
 │  static PWA (vanilla JS, no build step)       │
 │  • IndexedDB = works offline, sync outbox     │
 │  • service worker = installable, push         │
 │  • camera, microphone, Web Bluetooth (cuff)   │
 │  • ZXing (CDN) for barcodes on the device     │
 └───────────────┬──────────────────────────────┘
                 │ supabase-js (CDN)
 ┌───────────────▼──────────────────────────────┐
 │  Supabase project                             │
 │  • Auth: Google, or an emailed link or code   │
 │  • Postgres, row-level security per family    │
 │  • Storage: photos, documents (private)       │
 │  • /brain  ──► Claude (all AI calls)          │
 │  • /lookup ──► Open Food Facts, USDA,         │
 │               openFDA labels, Twilio Lookup   │
 │  • /notify ──► Web Push, every 10 min         │
 │  • /account ─► export, leave, delete, erase   │
 └──────────────────────────────────────────────┘
```

Why this split:

- **Static PWA:** one deploy (GitHub Pages), nothing to install, add to home screen on every device.
- **Supabase:** auth, database, storage and server code in one place, inside a free tier for one family.
- **One function for Claude:** the API key never leaves the server, every call returns structured JSON for its mode, and every call is counted in `ai_usage` for the family AI balance.
- **Shared care logic:** `units.js` and `logic.js` are copied into `supabase/functions/_shared/carelogic.ts` (checked by `npm test`), so the server's notifications and the phone agree on what is due.

`/brain` modes: appointment_summary, ask_file, canonicalize, diet_swaps, estimate_plate, fill_form, guidance, handoff, highlights, label_plain, meal_ideas, pantry_photo, parse_receipt, parse_recipe, quick_log, read_photo, read_vitals, scribe, timing_questions, variations.

Runtime dependencies are CDN `<script>` tags only: supabase-js and ZXing-js.

---

## 4. Data model (Postgres, row-level security on `household_id`)

Migrations `0001` to `0026` in `supabase/migrations/`. Grouped:

```
family        households (day start hour), members (role, display name),
              household_invites (role per link), former_members, app_admins

people        diet_profiles, profile_rules (kind, severity, reason, source)

care record   records       id, for_profile_id, kind, title, occurred_at,
                            fields jsonb, user_id, edited_by, deleted
              measurements  id, for_profile_id, kind, value, value2, unit,
                            taken_at, standard, note, user_id, edited_by
              diary_entries meals, drinks and output, served and eaten
                            amounts, fluid, before/after photos, notes
              entry_photos  extra photos on any entry

kitchen       ingredients, pantry_items, recipes, recipe_ingredients,
              recipe_variations, shopping_list, usage_log

history       audit_log (every change, for history and restore)

trust         consents (what each person agreed to, and when),
              ai_usage (per call, per person), reports ("this was wrong"),
              data_requests (export log), erasures,
              push_subscriptions, notifications_sent
```

Every synced table carries `user_id` (who logged it), `edited_by`, `updated_at` and a `deleted` flag. The phone keeps a full copy in IndexedDB and an outbox of changes to send. A daily job erases items that have been deleted for more than 30 days.

---

## 5. Getting things in

One center **+** button logs anything. Under it are four ways in, all ending at a draft for a person to check:

| Way in | What it does |
|---|---|
| **Type it** | The plain forms, always available, never counted against the AI balance |
| **Snap it** | One photo reader for a cuff, meter, oximeter, thermometer or scale screen, a pill bottle, a lab report or an appointment card. Multi-page papers ask for the next page first. Each filled box remembers what the photo said. |
| **Say it** | Spoken or typed sentences ("gave the morning pills, she drank a cup of tea") become one readable sentence per entry, each with a tick to confirm |
| **Scribe** | Notes from a visit, typed or listened to (no audio kept), fill a visit form |
| **Record** | A private audio recording of a visit, attached to an Update in the file. Transcription is planned. |

Kitchen intake (recipe photos, receipts, grocery photos, links, barcodes, batch import of saved photos) works the same way and lands in the Kitchen's **+ Add** tab.

A **Photo reader test** in Settings lets a family try the reader on their own photos, which stay on the device.

---

## 6. Today and the daily round

**Today** answers "what do I need to do right now?":

- **Needs attention:** flags from the rules and plans the family or care team set.
- **Meds now:** doses due in this slot, each marked given or not given (with a reason).
- **Fluid so far** against the day's plan, and the **latest readings**.
- **Coming up:** visits and events. **Meal thoughts:** ideas that fit the person's rules.
- The daily therapy checklist, a recording in progress, and a Getting started card for new families.

**The care day** runs from the family's start hour (default 6 am) to the same hour the next day, so a late-night drink counts toward the right day.

**Medicines** shows the full schedule: Today (by time of day, tick when given) and All medicines (one row each with its times). Medicine plans can change over time (a dose that steps down, a course that ends), and the schedule follows the plan for each day.

**Readings** can be typed, read from a photo, or sent from a supported blood pressure cuff over Bluetooth (Chrome on Android).

---

## 7. The file

Each person's file has eight sections: **Summary, Care team, Labs, Visits, Therapy, Documents, Updates** and **For the doctor**.

- **Highlights:** a long Update or Visit note gets a headline and three to seven tagged points (medicine, still open, plan, numbers, next), plus a double-check list. Suggestions open a filled form; nothing saves on its own. Each member can turn highlights off.
- **Ask the file:** questions answered only from what is saved, with numbered sources. Names are not sent.
- **Notes for next appointment** and the **appointment summary** collect questions to bring.
- **For the doctor:** the file over a date range, ready to share or print.
- **Compare sources of medicines:** lines up medicine lists from different places (a discharge sheet, a bottle, the family's list) and prints questions for the pharmacist. No AI.
- **Insights:** a medicine timing review, patterns in the person's own data ("a reason to ask, not proof"), and sourced answers on current guidance from a fixed list of trusted sites.

---

## 8. The family and handoffs

- **Roles:** owner, caregiver, viewer. Invite links carry a role. Owners can change roles, remove people, add a second owner and cancel links.
- **Who did what:** every entry says who logged it. **Recent changes** and each entry's **history** show edits and allow a restore.
- **Catch me up:** everything since you last caught up, as a plain list, with an optional short summary from Claude. Names are left out of what is sent.
- **Notifications:** opt-in per phone, for the things that person chose. The server checks every 10 minutes and sends each alert once.
- **Simple view:** a large-text screen locked to one person on their own device, with a one-tap "I ate this" and Undo.

---

## 9. The AI, and how it is kept in check

- Every AI call goes through `/brain`, uses Claude Opus 5.5 by default (`CLAUDE_MODEL` overrides it), and returns structured JSON for its mode.
- A one-time AI notice is shown before a person's first AI use. Consents are stored with the date.
- **Family AI balance** shows usage per person. Typing things in by hand never counts.
- Every AI result is marked as a draft ("Drafted by AI from a note"), shows what it was based on, and waits for a person.
- **AI-drafted medicine schedules** only take effect after an owner records that a pharmacist or doctor approved them (D-021).
- **"This was wrong?"** on any AI result, and **"Something's wrong?"** anywhere, send a report the app maker can see.

---

## 10. The kitchen

The kitchen works as it did before v0.20.0, now under one tab with four parts: **Ideas, Recipes, Pantry** and **+ Add**.

- **Ideas:** Cook tonight, One trip away, and Restock with "+ list".
- **Recipes:** search, filter by person, by "can cook now", "one trip away", "expiring" and "fits profile", by meal and aisle. A coverage ring shows how much of a recipe is in the pantry. Imported recipes that need a look are flagged.
- **Pantry:** by location, ± amounts, add from a photo of groceries or a receipt.
- **Restock** comes from par levels and the `usage_log`. Every cook, log, purchase and toss writes a row there.
- **Variations** are stored as diffs against the parent recipe, not full copies.
- **Diet profiles** hold rules (avoid, limit a nutrient, texture, timing, interaction) with a severity, a reason and a source. Starter packs cite public guidelines. Recipes get a fit badge per person.
- **Food diary:** who ate what and when, before and after photos, "ate part" notes, fluid in food, and rough nutrition per day.
- **Starter meal plans:** a week plan that goes with a starter pack, such as the renal-friendly week: daily pattern, a 7-day menu linked to the pack's recipes, snacks, a shopping list by aisle, store checks and questions to bring to the doctor. It ships as generic content; a family adds the recipes, the list and the questions to its own data with a tap. It supports decisions with the care team and is not a prescription.

---

## 11. Privacy, consent and your data

- Row-level security on every table by family. Photos and documents in a private bucket.
- Sign-in with Google or an emailed link or code. Adults only (18+).
- **Your data** (Settings): export the whole family file or only your own entries (each export is logged), leave the family, delete your account, or delete the family with a 7-day grace period. These steps ask you to have signed in within the last 10 minutes.
- Deleted entries are erased for good after 30 days.
- The privacy policy, consumer health data notice and terms are in `legal/`, as drafts under legal review.
- Planning notes with health details live in `docs/private/` and are never committed.

---

## 12. Screens

Bottom tab bar, five places:

| Tab | Content |
|---|---|
| **Today** | Needs attention, meds now, fluid so far, readings, coming up, meal thoughts |
| **Diary** | Per-person day view: fluid balance, In & Out, meals, drinks, output, weight, nutrition, deleted items, notes for next appointment, weekly digest |
| **+ Log** (center) | Log anything: type it, Snap it, Say it, Scribe, Record |
| **File** | The person's file, in eight sections |
| **Kitchen** | Ideas, Recipes, Pantry, + Add |

**Settings:** cloud sync, family and roles, notifications, highlights, diet profiles and Simple view, ingredients, store aisle order, family AI balance, photo reader test, reports, your data, and "This phone only" (backup, restore, sample data, erase).

Design language: large tap targets, plain words, a back button that behaves like an app and never loses what you typed, and a short celebration when something is finished (it respects "reduce motion").

---

## 13. Decisions that you can overrule

The numbered design decisions that code comments point to (P-007, P-020, P-027, P-028, D-021) are summarized in [decisions.md](decisions.md).

- **Vanilla JS, no framework, no build step.** Classic scripts, global functions, two-space indent.
- **Nothing from the AI saves without a person checking it.**
- **D-021: AI-drafted medicine schedules need a recorded pharmacist or doctor approval** before they count.
- **Names stay out of the AI** for handoffs and file questions.
- **The care day starts at a family-chosen hour**, not midnight.
- **One family, one shared record.** A member is a login; a person can be cared for without ever logging in.
- **Diffs for recipe variations**, not full copies.
- **Client-side logic** for coverage, badges, due doses and fluid totals, shared with the server for notifications. Server-side only for AI, lookups, push and account actions.
- **No medical claims anywhere.** Rules and AI answers carry a source; summaries say "bring this to the doctor".

---

## 14. Where it is heading *(inferred)*

Inferred from the welcome screen, the tab order and the last several migrations, not stated anywhere in the repo:

- The center of the app has moved from "what can I cook" to "what does the person we care for need right now, and does everyone know". The kitchen stays, but as support for the care plan (meals that fit the rules, fluid in food) rather than the reason the app exists.
- The family is the user, not one cook. Roles, handoffs, notifications and history are what make it work across shifts.
- Trust features (consents, data export and delete, reports, legal drafts) suggest the app is being readied for families beyond the first one.

Proposed next steps, for you to confirm or cut:

1. Transcription for recorded visits.

---

## 15. Costs, for one family

- Supabase free tier is enough for one family; photos are compressed on the phone.
- Open Food Facts and openFDA are free; USDA needs a free key; Twilio Lookup is optional and charged per check.
- Claude: each call is metered in `ai_usage` and shown as the family AI balance. Typed entries cost nothing.

---

## 16. Open questions

All four were settled on 2026-12-15:

- **Name:** "The Caregiving Menu" stays, unless a clearly better name comes up.
- **Design decisions:** a public summary now lives in [decisions.md](decisions.md), with each decision ID that code comments point to.
- **Google sign-in:** the README's "Turning on the cloud" section now walks through it step by step.
- **How screens refer to the person cared for:** neutral words. Screens say "Ask the file", "Medicines" and "Usual day" instead of "her". The AI prompts use neutral words too, and the AI is told to write about the person that way.
