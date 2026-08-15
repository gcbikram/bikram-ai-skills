---
applyTo: "app/**,src/app/**,pages/**,src/pages/**,next.config.*,proxy.ts,middleware.ts"
---

# Next.js Guidelines

## Purpose
Rules for writing and reviewing Next.js App Router code (Next 15/16). Derived from the
official Next.js docs and release notes, Vercel's guidance (Lee Robinson, Delba de Oliveira,
Sebastian Markbåge on RSC), and the recurring production complaints on r/nextjs and Hacker
News about caching, bundle size, and client-boundary leakage.

## Version context

Next 16 is the current stable line. Relevant to review:
- Turbopack is the default bundler.
- `middleware.ts` is superseded by `proxy.ts` — the rename is deliberate, to signal it runs
  at the network boundary and is not a place for per-request business logic or auth checks
  you rely on for security.
- Cache Components (`use cache` + Partial Prerendering) is the new caching model.
- The React Compiler is stable but opt-in via `reactCompiler` — it is not on by default.
- `params` and `searchParams` are Promises. `await` them. Destructuring synchronously is a
  bug, not a style choice.

## The server/client boundary

This is where nearly all real problems live.

- **Every component is a Server Component by default. Keep it that way.** Add `'use client'`
  only when the component needs state, effects, event handlers, or browser APIs.
- Push the client boundary to the leaves. `'use client'` at the top of a page pulls that
  component *and its entire import graph* into the browser bundle. The most common
  performance defect in App Router code is a large tree marked client because one button
  inside it needed `onClick`.
- Pattern: keep the page a Server Component, fetch there, and pass data as props into a
  small interactive client leaf. Pass Server Components as `children` to Client Components
  rather than importing them inside.
- Only serializable values cross the boundary. No class instances, no functions (except
  Server Actions), no Dates-inside-Maps oddities.
- Use the `server-only` package on modules that must never be bundled for the client. It
  turns a silent leak into a build error.
- **Never put a secret in a `NEXT_PUBLIC_` variable.** Anything so prefixed is inlined into
  client JS. Review every new `NEXT_PUBLIC_`.

## Data fetching

- Fetch in Server Components. Do **not** fetch initial page data in `useEffect` — that
  costs a round trip, a flash of empty content, and usually a loading spinner you didn't need.
  `useEffect` fetching is for post-mount data: polling, user-triggered refresh, realtime.
- Parallelize independent fetches with `Promise.all`. Sequential `await`s that don't depend
  on each other are the most common App Router waterfall.
- Deduplicate with React's `cache()` for request-scoped work.
- **Be explicit about caching.** Stale-data bug reports are overwhelmingly caused by
  implicit caching. State `cache: 'no-store'`, `next: { revalidate: n }`, or `use cache`
  deliberately on every data path, and say why in a comment when it's non-obvious.
- Prefer targeted `revalidateTag` / `revalidatePath` over blanket no-store.

## Rendering and loading states

- Scope `loading.tsx` to the segment that needs it. A single root `loading.tsx` makes every
  navigation flash a full-page loader.
- Wrap slow subtrees in `<Suspense>` with a meaningful skeleton so the rest of the page
  streams immediately. Two independent Suspense boundaries load in parallel.
- Add `error.tsx` per segment (it must be a Client Component) and `not-found.tsx` where a
  404 is a real state.
- Use route groups `(marketing)` / `(app)` to give sections different layouts without
  changing URLs.
- Set `generateMetadata` for SEO-relevant routes rather than hand-rolling `<head>` tags.

## Server Actions vs Route Handlers

- Server Actions: form mutations and progressive-enhancement flows. That's the design intent.
- Route Handlers (`route.ts`): public APIs, webhooks, anything needing specific status codes
  or headers, anything called programmatically from client code outside a form.
- **A Server Action is a public HTTP endpoint.** Authenticate and authorize *inside* the
  action, and validate its inputs with a schema. Do not assume the caller went through your
  UI. Do not rely on a check in `proxy.ts`/`middleware.ts` as the only gate.
- Return typed results; call `revalidatePath`/`revalidateTag` after a mutation.

## Performance

- `next/image` with explicit sizes, and `priority` on the LCP image.
- `next/font` rather than a stylesheet `@import` for fonts.
- `next/dynamic` for genuinely heavy client-only widgets (editors, charts, maps).
- Watch the bundle: run the analyzer before blaming the framework. A slow Next app is
  usually too much client JS, an uncached DB hit per request, or unoptimized images.

## Known friction — worth acknowledging in review

The App Router is genuinely more complex than what it replaced, and the criticism on
r/nextjs and HN is not unreasonable: the client/server model requires understanding React
internals, caching defaults have surprised people repeatedly, releases have moved fast, and
self-hosting is more work than deploying to Vercel. Two practical consequences:

- Don't reach for App Router features (parallel routes, intercepting routes, PPR) because
  they exist. Use them when the routing problem actually calls for them.
- For a small mostly-static site, static export, Astro, or plain Vite + React Router are
  legitimate answers and are worth saying out loud rather than defaulting to Next.

## Review checklist

1. Any new `'use client'` — is it at a leaf, and is it necessary?
2. Are `params`/`searchParams` awaited?
3. Any `useEffect` fetching initial data?
4. Are independent fetches parallelized?
5. Is the caching behaviour explicit for each fetch?
6. Does the Server Action validate input and check auth itself?
7. Any secret behind a `NEXT_PUBLIC_` prefix?
8. Is `loading.tsx` scoped, or blanketing the whole app?
