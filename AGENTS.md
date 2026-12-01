<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- `/admin` and the `/succès-*` routes are never linked from public UI; reach them only by URL. Why: owner wants a hidden console and secret payment callbacks.
- Admin rights live in `public.user_roles` (checked with `has_role`); the first signed-in user may claim admin via `claim_first_admin()`. Why: avoid hardcoded credentials.
- All APIShort calls go through `src/lib/apishort.server.ts` (X-API-Key + api_key); key = admin's local key if sent, else `APISHORT_KEY` secret. Why: one client, no key in code.
- The 23-provider route registry is `src/lib/apishort-registry.json`; endpoint choice is derived from it in `src/lib/apishort.ts`. Why: keep routes data-driven.
- VIP is scoped: Afro Drama plan unlocks series whose category contains "Afro"; General plan unlocks the rest (`hasVipAccess`). Why: two catalogues, four plans.
- Uploaded media goes to the private `media` bucket, served via long-lived signed URLs (public buckets are blocked in this workspace).
- Plan crediting, referral rewards and episode debits run only in SECURITY DEFINER SQL functions (`grant_plan`, `apply_referral`, `unlock_episode`); profiles' coins/VIP columns are not client-writable.

- Catalogue, search, detail and episode server functions use authenticated Cloud clients and published/source-enabled reads, never APIShort. Why: the whole catalogue now requires sign-in without consuming provider quota.
- APIShort health is persisted from explicit admin requests only; missing provider quota/reset fields stay unknown. Why: status views must not consume calls or fabricate balances.
- APIShort imports use the authenticated atomic import_apishort_series SQL function, rejecting missing/incomplete episode URLs before saving. Why: failed imports must not publish unusable series or destroy earlier episodes.

- All catalogue and admin pages live under the client-only authenticated layout; auth remains public. Why: browser sessions cannot be checked during SSR.
- Episode metadata comes from watch_episodes with locked video URLs redacted; unlock_episode atomically debits configured points and saves account entitlements. Why: browser storage never grants paid access.
- Global source switches do not overwrite individual publication flags. Why: re-enabling a source preserves series-specific decisions.
- PlanSuccess never credits VIP on navigation; grant_plan is restricted until verified payment integration exists. Why: a hidden URL is not payment proof.
- Media uploads share uploadMedia and remain in the private media bucket; downloads require both series permission and episode access. Why: controls use the same authorization rules as viewing.
- Shared visibility/payment URL rules stay in a browser-safe pure module. Why: server catalogue helpers must not import the browser Cloud client.
