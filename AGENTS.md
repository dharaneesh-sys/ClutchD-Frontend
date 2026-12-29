<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# ClutchD-App — Web & Capacitor Android frontend

## OVERVIEW
Next.js `16.2.3` (App Router, JS/JSX) + React `19.2.4` + Tailwind CSS v4 + Capacitor 8 Android app (`com.clutchd.app`) for ClutchD: customer/provider dispatch dashboards, live Leaflet tracking, real-time chat, spare-parts marketplace, fleet management, admin console, partner billing, payments (Stripe/Razorpay), i18n (`next-intl`, `en`/`ta`), FCM push notifications, and offline caching.

## STRUCTURE
```
src/
├── app/            # 44 App Router pages: /, /auth, /dashboard/{customer,fleet,garage,mechanic,seller},
│                   # /marketplace (+ cart, categories, product, search, checkout, 16 /profile/* pages),
│                   # /admin (+ 12 subpages)
├── components/     # UI by domain: admin, auth, charts (recharts/@visx), dashboard, fleet, garage,
│                   # marketplace, mechanic, partner, profile, subscription, ui
├── hooks/          # useAuthRedirect, useKeepAwake, useProviderOverview, useToast
├── lib/            # api.js (Axios + auth refresh/429/network retry), socket.js, authRefresh.js, tokenStore.js,
│                   # constants.js, billing.js, vehicleData.js, partsCatalog.js, vehicleSelection.js,
│                   # push/ (firebase, pushService, pushNotificationHandler, deepLink),
│                   # native/ (feedback, share), offline/, payment/, chat/, i18n/, fleet/
├── services/       # adminService.js
├── store/          # 13 Zustand stores: auth, cart, category, chat, fleet, notification, order,
│                   # product, service, subscription, theme, toast, tracking
└── __tests__/      # Vitest smoke & integration tests (plus co-located __tests__ dirs)
e2e/                # 13 Playwright E2E specs
android/            # Capacitor 8 Android native project (webDir: out)
messages/           # en.json, ta.json (next-intl)
```

## WHERE TO LOOK
| Need | Location |
|------|----------|
| Build modes & CSP headers | `next.config.mjs` (`standalone` vs `export` for Android) |
| Capacitor & native plugins | `capacitor.config.js`, `android/`, `src/lib/native/`, `src/components/ui/NativeShell.js` |
| API client & error helper | `src/lib/api.js` (`extractApiError`), `src/lib/constants.js` |
| Auth & token refresh | `src/store/authStore.js`, `src/lib/authRefresh.js`, `src/lib/tokenStore.js`, `src/lib/auth/` |
| WebSocket & live tracking | `src/lib/socket.js`, `src/store/trackingStore.js`, `src/components/dashboard/MapView.js` |
| Push notifications & deep links | `src/lib/push/`, `src/components/ui/PushInit.js` |
| Partner billing | `src/lib/billing.js`, `src/app/admin/billing/`, gated by `NEXT_PUBLIC_BILLING_ENABLED` |
| Validation schemas | `src/lib/validators.js` (Zod 4) |
| Unit / E2E tests | `src/**/__tests__/`, `e2e/` |

## CONVENTIONS
- **JS/JSX, not TSX** — components use `.js`/`.jsx` with `jsconfig.json` path alias `@/*`.
- **Zustand 5** for state management; **Zod 4** for validation.
- **Tailwind CSS v4** with `@tailwindcss/postcss` and `DESIGN.md` design tokens.
- **next-intl 4** for i18n (`messages/en.json`, `messages/ta.json`).
- **Dual build mode**: `standalone` (default, server with CSP/security headers) vs `export` (`NEXT_PUBLIC_BUILD_MODE=export`, unoptimized images) for Capacitor Android builds.
- **Native Capacitor 8 plugins**: `app`, `browser`, `haptics`, `keyboard`, `push-notifications`, `share`, `splash-screen`, `status-bar`, `@capacitor-community/keep-awake`, `@capacitor-firebase/authentication`.
- **Auth in API client**: Bearer token + `withCredentials`, singleton 401 refresh, 429 exponential backoff, and idempotent network/5xx retry (GET/HEAD or `__isRetryable`).

## KNOWN ISSUES / HYGIENE
1. **Committed APKs** — `ClutchD-v*.apk` binaries sit at the repo root; avoid adding more release APKs to git.
2. **Generated test artifacts** — keep `playwright-report/` and `test-results/` out of git (ignored in `.gitignore`).
3. **Never commit secrets** — keep `.env.local`, `googleauth.txt`, `keystore.properties`, `*.jks`, and `*.keystore` untracked.

## COMMANDS
```bash
npm run dev            # Next.js dev server
npm run build          # Standalone production build
npm run build:android  # Static export build + cap copy + cap sync android
npm run lint           # ESLint
npm run test           # Vitest unit tests
npm run test:e2e       # Playwright E2E tests
npm run cap:sync       # Sync Capacitor native projects
```
