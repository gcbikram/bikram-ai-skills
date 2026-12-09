# bikram-ai-skills

Engineering standards, agents, prompts and guard hooks for AI coding agents. One command
installs them into any repository. Claude Code, GitHub Copilot, Codex, Cursor and Gemini CLI
each receive their native format.

![Drawing: 13 skills, 9 Copilot rules, 4 prompts, 6 agents and 3 hooks pass through one installer into Claude Code, GitHub Copilot, Codex, Cursor and Gemini CLI](docs/images/one-source-five-tools.png)

Covered: software design principles, architecture decisions, UI design, planning before code,
verification before "done", GitHub Actions (including GitHub Enterprise), TypeScript, Node,
Next.js, Python, PowerShell, C# and .NET, Rust and Terraform on Azure.

## Quick Start

Run this from the root of the repository you want to set up. Node 20 or later is the only
requirement.

```bash
npx github:gcbikram/bikram-ai-skills install
```

The installer detects the stacks in the repository, writes each agent tool's own files, merges
the hooks into existing settings and records every file it owns in `.ai-skills.json`.

![Terminal output of the install command: detected packs, files written for Claude Code, GitHub Copilot and Codex, hooks merged into .claude/settings.json and .github/hooks](docs/images/install.svg)

## How It Works

Each skill, rule, prompt, agent and hook is written once. The installer converts it into the
format and folder each agent tool reads, as the drawing at the top shows.

### Vibe Coding vs Agentic Engineering

Vibe coding suits a prototype. Agentic engineering keeps the engineer in charge of architecture,
quality and correctness, and this library makes that the default.

![Two columns: vibe coding builds demos, agentic engineering builds products, and this library makes agentic engineering the default](docs/images/short-version.png)

### The Agentic Engineering Loop

The agent owns the inner loop of edit, run, test and fix. The engineer owns both ends: the plan
before it and the proof and review after it. Lessons from each change go back into the skills.

![Six steps: plan, direct, agent loop, verify, review and improve, with an arrow from improve back to plan](docs/images/agentic-loop.png)

### Rules the Agent Cannot Skip

Skills and instructions are advice. Hooks run as code at fixed points in every session, in
Claude Code and in GitHub Copilot (CLI, VS Code and the cloud agent). See [Hooks](#hooks) for the
rules and how they work.

![Skills are advice, hooks are enforced: guard blocks destructive commands, session start loads plans and project memory, stop checkpoint sends the agent back to prove a large change](docs/images/hooks.png)

The guard in a Claude Code session. The blocked message is the hook's real output; the agent's
reply is an example.

![A Claude Code session where the guard hook denies git push --force and the agent asks the user instead of working around it](docs/images/guard.svg)

### Every Practice Has a Home

Each agentic engineering practice maps to a skill, an agent, a prompt or a hook that loads into
every session.

![Table mapping practices to the library: plan before prompting, tests and proof, guardrails, review, design ownership, stack expertise, memory and learning](docs/images/practice-map.png)

### A Feature, the Agentic Way

![Six steps for one feature: /plan, approval, build, design review, /verify and teach the harness](docs/images/feature-walkthrough.png)

The full story is in [docs/agentic-engineering.pptx](docs/agentic-engineering.pptx), a 19-slide
deck on what agentic engineering is, why it matters and how this library supports it. To change
the deck or a picture, see [docs/src/README.md](docs/src/README.md).

## What's here

```
copilot/
  .github/
    copilot-instructions.md              # repo-wide: reply style, design principles, security
    RepoMemory/
      PROJECTMEMORY.MD                   # seed file for the project memory
    instructions/
      github-actions.instructions.md     # applyTo: .github/workflows/**
      typescript.instructions.md         # applyTo: **/*.ts,**/*.tsx
      powershell.instructions.md         # applyTo: **/*.ps1,**/*.psm1
      python.instructions.md             # applyTo: **/*.py
      nextjs.instructions.md             # applyTo: app/**, pages/**, next.config.*
      terraform-azure.instructions.md    # applyTo: **/*.tf,**/*.tfvars,**/*.tfstate
      dotnet.instructions.md             # applyTo: **/*.cs,**/*.csproj,appsettings*.json
      rust.instructions.md               # applyTo: **/*.rs,**/Cargo.toml
      ui-design.instructions.md          # applyTo: **/*.tsx,**/*.css,**/*.html,**/*.razor
    prompts/
      plan.prompt.md                     # /plan: one-page plan with acceptance checks
      verify.prompt.md                   # /verify: run real checks, report pass/fail
      adr.prompt.md                      # /adr: record an architecture decision
      deepen-module.prompt.md            # /deepen-module: replace a shallow module

agents/                                  # one neutral format, converted per harness
  planner.md  researcher.md  design-reviewer.md  verifier.md  architect.md  ui-reviewer.md

hooks/                                   # guardrails, installed to .ai-skills/hooks/
  hook.cjs                               # one entry point; speaks Claude Code and Copilot formats
  policy.cjs                             # the rules: guard, session context, stop checkpoint

bin/cli.js  src/  test/  catalog.json  package.json   # the installer

docs/
  agentic-engineering.pptx               # the deck
  images/                                # README pictures, exported from the deck
  src/                                   # builds the deck and the pictures (see docs/src/README.md)

claude-skills/
  software-design-standards/SKILL.md     # deep modules, information hiding, red flags
  plan-before-build/SKILL.md             # one-page plan with acceptance checks before code
  architecture-decisions/SKILL.md        # ADRs, Azure Well-Architected lens, C4
  ui-design-standards/SKILL.md           # simple UI, progressive disclosure, polish
  verify-before-done/SKILL.md            # run checks per stack, report with proof
  github-actions-standards/SKILL.md
  typescript-standards/SKILL.md
  powershell-standards/SKILL.md
  python-standards/SKILL.md
  nextjs-standards/SKILL.md
  dotnet-standards/SKILL.md
  rust-standards/SKILL.md
  terraform-azure-standards/SKILL.md
```

How the pieces fit: `software-design-standards` is the root. The language skills apply it
locally, `ui-design-standards` applies it to screens, `architecture-decisions` applies it to
systems, `plan-before-build` fixes what "done" means before code exists, and
`verify-before-done` proves the result against that plan. The hooks make the last two hard to
skip, and keep destructive commands behind the user's approval.

## Install into any repository

The repository is also an npm package with a CLI. It has no dependencies and needs Node 20 or
later. Run it from the root of the repository you want to set up, or add `--global` to install
once for every repository (see [Install for Every Repository](#install-for-every-repository---global)).

Straight from GitHub, with nothing published:

```bash
npx github:gcbikram/bikram-ai-skills install
```

After `npm publish`, the shorter form works:

```bash
npx bikram-ai-skills install
```

What `install` does:

1. Finds the stacks in the repository (for example `tsconfig.json`, `*.csproj`, `Cargo.toml`,
   `*.tf`, `.github/workflows`) and picks the matching packs from `catalog.json`. The `core` pack
   (design, architecture decisions, verification) is always included. An empty repository gets
   every pack.
2. Writes the content in each harness's own format and folders.
3. Records every file and its hash in `.ai-skills.json`. Commit that file, so a teammate can run
   `update` and get the same setup.

| Harness | `--harness` key | What it gets |
|---|---|---|
| Claude Code | `claude` | `.claude/skills/`, `.claude/agents/`, `.claude/commands/` (from the prompts), a managed block in `CLAUDE.md`, hook entries in `.claude/settings.json` |
| GitHub Copilot | `copilot` | managed block in `.github/copilot-instructions.md`, `.github/instructions/`, `.github/prompts/`, `.github/skills/`, `.github/agents/*.agent.md`, `.github/hooks/bikram-ai-skills.json` |
| OpenAI Codex | `codex` | `.agents/skills/`, a managed block in `AGENTS.md`, hook entries in `.codex/hooks.json` |
| Cursor | `cursor` | `.cursor/skills/`, `.cursor/rules/*.mdc` (path rules become `globs`) |
| Gemini CLI | `gemini` | a managed block in `GEMINI.md` |

The default harnesses are `claude`, `copilot`, and `codex`. Every harness also gets the project
memory seed at `.github/RepoMemory/PROJECTMEMORY.MD`, written once and never removed.

Commands:

```bash
npx bikram-ai-skills list                       # harnesses, packs, agents, what this repo would get
npx bikram-ai-skills install --dry-run          # show what would change, write nothing
npx bikram-ai-skills install --harness claude,copilot --packs dotnet,terraform-azure
npx bikram-ai-skills install --all              # every pack
npx bikram-ai-skills install --no-hooks         # skip the hooks (remembered; --hooks turns them back on)
npx bikram-ai-skills update                     # re-run with the choices saved in .ai-skills.json
npx bikram-ai-skills uninstall                  # remove what was installed
```

Rules the installer follows:

- **Your files are safe.** It never overwrites a file it did not write. It never overwrites a
  file you edited after install. Both show as "skipped". `--force` overrides this.
- **Shared files keep your text.** In `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, and
  `copilot-instructions.md` it only owns the block between the `bikram-ai-skills:begin` and
  `bikram-ai-skills:end` markers.
- **The selection is declarative.** `install` makes the repository match the harnesses and
  packs you give. Drop a harness or a pack, and its unedited files are removed.
- **Line endings do not count as edits**, so a CRLF checkout on Windows is not "edited".

Agents live in `agents/` in one neutral format (Claude Code's: `name`, `description`, `tools`).
The installer writes them as Claude agents, and as Copilot custom agents with only `name` and
`description`, because Copilot's tool names differ. Codex, Cursor, and Gemini get no agents and
no prompts: they have no matching repository-level folder. The CLI says so when it runs.

### Install for Every Repository (--global)

`--global` installs at user level instead, so every repository on the machine gets the
content without a per-repository install:

```bash
npx bikram-ai-skills install --global                      # claude, copilot, codex; every pack
npx bikram-ai-skills install --global --harness claude,copilot --packs typescript,terraform-azure
npx bikram-ai-skills update --global
npx bikram-ai-skills uninstall --global
```

| Harness | What a global install writes |
|---|---|
| Claude Code | `~/.claude/skills/`, `~/.claude/agents/`, `~/.claude/commands/`, a managed block in `~/.claude/CLAUDE.md`, hook entries in `~/.claude/settings.json` |
| GitHub Copilot | a managed block in `~/.copilot/copilot-instructions.md`, `~/.copilot/instructions/`, `~/.copilot/skills/`, `~/.copilot/agents/`, `~/.copilot/hooks/bikram-ai-skills.json`. Copilot CLI and the VS Code agent read these. No prompts: Copilot has no user-level prompt folder it can run. |
| OpenAI Codex | `~/.agents/skills/`, a managed block in `~/.codex/AGENTS.md`, hook entries in `~/.codex/hooks.json` |
| Gemini CLI | a managed block in `~/.gemini/GEMINI.md` |
| Cursor | nothing: Cursor keeps user rules in its settings, not in files |

How it differs from a repository install:

- **Every pack by default.** There is no repository to scan, so `--packs` picks a smaller set.
- **No project memory.** Memory belongs to a repository. The session start hook still loads
  `.github/RepoMemory/PROJECTMEMORY.MD` in any repository that has one.
- **The record lives at `~/.ai-skills/manifest.json`**, next to the hook scripts in
  `~/.ai-skills/hooks/`. Hook commands use the absolute path to the script.
- **A repository install wins.** In a repository with its own install, the global hooks stay
  quiet and the repository's hooks act, so each hook acts once. Without a repository install,
  the global hooks guard every repository, and Copilot CLI runs them without asking you to
  trust the folder.
- **One gap:** if a repository has its own Copilot hooks but you have not trusted the folder in
  Copilot CLI, Copilot skips the repository's hooks and the global ones step aside, so no guard
  runs there. Trust the folder to close it.

### Hooks

Instructions and skills are advice. The agent can ignore them. Hooks are code the agent runs
at fixed points, so they hold every time. Three hooks are installed for Claude Code, GitHub
Copilot (Copilot CLI, the VS Code Copilot agent and the Copilot cloud agent) and OpenAI Codex.
Codex uses Claude Code's event names.

| Hook | Claude Code and Codex event | Copilot event | What it does |
|---|---|---|---|
| Guard | `PreToolUse` (Bash, PowerShell) | `preToolUse` | Blocks recursive deletes of a root or home folder, force push, `--no-verify`, `terraform apply` without a saved plan and download-and-run scripts. Asks the user before `terraform destroy`, `git reset --hard`, `git clean -f` and Azure resource deletes. |
| Session start | `SessionStart` | `sessionStart` | Adds the plan and verify rules, the three most recent plans in `docs/plans/` and the project memory to the agent's context. |
| Stop checkpoint | `Stop` | `agentStop` | When the uncommitted change has 3 or more files or 80 or more lines, sends the agent back once to find the plan, run the checks and report each acceptance check. The same diff does not trigger it twice. |

How it works:

- **One script, every format.** Each config runs `node .ai-skills/hooks/hook.cjs <event> --via <harness>`.
  The script reads each payload format and answers in the format of the agent that called it.
  Node runs the same on Windows, macOS and the Linux sandbox of the Copilot cloud agent.
- **No double runs.** Copilot also reads `.claude/settings.json`. When both configs are
  installed, the script ignores the call from the Claude config when Copilot made it. Copilot
  sets `CLAUDE_PROJECT_DIR` too, so the script checks Copilot's own variables
  (`COPILOT_PROJECT_DIR`, `COPILOT_HOOK_DIR`) first.
- **Fails open.** A bug or bad input in the hook writes nothing and exits 0, so it cannot block
  the agent. Copilot treats a crashed `preToolUse` hook as a deny, so this matters.
- **Your settings stay yours.** In `.claude/settings.json` and `.codex/hooks.json` the installer
  only adds, updates and removes entries whose command runs `.ai-skills/hooks/`. Other settings
  and hooks are kept.
- **Change the rules in one place:** `hooks/policy.cjs`, with tests in `test/hooks.test.js`.

Copilot CLI runs repository hooks only in a folder you trust. Trust the folder when Copilot
asks, add it to `trustedFolders` in `~/.copilot/config.json`, or pass `--trust-folder` for one
prompt-mode run. Until then Copilot prints "Skipped repository hooks" and runs without them.

Tested live in Claude Code and in GitHub Copilot CLI 1.0.123 on Windows: the guard denied
`git push --force`, session start put the project memory in context, and the stop checkpoint
sent the agent back once to verify a three-file change. The VS Code agent and the cloud agent
read the same `.github/hooks/` file but have not been tested live.

Codex runs a hook only after you review and trust it: run `/hooks` in Codex after each install
or update that changes `.codex/hooks.json`. Codex runs hooks in the session's working folder,
so on macOS and Linux the command finds the script with `git rev-parse --show-toplevel`. The
Windows command (`commandWindows`) uses the relative path, so start Codex in the repository
root on Windows. A global install uses the absolute path and has neither limit. Codex does not
support "ask" yet, so there the guard's ask rules deny the command and tell the agent to ask
the user.

The Codex hooks have not been tested in Codex itself (the Codex CLI is not installed here). The
generated commands were run in bash, PowerShell and cmd with a Codex payload, and the guard
denied the command in Codex's expected format.

Not covered: Cursor and Gemini CLI get no hooks. Their hook formats differ and are not wired
up yet. The Copilot cloud agent reads hooks only from the default branch, and treats
"ask" as "deny" because no one is there to answer.

### Add content

- **A skill:** add `claude-skills/<name>/SKILL.md`, then add the name to a pack in `catalog.json`.
- **A Copilot rule:** add `copilot/.github/instructions/<name>.instructions.md` with `applyTo`,
  then add the name to the same pack's `rules`.
- **An agent or a prompt:** add a file to `agents/` or `copilot/.github/prompts/`. Every
  agent and prompt is installed.
- **A harness:** add one entry to `src/harnesses.js`.

Run `npm test` after a change.

## Installing by hand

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
cannot be validated locally in a workflow-only project. The Claude mirror is
`terraform-azure-standards`, which keeps the core rules and the reasoning and points back to the
Copilot file as the full list.

The `prompts/` folder holds reusable Copilot prompt files. In VS Code chat, type `/verify`,
`/adr`, or `/deepen-module` to run one.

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

### Additions from ECC (2026-12-08)

[affaan-m/ECC](https://github.com/affaan-m/ECC) (MIT) is a large agent harness: about 250
skills, 70 agents, and rules for many languages and tools. Most of it is outside this
library's stack (mobile, Java, Go, video, trading, homelab). What was taken, and how:

| ECC source | Used in | How |
|---|---|---|
| `skills/dotnet-patterns`, `rules/csharp/*` | `dotnet-standards`, `dotnet.instructions.md` | Async, options, security, and test rules kept. Generic `IRepository<T>` rejected as a shallow module over EF Core. |
| `skills/rust-patterns`, `skills/rust-testing`, `rules/rust/*` | `rust-standards`, `rust.instructions.md` | Ownership, errors, unsafe, `cargo deny` kept. Learner notes added. |
| `skills/terraform-patterns` | `terraform-azure-standards`, `terraform-azure.instructions.md` | Saved-plan approval gate and `prevent_destroy` added. |
| `skills/verification-loop` | `verify-before-done`, `verify.prompt.md` | Extended to .NET, Rust, PowerShell, Terraform, and Actions. |
| `skills/make-interfaces-feel-better`, `rules/web/design-quality` | `ui-design-standards`, `ui-design.instructions.md` | Polish details kept. "Show at least four decorative qualities" rejected for work tools. |
| `skills/architecture-decision-records`, `agents/architect` | `architecture-decisions`, `adr.prompt.md` | ADR index and ask-before-create kept. Azure Well-Architected lens added. |
| `skills/search-first` | Design principles in `copilot-instructions.md` | Reduced to one rule: check for an existing tool before writing one. |
| `.github/copilot-instructions.md` (prompt defense) | Security defaults in `copilot-instructions.md` | Untrusted text is data, not instructions. |
| `.github/prompts/*` | `copilot/.github/prompts/` | The idea of Copilot prompt files. Content is new. |

What was deliberately not taken:

- ECC's line-count rules ("functions under 50 lines", "many small files", "extract helpers past
  200 lines"). They conflict with deep modules. See `software-design-standards`.
- ECC's "always immutable, never mutate" rule. Kept as a default for shared data, not a ban on
  local mutation.
- ECC's fixed 80% coverage target. Coverage follows risk, not a number.
- ECC's hooks, agents and installer as written. They are tied to ECC's own harness. This
  library now has its own agents, installer and hooks, built for Claude Code and Copilot.
