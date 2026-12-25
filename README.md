# The Caregiving Menu

One shared record for the family caring for someone at home: medicines, drinks and output, readings, visits and papers, and the meals that go with them. Snap a photo or just say what happened, and the app fills it in for you to check.

It started as a kitchen app (recipes, pantry, a food diary). As of v0.20.0 the kitchen is one part of a bigger job: keeping everyone who helps with care on the same page, day and night.

It is a build-free static PWA: open `index.html` from any static host (GitHub Pages works) and add it to your home screen. The basics work offline on the device. Family sharing, photo and voice reading, and the AI features switch on once Supabase is configured.

The full design lives in [docs/design.md](docs/design.md).

## Scope

**Who it is for.** A family (or a small group of friends and paid helpers) sharing the care of one person at home. One or more owners run the family, caregivers log, and viewers read. The person being cared for can have their own large-text device.

**What it covers.**

- **Today:** what needs attention, which medicines are due now, fluid so far, the latest readings, what is coming up, and meal thoughts.
- **Medicines:** the current list and schedule, each dose marked given or not given (with a reason), and a side-by-side check of medicine lists from different sources to take to the pharmacist.
- **Fluids and weight:** drinks, food that counts as fluid, and output, as a running in/out balance over a care day that starts at an hour the family picks.
- **Readings:** blood pressure, glucose, oxygen, temperature and weight, typed, read from a photo of the device, or (for some cuffs) sent over Bluetooth.
- **The file:** a summary, care team, labs, visits, therapy exercises, documents, updates, and a "For the doctor" export.
- **Handoffs:** "Catch me up" shows what changed since you last looked, so the next person on shift starts where the last one stopped.
- **The kitchen:** recipes, pantry, what you can cook now, restock, diet profiles and the food diary, as before.

**How things get in.** The center + button logs anything. "Snap it" reads a photo of a device screen, pill bottle, lab report or appointment card. "Say it" turns a spoken or typed sentence into entries. "Scribe" turns notes from a visit into a visit form. Every one of these shows a draft, and nothing saves until a person checks it.

**What it is not.**

- Not medical advice and not a medical device. Everything health-related is decision support with a "bring this to the doctor" framing.
- It does not change medicines on its own. An AI-drafted medicine schedule only takes effect after an owner records that a pharmacist or doctor approved it.
- It is not a clinical chart for providers. It is the family's own record, which they can export and share.
- It is not a general care platform for many patients. One family, one shared record (several diet profiles are fine).

## What works today (v0.20.0)

"On the phone alone" means it works offline with no account. "With the cloud" means it needs Supabase, and for the reading and drafting features, Claude through the app's own server function.

| Area | On the phone alone | With the cloud |
|---|---|---|
| Sign in with Google or an emailed link, family invites with roles (owner, caregiver, viewer), who logged what | | yes |
| Today screen: needs attention, meds due now, fluid so far, readings, coming up | yes | synced across the family |
| Medicines: every medicine with its times on one page, mark each dose given or not given, plans that change over time | yes | synced |
| Fluid balance: in, out and difference per care day, fluid in food, weights | yes | synced |
| Readings by hand | yes | synced |
| Blood pressure cuff over Bluetooth (Chrome on Android, supported cuffs) | yes | synced |
| Snap it: one photo reader for device screens, pill bottles, lab reports and appointment cards; asks for a retake instead of guessing | | Claude reads it, you check it |
| Say it: spoken or typed quick entries, shown as sentences to tick | | Claude turns words into entries |
| Scribe: visit notes typed or listened to (no audio kept), filled into a visit form | | Claude drafts the form |
| Record a visit privately and attach it to an Update | kept on the device | synced; transcription is planned |
| The file: summary, care team, labs, visits, therapy, documents, updates | yes | synced, with documents in a private bucket |
| "For the doctor" export | yes | |
| Highlights from long notes: a headline and tagged points, with a double-check list (each person can turn this off) | | Claude drafts it |
| Ask the file: answers only from what is saved, with numbered sources | | Claude answers; names are not sent |
| Catch me up: a shift handoff since you last looked | plain list | optional short summary from Claude; names are not sent |
| Insights: medicine timing review, patterns worth asking about, sourced answers on current guidance | | Claude drafts; schedules need recorded approval |
| Compare medicine lists from different sources (no AI) | yes | |
| Recall check: each medicine against the FDA's public recall list, with the lot numbers to compare (no AI) | | yes |
| Phone notifications for things the family chose (per phone, opt in) | | yes |
| History of each entry with restore, recent changes, 30-day trash | yes | synced |
| Kitchen: recipes, pantry, Cook tonight, One trip away, restock, shopping list in aisle order | yes | synced |
| Kitchen intake: recipe photos, receipts, grocery photos, links, batch import | paste and barcode | Claude reads the rest |
| Diet profiles, rules, starter packs, fit badges | yes | |
| Food diary with rough nutrition, before and after meal photos, "ate part" notes | yes | Claude estimates what was eaten |
| Simple view: a large-text, locked screen on the cared-for person's device | yes | |
| Family AI balance: usage per person (typing by hand never counts) | | yes |
| "This was wrong?" reports to the app maker | | yes |
| Your data: export the family file or your own data, leave, delete your account, delete the family (7-day grace) | | yes |
| Phone backup and restore, sample data, erase this phone | yes | |

Try it without any setup: **Settings → This phone only → Load sample data**.

## Turning on the cloud (about 15 minutes)

1. Create a free project at supabase.com, and run `npx supabase login` once on your computer.
2. From this folder, run:

   ```sh
   scripts/setup-supabase.sh <project-ref>
   ```

   It creates the tables, privacy rules and photo bucket, deploys all four cloud functions (`brain`, `lookup`, `account`, `notify`), and stores your Anthropic key, the optional free USDA key and the optional push keys as project secrets. Add `--dry-run` to see the steps first.
3. In the Supabase dashboard, under **Authentication > URL Configuration**, set the Site URL to where the app lives (for GitHub Pages, `https://<you>.github.io/<repo>/`) and add the same address to the Redirect URLs. Sign-in links and Google sign-in both come back to this address. To offer Google sign-in as well, follow [Google sign-in](#google-sign-in) below.
4. Open the app, go to **Settings > Cloud sync**, paste the project URL and the anon (public) key, then sign in.
5. Under **Settings > Family**, tap **Invite a caregiver** (can log) or **Invite a viewer** (read only) and send the link. Opening it on their phone connects the app; once they sign in they join your family and are asked for their name. Owners can change roles, remove people, add a second owner and cancel old links from the same screen.

Optional:

- **Phone notifications:** give the setup script the push key pair (`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_JWK`) when it asks, or set them as project secrets later. The public half must match `VAPID_PUBLIC_KEY` in `assets/js/config.js`. A scheduled job runs the `notify` function every 10 minutes. On iPhone, notifications only work once the app is added to the home screen.
- **Phone number checks:** add `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`; the `lookup` function uses Twilio Lookup v2. Without them the app only checks the digit count.

### Google sign-in

The app always offers an emailed sign-in link. Google sign-in is optional and takes about 10 minutes, once per Supabase project.

1. In the Supabase dashboard, open **Authentication > Sign In / Providers > Google** and copy the **Callback URL** it shows. It looks like `https://<project-ref>.supabase.co/auth/v1/callback`. Leave the page open.
2. In the [Google Cloud console](https://console.cloud.google.com/), create a project (or pick one) for the app.
3. Open **Google Auth Platform > Branding** (called **OAuth consent screen** in older menus). Fill in the app name, a support email and a developer contact email. Under **Audience**, choose **External**.
4. Under **Branding > Authorized domains**, add `supabase.co` and the domain the app lives on (for GitHub Pages, `github.io`).
5. Under **Data Access**, keep only the basic scopes: `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`. These need no Google review.
6. Open **Clients > Create client**. Choose **Web application** and give it a name.
   - **Authorized JavaScript origins:** the app's origin with no path, for example `https://<you>.github.io`.
   - **Authorized redirect URIs:** the Callback URL from step 1. Only this one: Google sends people back to Supabase, and Supabase then sends them to the app.
7. Create it, then copy the **Client ID** and **Client secret**.
8. Back in Supabase on the Google provider page, turn on **Enable Sign in with Google**, paste the Client ID and Client secret, and save.
9. While the Google app is in **Testing**, only the test users you list under **Audience** can sign in. Add each family member's Google address there, or press **Publish app** to let anyone with the link sign in. With only the basic scopes, publishing needs no review.
10. Open the app, tap **Continue with Google**, and check that you land back in the app signed in. The button shows when `GOOGLE_SIGNIN` is `true` in `assets/js/config.js`; set it to `false` to hide the button until this setup is done.

If Google shows `redirect_uri_mismatch`, the redirect URI in step 6 does not match Supabase's Callback URL exactly. If you land on the Site URL instead of where you started, add that address to the Redirect URLs in step 3.

The anon key is meant to be public; row-level security keeps each family's data private. The AI function uses Claude Opus 5.5 by default (`CLAUDE_MODEL` overrides it) and only signed-in family members can call it. Each call is counted in the family AI balance.

## Publishing the app (GitHub Pages)

`.github/workflows/pages.yml` publishes the app on every push to `main`. Turn it on once under the repo's **Settings > Pages > Source: GitHub Actions**. The app then lives at `https://<you>.github.io/<repo>/`. Use that address for the Site URL in step 3 above.

## Backups and your data

- **Settings > This phone only > Save phone backup** saves everything on this phone, photos included, to one file. **Restore** merges a file back in. A backup from another family is restored under fresh ids, so it never collides.
- **Settings > Your data** exports the whole family file or only your own entries, and lists each export in a log. Leaving, deleting your account and deleting the family ask you to sign in again first. Deleting the family waits 7 days in case it was a mistake.
- Entries moved to the trash are erased for good after 30 days.

## Setting up a device for the person you care for

1. Open the app on their phone or tablet and add it to the home screen.
2. Sign in with your family (Settings), so it shares the same record.
3. In Settings, under their profile, tap **Simple view on this device**.

The device then opens straight to their large-text screen: today's key numbers in plain words, dishes that fit their rules with a one-tap "I ate this" (with Undo), and "I ate something else". **Exit simple view** at the bottom asks for confirmation before showing the full app again.

## Development

No build step and nothing to install for the app. Serve the folder with any static server:

```sh
python3 -m http.server 8000
npm test   # syntax, references, inline handlers, logic tests, shared-logic sync, web push
```

The same `npm test`, plus a type-check of the cloud functions, runs on every pull request (`.github/workflows/test.yml`). Tests against a real Supabase stack live in [tests/](tests/README.md).

See [AGENTS.md](AGENTS.md) for conventions. Planning notes that hold health details about the person you care for go in `docs/private/`, which is never committed.

## A note on health features

Diet rules, badges, medicine timing reviews, patterns and guidance answers are decision support built on public guidelines, the family's own records and rough estimates. They are not medical advice. Each rule and each AI answer records where it came from, so you can tell "starter pack" or "AI draft" from "the doctor said". Anything AI-drafted is marked as a draft until a person checks it, and medicine schedules need a recorded pharmacist or doctor approval before they count.

The privacy policy, consumer health data notice and terms are in [legal/](legal/) and are drafts under legal review.
