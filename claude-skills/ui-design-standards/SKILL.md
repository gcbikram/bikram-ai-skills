---
name: ui-design-standards
description: Rules for simple, clear, polished user interfaces that hide complexity, including hierarchy, progressive disclosure, spacing and type scales, color with meaning, states, motion, hit areas, accessibility, and the small details that make a UI feel finished. Use this whenever the user builds, reviews, or polishes a page, dashboard, form, component, or internal tool, says a UI feels cluttered, generic, confusing, or "off", asks how to make a complex workflow simple to use, or designs an admin or portal screen, even if they do not ask for a design review.
---

# UI design standards

The UI version of `software-design-standards`. A good screen is a deep module: a lot of power
behind a small, obvious surface. The user should see the next action, not the system.

## Who this is drawn from

- **Adam Wathan and Steve Schoger**: *Refactoring UI*. Hierarchy, spacing systems, color.
- **Steve Krug**: *Don't Make Me Think*. Every question a user must ask costs attention.
- **Don Norman**: *The Design of Everyday Things*. Affordances, signifiers, feedback, mapping.
- **Nielsen Norman Group**: the 10 usability heuristics and progressive disclosure.
- **Jon Yablonski**: *Laws of UX* (Hick, Fitts, Jakob, Miller, Tesler).
- **Rauno Freiberg**: *Invisible Details of Interaction Design*.
- **Emil Kowalski**: writing on web animation and interaction feel.
- **W3C**: WCAG 2.2 Level AA.

The ECC repository (`affaan-m/ECC`, `skills/make-interfaces-feel-better`,
`rules/web/design-quality`) was also read. Its detail-level polish rules are kept below. Its
"show at least four of: texture, glassmorphism, bento, grid-breaking" rule is not, because it
pushes decoration over clarity. See the disagreements.

## Core rules

**One primary action per view.** Make it the most visible thing. Secondary actions are quieter.
Destructive actions are never the default and never look like the primary button.

**Progressive disclosure.** Show what most users need on most visits. Put the rest one click
away (an "Advanced" section, a details panel, a drawer). Tesler's law: complexity cannot be
deleted, only moved. Move it into the system or behind a deliberate step, never onto every user.

**Smart defaults over settings.** Each setting is a question. Pick a good default and let
experts change it. Prefill what the system already knows.

**Hierarchy by contrast, not by more stuff.** Use size, weight, and color to rank information.
De-emphasise secondary text (lighter color, smaller size) instead of making primary text louder.
Labels are often unnecessary when the value is clear (`hello@x.com` needs no "Email:").

**A spacing and type scale.** Pick a scale (for example 4, 8, 12, 16, 24, 32, 48, 64 px) and use
only its values. Group related items with less space between them than between groups.
Two type families at most. A modular type scale, not ad hoc sizes.

**Color with meaning.** Neutrals carry most of the UI. One accent for action. Red, amber, and
green only for status, never for decoration. Never use color as the only signal; add an icon
or text. Light and dark themes both need to look deliberate if you ship both.

**Every state is designed.** Empty, loading, partial, error, success, disabled, and no
permission. An empty state says what this is and gives the first action. An error says what
happened and what to do next, in plain words, near the cause.

**Plain words.** Name things by what the user wants, not by the internal model
("Grant access", not "Create role assignment"). Buttons are verbs that say the result
("Delete 3 files", not "OK").

**Feedback within 100 ms.** Every action shows that it was received. Long work shows progress
and can be cancelled. Optimistic updates where a rollback is safe.

## Polish details

From ECC's `make-interfaces-feel-better`, kept because each one is concrete and checkable:

- Nested rounded corners: outer radius = inner radius + padding.
- `text-wrap: balance` on headings; `text-wrap: pretty` on short body text.
- `font-variant-numeric: tabular-nums` on numbers that update or sit in columns.
- Never `transition: all`. Name the properties. Never `will-change: all`.
- Enter motion: opacity plus a small translate. Exit is shorter and quieter (about 150 ms).
- CSS transitions for interactive state, so they can reverse mid-motion. Keyframes for one-shot
  sequences only.
- Hit areas at least 40x40 px, 44x44 px where possible. Expand with a pseudo-element, not by
  enlarging the icon.
- A subtle neutral outline on images so their edges do not blur into the surface.
- Icons optically centred, not only geometrically centred.

## Accessibility

Part of the design, not a later audit.

- Contrast 4.5:1 for body text, 3:1 for large text and UI parts.
- Full keyboard path with a visible focus ring. Logical tab order.
- Real `<button>`, `<a>`, `<label>`, and landmarks before ARIA.
- Respect `prefers-reduced-motion`.
- Form errors linked to their field and announced.

## Dashboards and admin tools

The user often builds portals and internal tools over complex Azure systems.

- Start from the question the user comes to answer. Put that answer at the top.
- Show status first, detail on demand. A table of 40 columns is a failure of disclosure.
- Use the `dataviz` skill for charts if it is installed.
- Hide resource IDs, ARM paths, and raw JSON behind a "details" affordance. Show names people use.

## Where practitioners disagree

1. **Minimal versus expressive.** ECC's design rule bans "safe gray-on-white" and asks for depth,
   texture, and grid-breaking layouts. That suits marketing pages. For tools and dashboards,
   calm and dense-but-clear wins. Resolution: work tools get restraint; landing pages may be
   expressive. Neither gets default library styling passed off as finished.
2. **Flat versus skeuomorphic cues.** Pure flat design loses affordances (what is clickable?).
   Keep enough depth, borders, or shadow that controls look like controls.
3. **Dark mode by default.** Do not assume it. Choose per product.

## Review output

Report findings as a table: **Issue**, **Why it costs the user**, **Fix** (with the CSS property
or component change). Order by user impact: blocked tasks, then confusion, then polish. Omit
checks that passed.
