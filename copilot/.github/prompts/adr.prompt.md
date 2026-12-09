---
agent: agent
description: Write a short architecture decision record in docs/adr/ for the decision in this conversation.
---

# Record an architecture decision

1. If `docs/adr/` does not exist, ask before you create it.
2. Find the next number from the existing files. Never renumber old ADRs.
3. Write `docs/adr/NNNN-short-title.md` with these sections: Context, Options (2 or 3),
   Decision, Consequences. Add Date and Status (proposed unless the user says accepted).
4. Compare options only on the Azure Well-Architected pillars that differ between them:
   reliability, security, cost optimization, operational excellence, performance efficiency.
5. In Consequences, write the trigger that would make the team revisit the decision.
6. Never invent numbers, SLAs, or prices. Look them up or write "not known".
7. Add a row to the index table in `docs/adr/README.md`.
8. If the decision replaces an older ADR, set the old one's status to
   "superseded by NNNN". Do not change its other text.
