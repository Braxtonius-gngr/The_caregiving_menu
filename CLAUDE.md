# CLAUDE.md

[AGENTS.md](AGENTS.md) is the source of truth for conventions. Summary:

- Build-free static PWA; relative URLs only; no frameworks or bundlers.
- Classic scripts with global functions and inline handlers; keep the script order in `index.html`.
- Two-space indentation and semicolons.
- AI calls only through `supabase/functions/brain`; never ship a key to the browser.
- Run `npm test` before finishing.

## Project status and handoffs (brax-vault)

The owner keeps every project's status and session handoffs in the private repo `braxtonius-gngr/brax-vault`. This project's page there is `Projects/Caregiving-Menu.md`.

- **Start of a session:** read the vault's `Now.md`, this project's page and the newest session note it links. Check its handoff against this repo before relying on it.
- **End of a session, or stopping with work left:** follow the vault's `CLAUDE.md`: a session note ending in a Handoff, the page's Status block, and this project's row in `Now.md`.
- **No access to the vault?** Put the session note and status update in your final reply under the heading "Vault handoff".
- Never write keys, passwords, tokens or `.env` contents to the vault.
