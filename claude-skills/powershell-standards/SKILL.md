---
name: powershell-standards
description: Community-grounded rules for writing and reviewing PowerShell — approved verbs, object output instead of Write-Host, CmdletBinding and ShouldProcess, parameter validation, strict mode and error handling, performance traps, and PSScriptAnalyzer/Pester hygiene. Use this whenever the user writes, refactors, debugs, or reviews a .ps1/.psm1/.psd1 file, builds a PowerShell module or tool, automates something on Windows or Azure with PowerShell, or asks whether a script is "doing it the PowerShell way".
---

# PowerShell Standards

The organizing idea in this community: **write tools, not scripts.** A tool takes typed
parameters, emits objects, supports `-WhatIf` and `-Verbose`, and composes in a pipeline.
A script that prints coloured text and exits can't be reused by anything.

## Who this is drawn from

- **Jeffrey Snover** — PowerShell's inventor; the design rationale behind objects-not-text
  and the `Write-Host` critique.
- **Don Jones** — *Learn PowerShell in a Month of Lunches*, *The PowerShell Scripting and
  Toolmaking Book* (with **Jeff Hicks**), co-founder of the PowerShell + DevOps Global
  Summit. The most influential teaching voice in the community.
- **PowerShell Practice and Style** (PoshCode) — the community style guide, compiled by
  Don Jones, Matt Penny, Carlos Perez, and Joel Bennett.
- **PSScriptAnalyzer's** shipped rules — the enforceable subset of all of the above.
- **Matthew Dowst** — *Practical Automation with PowerShell*, the enterprise follow-on book.
- **Miriam Wiesner** — *PowerShell Automation and Scripting for Cybersecurity* for the
  security-specific material (AMSI, constrained language mode, JEA).
- **The PowerShell Podcast** (Andrew Pla, PDQ) — the current pulse of the community.

## Workflow

1. Check the shape first: is this a tool (function, parameters, objects out) or a script
   that should be one?
2. Naming: `Get-Verb` compliance, singular noun, no aliases.
3. Output: does anything print where it should emit?
4. Safety: `ShouldProcess` on destructive operations, strict mode, real error handling.
5. Then performance traps and portability.

## Rules

**Naming.** `Verb-Noun` with an approved verb from `Get-Verb` — unapproved verbs trigger an
import warning and break discoverability. Singular nouns, prefixed in modules
(`Get-CompanyUser`). Full cmdlet names and full parameter names in scripts; aliases (`%`,
`?`, `gci`, `select`) belong in the console, not in a file. Match platform-standard parameter
names (`ComputerName`, `Path`, `Force`) instead of inventing `Server`. Verb semantics are a
contract: a `Get-` function must not modify anything.

**Output.** Emit `[PSCustomObject]` or typed objects. Let the caller decide on
`Format-Table`, `Export-Csv`, or `ConvertTo-Json`. Use `Format-*` only at the very end of a
display pipeline — its output can't be processed further. Prefer implicit output; use
`return` only for early exit.

**Write-Host — with the nuance.** PSScriptAnalyzer's `AvoidUsingWriteHost` flags it in any
function whose verb isn't `Show`. Snover's original *Write-Host Considered Harmful* is the
canonical argument, and Don Jones' version of it ("Write-Host kills puppies") is why the
rule is famous. But Snover added a 2023 update saying the post's advice is no longer
literally current: `Write-Host` now wraps `Write-Information`, so its output *can* be
captured and redirected (`6>`). The design point survives — it still isn't pipeline output —
so keep enforcing "never for data", but don't flag a `Write-Host` in a `Show-*` function, an
interactive prompt, or a deliberately human-facing console script. Use `Write-Verbose` for
progress, `Write-Debug` for trace, `Write-Warning` for recoverable problems,
`Write-Error`/`throw` for failures.

**Function design.** `[CmdletBinding()]` on everything non-trivial — it buys `-Verbose`,
`-Debug`, and `-ErrorAction` for free. `SupportsShouldProcess` plus
`if ($PSCmdlet.ShouldProcess($target, $action))` on anything that deletes, disables, or
overwrites; missing `-WhatIf` on a state-changing function is a blocker and is flagged by
`UseShouldProcessForStateChangingFunctions`. Type every parameter and use validation
attributes (`ValidateNotNullOrEmpty`, `ValidateSet`, `ValidateRange`, `ValidatePattern`)
rather than hand-rolled checks. Support pipeline input where it makes sense and put per-item
work in `process {}`. One function, one job — separate retrieval from action so both can be
automated. Never prompt interactively in a function meant for automation.

**Errors and safety.** `Set-StrictMode -Version Latest`. Non-terminating errors don't reach
`catch`, so use `-ErrorAction Stop` (or a scoped `$ErrorActionPreference = 'Stop'`) or your
`try/catch` is decorative. Catch specific exception types; rethrow with context. Never
silence errors with `SilentlyContinue` to make a script "pass". Avoid `Invoke-Expression` —
it's `eval`, and splatting, script blocks, or `&` with an argument array cover the real cases.
No plaintext credentials: not `ConvertTo-SecureString -AsPlainText -Force` on a literal, not
a `[string] $Password` parameter. Use SecretManagement/SecretStore or a managed identity.
`#Requires -Version` / `-Modules` / `-RunAsAdministrator` at the top rather than a runtime check.

**Performance traps.** `$array += $item` in a loop reallocates and copies the whole array
every iteration — use `[System.Collections.Generic.List[object]]` with `.Add()`, or let the
loop emit and assign the whole loop. Filter left, format right: use the cmdlet's own
`-Filter` rather than piping everything into `Where-Object`. `Get-CimInstance`, not
`Get-WmiObject` (removed in PowerShell 7). `-join` or `StringBuilder` over concatenation in
tight loops.

**Portability.** Target PowerShell 7+ for new code and say so. 5.1 and 7 differ enough that
"works on my machine" means nothing without the version. `Join-Path` over hardcoded `\`.

**Docs and tests.** Comment-based help (`.SYNOPSIS`, `.DESCRIPTION`, `.PARAMETER`,
`.EXAMPLE`, `.OUTPUTS`) with at least one runnable example on every exported function.
Pester tests for modules. PSScriptAnalyzer clean, with any suppression scoped via
`[Diagnostics.CodeAnalysis.SuppressMessageAttribute]` and justified — never a blanket disable.
OTBS or Allman braces, 4-space indent, no tabs.

## Review output

**Blocking**: missing `ShouldProcess` on a destructive function, plaintext secrets,
`Invoke-Expression` on input, `try/catch` that can never fire. **Should fix**: unapproved
verbs, text output instead of objects, missing parameter validation, `+=` in loops.
**Optional**: brace style, comment density. Show the rewritten function, not just the note.
