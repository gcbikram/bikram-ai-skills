---
name: verify-before-done
description: Check a change against its plan's acceptance checks and run the real build, type, lint, test, and security checks for the stacks in a change (TypeScript and Next.js, Node, Python, .NET, Rust, PowerShell, Terraform, GitHub Actions) and report each one as pass, fail, not available, or blocked before saying work is done. Use this whenever you finish a feature, fix, or refactor, before a commit or pull request, when the user asks "does it work", "is it ready", "check this", or "verify", and before claiming any fix works.
---

# Verify before done

Never say a change works without proof. Run the checks, show the command and the result, and
say plainly what you could not check.

Passing tools prove the code is healthy. They do not prove it does what was asked. That is what
the plan's acceptance checks are for (see `plan-before-build`), so a non-trivial change needs
both.

Adapted from ECC's `verification-loop` skill (`affaan-m/ECC`), extended to this library's
stacks and the "How to reply" rules in the repository instructions.

## Steps

0. **Find the plan.** Look in the conversation, the pull request description, and
   `docs/plans/`. A change that needs a plan (more than one module, a public interface, data,
   state, identity, or networking, see `plan-before-build`) and has none is **not ready**:
   report "no plan with acceptance checks" and offer to write one. A trivial change needs no
   plan; say why in one line.
1. **Find the stacks in the diff.** Use `git diff --name-only` (or the files you changed).
   Run checks only for those stacks.
2. **Prefer the project's own commands.** Look for `package.json` scripts, a `Makefile`,
   `scripts/validate.*`, `justfile`, or the CI workflow. The CI command is the truth. Use the
   table below only where the project defines nothing.
3. **Run in order and stop at the first hard failure:** build, types, lint, tests, security.
   Fix the root cause. Do not silence a check to make it pass.
4. **Review the diff.** Look for debug output, commented-out code, unrelated changes, secrets,
   and missing tests for new behaviour.
5. **Check each acceptance check.** Mark it met, not met, or not checkable here, with the
   evidence (test name, command output, manual step). A check with no evidence is not met.
6. **Report.** Use the format below.

## Default commands by stack

| Stack | Build and types | Lint and format | Tests |
|---|---|---|---|
| TypeScript, Node | `npx tsc --noEmit` | `npx eslint .`, `npx prettier --check .` | the `test` script |
| Next.js | `next build` (also type checks) | `npx eslint .` | the `test` script; Playwright if present |
| Python | `mypy --strict` or `pyright` | `ruff check`, `ruff format --check` | `pytest` |
| .NET | `dotnet build -warnaserror` | `dotnet format --verify-no-changes` | `dotnet test` |
| Rust | `cargo check --all-targets` | `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` | `cargo test` |
| PowerShell | parse check | `Invoke-ScriptAnalyzer -Recurse -Severity Warning,Error` | `Invoke-Pester` |
| Terraform | `terraform init -backend=false`, `terraform validate` | `terraform fmt -check -recursive`, `tflint` | `terraform test` (mocked) |
| GitHub Actions | | `actionlint`, `zizmor` if installed | |

Security checks where a tool exists: `npm audit --omit=dev`, `pip-audit`,
`dotnet list package --vulnerable`, `cargo deny check` or `cargo audit`, `checkov` or `trivy
config` for Terraform. Also search the diff for secrets (keys, connection strings, tokens).

If a tool is not installed, mark the check **not available**. Do not install global tools
without asking.

## What local checks cannot prove

Say this every time it applies:

- Terraform: anything that needs `plan` or `apply` (policy, RBAC, quota, names). See
  `terraform-azure-standards`.
- Workflows: OIDC trust, environment protection, and runner behaviour only show on a real run.
- Deployed behaviour: local tests passing does not prove the staging or production result.
  Report target checks separately, and never touch production without the user's approval.

## Report format

```text
Plan: docs/plans/2026-12-08-order-lookup.md
Acceptance checks
- met: GET /orders/{id} returns 404 for an unknown id (test `GetOrder_Unknown_Returns404`)
- met: no breaking change to the public client (`dotnet build` of the sample consumer)
- not checkable here: latency under 200 ms in staging (needs a staging run)

Checks
- Build: pass (`dotnet build -warnaserror`)
- Lint: fail (`ruff check`: 2 errors in src/api.py), fixed, re-run pass
- Tests: pass (`pytest`: 48 passed)
- Security: not available (`pip-audit` not installed)
- Diff review: pass (no debug output, no secrets)

Not validated locally
- Azure Policy and RBAC for the deploy identity (apply only)

Result: ready for review | not ready (reason: failed check, unmet acceptance check, or no plan)
```

Stop when the checks pass. Do not add polish or extra tests after that unless asked.
