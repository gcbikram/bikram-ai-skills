---
name: software-design-standards
description: Design rules for code that hides complexity behind simple interfaces. Deep modules, information hiding, clean code, SOLID read with care, and when an abstraction earns its place. Use this whenever the user designs a module, class, service, API, library, or Terraform module, refactors, asks "how should I structure this", "is this too complex", "should I split this", "is this abstraction worth it", or reviews code for design quality, even if they do not name a principle.
---

# Software design standards

The goal is one thing: make complex things simple to use. A caller should get a lot of power
from a small, obvious interface, and should never need to know what is behind it.

These rules apply to every language in this library. The language skills
(`typescript-standards`, `python-standards`, `dotnet-standards`, `rust-standards`,
`powershell-standards`, `terraform-azure-standards`) add the local idioms.

## Who this is drawn from

- **John Ousterhout**, *A Philosophy of Software Design* (2nd ed.). Deep modules, information
  hiding, "define errors out of existence", strategic versus tactical programming. The main
  source for this skill.
- **David Parnas**, *On the Criteria To Be Used in Decomposing Systems into Modules* (1972).
  Split modules by the design decision they hide, not by the steps of the process.
- **Rich Hickey**, *Simple Made Easy*. Simple (not tangled) is not the same as easy (familiar).
- **Sandi Metz**, *The Wrong Abstraction*. Duplication costs less than the wrong abstraction.
- **Kent Beck**, *Tidy First?*. Small structural changes, kept apart from behaviour changes.
- **Alexis King**, *Parse, don't validate*, and **Scott Wlaschin**, "make illegal states
  unrepresentable". Use the type system to remove whole classes of checks.
- **Robert C. Martin**, *Clean Code* and SOLID. Useful vocabulary. See the disagreements below.

## Core rules

**Deep modules.** A module's value is the functionality it hides minus the cost of its
interface. Prefer few, powerful methods with simple signatures over many small methods that
each do a sliver. `File.ReadAllText(path)` is deep. A class whose methods each forward to one
other call is shallow.

**Information hiding.** Each module owns one design decision (a file format, a retry policy,
an Azure SDK, a schema). If two modules must change together when that decision changes, the
decision has leaked. Fix the boundary, do not add a comment.

**Pull complexity down.** When a choice must be made, make it inside the module, not in every
caller. A config option the caller must always set is complexity pushed up. Give sensible
defaults; expose only what callers truly vary.

**Define errors out of existence.** Before adding an error path, ask if the API can make the
error impossible. Deleting a missing key can succeed silently. A substring past the end can
return the empty string. Fewer exceptions means fewer handlers in every caller. This never
means swallowing real failures: a failed network call is still an error.

**General-purpose interface, specific implementation.** Design the interface a little more
general than today's single caller needs, so it does not encode that caller's quirks. Do not
build features nobody asked for. The interface is general; the code behind it stays minimal.

**Different layer, different abstraction.** If adjacent layers have the same methods with the
same arguments, one of them is a pass-through and should go.

**Parse at the boundary.** Turn raw input (HTTP, env, files, CLI args, tfvars) into typed
values once, at the edge. Inside, code works only with valid types and needs no re-checks.

**Make illegal states unrepresentable.** A tagged union with three valid states beats an
object with four optional fields and sixteen combinations.

**Names are design.** If you cannot find a precise name, the thing probably does more than one
job or has no clear job. Vague names (`Manager`, `Helper`, `Utils`, `data`, `info`) are a
design smell, not a naming problem.

**Comments describe what the code cannot.** Interface comments say what a caller needs to know
and nothing about how. Implementation comments say why. If a comment repeats the code, delete
it. If code needs a comment to say what it does, rename or restructure it.

**Strategic, not tactical.** Spend a small, steady share of each change improving the design
around it. Tactical "just make it work" changes add up to a codebase nobody can change.

## When an abstraction earns its place

Add an interface, base class, factory, or wrapper only when at least one is true today:

- There are two real implementations, or a test double you truly need.
- It hides a decision that is likely to change (a vendor, a protocol, a storage engine).
- It isolates a trust or deployment boundary (domain logic from Azure SDK calls).

Otherwise, write the concrete thing. Extract later when the second case is real. An interface
with one implementation that mirrors its class method by method is a shallow module.

## Red flags

Use these names in reviews. They come from Ousterhout unless marked.

| Red flag | What it looks like |
|---|---|
| Shallow module | Interface nearly as complex as the implementation |
| Information leakage | One decision reflected in several modules |
| Temporal decomposition | Modules split by "step 1, step 2" instead of by knowledge |
| Overexposure | Common use forces callers to learn rare options |
| Pass-through method | A method that only forwards its arguments |
| Repetition | The same non-trivial pattern in several places |
| Special-general mixture | Caller-specific code inside a general mechanism |
| Conjoined methods | You cannot understand one without reading the other |
| Hard to name | No precise name fits |
| Hard to describe | The interface comment needs many caveats |
| Nonobvious code | A reader cannot predict behaviour from a quick read |
| Wrong abstraction (Metz) | Shared code full of flags for each caller |

## Where practitioners disagree

1. **Small functions versus deep modules.** *Clean Code* says functions should be very small
   and do one thing. Ousterhout says splitting creates shallow methods and conjoined code that
   a reader must jump between. The two authors debated this in writing in 2024
   (`github.com/johnousterhout/aposd-vs-clean-code`). Many rule sets, including the ECC repo
   this library borrows from, set hard limits such as "functions under 50 lines" and "many
   small files". Resolution here: no line-count rule. Split when the piece has a clear name and
   hides something. Do not split only to shorten.
2. **DRY.** Removing duplication is good until the shared code needs flags for each caller.
   Follow Metz: tolerate a second copy, abstract at the third when the shape is clear.
3. **Immutability everywhere.** Strong default for data passed between modules and for
   concurrent code. Inside a function, a local mutable accumulator is often clearer. Do not
   flag local mutation in review.
4. **Interfaces for every service (.NET, Java habit).** Useful at real boundaries. Noise when
   every class gets an `I`-twin used only for mocking. See `dotnet-standards`.
5. **Performance.** Casey Muratori's *Clean Code, Horrible Performance* shows that
   polymorphism-heavy designs can be much slower in hot loops. Rarely matters in line-of-
   business code. Matters in Rust, data pipelines, and tight loops.

## Workflow

1. Find what the change is trying to hide from its callers. Write that down in one sentence.
2. Sketch the interface first: names, inputs, outputs, errors. Make the common case one call.
3. Check the red flags against the sketch before writing the body.
4. Write the body. Keep structural tidying in a separate commit from behaviour changes.
5. Re-read the interface as a new caller. If you need the implementation to use it, the
   interface is wrong.

## Review output

Group findings as **Blocking** (leaked decision that will force multi-module changes, wrong
abstraction about to spread, illegal state representable on a public type) / **Should fix**
(shallow module, pass-through, vague name, overexposed config) / **Optional** (tidying). Name
the red flag, show the deeper interface, and say what it hides.
