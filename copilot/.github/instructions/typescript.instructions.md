---
applyTo: "**/*.ts,**/*.tsx,**/*.mts,**/*.cts,**/tsconfig*.json"
---

# TypeScript Guidelines

## Purpose
Rules for writing and reviewing TypeScript. Derived from Matt Pocock (Total TypeScript),
Dan Vanderkam (*Effective TypeScript*), Basarat Ali Syed (*TypeScript Deep Dive*), the
typescript-eslint maintainers, and recurring Stack Overflow / r/typescript consensus.

## Compiler configuration

- Require `"strict": true`. Flag any PR that disables it or a sub-flag for convenience.
- Require `"noUncheckedIndexedAccess": true` on new projects. Pocock's TSConfig cheat sheet
  treats this as the one strictness flag that should have been inside `strict` — array and
  index access returns `T | undefined`, which catches off-by-one and empty-collection bugs.
- Also recommended: `verbatimModuleSyntax`, `isolatedModules`, `moduleDetection: "force"`,
  `skipLibCheck`, `noImplicitOverride`, `target: es2022` or later.
- `erasableSyntaxOnly: true` for projects that run TS directly on Node — it bans enums,
  namespaces, and parameter properties, i.e. the runtime-emitting syntax.
- Do **not** blanket-enable every strictness flag on a large existing codebase at once.
  Migrate flag by flag (`strictNullChecks` first), fixing errors as you go.
- Treat `noUnusedLocals` / `noImplicitReturns` as team preference, not a rule to enforce
  in review — Pocock explicitly calls these noisy.

## Types

- **Never introduce `any`.** Use `unknown` and narrow with a type guard, `typeof`, `in`,
  or a schema parse. `any` disables checking for every downstream expression, not just the
  one line. The only tolerated uses are a JS→TS migration in progress or a genuinely
  untypeable third-party surface — and those need a comment explaining why.
- Avoid `as` assertions. An assertion is a claim, not a check; it does nothing at runtime.
  Prefer narrowing, a user-defined type guard (`x is Foo`), or `satisfies`. `as unknown as T`
  in application code is a review blocker.
- Avoid the non-null assertion `!` outside tests and provably-safe DOM lookups.
- Use `satisfies` when you want a value checked against a type but want to keep the narrow
  inferred literal type.
- Prefer discriminated unions over objects with many optional fields. If two fields can
  never co-exist, encode that in the type instead of documenting it.
- Model invalid states as unrepresentable. `{ status: 'loading' } | { status: 'ok', data: T }`
  beats `{ loading: boolean; data?: T; error?: Error }`.
- Prefer `unknown` in `catch` (this is the default under `useUnknownInCatchVariables`).

## Enums

Prefer a `const` object plus a derived union over `enum`:

```ts
const LogLevel = { Debug: 'debug', Warn: 'warn', Error: 'error' } as const;
type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];
```

Pocock's objection (*Why I Don't Like Enums*) is that TS enums are the rare TS feature that
emits runtime code, numeric enums generate a reverse key↔value map so the object has twice
the keys you expect, and numeric and string enums type-check differently. `erasableSyntaxOnly`
bans them outright.

There is a real counter-position: string enums avoid most of the reverse-mapping problems,
and some teams prefer them because they force `Enum.Member` references rather than allowing
bare string literals interchangeably. **If a codebase already uses string enums consistently,
do not churn it** — flag only new *numeric* enums, which almost nobody defends.

## Naming and structure

- PascalCase for types and interfaces. No `I` prefix (`IUser`) and no `T` prefix on
  non-generic type aliases — the convention is dead and adds no information.
- Singular type names unless the type is genuinely a collection.
- `interface` vs `type`: both are acceptable. Use `interface` for object shapes meant to be
  extended or augmented, `type` for unions, intersections, mapped and conditional types.
  Consistency within a file matters more than the choice.
- Annotate return types on exported functions. Inference is great internally, but an
  explicit signature on a public API turns an accidental type change into a compile error
  at the definition rather than at every call site.
- `import type { … }` for type-only imports.

## Runtime boundaries

- Parse, don't validate. Anything crossing a trust boundary — HTTP responses, `JSON.parse`,
  `localStorage`, env vars, form data, message queues — must be validated by a schema
  library (Zod, Valibot, ArkType) and the type derived from the schema. Hand-written
  interfaces over `await res.json()` are a lie the compiler cannot catch.
- Do not type env vars as `string` without validation. `process.env.FOO` is
  `string | undefined`.

## Async

- Enable and respect the type-aware typescript-eslint rules, especially
  `no-floating-promises` and `no-misused-promises`. An un-awaited promise in an event
  handler is the single most common production TS bug.
- Do not pass an `async` function where a `void`-returning callback is expected.

## Complexity

- Prefer readable types over clever ones. Deeply nested conditional types, recursive
  template literal types, and heavy generic gymnastics are legitimate in a library's public
  API; in application code they are usually a sign the runtime design is wrong.
- If a generic has more than two type parameters or needs a comment to explain, reconsider.
- Do not add a type-level abstraction to avoid writing a type twice.

## Review checklist

1. Any new `any`, `as`, or `!`? Ask what invariant justifies it.
2. Are external inputs schema-parsed?
3. Are optional-field clusters actually a discriminated union?
4. Are promises awaited or explicitly voided?
5. Does a new numeric enum appear?
6. Is `strict` still on and is no `@ts-ignore` added (prefer `@ts-expect-error` with a reason)?
