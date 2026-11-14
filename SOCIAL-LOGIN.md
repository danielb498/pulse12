# Switching on "Continue with Google" and "Continue with Apple"

Everything in the code is done: the tiles on the login / sign-up page start the real OAuth flow, students come back to
`auth/`, get a "Signing you in…" screen and land in the app; cancelled or failed attempts show a plain-English message;
a first-time Google/Apple student is asked for their curriculum once inside the app. The one thing the code cannot do
is hold the keys — Google and Apple only issue those to the owner of the site, and they are pasted into the Supabase
dashboard, not into these files.

**Current setting (`config.js`):** `providers: ['google']`, `alwaysShowProviders: false` — the Google tile appears on the
login / sign-up page by itself the moment Google is enabled in Supabase; the Apple tile is parked until you have an
Apple Developer membership (add `'apple'` back to `providers` then — the button and flow are still in `auth/index.html`).
With `alwaysShowProviders: true` the tiles show straight away and a tap on a not-yet-enabled provider says
"Google sign-in isn't switched on yet — please use your email for now."

**Two ways to put the keys into Supabase**

- `node tools/enable-providers.mjs --token sbp_xxx --google-id <client id> --google-secret <client secret>` — applies them
  through the Management API and prints the provider status. The token is a *personal access token* from
  https://supabase.com/dashboard/account/tokens (delete it again afterwards if you like). `--status` just reports,
  `--off-google` / `--off-apple` switch one off, `--apple-id … --apple-secret …` does Apple.
- or the dashboard: Authentication → Sign In / Providers (step 5 below).

Values you will need (copy exactly):

| What | Value |
| --- | --- |
| Supabase project | `pulse-app` (ref `ytvgqagcfabwkvnirxwj`) → https://supabase.com/dashboard/project/ytvgqagcfabwkvnirxwj/auth/providers |
| **Callback / redirect URL** (both providers) | `https://ytvgqagcfabwkvnirxwj.supabase.co/auth/v1/callback` |
| Site origin | `https://pulsebeta.space-z.ai` (add `http://localhost:8080` while testing locally) |

---

## Google — about 10 minutes, free

1. Go to https://console.cloud.google.com and create a project (e.g. **Pulse**), or pick an existing one.
2. **Google Auth Platform → Branding** (older consoles: *APIs & Services → OAuth consent screen*):
   app name **Pulse**, your support email, home page `https://pulsebeta.space-z.ai`, developer contact email. Save.
3. **Audience**: choose **External**, then click **Publish app** so *any* Google account can sign in (while it stays in
   "Testing" only the test users you list can). The default scopes (`email`, `profile`, `openid`) need no Google review.
4. **Clients → Create client** → Application type **Web application** → name **Pulse web**:
   - Authorized JavaScript origins: `https://pulsebeta.space-z.ai` (and `http://localhost:8080`)
   - Authorized redirect URIs: `https://ytvgqagcfabwkvnirxwj.supabase.co/auth/v1/callback`
   Create, then copy the **Client ID** and **Client secret**.
5. Supabase dashboard → **Authentication → Sign In / Providers → Google** → toggle **Enable Sign in with Google** →
   paste the Client ID into *Client IDs* and the secret into *Client Secret (for OAuth)* → **Save**.
6. Open the site, tap the Google tile — you should see Google's account chooser, then land in the app.

## Apple — needs an Apple Developer Program membership (US$99 / year)

Do all of this at https://developer.apple.com/account → *Certificates, Identifiers & Profiles*.

1. **Identifiers → + → App IDs → App**: description **Pulse**, explicit Bundle ID e.g. `app.pulse`;
   under *Capabilities* tick **Sign in with Apple** → Register.
2. **Identifiers → + → Services IDs**: description **Pulse web**, identifier e.g. `app.pulse.web` → Register.
   Open it, tick **Sign in with Apple → Configure**: primary App ID = Pulse;
   *Domains and Subdomains*: `ytvgqagcfabwkvnirxwj.supabase.co`;
   *Return URLs*: `https://ytvgqagcfabwkvnirxwj.supabase.co/auth/v1/callback` → Next → Done → Continue → **Save**.
   (The Services ID — `app.pulse.web` — is what Supabase calls the *Client ID*.)
3. **Keys → +**: name **Pulse Sign in with Apple**, tick **Sign in with Apple → Configure** → primary App ID Pulse →
   Save → Continue → Register → **Download** the `.p8` file (Apple only lets you download it once) and note the **Key ID**.
4. Note your **Team ID** (Membership details, top-right of the account page).
5. Make the client secret. Apple doesn't give you one — you sign it yourself from the `.p8`; `tools/apple-secret.mjs`
   does that with plain Node (18+), nothing to install:

       node tools/apple-secret.mjs --key AuthKey_ABC123DEFG.p8 --key-id ABC123DEFG --team-id 1A2B3C4D5E --client-id app.pulse.web

   It prints a long `eyJ…` token and its expiry date.
6. Supabase dashboard → **Authentication → Sign In / Providers → Apple** → enable → *Client IDs*: `app.pulse.web` →
   *Secret Key (for OAuth)*: paste the token → **Save**.
7. **Every 6 months**: Apple secrets expire (that's Apple's maximum). Run the command again and paste the new token —
   put a reminder in your calendar for the expiry date the script prints. Supabase also warns in the dashboard when it is close.

Notes on Apple accounts: students who choose **Hide My Email** get a private-relay address (`…@privaterelay.appleid.com`);
Pulse handles it, but if you later send email from your own domain to those addresses, register your sending domain under
*Sign in with Apple for Email Communication* in the Apple portal. Apple only sends the student's name on their first
sign-in; Pulse stores it then.

---

## What happens on the Pulse side (already built)

- **Account linking**: if a student first signed up with email + password and later taps Google with the same Gmail address,
  Supabase links the two — same account, same chats. (Apple relay addresses never match, so those become new accounts.)
- **Profile**: name and photo come from the provider; the curriculum is asked for once in the app (a small "Your profile"
  dialog), then saved to `profiles` like any other account.
- **Errors**: Supabase sends students back to `auth/` with the reason; the page translates the common ones (cancelled,
  provider off, no email shared, expired attempt) and tidies the URL.
- **Redirects**: Supabase only follows redirect URLs on the allow-list (Authentication → URL Configuration). Current list:
  `https://pulsebeta.space-z.ai/**`, `http://localhost:8080/**`, `https://*.e2b.app/**` — add any new domain there first,
  or sign-ins will land on the Site URL instead.

## Checking it worked

1. Open a private/incognito window, go to the sign-up page, tap the Google (or Apple) tile.
2. You should be bounced to the provider, back to `auth/` ("Signing you in…"), then into the app with your name and photo
   top-left and a "Pick your curriculum" prompt.
3. In the Supabase dashboard → Authentication → Users, the new row shows the provider (`google` / `apple`) and a row appears
   in `profiles` automatically.

If a tap shows **"isn't switched on yet"**, the provider toggle in Supabase is still off or didn't save.
If Google shows **"redirect_uri_mismatch"**, the callback URL in step 4 has a typo — it must be exactly
`https://ytvgqagcfabwkvnirxwj.supabase.co/auth/v1/callback`.
If Apple shows **"invalid_client"**, the Services ID in Supabase doesn't match, or the secret has expired / was made with the
wrong Team ID or Key ID.
