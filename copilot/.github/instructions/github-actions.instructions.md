---
applyTo: ".github/workflows/**,.github/actions/**,**/action.yml,**/action.yaml"
---

# GitHub Actions Guidelines

## Purpose
Rules for writing and reviewing workflow YAML and custom actions. Derived from GitHub's
"Secure use" hardening reference, GitHub Security Lab's pwn-request guidance, the OpenSSF
Scorecard checks, StepSecurity's pinning research, and *GitHub Actions in Action*
(Kaufmann, Bos, de Vries — Manning).

Treat workflow YAML as part of the trusted computing base. A workflow can publish packages,
mint cloud credentials, and modify code. Review it like production code, not config.

## Supply chain

- **Pin every third-party action to a full 40-character commit SHA**, with the version as a
  trailing comment. Tags are mutable: `tj-actions/changed-files` (CVE-2025-30066) had every
  tag from v1 to v45 repointed at one malicious commit, leaking secrets from tens of
  thousands of repos in a day. A SHA is the only immutable reference.
  ```yaml
  - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
  ```
- Automate the churn with Dependabot or Renovate rather than letting pins rot. Note that
  Dependabot raises *version* updates for SHA-pinned actions but not security alerts, so
  keep the bump PRs flowing.
- First-party `actions/*` may use major tags if the org policy allows it, but SHA-pinning
  everything is the simpler rule to enforce and audit.
- Vet a new action before merging the PR that introduces it: maintainer count, release
  history, whether it's archived, whether it needs the permissions it asks for.

## Permissions and credentials

- Set `permissions: contents: read` at workflow level and grant the minimum per job.
  Never leave the default token scope implicit in a repo that hasn't set read-only defaults.
- Use OIDC (`permissions: id-token: write` + the cloud provider's configure-credentials
  action) instead of long-lived cloud keys in secrets. A leaked OIDC token expires in minutes.
- Scope secrets to the job that needs them. Don't pass the whole `secrets` context into
  reusable workflows unless required, and prefer named inputs over `secrets: inherit`.
- Use `environment:` with required reviewers and deployment branch rules for anything that
  touches production or publishes a package.

## Untrusted input

- **Never interpolate `${{ … }}` from user-controllable context directly into `run:`.**
  PR titles, branch names, issue bodies, commit messages, and labels are attacker-controlled
  and interpolation happens before the shell sees the script — this is remote code execution
  on the runner.
  ```yaml
  # wrong
  - run: echo "${{ github.event.pull_request.title }}"
  # right
  - run: echo "$PR_TITLE"
    env:
      PR_TITLE: ${{ github.event.pull_request.title }}
  ```
  Always quote the shell variable.
- Avoid `pull_request_target` on public repos. If a workflow needs to check out fork code,
  it must not also hold secrets or write permissions. `pull_request` is the default answer.
  The Nx s1ngularity compromise chained a `pull_request_target` script injection into an npm
  publish token and thousands of leaked secrets.
- Treat everything produced by a `workflow_run` trigger — artifacts, outputs, cached files —
  as untrusted. Validate before use.
- Don't write untrusted values into `$GITHUB_ENV` or `$GITHUB_PATH`.
- Reference fork commits by `head.sha`, never `head.ref`.

## Structure and reuse

- Extract shared pipeline logic into **reusable workflows** (`on: workflow_call`) when you
  want to share whole jobs, permissions, and secrets handling; use **composite actions**
  when you want to share a sequence of steps inside a job. Don't copy-paste a fourth time.
- Move anything longer than a handful of shell lines out of YAML into a checked-in script.
  Scripts are lintable, testable, and runnable locally; inline heredocs are none of those.
- Give every job `timeout-minutes`. The default is 6 hours, which turns a hung job into a
  billing incident.
- Use `concurrency` with `cancel-in-progress: true` for PR-triggered workflows; do **not**
  cancel in progress for deployment workflows.
- Use `$GITHUB_OUTPUT` and `$GITHUB_STEP_SUMMARY`. `::set-output` and `::set-env` are removed.
- Filter with `paths`/`paths-ignore` and `if:` conditions so CI doesn't run on doc-only changes.
- Prefer `fail-fast: false` on matrices where you want the full failure picture, and keep
  matrices small — every cell is minutes.

## Performance and cost

- Cache dependencies with a lockfile-hash key (`hashFiles('**/package-lock.json')`) and a
  restore-keys fallback. Most `setup-*` actions have built-in caching — use it before hand-rolling.
- Don't cache secrets or build output that's cheaper to regenerate than to restore.
- Prefer the largest-parallelism-smallest-job shape: one lint job, one type-check job, one
  test job beats a single 40-minute monolith.
- Watch runner minutes on `macos-*` runners; they bill at a multiplier.

## Self-hosted runners

- Never attach self-hosted runners to public repositories. A fork PR can then run arbitrary
  code on your infrastructure and the runner is not ephemeral by default.
- If self-hosting, use ephemeral/just-in-time runners and runner groups scoped to specific repos.

## GitHub Enterprise

- Never hardcode `github.com` or `api.github.com`. Use `${{ github.server_url }}` and
  `${{ github.api_url }}` in workflows, and `GH_HOST` for the `gh` CLI. GitHub Enterprise
  Server and GHE.com (data residency) use other hostnames.
- Check the enterprise or organization "allowed actions" policy before you add an action. Do
  not propose an action the policy blocks; propose an allowed one or a local composite action.
- On GitHub Enterprise Server, actions from github.com work only through GitHub Connect or a
  copy synced with `actions-sync`. Say which one the instance uses before you add an action.
- The OIDC issuer can differ from `https://token.actions.githubusercontent.com` (Enterprise
  Server, or an enterprise with a custom issuer). The Azure federated credential must match the
  real issuer and subject. Look them up; do not assume.
- Prefer organization or enterprise rulesets with required workflows over copying the same
  checks into every repository.

## Tooling to require in CI

- `actionlint` for YAML/expression correctness and shellcheck of `run:` blocks.
- `zizmor` or StepSecurity for workflow security findings (injection, unpinned actions,
  dangerous triggers).
- OpenSSF Scorecard for the repo-level view (Pinned-Dependencies, Dangerous-Workflow,
  Token-Permissions).

## Review checklist

1. Is every third-party `uses:` SHA-pinned?
2. Is `permissions:` explicit and minimal?
3. Does any `run:` interpolate `github.event.*` directly?
4. Does `pull_request_target` or `workflow_run` appear, and if so does it check out fork code?
5. Are cloud creds OIDC rather than static secrets?
6. Does every job have `timeout-minutes`?
7. Could this shell block be a script file instead?
