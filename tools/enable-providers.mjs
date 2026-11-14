#!/usr/bin/env node
/*
  Switch "Continue with Google" / "Continue with Apple" on (or off) for the Pulse Supabase project
  without opening the dashboard — it calls the Supabase Management API
  (PATCH /v1/projects/{ref}/config/auth) with the keys you got from Google / Apple.

  You need a Supabase personal access token: https://supabase.com/dashboard/account/tokens
  → "Generate new token" (name it anything, e.g. "pulse providers"). You can delete it again afterwards.

  Examples
    node tools/enable-providers.mjs --token sbp_xxx --status
    node tools/enable-providers.mjs --token sbp_xxx --google-id 1234-abc.apps.googleusercontent.com --google-secret GOCSPX-xxx
    node tools/enable-providers.mjs --token sbp_xxx --apple-id app.pulse.web --apple-secret eyJraWQi...   (secret from tools/apple-secret.mjs)
    node tools/enable-providers.mjs --token sbp_xxx --off-google        (switch a provider off again)

  The token can also come from the environment: SUPABASE_ACCESS_TOKEN=sbp_xxx node tools/enable-providers.mjs --status
*/
const REF = 'ytvgqagcfabwkvnirxwj';                       // the pulse-app project
const PUBLIC_URL = `https://${REF}.supabase.co`;
const API = `https://api.supabase.com/v1/projects/${REF}/config/auth`;

const args = process.argv.slice(2);
const get = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const has = f => args.includes(f);
const token = get('--token') || process.env.SUPABASE_ACCESS_TOKEN;
if (!token || has('--help')) {
  console.log('usage: node tools/enable-providers.mjs --token sbp_xxx [--status] [--google-id ID --google-secret SECRET] [--apple-id SERVICES_ID --apple-secret JWT] [--off-google] [--off-apple]');
  process.exit(token ? 0 : 1);
}

const patch = {};
if (get('--google-id') || get('--google-secret')) {
  if (!get('--google-id') || !get('--google-secret')) fail('Google needs both --google-id and --google-secret');
  Object.assign(patch, { external_google_enabled: true, external_google_client_id: get('--google-id'), external_google_secret: get('--google-secret'), external_google_skip_nonce_check: false });
}
if (get('--apple-id') || get('--apple-secret')) {
  if (!get('--apple-id') || !get('--apple-secret')) fail('Apple needs both --apple-id (the Services ID, e.g. app.pulse.web) and --apple-secret (the JWT from tools/apple-secret.mjs)');
  Object.assign(patch, { external_apple_enabled: true, external_apple_client_id: get('--apple-id'), external_apple_secret: get('--apple-secret') });
}
if (has('--off-google')) patch.external_google_enabled = false;
if (has('--off-apple')) patch.external_apple_enabled = false;

const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
async function call(method, body) {
  const r = await fetch(API, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  if (!r.ok) fail(`${method} ${API} → HTTP ${r.status}: ${text.slice(0, 300)}` + (r.status === 401 ? '\n  (token rejected — generate one at https://supabase.com/dashboard/account/tokens)' : ''));
  try { return JSON.parse(text); } catch { return {}; }
}

if (Object.keys(patch).length) {
  await call('PATCH', patch);
  console.log('Saved:', Object.keys(patch).filter(k => !/secret/.test(k)).map(k => `${k}=${patch[k]}`).join(', '));
}

const cfg = await call('GET');
const tick = v => (v ? 'ON ' : 'off');
console.log(`\nProvider status for ${REF}:`);
console.log(`  Email   ${tick(cfg.external_email_enabled)}`);
console.log(`  Google  ${tick(cfg.external_google_enabled)}${cfg.external_google_client_id ? '   client id: ' + cfg.external_google_client_id : ''}`);
console.log(`  Apple   ${tick(cfg.external_apple_enabled)}${cfg.external_apple_client_id ? '   services id: ' + cfg.external_apple_client_id : ''}`);
console.log(`  Site URL ${cfg.site_url}   redirect allow-list: ${cfg.uri_allow_list}`);

// what the login page itself will see (it checks this endpoint before starting an OAuth flow)
try {
  const pub = await (await fetch(`${PUBLIC_URL}/auth/v1/settings`, { headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_-RO90ofMguhe1vHBdpy2ug_bM7_0exB' } })).json();
  console.log(`\nAs seen by the login page: google=${!!pub.external?.google} apple=${!!pub.external?.apple}`);
  if (pub.external?.google || pub.external?.apple) console.log('Open https://pulsebeta.space-z.ai/auth/ and tap the tile — the account chooser should appear.');
} catch {}

function fail(msg) { console.error('\n' + msg); process.exit(1); }
