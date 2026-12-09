---
name: plan-before-build
description: Write a short plan before any non-trivial change, with the goal, non-goals, constraints, the interface sketch, small verifiable steps, and acceptance checks that verify-before-done will test against. Use this whenever a change touches more than one module, adds or changes a public interface, an API, a schema, a Terraform module, a workflow, or a migration, when the user says "build", "implement", "add a feature", "refactor", or "how should we do this", and before handing work to an agent or subagent, even if the user does not ask for a plan.
---

# Plan before build

Agents write code fast. The expensive mistakes are building the wrong thing, or the right thing
behind the wrong interface. A plan is cheap insurance: one page that the human approves before
code exists, and that the verification step later checks the work against.

## Sources

- **Addy Osmani**, *Agentic Engineering* (2026): start with a plan or spec, break work into
  scoped tasks, then direct and review.
- **Simon Willison**, *Agentic Engineering Patterns*: specify the problem at the right level of
  detail, and verify and iterate until confident.
- **John Ousterhout**, *A Philosophy of Software Design*: "design it twice". Sketch at least two
  interfaces before you choose one.
- **Anthropic**, *Building effective agents*: start with the simplest thing that works and add
  complexity only when it pays.

## When a plan is required

Required when the change does any of these:

- Touches more than one module or more than a few files.
- Adds or changes a public interface: a function signature others call, an HTTP API, a CLI, a
  schema, a Terraform module's variables or outputs, a workflow's inputs.
- Changes data, state, identity, or networking (migrations, Terraform state moves, RBAC).
- Is handed to another agent or subagent.

Not required for a one-file bug fix with a test, a typo, a dependency patch bump, or a change the
user has already specified in full. Say "no plan needed: <reason>" and go ahead.

## The plan

Keep it to one screen. Write it in the conversation for a single session. For work that spans
sessions or people, save it to `docs/plans/YYYY-MM-DD-short-title.md` (ask before creating the
folder the first time) or put it in the pull request description.

```markdown
# Plan: <short title>

## Goal
One or two sentences. What the user can do afterwards that they cannot do now.

## Non-goals
What this change will not do, so scope cannot creep silently.

## Context and constraints
Facts found in the repo (paths, existing patterns, versions) and hard constraints
(Azure policy, landing zone, API compatibility, deadlines). Mark assumptions as assumptions.

## Design
The interface first: names, inputs, outputs, errors. What it hides from callers.
Two options when the interface is new, and why this one (design it twice).
Link an ADR if the choice is expensive to reverse.

## Steps
1. Small step, one commit or one reviewable diff. Each step leaves the build green.
2. ...

## Acceptance checks
- [ ] Observable, checkable statements. "GET /orders/{id} returns 404 for an unknown id",
      not "handles errors well".
- [ ] The commands that prove it (tests to add, `terraform validate`, a manual check).
- [ ] What cannot be checked locally, and who checks it where.

## Risks and rollback
What could break, how we would notice, and how we undo it.
```

## Rules

- **Read before you plan.** Look at the code, the tests, the existing conventions, and the
  project memory. A plan built on guesses is worse than none.
- **Interface before steps.** If you cannot name the interface, you are not ready to list steps.
- **Every step is verifiable.** If a step cannot be checked on its own, split or merge it.
- **Acceptance checks are the contract.** `verify-before-done` reports against them. Write them
  so a different agent could check them without asking you.
- **Get approval for the plan, not each line.** Show the plan and wait for the user's go-ahead
  before writing code, unless the user already said to proceed.
- **Change the plan in the open.** When the work proves the plan wrong, update the plan, say what
  changed and why, then continue. Do not drift silently.
- **No speculative scope.** Anything not needed for the goal goes under non-goals or a follow-up.

## Where practitioners disagree

1. **Heavy specs versus working code.** Some teams write long specs for agents; others say a
   running prototype teaches more. Resolution: a one-page plan, plus a throwaway spike when a key
   unknown can only be answered by code. Label the spike as throwaway.
2. **Plan files in the repo.** Useful history for multi-session work, clutter for small changes.
   Keep plan files only for work that spans sessions or people.
