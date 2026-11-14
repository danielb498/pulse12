// Shared by the auth page and the app. The publishable key is safe to ship to browsers —
// every table is protected by row-level security, so it can only read/write the signed-in user's own rows.
window.PULSE_CONFIG = {
  supabaseUrl: 'https://ytvgqagcfabwkvnirxwj.supabase.co',
  supabaseKey: 'sb_publishable_-RO90ofMguhe1vHBdpy2ug_bM7_0exB',
  // Social sign-in tiles on the auth page. A tile works as soon as its provider is enabled in Supabase
  // (tools/enable-providers.mjs, or Dashboard → Authentication → Sign In / Providers). Add 'apple' back here
  // when you have an Apple Developer membership — the Apple tile and flow are still in auth/index.html.
  providers: ['google'],
  // true  → tiles are visible straight away; a provider that isn't enabled yet shows a "not switched on" note when tapped
  // false → each tile stays hidden until its provider is enabled (students never see a button that can't work)
  alwaysShowProviders: false,
  minPassword: 8,
};
