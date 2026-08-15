---
name: typescript-standards
description: Community-grounded rules for writing and reviewing TypeScript — tsconfig strictness, avoiding any/as/enums, discriminated unions, schema-parsing at boundaries, and typed async hygiene. Use this whenever the user writes, refactors, reviews, or debugs TypeScript or TSX, sets up a tsconfig, argues about types vs interfaces or enums, or asks "is this idiomatic TypeScript" — even if they don't ask for a review by name.
---

# TypeScript Standards

Rules distilled from the people the TypeScript community actually follows, plus the
positions that recur in r/typescript and Stack Overflow. Where practitioners disagree, this
skill says so rather than picking a winner silently.

## Who this is drawn from

- **Matt Pocock** — Total TypeScript, the TSConfig Cheat Sheet, "Why I Don't Like Enums".
  The single most-cited source for day-to-day TS style.
- **Dan Vanderkam** — *Effective TypeScript* (O'Reilly), item-per-idea format.
- **Basarat Ali Syed** — *TypeScript Deep Dive* (free, online).
- **typescript-eslint maintainers** (Josh Goldberg et al.) — the rule set encodes a lot of
  hard-won consensus; Goldberg's *Learning TypeScript* is the readable version.
- **Anders Hejlsberg / Ryan Cavanaugh** and the TS team — for what the compiler actually
  guarantees, versus community folklore.

## Workflow

1. Read the `tsconfig.json` first. Half of what looks like bad code is a missing flag.
2. Identify trust boundaries in the change (network, storage, env, user input). Check each
   one is parsed, not asserted.
3. Scan for the escape hatches: `any`, `as`, `!`, `@ts-ignore`. Each needs a justification.
4. Then look at design: are optional-field clusters really a discriminated union?
5. Only then comment on naming and formatting — and prefer to let the linter own that.

## Configuration baseline

Require `strict: true`. Recommend `noUncheckedIndexedAccess: true` — Pocock's position is
that it should have been inside `strict`, because index and array access genuinely can
return `undefined`. Also: `verbatimModuleSyntax`, `isolatedModules`, `moduleDetection: force`,
`skipLibCheck`, `noImplicitOverride`, `target: es2022`+.

`erasableSyntaxOnly: true` if the project runs TS directly on Node — it bans exactly the
syntax that emits runtime code (enums, namespaces, parameter properties).

On an existing large codebase, migrate one flag at a time starting with `strictNullChecks`.
Turning everything on at once produces thousands of errors with no priority order, and the
team gives up. Don't push `noUnusedLocals`/`noImplicitReturns` in review — Pocock calls
these noisy and reasonable people leave them off.

## Rules

**Escape hatches**
- `any` is not a type, it's an off switch — and it propagates to every downstream
  expression. Use `unknown` plus narrowing. Tolerate `any` only in an in-progress JS
  migration or an untypeable third-party surface, with a comment.
- `as` asserts, it does not check. Nothing happens at runtime. Prefer narrowing, a
  `x is Foo` guard, or `satisfies`. `as unknown as T` in app code is a blocker.
- `!` non-null assertion: tests and provably-safe DOM lookups only.
- `@ts-expect-error` with a reason, never bare `@ts-ignore` — the former fails the build
  when the underlying error is fixed.

**Modelling**
- Make invalid states unrepresentable. `{status:'loading'} | {status:'ok', data:T}` beats
  `{loading:boolean; data?:T; error?:Error}` — the union has 2 states, the object has 8.
- Discriminated unions over optional-field soup.
- Derive types from a single source of truth (`typeof`, `keyof`, schema inference) rather
  than maintaining a parallel hand-written interface.

**Enums**
Prefer `as const` object + derived union:
```ts
const LogLevel = { Debug: 'debug', Warn: 'warn', Error: 'error' } as const;
type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];
```
Pocock's case: enums emit runtime JS; numeric enums generate a reverse key↔value map so the
object has twice the keys you expect; numeric and string enums type-check differently.

**The counter-case is real and should be stated**: string enums avoid most of the reverse-
mapping weirdness, and critics of Pocock's position argue that the `as const` union permits
bare string literals interchangeably with the named member, which encourages magic values.
Pocock's answer is that TS is structurally typed and that's the expected behaviour. So:
flag new *numeric* enums; don't churn a codebase that already uses string enums consistently.

**Naming**
- PascalCase types, no `I`/`T` prefixes, singular unless the type is a collection.
- `interface` for extensible object shapes, `type` for unions and computed types — but
  consistency inside a codebase matters more than the choice, and the perf difference people
  cite is irrelevant at application scale.
- Explicit return types on exported functions: it moves accidental signature changes from
  the call sites to the definition.

**Boundaries**
Parse, don't validate. Zod/Valibot/ArkType at every boundary — `await res.json()` typed as
an interface is a lie the compiler cannot detect. Same for `JSON.parse`, `localStorage`,
`process.env`, form data.

**Async**
Turn on type-aware typescript-eslint and keep `no-floating-promises` and
`no-misused-promises`. An un-awaited promise in a handler is the most common TS production bug.

**Complexity**
Clever types are a library concern. In application code, deep conditional types and
three-parameter generics usually mean the runtime design is wrong. If a type needs a comment
to explain, simplify it.

## Review output

Group findings as: **Blocking** (unsafe assertion, unvalidated boundary, floating promise,
`any` in a public signature) / **Should fix** (modelling, naming on exported API) /
**Optional** (style the linter could own). Give the corrected code, not just the objection.
