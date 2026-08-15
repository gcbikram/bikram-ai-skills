---
applyTo: "**/*.ps1,**/*.psm1,**/*.psd1,**/*.ps1xml"
---

# PowerShell Guidelines

## Purpose
Rules for writing and reviewing PowerShell. Derived from the community
*PowerShell Practice and Style* guide (PoshCode — Don Jones, Matt Penny, Carlos Perez,
Joel Bennett), PSScriptAnalyzer's shipped rules, Jeffrey Snover's design guidance,
Don Jones & Jeff Hicks' *PowerShell Scripting and Toolmaking*, and Matthew Dowst's
*Practical Automation with PowerShell*.

The organizing idea from that community: write **tools**, not scripts. A tool takes
parameters, emits objects, and composes in a pipeline. A script that prints coloured text
and exits is not reusable by anything.

## Naming

- `Verb-Noun`, always. Verb must come from `Get-Verb` (approved verbs). Unapproved verbs
  trigger a module-import warning and break discoverability.
- Singular nouns. Prefix nouns in modules to avoid collisions (`Get-CompanyUser`).
- PascalCase for function and parameter names, camelCase or PascalCase for variables
  consistently within a file. Full cmdlet names and full parameter names in scripts —
  aliases (`%`, `?`, `gci`, `select`) are for the console only.
- Match the platform's standard parameter names (`ComputerName`, `Path`, `Name`, `Force`)
  rather than inventing `Server` or `Machine`.
- Verb semantics are a contract. A `Get-` function must not modify anything.

## Output

- **Functions return objects, not formatted text.** Emit `[PSCustomObject]` or a typed
  object; let the caller pipe it to `Format-Table`, `Export-Csv`, or `ConvertTo-Json`.
- Do not use `Write-Host` to convey data. PSScriptAnalyzer's `AvoidUsingWriteHost` flags it
  in any function whose verb isn't `Show`.
  - Nuance worth knowing in review: Snover's original *Write-Host Considered Harmful* post
    carries a 2023 update noting the advice is no longer literally current, because
    `Write-Host` now wraps `Write-Information` and its output can be captured or redirected
    (`6>`). The design point survives the implementation change — `Write-Host` still isn't
    pipeline output — so keep enforcing "not for data", but don't treat an existing
    `Write-Host` in a `Show-*` function or an interactive prompt as a defect.
- Use the right stream: `Write-Verbose` for progress narration, `Write-Debug` for trace,
  `Write-Warning` for recoverable problems, `Write-Error`/`throw` for failures,
  `Write-Information` for structured side-channel messages.
- Use `Format-*` only at the very end of a pipeline in a display context. `Format-Table`
  output cannot be processed further — it's presentation, not data.
- Prefer implicit output over the `return` keyword; `return` only to exit early.

## Function design

- `[CmdletBinding()]` on every non-trivial function — it enables `-Verbose`, `-Debug`,
  `-ErrorAction`, and common parameter handling for free.
- `[CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]` plus
  `if ($PSCmdlet.ShouldProcess($target, $action))` on anything destructive. Missing
  `-WhatIf` support on a state-changing function is flagged by
  `UseShouldProcessForStateChangingFunctions` and is a review blocker for anything that
  deletes, disables, or overwrites.
- Type every parameter. Use validation attributes (`[ValidateNotNullOrEmpty()]`,
  `[ValidateSet()]`, `[ValidateRange()]`, `[ValidatePattern()]`) instead of hand-rolled
  `if` checks at the top of the body.
- Support pipeline input where it makes sense (`ValueFromPipeline`,
  `ValueFromPipelineByPropertyName`) and put per-item work in `process {}`, not `begin {}`.
- One function, one job. A function that retrieves *and* modifies *and* prompts cannot be
  automated. Separate retrieval from action.
- Never prompt interactively inside a function meant for automation — expose a parameter.

## Errors and safety

- `Set-StrictMode -Version Latest` at the top of scripts and modules.
- Non-terminating errors don't trigger `catch`. Use `-ErrorAction Stop` on the cmdlet (or
  set `$ErrorActionPreference = 'Stop'` in a controlled scope) so `try/catch` actually works.
- Catch specific exception types where you can. Rethrow with context rather than swallowing.
- Never `$ErrorActionPreference = 'SilentlyContinue'` to make a script "work".
- Avoid `Invoke-Expression`. It's the PowerShell `eval` and is almost always replaceable with
  a script block, splatting, or `&` with an argument array.
- No plaintext credentials. Don't build `PSCredential` from a hardcoded
  `ConvertTo-SecureString -AsPlainText -Force`; use the SecretManagement/SecretStore modules
  or the platform's managed identity. PSScriptAnalyzer flags plaintext password parameters.
- `#Requires -Version`, `#Requires -Modules`, `#Requires -RunAsAdministrator` at the top
  where applicable, rather than a runtime check.

## Performance

- Do not `$array += $item` inside a loop — arrays are immutable, so each `+=` reallocates
  and copies. Use `[System.Collections.Generic.List[object]]` and `.Add()`, or just let the
  loop emit to the pipeline and assign the whole loop.
- Filter left, format right: push filtering into the cmdlet's own parameters
  (`Get-ChildItem -Filter`, `Get-ADUser -Filter`) rather than piping everything into
  `Where-Object`.
- Avoid `Get-WmiObject` (removed in PowerShell 7) — use `Get-CimInstance`.
- String concatenation in tight loops → `StringBuilder` or `-join`.

## Portability

- Target PowerShell 7+ for new code; state the target explicitly. Windows PowerShell 5.1
  and PowerShell 7 differ enough that "works on my machine" is meaningless without it.
- Use `Join-Path` / `[IO.Path]` rather than hardcoded `\`. Avoid Windows-only cmdlets in
  cross-platform code.

## Documentation and testing

- Comment-based help (`.SYNOPSIS`, `.DESCRIPTION`, `.PARAMETER`, `.EXAMPLE`, `.OUTPUTS`)
  on every exported function. At least one runnable example.
- Comments explain *why*; the code already says *what*. Don't narrate obvious lines.
- Pester tests for modules; PSScriptAnalyzer clean (or with documented, scoped suppressions
  using `[Diagnostics.CodeAnalysis.SuppressMessageAttribute]` — never a blanket disable).
- OTBS or Allman braces, 4-space indent, no tabs, one blank line between functions.

## Review checklist

1. Approved verb? Singular noun? No aliases?
2. Does it emit objects, or print text?
3. `[CmdletBinding()]` present; `ShouldProcess` on anything destructive?
4. Are parameters typed and validated?
5. Does `try/catch` have `-ErrorAction Stop` to catch against?
6. Any `+=` array growth, `Invoke-Expression`, or plaintext secret?
7. Comment-based help with an example?
