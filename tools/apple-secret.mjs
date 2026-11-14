#!/usr/bin/env node
/*
  Generates the "Secret Key (for OAuth)" that Supabase → Authentication → Providers → Apple asks for.
  Apple doesn't give you a client secret: you sign one yourself (an ES256 JWT) with the .p8 key from the
  Apple developer portal. It is valid for at most 6 months, so run this again before it expires.

  Usage:
    node tools/apple-secret.mjs --key AuthKey_ABC123DEFG.p8 --key-id ABC123DEFG --team-id 1A2B3C4D5E --client-id app.pulse.web

    --key        path to the .p8 file you downloaded (Certificates, Identifiers & Profiles → Keys → your key)
    --key-id     the 10-character Key ID shown next to that key (also in the file name)
    --team-id    your 10-character Team ID (top-right of the developer portal / Membership page)
    --client-id  the Services ID identifier you created for the website (NOT the App ID), e.g. app.pulse.web
    --days       lifetime in days, default 180 (Apple's maximum is 6 months)

  Needs Node 18+ and nothing else. Prints the JWT to stdout — paste it into the Supabase field and save.
*/
import { readFileSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1]] : []).filter(Boolean));
const need = k => { if (!args[k]) { console.error(`Missing --${k}\n`); usage(); process.exit(1); } return args[k]; };
function usage() { console.error(readFileSync(new URL(import.meta.url)).toString().split('*/')[0].split('\n').slice(2).join('\n')); }

const keyPath = need('key'), keyId = need('key-id'), teamId = need('team-id'), clientId = need('client-id');
const days = Math.min(Number(args.days || 180), 180);

const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const header = { alg: 'ES256', kid: keyId, typ: 'JWT' };
const payload = { iss: teamId, iat: now, exp: now + days * 86400, aud: 'https://appleid.apple.com', sub: clientId };
const signingInput = `${b64(header)}.${b64(payload)}`;

const key = createPrivateKey(readFileSync(keyPath));
if (key.asymmetricKeyType !== 'ec') { console.error('That .p8 is not an EC (P-256) key — download the "Sign in with Apple" key from the developer portal.'); process.exit(1); }
const signature = sign('sha256', Buffer.from(signingInput), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');

const jwt = `${signingInput}.${signature}`;
console.error(`Client secret for ${clientId} (team ${teamId}, key ${keyId}) — expires ${new Date(payload.exp * 1000).toISOString().slice(0, 10)}:\n`);
console.log(jwt);
