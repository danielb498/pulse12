# Pulse — landing page + login + chat app

Static files, no build step. Upload the folder as-is (nothing is fetched from a CDN; the Supabase client is vendored).

- `index.html` — the landing page (black + dark-green theme, Elela-style layout: photo hero → Our Solutions → Main Benefits → Major Features → Our Curricula → About Us → Contact us → CTA strip → footer)
- `assets/hero.jpg` (hero + auth backdrop), `assets/benefits.jpg`, `assets/about.jpg`, `assets/cur-uneb.jpg`, `assets/cur-cambridge.jpg`, `assets/cur-ib.jpg` — the landing photos (generated placeholders, royalty-free; swap for your own keeping the filenames and roughly the same shapes: 16:9, 3:4, 4:5 and three squares)
- `auth/index.html` — log in / sign up / forgot / reset page, same black/green theme as the landing (shares `assets/hero.jpg`; colours are the `:root` tokens at the top of the file)
- `app/index.html` — the chat app (requires an account). Same black/green palette: the colours are the `[data-theme="dark"]` / `[data-theme="light"]` token blocks at the top of the file (light mode is the same greens on mint-white; users switch in the account menu).
- `config.js` — Supabase URL + publishable key, shared by `auth/` and `app/`
- `papers/library.js` + `papers/uneb/*.pdf` + `papers/pages/<paper>/p<n>.jpg` — the paper library: 36 UNEB UCE papers across 15 subjects (Oct./Nov. 2025 and 2026 sessions), the list the app reads them from, and the page images the in-app paper viewer shows (see **Paper library** and **Paper room** below)
- `tools/render-pages.py` — renders every PDF in the library to page images (run it once after adding papers)
- `SOCIAL-LOGIN.md` + `tools/enable-providers.mjs` + `tools/apple-secret.mjs` — how to switch on Google / Apple sign-in (exact URLs for this project), the script that applies the keys through the Supabase Management API, and the Apple client-secret generator
- `vendor/supabase.js` — supabase-js v2 (UMD build, local copy)
- `_old-landing.html`, `_warm-landing.html`, `_warm-auth.html` — your previous landing pages / the earlier sunset-themed auth page, kept for reference (`assets/field.jpg` + `field-small.jpg` belong to them). Delete them all when you're happy.

## How the pages fit together

```
index.html  ──Sign up / Try Pulse──▶  auth/?mode=signup ─┐
            ──Log in──────────────▶  auth/              ─┼──▶  app/   (Pulse home ▶ back to index.html)
app/ with no session ─────────────▶  auth/  ◀────────────┘   (Log out ▶ auth/)
```

- The app checks for a session before it shows anything; with none it redirects to `auth/`.
- A logged-in visitor who opens `auth/` is sent straight to `app/`.
- Optional deep link, e.g. for emails or ads: `app/?q=Explain+osmosis+for+S3&tag=explain` opens the app
  with that question already sent (after login, if needed).
- If your host doesn't serve folder index pages, change `href="app/"` / `href="auth/"` to `.../index.html`.

## Accounts & data (Supabase)

Project **pulse-app** — ref `ytvgqagcfabwkvnirxwj`, region us-west-1, dashboard
<https://supabase.com/dashboard/project/ytvgqagcfabwkvnirxwj>.

`config.js` holds the project URL and the *publishable* key. That key is meant to be public — every table has
row-level security, so a browser can only read and write the signed-in user's own rows. Never put the
`service_role` / secret key in these files.

### Sign-in methods

| Method | Status | Notes |
| --- | --- | --- |
| Email + password | **On** | Min 8 characters (enforced in the UI; the project minimum is 6). Email confirmation is switched **off** (`mailer_autoconfirm`) so sign-up logs people in immediately — switch it back on in Authentication → Providers → Email if you want verified addresses; the page already handles the "check your email" case. |
| Forgot / reset password | On | `auth/?mode=forgot` sends a link; the link opens `auth/` which detects the recovery session and shows "Choose a new password". |
| Google | **Needs your keys** | Fully wired — see **[SOCIAL-LOGIN.md](SOCIAL-LOGIN.md)** for the 10-minute Google Cloud setup, then `node tools/enable-providers.mjs --token … --google-id … --google-secret …` (or paste the keys in the dashboard). The tile stays hidden until the provider is on (`alwaysShowProviders: false` in `config.js`), then appears by itself. |
| Apple | **Parked** | Needs an Apple Developer membership (US$99/yr). The tile and flow are built and tested; it's just not in `providers` in `config.js` right now. When you have the membership: walkthrough in **[SOCIAL-LOGIN.md](SOCIAL-LOGIN.md)**, secret via `tools/apple-secret.mjs`, enable with `tools/enable-providers.mjs --apple-id … --apple-secret …`, and add `'apple'` back to `providers`. |

Auth URL settings (Authentication → URL Configuration): Site URL `https://pulsebeta.space-z.ai`; redirect allow-list
`https://pulsebeta.space-z.ai/**`, `http://localhost:8080/**`, `https://*.e2b.app/**`. If you move domains, update both —
otherwise reset-password and Google redirects fall back to the Site URL.

**Email limits:** Supabase's built-in mailer allows ~2 emails per hour per project, which is fine while confirmations
are off (only password resets use it). Before you turn confirmations on or get real traffic, add your own SMTP
(Authentication → SMTP Settings — Resend, Postmark, SES, etc.).

### Database

```sql
public.profiles  id uuid (= auth.users.id) · name · curriculum · created_at · updated_at
public.chats     id text · user_id uuid · title · mode · paper jsonb · messages jsonb · created_at · updated_at
```

- A trigger creates the `profiles` row on sign-up from the name/curriculum entered on the form (or Google's name).
- Chats are upserted from the app ~0.5 s after each change (one row per chat, whole message list in `messages`),
  deleted when the user deletes them, and loaded on every login — so they follow the student across devices.
  `localStorage` is only a per-user cache for instant rendering.
- RLS: users can select/insert/update/delete only rows where `user_id = auth.uid()` (profiles: own row only).
- Google/Apple users get their profile row from the name the provider sends (editable in the app).
- Chats made in the old guest version of the app (`pulse.chats.v1` in localStorage) are moved into the account
  on the first login from that browser.

Schema is in the migrations `pulse_profiles_and_chats` and `chats_paper_column` (Database → Migrations). `paper` holds the
library paper a chat was opened on (title, code, PDF URL, page count, image folder) — `null` for ordinary chats; each
answer message inside `messages` carries its item number `q` and the page `page` it was written on. To look at data: Table Editor, or
the SQL editor — e.g. `select email, name, curriculum from auth.users u join profiles p on p.id = u.id;`.

### Testing locally

Serve the folder (`python3 -m http.server 8080`) and open <http://localhost:8080/>; that origin is already on the
redirect allow-list. Test accounts can be removed with `delete from auth.users where email = '…';` (profiles and
chats cascade).

## What's in the app

| Area | Behaviour |
| --- | --- |
| Home | Greeting, pill composer (`+` attach, Think toggle, mic dictation, send/voice button), 3 suggestion chips |
| Chat ∣ Practise tabs | Two "spaces" with their own greeting + chips (edit `MODES` in the script) |
| Chips | Clicking one adds a tag to the composer (Past paper / Explain / Revision plan) and changes the placeholder; hover × hides it |
| Sidebar | Collapsed icon rail → expands to show chat history grouped by date; search (Ctrl/⌘ K); Past papers picker |
| Movable sidebar | A small tab sits on the sidebar's edge — **tap it** to slide the sidebar open or closed (desktop and mobile; keyboard: Enter/Space). Extras: mouse users can drag the edge to resize (200–460px, remembered) or snap it shut; arrow keys resize when the tab is focused; on mobile you can also swipe from the left edge |
| Chats | Saved to the user's account in Supabase (synced across devices), streaming replies, Stop, Copy, Try again, "Thought for Ns" when Think is on |
| Profile | Top-right pill shows the student's curriculum; click it (or "Your profile" in the menu) to edit name + curriculum. The curriculum and first name are appended to the system prompt |
| Account menu | Light/dark mode, Your profile, About, Pulse home, Log out, Clear all chats |
| Paper room | Picking a paper opens it beside the chat: page viewer (prev/next, zoom, ← → keys, swipe on phones), an **Item** box in the composer, every answer marked and listed under **Answers** — see **Paper room** below |
| Mobile | Rail becomes a drawer (hamburger top-left); icon-only controls; the paper opens as a full-screen sheet with a "View paper" bar above the chat |

## Paper library

Real exam papers live in `papers/<board>/` as PDFs and are listed in **`papers/library.js`** — one line per paper. The app
reads that list for the **Past papers** picker (sidebar → Past papers, with All / UNEB / Cambridge / IB filters and a
**PDF** button on every paper that opens it in a new tab) and for the practise-mode suggestion chips. Picking a paper
opens a **paper room** (next section).

Currently on file — 36 papers, all UNEB UCE (new lower-secondary curriculum), for both the **Oct./Nov. 2025** and **Oct./Nov. 2026** sessions: Art and Design 612/1 + 612/2, Biology 553/1 (+ 553/2 in 2025), Chemistry 545/1, Christian Religious Education 223/1, English Language 112/1, Entrepreneurship 845/1, Geography 273/1, History and Political Education 241/1, ICT 840/1 (2025) + 840/2 (2026), Islamic Religious Education 225/1, Kiswahili 336/1 (+ 336/2 in 2025), Literature in English 208/1, Mathematics 456/1, Physical Education 555/1 and Physics 535/1 + 535/2.
The PDFs are scans (no text layer), so an AI that should *read* a paper needs vision/OCR or a text version alongside.

**To add a paper:** drop the PDF in `papers/uneb/` (or `papers/cambridge/`, `papers/ib/`), name it like
`uce-2026-553-1-biology-p1.pdf`, and add a line to `papers/library.js`:

    { board: "UNEB", level: "UCE", code: "553/1", subject: "Biology", paper: "Paper 1", kind: "Theory", session: "Oct./Nov. 2026", year: 2026, time: "2½ hours", pages: 8, file: "papers/uneb/uce-2026-553-1-biology-p1.pdf" },

then run `python3 tools/render-pages.py` (needs `pip install pymupdf pillow`) — it renders the new paper's pages to
`papers/pages/<file name without .pdf>/p1.jpg, p2.jpg, …` (1200 px wide, ~150 KB each), skips papers already rendered
and warns if `pages:` doesn't match the PDF. Commit the images with the PDF: the viewer shows images, not the PDF.

`kind` and `alias` (extra search words such as "CRE" or "Maths") are optional; `board` drives the filter chips; list order is display order (newest session first works well). Papers
without a PDF yet can stay in `EXAMPLE_PAPERS` in `app/index.html` — picking one just names it in the chat. The papers are
© UNEB (credited in the landing-page footer); keep that notice if you publish them.

## Paper room — preview a paper and answer it item by item

Choosing a paper (picker or practise chip) starts a new chat with the paper open beside it:

- **Paper pane** (left of the chat on desktop; a full-screen sheet on phones, opened from the "View paper" bar above the
  chat). Shows one page at a time as an image — so it works on Android and iPhone, where PDFs don't render inline — with
  prev/next, page counter, zoom (button, double-tap, 1× → 1.5× → 2×), ← → keys and swipe. The **PDF** button opens the
  original in a new tab. The × hides the pane; the bar above the chat brings it back.
- **Item box** in the composer (labelled *Item* on new-curriculum UNEB papers, *Question* elsewhere). The student types the
  item number (`1(a)`, `3`, `II`), writes the answer, sends. The message shows an `Item 1(a) · p.2` pill; the box clears
  and suggests the next number.
- **Answers tab** on the pane lists every answered item with its page and a Marked / waiting badge; clicking one jumps to
  that page and scrolls the chat to the answer.
- Everything is saved with the chat (`chats.paper`, plus `q` / `page` on each message), so reopening the chat — on any
  device — restores the paper on the page they last answered.

What the model receives: each message sent from a paper room ends with
`[Paper: UCE Biology · Paper 1 (Theory) — 553/1 · Oct./Nov. 2026 · 2½ hours · 8 pages. Item 1(a). Page 2 of 8. Page image: https://…/papers/pages/uce-2026-553-1-biology-p1/p2.jpg. PDF: https://…pdf]`.
The scans have no text layer, so **give that page image to a vision-capable model** (fetch the URL server-side and
attach it as an image part) — then it can read the exact item and mark against it. `SYSTEM_PROMPT` already tells the
model how to use the block (find the item, mark out of its total, say what earns the missing marks, model answer only
on request). In demo mode the reply is clearly labelled: it comments on the answer's length and structure only.

## Connect your AI (the only thing you need to change)

Open `app/index.html`, find section **1. CONNECT YOUR AI HERE** at the top of the `<script>`:

1. Set `const DEMO = false;`
2. Make `streamReply(messages, { think, signal })` call your server. The skeleton already
   does a `fetch('/api/chat')` and yields the streamed text — keep it if your server
   streams plain text, or adapt it for SSE / JSON chunks.

`messages` is `[{ role: 'system' | 'user' | 'assistant', content }]` (the system prompt is
`SYSTEM_PROMPT`). Never put a provider API key in this file — keep it on the server.

Minimal Node/Express example of `/api/chat` streaming plain text from an OpenAI-compatible API:

```js
import express from 'express';
import OpenAI from 'openai';
const app = express(); app.use(express.json()); app.use(express.static('pulse'));
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

app.post('/api/chat', async (req, res) => {
  const { messages, think } = req.body;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  const stream = await client.chat.completions.create({
    model: think ? 'o4-mini' : 'gpt-4o-mini', messages, stream: true,
  });
  for await (const part of stream) res.write(part.choices[0]?.delta?.content ?? '');
  res.end();
});
app.listen(3000);
```

Once that's live, delete section **10. Demo brain** from the script.

When you wire the real API, pass the Supabase access token so your server knows who is asking:
`(await sb.auth.getSession()).data.session.access_token` → `Authorization: Bearer …`, and verify it server-side
with the project's JWT settings (or `supabase.auth.getUser(token)`).

## Customising the app

- Greeting, placeholders, chips → `MODES` and `TAGS`
- Past papers list → `PAPERS`
- Colours → the `[data-theme="dark"]` / `[data-theme="light"]` token blocks (`--accent` is the Pulse green)
- Content width → `--w`
- Sidebar limits (min / max / snap point) → `RAIL` in the script

## Customising the landing page

Everything is in `index.html` (no build step; the only external files are the six photos in `assets/`).

- **Theme** → the `:root` tokens: `--bg` / `--bg-2` (the two blacks that alternate between sections), `--surface` (cards), `--ink` (text), `--green` (buttons, icons and the coloured second word of every heading), `--green-deep` (the CTA strip), `--line` (hairlines). The same token names are used in `auth/index.html` (there the button tokens are still called `--orange`/`--amber` — just values).
- **Photos** → `assets/hero.jpg` (hero; the headline sits in the left half, so keep that side dark or quiet — `.hero::before` adds a left-to-right shade you can strengthen), `assets/benefits.jpg` (tall 3:4), `assets/about.jpg` (4:5), `assets/cur-*.jpg` (squares behind the three curricula cards; `.pc::after` darkens the bottom so the captions stay readable).
- **Sections** → each is marked `<!-- ===== Name ===== -->` and has an id used by the nav: `#solutions` (5 cards in a 3 + 2 layout — the 4th/5th cards are centred by the `grid-column` rules on `.cards`), `#benefits` (text + 2×2 list `.bl` + photo), `#features` (3×2 grid `.feat`), `#curricula` (3 photo cards `.pc`, each links to sign-up), `#about` (photo + Mission/Goals + the three `.stats` numbers), `#contact` (3 columns `.ci` — **put your real email, address and hours here**; the current ones are placeholders), the `.cta` strip and the footer.
- **Headings** → `h2` with the second word wrapped in `<em>` for the green accent (`Our <em>Solutions</em>`), kicker label in `.kicker`.
- **Nav** → links live in `#menu`; it collapses into the burger (`#burger`) under 860 px; `.nav.scrolled` is added after 24 px of scroll for the glass background.
- Motion: scroll reveals use `.rv` (+ `--d` delay); hero load uses `.up d1…d3`; the scroll hint `.scroll` bobs. All disabled under `prefers-reduced-motion`.
- Links: Start free / curricula cards / Create your account / Sign up → `auth/?mode=signup`, Log in → `auth/`.
