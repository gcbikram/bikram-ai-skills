---
agent: agent
description: Check the change against its plan and run the real checks, then report each one as pass, fail, not available, or blocked.
---

# Verify the change

0. Find the plan in the chat, the pull request description, or `docs/plans/`. If the change
   touches more than one module, a public interface, data, state, identity, or networking and
   has no plan with acceptance checks, report "not ready: no plan" and offer `/plan`.
1. List the changed files with `git diff --name-only` and the staged files with
   `git diff --cached --name-only`. Find the stacks they belong to.
2. Use the project's own commands first: `package.json` scripts, `Makefile`,
   `scripts/validate.*`, or the CI workflow. Use these defaults only where the project has none:
   - TypeScript and Next.js: `npx tsc --noEmit`, `npx eslint .`, the `test` script, `next build`
   - Python: `ruff check`, `ruff format --check`, `mypy --strict`, `pytest`
   - .NET: `dotnet build -warnaserror`, `dotnet format --verify-no-changes`, `dotnet test`
   - Rust: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
   - PowerShell: `Invoke-ScriptAnalyzer -Recurse`, `Invoke-Pester`
   - Terraform: `terraform fmt -check -recursive`, `terraform init -backend=false`,
     `terraform validate`, `tflint`, `terraform test`
   - GitHub Actions: `actionlint`
3. Run build, then types, then lint, then tests, then security checks. Stop at the first hard
   failure and fix the root cause. Never disable a check to make it pass.
4. Review the diff for debug output, secrets, commented-out code, and unrelated changes.
5. Mark each acceptance check met, not met, or not checkable here, with its evidence.
6. Report every check with the command and the result. Mark a missing tool as not available.
   List what cannot be validated locally (Terraform plan and apply, OIDC, deployed behaviour).
