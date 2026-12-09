---
name: architecture-decisions
description: Record and review architecture decisions as short ADRs, weigh options with the Azure Well-Architected Framework pillars, and draw systems with the C4 model. Use this whenever the user chooses between technologies, services, or patterns, says "record this decision", "ADR this", "why did we choose X", "should we use A or B", compares Azure services, or sketches a system's boundaries, even if they do not name ADRs. For a full high-level or low-level design document, use the hld-solution-design or lld-detailed-design skill if installed.
---

# Architecture decisions

An architecture decision is a deep module for the team: one page that hides weeks of debate
behind a clear "we chose X because Y". Keep each one short enough to read in two minutes.

## Sources

- **Michael Nygard**: *Documenting Architecture Decisions* (2011). The original ADR format.
- **Simon Brown**: the C4 model (context, containers, components, code).
- **Microsoft**: the Azure Well-Architected Framework and the Azure Architecture Center.
- **Neal Ford and Mark Richards**: *Fundamentals of Software Architecture* and
  *Software Architecture: The Hard Parts*. "Everything is a trade-off."
- **Gregor Hohpe**: *The Software Architect Elevator*. Architects sell options.
- The ECC repository (`affaan-m/ECC`, `skills/architecture-decision-records`): its index and
  "ask before creating `docs/adr/`" rules are kept.

## When to write one

- The decision is expensive to reverse: a data store, a hosting model, an identity model, a
  network topology, a public API shape, a module boundary.
- People will later ask "why is it like this?"
- Two reasonable people disagreed.

Do not write one for a choice a single pull request can undo.

## ADR format

Files live in `docs/adr/NNNN-short-title.md`, numbered in order, never renumbered. Ask before
you create the folder the first time. Keep an index table in `docs/adr/README.md`.

```markdown
# NNNN. Decision title as a statement

Date: YYYY-MM-DD
Status: proposed | accepted | superseded by NNNN | deprecated

## Context
What forces are at play. Constraints, requirements, facts. 3 to 6 sentences.

## Options
### A. Name
One line on what it is. Key trade-offs against the pillars that matter here.
### B. Name
Same. At most 3 options. If there are more, the problem is not framed yet.

## Decision
We choose X. One or two sentences on the deciding reason.

## Consequences
What gets easier. What gets harder. What we must now do (follow-up work).
What would make us revisit this (a trigger, not a date).
```

Rules:

- Never edit an accepted ADR's decision. Write a new one that supersedes it.
- State facts you checked and mark assumptions as assumptions.
- Never invent numbers (latency, cost, SLA). Look them up or write "not known".
- Name the trigger that would reverse the decision. This is the most useful line.

## Weighing options on Azure

Use the five Well-Architected pillars as the comparison lens, but only the ones that differ
between the options. A table where every row says "both fine" hides the real trade-off.

| Pillar | Ask |
|---|---|
| Reliability | What fails, how often, and what the blast radius is |
| Security | Identity model, network exposure, data protection, managed identity support |
| Cost optimization | Fixed versus consumption cost, at today's load and at 10 times |
| Operational excellence | Who runs it, how it deploys (Terraform, AVM coverage), how it is observed |
| Performance efficiency | Latency, throughput, scale limits, cold starts |

Also check: data residency and compliance, the team's existing skills, and whether a landing
zone or Azure Policy already constrains the choice.

## Drawing the system

Use the C4 levels and stop at the level the reader needs.

1. **Context**: the system as one box, its users, and the external systems around it.
2. **Containers**: deployable units (App Service, Function App, Container App, database, queue).
3. **Components**: the main modules inside one container.

Each box says what it is and its technology. Each arrow says what flows and how (HTTPS, AMQP,
private endpoint). Prefer Mermaid or another text format so the diagram lives in git and
diffs in review.

## Design review checklist

1. Is the decision framed as a problem with constraints, not a technology preference?
2. Are there two or three real options, including "do nothing" or "use what we have"?
3. Do module and service boundaries hide decisions (see `software-design-standards`)?
4. Is identity managed identity end to end, with no shared secrets?
5. Is each failure mode named with its blast radius?
6. Is cost stated at current load and at growth load?
7. Is the reverse trigger written down?

## Where practitioners disagree

1. **ADR length.** Nygard's original is a few paragraphs. Some teams use long templates with
   many sections. Short wins: a long ADR does not get read or written.
2. **Microservices by default.** Many practitioners now recommend a modular monolith first and
   splitting only where deployment or scaling needs differ. Splitting a system multiplies its
   network, identity, and deployment surface on Azure. Default to fewer, deeper services.
3. **Hexagonal or clean architecture everywhere.** Valuable where the domain is rich and the
   infrastructure is likely to change. Ceremony in a CRUD service. Apply it per service, not
   per company.
