# Campus Compass

A multi-tenant campus/branch locator. Public visitors search a directory of organizations (churches, schools, nonprofits, or any multi-site organization) to find the nearest campus and the right person to contact — no sign-in required. Each organization runs its own branded mini-site with a role-scoped admin dashboard for managing campuses, blog posts, and visitor messages.

**Live stack:** React 19 + Vite + TypeScript + Tailwind CSS v4, on Firebase (Auth, Firestore, Cloud Functions, Hosting), with Google Maps for location picking and "nearest campus" search.

---

## Contents

- [How it's organized](#how-its-organized)
- [Access model](#access-model)
- [Data model](#data-model)
- [Prerequisites](#prerequisites)
- [First-time setup](#first-time-setup)
- [Running locally](#running-locally)
- [Testing](#testing)
- [Deploying](#deploying)
- [Design system](#design-system)
- [Known limitations](#known-limitations)

---

## How it's organized

This is a monorepo with four independent npm projects — there is no root `package.json`/workspaces setup; each folder installs and runs on its own.

```
.
├── web/            React app (public site + dashboard), deployed to Firebase Hosting
├── functions/      Cloud Functions (Admin-SDK-only operations: claims, tenant lifecycle)
├── tests/          Automated rules + functions tests against the Firebase Emulator Suite
├── scripts/        One-off local Admin SDK scripts (bootstrap first Super Admin, seed demo data)
├── firestore.rules
├── firestore.indexes.json
├── firebase.json
└── .firebaserc
```

**Why a split backend.** Most writes go straight from the client to Firestore, authorized by `firestore.rules` keyed on Firebase Auth custom claims. Only operations that structurally require Admin SDK trust — setting custom claims (role assignment), and tenant lifecycle changes that must not be forgeable by a tenant-scoped client (create tenant, block/unblock, change visibility, change slug) — go through a Cloud Functions callable in `functions/`.

### `web/` — the app

```
web/src/
├── app/                 routing, top-level providers
├── auth/                AuthContext, route guards, login + magic-link pages
├── firebase/            client SDK init, callable wrappers, chunked `in`-query helper
├── features/
│   ├── public/          tenant directory, tenant/branch/blog pages, contact form
│   └── dashboard/
│       ├── superAdmin/      tenant list, block/unblock, visibility
│       └── coordinator/     branches, blogs, contacts, roles, app config
├── maps/                 location picker, nearest-branch geohash search
├── theming/              per-tenant palette/font/mode (ThemeProvider)
├── components/           shared UI (Button, Card, Logo, icon set) + marketing header/footer
└── lib/                  contact-link helpers, SEO meta hook, visit-tracking
```

The dashboard is lazy-loaded behind auth so the public bundle (the part search engines and first-time visitors hit) stays light.

### `functions/` — the callables

| Function | Caller | Purpose |
|---|---|---|
| `tenantsCreate` | Super Admin | Create a tenant, enforcing global slug uniqueness |
| `tenantsSetVisibility` / `tenantsSetBlocked` | Super Admin | Platform-trust decisions, cascaded to denormalized branch fields |
| `tenantsUpdateSlug` | Global Coordinator / Super Admin | Rename a tenant's public slug (global uniqueness check) |
| `invitesCreate` / `invitesClaim` | Admins / first login | Pending-invite flow — claimed automatically on a new user's first sign-in |
| `rolesAssign` / `rolesRevoke` | Global Coordinator | Grant/revoke Branch Coordinator access |

All of these set custom claims and/or fields a direct Firestore write isn't allowed to touch — see the comments in `functions/src/tenants.ts` and `functions/src/roles.ts` for the specifics.

---

## Access model

Three roles, enforced by Firebase Auth custom claims and mirrored into a `users/{uid}` Firestore doc (claims are the authorization source of truth for rules; the mirror exists so dashboards can *query* role data, which opaque claims can't do):

1. **Super Admin** — platform owner. Views every tenant, blocks/unblocks, changes public visibility. No tenant-scoped access.
2. **Global Coordinator** — runs one tenant. Full CRUD on that tenant's branches/blogs/app-config, invites/revokes Branch Coordinators.
3. **Branch Coordinator** — scoped to one or more branches within a tenant. Manages their own branch(es) and branch-scoped blog posts/contacts. Can carry an `isAssistant` flag (currently informational only).

Route guards in `web/src/auth/RequireRole.tsx` are a UX convenience — the actual enforcement is `firestore.rules` plus the callable functions' own claim checks.

---

## Data model

```
tenants/{tenantId}
  slug, name, logoUrl, status, visibility, themeConfig, footerConfig

tenants/{tenantId}/branches/{branchId}
  slug, name, imageUrl, location, geopoint, geohash, coordinator, isPublished
  tenantVisibility, tenantStatus, tenantSlug, tenantName   ← denormalized, see below

tenants/{tenantId}/blogs/{blogId}
  branchId (null = tenant-wide), slug, title, body, category, status

tenants/{tenantId}/blogs/{blogId}/reactions/{uid}
  type, createdAt   ← doc ID == reactor uid, dedupe is structural

tenants/{tenantId}/contactMessages/{messageId}
  branchId, name, email, phone, message, status

tenants/{tenantId}/branches/{branchId}/visits/{day_uid}
  anonymous-visitor dedupe docs for the per-branch visit counter

users/{uid}            ← mirror of custom claims, for dashboard queries
pendingInvites/{email}  ← claimed on first login
```

**Why some branch fields are denormalized.** Firestore can only grant a `list`/collection-group query when the rule is provable from that query's own `where()` filters — it never evaluates a `list` request per-document the way it evaluates `get`. The public, cross-tenant "nearest campus" search is a collection-group query on `branches`, so `tenantVisibility`/`tenantStatus` are copied onto each branch doc (kept in sync by the `tenantsSetVisibility`/`tenantsSetBlocked` functions) instead of requiring a live lookup the query engine can't use anyway. Direct reads of a single branch still check the live tenant doc.

---

## Prerequisites

- Node.js 20+
- A Firebase project on the **Blaze** (pay-as-you-go) plan — required for Cloud Functions. Free quotas still apply; expect close to $0/month at small scale, but set a GCP budget alert since there's no hard cap like Spark.
- Firebase CLI (`npm install -g firebase-tools`)
- A JDK ≥ 25 on `PATH` — only needed to run the local Firebase Emulator Suite (used for dev and tests)
- A Google Cloud project with the Maps JavaScript API + Places API enabled, and an API key (restrict it by HTTP referrer before going live)

---

## First-time setup

1. **Firebase project** — create one in the [Firebase console](https://console.firebase.google.com), enable Authentication providers: Google, Email Link (passwordless), and Anonymous. Enable Firestore (production mode).
2. **Point the CLI at it:**
   ```sh
   firebase login
   ```
   Edit `.firebaserc` and replace `REPLACE_WITH_YOUR_FIREBASE_PROJECT_ID` with your project ID.
3. **Web env vars** — copy `web/.env.example` to `web/.env` and fill in your Firebase web app config (Project settings → your web app) and `VITE_GOOGLE_MAPS_API_KEY`. Leave `VITE_RECAPTCHA_SITE_KEY` blank for local dev — it's a production-only App Check rollout step.
4. **Install dependencies** in each project:
   ```sh
   cd web && npm install
   cd ../functions && npm install
   cd ../scripts && npm install
   cd ../tests && npm install
   ```
5. **Bootstrap the first Super Admin.** Claims can only be set via the Admin SDK, and the app's own `rolesAssign` callable requires an existing Super Admin to call it — so the very first one is minted out-of-band:
   - Sign in to the running app once (any role-less account) so the Auth user exists.
   - Download a service account key (Project settings → Service accounts) to `scripts/serviceAccountKey.json` (gitignored).
   - ```sh
     cd scripts
     GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json SUPER_ADMIN_EMAIL=you@example.com npm run bootstrap
     ```
6. **(Optional) seed demo data** — a demo tenant + branches, for trying out the public search without creating one by hand:
   ```sh
   cd scripts
   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json npm run seed
   ```

---

## Running locally

**Emulators** (Auth + Firestore + Functions) — run from the repo root:
```sh
firebase emulators:start --only auth,firestore,functions
```
Set `VITE_USE_FIREBASE_EMULATORS=true` in `web/.env` to point the client at them instead of production.

**Web app:**
```sh
cd web
npm run dev
```

**Functions** (if iterating on `functions/` directly):
```sh
cd functions
npm run build:watch
```

---

## Testing

Automated tests run against the **real Firebase Emulator Suite** (not mocks) — this project's rules bugs have historically been the kind that only show up against real `list`/`count()` query semantics, so mocking Firestore would hide exactly the bugs worth catching.

```sh
# one terminal
firebase emulators:start --project demo-campus-compass --only auth,firestore,functions

# another terminal
cd tests
npm run test
```

Two suites:
- `firestore.rules.test.ts` — every rule boundary: visibility/blocked checks, the Tier A/B write split, the collection-group search, reaction/contact-message dedupe and forgery rejection, slug validation.
- `functions.integration.test.ts` — the callables end-to-end, using `firebase-admin` connected to the emulator to mint custom-claimed ID tokens.

Re-run this after any change to `firestore.rules` or `functions/` — not just at the end of a feature.

**Web app checks:**
```sh
cd web
npm run lint
npx tsc -b
npm run build
```

---

## Deploying

```sh
firebase deploy
```
or split for faster iteration:
```sh
firebase deploy --only hosting
firebase deploy --only functions
firebase deploy --only firestore:rules,firestore:indexes
```
`web/dist` (built via `npm run build` inside `web/`) is what Hosting serves; `firebase.json` rewrites every path to `index.html` since this is a client-rendered SPA.

**Before going live**, see [Known limitations](#known-limitations) below — a few things need a human with real infra access and can't be verified from this repo alone.

---

## Design system

- **Brand identity** (marketing chrome: home page, login, dashboard shell) uses a dedicated `brand`/`accent` Tailwind color scale defined in `web/src/index.css`'s `@theme` block — indigo-based brand, amber accent.
- **Per-tenant theming** (everything under `/t/:tenantSlug/*`) is a *separate* system: `ThemeProvider` reads each tenant's `themeConfig` and sets CSS custom properties (`--color-primary`, `--color-secondary`, `--color-accent`) scoped to that subtree, so a tenant's chosen palette never leaks into the platform's own brand chrome or vice versa.
- Shared primitives live in `web/src/components/ui/` (`Button`, `Card`, `buttonVariants`) and `web/src/components/icons.tsx` (hand-drawn SVG icon set — no icon library dependency).
- Fonts are curated and self-hosted via `@fontsource/*` — no runtime Google Fonts CDN call.
- SEO: per-page `<title>`/description/canonical/OG/Twitter meta via `useDocumentMeta`, plus `robots.txt`, `sitemap.xml`, and `site.webmanifest` in `web/public/`. This is a client-rendered SPA with no SSR, so these tags only exist after JS runs — fine for crawlers that execute JS, not for link-preview bots that don't.

---

## Known limitations

Flagged deliberately rather than silently shipped:

- **Google Maps API key** must be restricted by HTTP referrer in the GCP Console before going live — it's unrestricted in local dev by default.
- **Firebase App Check** is wired client-side (`web/src/firebase/client.ts`) but inert until a real reCAPTCHA v3 site key is set via `VITE_RECAPTCHA_SITE_KEY`, and not yet enforced in `firestore.rules` (enforcing it now would reject every emulator-based request in dev/test).
- **Cloud Functions cold starts** on Tier-A actions (role assignment, tenant create/block/visibility) haven't been measured against real production traffic — add a `minInstances` config if the UX is worse than acceptable after first deploy.
- **GCP billing alerts** for the Blaze plan aren't something any local tool can configure — set them up manually.
- Branch coordinator reassignment is revoke-and-reinvite only; no in-place "move this coordinator to a different branch" UI.
- No cascade cleanup when a branch is deleted — its blogs/contacts/visits become orphaned (still queryable by tenant staff, no longer reachable from a branch page).
- Anonymous-auth reaction/visit dedupe is per-browser-profile, not per-person — a soft dedupe, mitigated (not solved) by App Check once enabled.
