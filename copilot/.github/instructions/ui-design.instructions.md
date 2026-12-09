---
applyTo: "**/*.tsx,**/*.jsx,**/*.css,**/*.scss,**/*.html,**/*.razor,**/*.cshtml"
---

# UI Design Guidelines

## Purpose

Rules for simple, clear, polished interfaces that hide complexity. Derived from
*Refactoring UI* (Wathan, Schoger), *Don't Make Me Think* (Krug), the Nielsen Norman Group
heuristics, *Laws of UX* (Yablonski), WCAG 2.2 AA, and the UI polish rules in the ECC
repository (`affaan-m/ECC`, `make-interfaces-feel-better`).

## Structure

- One primary action per view. Destructive actions are never the default.
- Progressive disclosure: common needs visible, advanced options one deliberate step away.
- Smart defaults instead of settings. Prefill what the system knows.
- Show names people use. Hide resource IDs, ARM paths, and raw JSON behind a details control.

## Visual hierarchy

- Rank information with size, weight, and color. De-emphasise secondary text.
- Use one spacing scale (for example 4, 8, 12, 16, 24, 32, 48, 64 px). No ad hoc values.
- Less space inside a group than between groups.
- At most two type families, on a defined type scale.
- Neutrals for most of the UI, one accent for action, status colors only for status.
- Never use color as the only signal.

## States and words

- Design empty, loading, error, success, disabled, and no-permission states.
- Errors say what happened and what to do, next to the cause.
- Buttons are verbs that name the result ("Delete 3 files", not "OK").
- Every action gives feedback within 100 ms. Long work shows progress and can be cancelled.

## Polish

- Nested radius: outer = inner + padding.
- `text-wrap: balance` on headings, `text-wrap: pretty` on short body text.
- `font-variant-numeric: tabular-nums` on changing or tabular numbers.
- Never `transition: all` or `will-change: all`. Name the properties.
- Exit motion shorter than enter. Respect `prefers-reduced-motion`.
- Hit areas at least 40x40 px.

## Accessibility

- Contrast 4.5:1 for text, 3:1 for large text and UI parts.
- Full keyboard path with a visible focus ring.
- Native elements (`button`, `a`, `label`, landmarks) before ARIA.
- Form errors linked to their field.

## Review checklist

1. Is the primary action obvious within two seconds?
2. Is anything shown that most users do not need on most visits?
3. Are all spacing and type values on the scale?
4. Are empty, loading, and error states designed?
5. Is any status shown by color alone?
6. Does keyboard-only use work, with a visible focus ring?
7. Any `transition: all`?
