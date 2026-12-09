---
agent: agent
description: Find shallow modules in the selected code and propose a deeper, simpler interface that hides more.
---

# Deepen a module

Review the selected code or file with the red flags from John Ousterhout's
*A Philosophy of Software Design*.

1. In one sentence, state what this module should hide from its callers.
2. List the red flags you find, each with the file and line: shallow module, pass-through
   method, information leakage, temporal decomposition, overexposure, conjoined methods,
   special-general mixture, hard to name.
3. Propose the new interface first: names, inputs, outputs, and errors. The common case must
   be one call with sensible defaults.
4. Show which callers get simpler and which decisions move inside the module.
5. Do not split code only to make functions shorter. Do not add an interface with one
   implementation unless it isolates an external system or a needed test seam.
6. Keep behaviour the same. Put structural changes in a separate commit from behaviour changes.
7. Run the project's tests before and after, and report both results.
