# Coding standards: Copilot instructions + Claude skills

Two parallel rule sets for GitHub Actions, TypeScript, PowerShell, Python, and Next.js —
one in GitHub Copilot's format, one in Claude's skill format. Same underlying research,
different packaging. Terraform on Azure is currently Copilot-format only.

## What's here

```
copilot/
  .github/
    copilot-instructions.md              # repo-wide, applies to everything
    RepoMemory/
      PROJECTMEMORY.MD                   # seed file for the project memory
    instructions/
      github-actions.instructions.md     # applyTo: .github/workflows/**
      typescript.instructions.md         # applyTo: **/*.ts,**/*.tsx
      powershell.instructions.md         # applyTo: **/*.ps1,**/*.psm1
      python.instructions.md             # applyTo: **/*.py
      nextjs.instructions.md             # applyTo: app/**, pages/**, next.config.*
      terraform-azure.instructions.md    # applyTo: **/*.tf,**/*.tfvars,**/*.tfstate

claude-skills/
  github-actions-standards/SKILL.md
  typescript-standards/SKILL.md
  powershell-standards/SKILL.md
  python-standards/SKILL.md
  nextjs-standards/SKILL.md
```

## Installing

**Copilot** — copy the contents of `copilot/.github/` into your repo's `.github/` directory.
Path-specific `*.instructions.md` files are picked up by Copilot code review, the coding
agent, Copilot CLI, and VS Code. GitHub's own guidance: keep each file under ~1000 lines,
keep language rules out of the repo-wide file (they dilute everything else), and make
instructions specific and actionable rather than aspirational.

The repo-wide file also carries a "How to reply" section. It sets the answer style for every
request: ASD-STE100 Simplified Technical English, a fixed three-part answer shape (what you did,
whether it worked, what to do now), proof for every claim that something works, at most two
options on a decision, verbatim code and paths, and a ban on the usual AI writing tells. It ends
with the project memory rule: read and update `.github/RepoMemory/PROJECTMEMORY.MD` on every
conversation. Those rules merge the ASD-STE100 style guide, the humanizer skill, and the
compression and verification rules from [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman/tree/main/skills).

`terraform-azure.instructions.md` is a merge of three files from
[github/awesome-copilot](https://github.com/github/awesome-copilot/tree/main/instructions):
`azure-verified-modules-terraform`, `generate-modern-terraform-code-for-azure`, and
`terraform-azure`. On top of the merge it adds rules the upstream files did not cover:
separation of concerns per file, open/closed via typed map inputs, a version policy that reports
major and minor bumps instead of applying them, environment directories that hold only tfvars
and backend config, output sufficiency for consumers, and an explicit split of what can and
cannot be validated locally in a workflow-only project. There is no Claude skill mirror yet.

**Claude** — each folder with a `SKILL.md` is a skill. Drop them into your skills directory
(e.g. `.claude/skills/` in a project, or upload via the Claude UI). The `description` field
is the trigger, so it's written to fire on adjacent phrasing ("why is my workflow failing",
"is this Pythonic") rather than only on an explicit request for a review.

The two formats deliberately differ: Copilot files are terse rule lists ending in a
checklist, since Copilot code review works best with concrete, checkable statements. The
Claude skills carry more reasoning, the provenance, and the disagreements, since Claude will
use that context to decide how hard to push on a given finding.

---

## Research summary

### Who the community follows

| Area | People | Books | Podcasts / channels |
|---|---|---|---|
| **TypeScript** | Matt Pocock (Total TypeScript), Dan Vanderkam, Basarat Ali Syed, Josh Goldberg (typescript-eslint), Ryan Cavanaugh (TS team) | *Effective TypeScript*, *Learning TypeScript*, *TypeScript Deep Dive* (free), *Total TypeScript Essentials* (free) | Total TypeScript on YouTube, Syntax.fm, JS Party |
| **Python** | Brett Slatkin, Luciano Ramalho, Hynek Schlawack, Raymond Hettinger, Simon Willison, Jacob Kaplan-Moss, Charlie Marsh (Astral) | *Effective Python* 3e, *Fluent Python* 2e, *Python Cookbook* | Talk Python To Me, Python Bytes, The Real Python Podcast |
| **PowerShell** | Jeffrey Snover (inventor), Don Jones, Jeff Hicks, Andrew Pla, Matthew Dowst, Miriam Wiesner, Fred Weinmann | *Learn PowerShell in a Month of Lunches*, *The PowerShell Scripting and Toolmaking Book*, *Practical Automation with PowerShell*, *PowerShell Automation and Scripting for Cybersecurity* | The PowerShell Podcast (Andrew Pla / PDQ), PowerShell + DevOps Global Summit talks |
| **GitHub Actions** | Rob Bos, Michael Kaufmann, Marcel de Vries, GitHub Security Lab | *GitHub Actions in Action* (Manning) | DevOps Lab, GitHub Changelog, StepSecurity / Wiz research posts |
| **Next.js** | Lee Robinson, Tim Neutkens, Delba de Oliveira, Sebastian Markbåge, Dan Abramov; critics: Theo Browne, Josh Comeau, Kent C. Dodds | (no canonical book — docs + release notes are the source) | Syntax.fm, Theo on YouTube, Vercel Ship talks |

### The strongest "do this" positions

- **Actions**: pin third-party actions to a full commit SHA; `permissions: contents: read`
  by default; OIDC instead of static cloud keys; pass untrusted context through `env:`, never
  into `run:` interpolation.
- **TypeScript**: `strict` + `noUncheckedIndexedAccess`; `unknown` + narrowing instead of
  `any`; schema-parse everything at a boundary; discriminated unions over optional-field soup.
- **PowerShell**: approved verbs; emit objects not text; `[CmdletBinding()]` +
  `SupportsShouldProcess` on anything destructive; `-ErrorAction Stop` so `try/catch` works.
- **Python**: uv + Ruff + mypy strict + pytest, all configured in `pyproject.toml`; modern
  type syntax on public APIs; I/O at the edges.
- **Next.js**: server components by default with `'use client'` at the leaves; await
  `params`; explicit cache intent on every fetch; auth *inside* Server Actions.

### The strongest "don't do this" positions

- **Actions**: `pull_request_target` on public repos, self-hosted runners on public repos,
  `${{ github.event.* }}` inside `run:`, secrets where OIDC would work, unpinned tags.
- **TypeScript**: `any`, `as unknown as T`, `!`, `@ts-ignore`, numeric enums, `I`-prefixed
  interfaces, clever conditional types in application code.
- **PowerShell**: `Write-Host` for data, `Invoke-Expression`, aliases in scripts, `$arr +=`
  in loops, `-ErrorAction SilentlyContinue` to make failures disappear, plaintext credentials.
- **Python**: mutable default arguments, bare `except:`, f-strings inside logging calls,
  `from x import *`, import-time side effects, `shell=True` with interpolation.
- **Next.js**: broad `'use client'`, `useEffect` for initial data, secrets in `NEXT_PUBLIC_`,
  Server Actions as a general-purpose RPC layer, unscoped root `loading.tsx`.

### Where practitioners genuinely disagree

These are written into the rule files as disagreements rather than resolved, because a
review tool that states a contested rule as settled loses credibility:

1. **TypeScript enums.** Pocock's *Why I Don't Like Enums* is the dominant position — they
   emit runtime code, numeric enums generate a reverse map so the object has twice the keys
   you expect, and `erasableSyntaxOnly` bans them. The pushback (visible in the comments on
   his posts and in blog replies) is that *string* enums avoid most of that, and that the
   `as const` union alternative lets bare string literals be used interchangeably with named
   members, which invites magic values. Practical resolution: flag new numeric enums, leave
   consistent string-enum codebases alone.
2. **`Write-Host`.** Snover's *Write-Host Considered Harmful* is the famous ruling and Don
   Jones' "kills puppies" version is why everyone knows it — but Snover added a 2023 update
   saying the advice is no longer literally current, since `Write-Host` now wraps
   `Write-Information` and can be redirected. The forums (forums.powershell.org's
   "Write-Host controversy" thread is the recurring one) show a large working majority using
   it anyway for interactive scripts. Resolution: never for data, fine for `Show-*` and
   deliberate console output.
3. **uv and Ruff.** Technically dominant, but the Kaplan-Moss Mastodon thread — with input
   from Schlawack, Glyph, Jeff Triplett, Seth Larson and others — raised a real governance
   concern about VC-backed, Rust-based tooling sitting at the centre of Python onboarding.
   Willison and Schlawack both landed on net-positive. Recommend the stack; expect the objection.
4. **The Next.js App Router.** The complaints on r/nextjs and HN — caching surprises across
   releases, needing React internals knowledge for a contact form, Vercel coupling, the
   pages/app ecosystem split — are legitimate, not just noise. The rule file says so, and
   says when Astro, static export, or Vite + React Router are the better recommendation.
5. **TSConfig strictness beyond `strict`.** Pocock stops at `strict` +
   `noUncheckedIndexedAccess` and calls `noImplicitReturns`/`noUnusedLocals` noisy; other
   widely-shared configs enable a dozen more. Treat the extras as team preference.
