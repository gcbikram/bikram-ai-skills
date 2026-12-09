---
name: github-actions-standards
description: Security-first rules for writing and reviewing GitHub Actions workflows — SHA pinning, least-privilege GITHUB_TOKEN, script-injection prevention, pull_request_target hazards, OIDC, reusable workflows, caching and cost. Use this whenever the user writes, edits, debugs, or reviews anything under .github/workflows, builds a custom action, sets up CI/CD on GitHub, or asks about runners, secrets, or workflow permissions — even if they only asked "why is my workflow failing".
---

# GitHub Actions Standards

Workflow YAML is not configuration. It can publish packages, mint cloud credentials, modify
code, and deploy production. Review it as part of the trusted computing base.

## Who this is drawn from

- **GitHub's "Secure use" hardening reference** and **GitHub Security Lab's** pwn-request
  guidance — the primary sources for the injection and `pull_request_target` rules.
- **Michael Kaufmann, Rob Bos, Marcel de Vries** — *GitHub Actions in Action* (Manning).
  Rob Bos in particular is the most prolific community voice on Actions security and the
  marketplace supply chain.
- **OpenSSF Scorecard** checks (Pinned-Dependencies, Dangerous-Workflow, Token-Permissions).
- **StepSecurity**, **Wiz**, and **Datadog's** CI/CD security research for incident data.

## Why the security rules are non-negotiable

Real, recent, and cascading:
- `tj-actions/changed-files` (CVE-2025-30066): every tag from v1 to v45 was repointed at one
  malicious commit; secrets leaked from tens of thousands of repos within a day. The upstream
  entry point was a stolen PAT obtained months earlier via a `pull_request_target` exploit in
  a different project.
- The Nx s1ngularity attack chained a `pull_request_target` script injection into an npm
  publish token and thousands of leaked secrets across hundreds of orgs.
- Datadog's research found most organizations pin nothing to SHA, and a large minority have
  at least one workflow vulnerable to script injection or a dangerous trigger.

## Workflow for reviewing a workflow

1. **Triggers first.** `pull_request_target`, `workflow_run`, `issue_comment` — anything
   that runs privileged against untrusted input. If present, does it check out fork code?
2. **Permissions.** Is `permissions:` declared and minimal?
3. **Interpolation.** Grep `run:` blocks for `${{ github.event`.
4. **Pins.** Any `uses:` on a tag or branch?
5. **Credentials.** Static cloud keys where OIDC would work?
6. Then reliability (timeouts, concurrency) and cost (caching, matrix size).

## Rules

**Pin everything third-party to a full commit SHA**, version in a trailing comment:
```yaml
- uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
```
Tags are mutable; a SHA is the only immutable reference an action can have. Keep pins fresh
with Dependabot or Renovate — note that Dependabot raises version updates for SHA-pinned
actions but not security alerts, so the automation must actually run.

**Least privilege.** `permissions: contents: read` at workflow level, elevate per job only
as needed. Use `environment:` with required reviewers for production and package publishing.

**Never interpolate untrusted context into a shell.** Interpolation happens before the shell
sees the script, so this is RCE on the runner:
```yaml
# wrong
- run: echo "${{ github.event.pull_request.title }}"
# right
- run: echo "$PR_TITLE"
  env: { PR_TITLE: "${{ github.event.pull_request.title }}" }
```
Quote the shell variable. PR titles, branch names, issue bodies, labels, and commit messages
are all attacker-controlled. Don't write untrusted values into `$GITHUB_ENV` or `$GITHUB_PATH`.

**`pull_request_target`**: avoid on public repos. Untrusted code and privileged credentials
must not share an execution context. If a fork PR needs building, use `pull_request`, which
has no secrets and a read-only token. Where `workflow_run` is unavoidable, treat its
artifacts and outputs as untrusted input. Reference fork commits by `head.sha`, not `head.ref`.

**OIDC over static secrets.** `permissions: id-token: write` plus the provider's
configure-credentials action. A stolen OIDC token expires in minutes; a stolen access key
does not.

**Self-hosted runners never on public repositories.** Use ephemeral/JIT runners and scoped
runner groups.

**Structure.** Reusable workflows (`on: workflow_call`) to share whole jobs; composite
actions to share steps inside a job. Move anything beyond a few lines of shell into a
checked-in script — scripts are lintable, testable, and runnable locally. `timeout-minutes`
on every job. `concurrency` with `cancel-in-progress` for PR workflows, but *not* for
deploys. `$GITHUB_OUTPUT` and `$GITHUB_STEP_SUMMARY`; `::set-output` and `::set-env` are gone.

**Cost and speed.** Cache on a lockfile hash key with restore-keys fallback; prefer the
built-in caching in `setup-*` actions. Split one long job into parallel lint/typecheck/test
jobs. Keep matrices small — every cell bills. macOS runners bill at a multiplier.

**GitHub Enterprise.** The user works on GitHub Enterprise as well as github.com. Never
hardcode `github.com` or `api.github.com`: use `github.server_url`, `github.api_url`, and
`GH_HOST`, because Enterprise Server and GHE.com use other hosts. Check the "allowed actions"
policy before you suggest an action. On Enterprise Server, github.com actions arrive only
through GitHub Connect or `actions-sync`. The OIDC issuer may not be
`token.actions.githubusercontent.com`, and the Azure federated credential must match the real
issuer and subject. Shared checks belong in organization or enterprise rulesets, not copied
into every repository.

**Lint the workflows**: `actionlint` (syntax, expressions, shellcheck on `run:`), `zizmor`
or StepSecurity (security findings), OpenSSF Scorecard (repo posture).

## Review output

Lead with anything in the security list — those are blocking regardless of how small the PR
is. Then reliability, then cost. For each finding give the corrected YAML.
