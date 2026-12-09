---
agent: agent
description: Write a one-page plan with acceptance checks before a non-trivial change. Do not write code yet.
---

# Plan the change

Do not write or edit code in this step.

1. Read `.github/RepoMemory/PROJECTMEMORY.MD` if it exists, then the code, tests, and
   conventions the change touches.
2. Write the plan with these sections:
   - **Goal**: one or two sentences.
   - **Non-goals**: what this change will not do.
   - **Context and constraints**: facts with paths. Mark assumptions as assumptions.
   - **Design**: the interface first (names, inputs, outputs, errors) and what it hides. When the
     interface is new, give two options and pick one.
   - **Steps**: small steps, each one reviewable and leaving the build green.
   - **Acceptance checks**: observable statements and the commands that prove them, plus what
     cannot be checked locally.
   - **Risks and rollback**.
3. Keep it to one screen. End with the open questions, or "No open questions".
4. Wait for approval before you implement. `/verify` will check the work against the
   acceptance checks.
