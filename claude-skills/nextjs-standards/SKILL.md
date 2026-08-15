---
name: nextjs-standards
description: Rules for writing and reviewing Next.js App Router code (Next 15/16) — server vs client component boundaries, awaiting params, explicit caching, avoiding fetch waterfalls, Server Actions vs Route Handlers, secret leakage via NEXT_PUBLIC_, and when Next.js is the wrong choice. Use this whenever the user writes, debugs, reviews, or migrates Next.js code, works in an app/ or pages/ directory, asks about server components, server actions, caching, middleware/proxy, or complains that their Next app is slow or serving stale data.
---

# Next.js Standards

## Who this is drawn from

- **The Next.js team and docs** (Tim Neutkens, Jimmy Lai, Delba de Oliveira, Rich Haines)
  and the release notes — the authoritative source, and it changes fast enough that the
  notes matter more than any blog post.
- **Lee Robinson** — the most-followed explainer of the server-first model; his data-fetching
  and caching posts are the reference most teams actually read.
- **Sebastian Markbåge / Dan Abramov** — the React Server Components rationale underneath it.
- **Theo Browne (t3.gg)**, **Josh Comeau**, **Kent C. Dodds** — the useful critical takes on
  where the abstraction leaks and when to reach for something else.
- **r/nextjs and Hacker News** — the source of the recurring complaints (caching surprises,
  bundle bloat, Vercel coupling, release churn) that are worth taking seriously rather than
  dismissing.

## Version context (Next 16)

- Turbopack is the default bundler.
- `middleware.ts` is superseded by **`proxy.ts`** — the rename signals it runs at the network
  boundary, not as a place for business logic or the only auth gate.
- **Cache Components** (`use cache` + Partial Prerendering) is the current caching model.
- The **React Compiler** is stable but **opt-in** via `reactCompiler`. Not on by default.
- `params` and `searchParams` are **Promises**. Awaiting them is correctness, not style.

## Workflow

1. Find every `'use client'` in the diff. That's where most defects are.
2. Check `params`/`searchParams` are awaited.
3. Check every data fetch for explicit cache intent and for accidental sequencing.
4. Check Server Actions for auth and input validation *inside* the action.
5. Grep for `NEXT_PUBLIC_`.
6. Then loading/error boundaries, images, fonts.

## The server/client boundary

Nearly all real problems live here.

Everything is a Server Component by default — keep it that way. `'use client'` pulls the
component **and its entire import graph** into the browser bundle. The single most common
performance defect is a large subtree marked client because one button inside it needed
`onClick`. Push the boundary to the leaves: keep the page a Server Component, fetch there,
pass data down as props to a small interactive client leaf, and pass Server Components as
`children` to Client Components rather than importing them inside.

Only serializable values cross the boundary — no class instances, no functions except Server
Actions. Use the `server-only` package on modules that must never reach the client; it turns
a silent leak into a build error.

**Never put a secret behind `NEXT_PUBLIC_`.** It's inlined into client JS.

## Data fetching

Fetch in Server Components. **Do not fetch initial page data in `useEffect`** — it costs a
round trip, a flash of empty content, and a spinner you didn't need. `useEffect` fetching is
for post-mount data only: polling, refresh, realtime.

Parallelize independent fetches with `Promise.all`; sequential independent `await`s are the
classic App Router waterfall. Dedupe request-scoped work with React's `cache()`.

**Be explicit about caching on every data path.** Stale-data bug reports are overwhelmingly
caused by implicit caching behaviour that changed between versions. Say
`cache: 'no-store'`, `next: { revalidate: n }`, or `use cache` deliberately, and comment when
it's non-obvious. Prefer targeted `revalidateTag`/`revalidatePath` after mutations over
blanket no-store everywhere — disabling caching globally is the other common overcorrection.

## Rendering

Scope `loading.tsx` to the segment that needs it; a single root one makes every navigation
flash a full-page loader. Wrap slow subtrees in `<Suspense>` with a real skeleton — separate
boundaries stream in parallel. `error.tsx` per segment (must be a Client Component),
`not-found.tsx` where 404 is a real state. Route groups `(marketing)` / `(app)` for different
layouts without changing URLs. `generateMetadata` for SEO routes.

## Server Actions vs Route Handlers

- **Server Actions**: form mutations and progressive enhancement. That's the design intent.
- **Route Handlers** (`route.ts`): public APIs, webhooks, specific status codes or headers,
  anything called programmatically outside a form.

**A Server Action is a public HTTP endpoint.** Authenticate and authorize inside the action
and validate its input with a schema. Do not assume the caller came through your UI, and do
not treat a check in `proxy.ts` as the security boundary.

## Performance

`next/image` with explicit sizes and `priority` on the LCP image. `next/font`, not a
stylesheet import. `next/dynamic` for genuinely heavy client-only widgets. Run the bundle
analyzer before blaming the framework — a slow Next app is almost always too much client JS,
an uncached DB hit per request, or unoptimized images.

## When Next.js is the wrong answer — say it out loud

The App Router criticism is not unreasonable and shouldn't be waved away: the mental model
requires understanding React internals, caching defaults have surprised people across
several releases, the pace of breaking changes is high, and self-hosting is meaningfully more
work than deploying to Vercel. Two consequences for review:

- Don't use parallel routes, intercepting routes, or PPR because they exist. Use them when
  the routing problem calls for them.
- For a small, mostly-static site with no auth or personalization, a static export, Astro,
  or plain Vite + React Router are legitimate recommendations. Make them when they're right.

## Review output

**Blocking**: secret behind `NEXT_PUBLIC_`, Server Action without auth/validation,
unawaited `params`. **Should fix**: over-broad `'use client'`, `useEffect` initial fetch,
fetch waterfall, implicit caching. **Optional**: boundary placement, image/font details.
Show the corrected component.
