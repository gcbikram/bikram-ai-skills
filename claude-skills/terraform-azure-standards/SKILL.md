---
name: terraform-azure-standards
description: Rules for writing and reviewing Terraform that deploys Azure, including file layout, Azure Verified Modules, typed map inputs, tfvars and locals, outputs, version policy, secrets and managed identity, remote state, multi-environment layout, and what can and cannot be validated before apply. Use this whenever the user writes, reviews, or debugs .tf or .tfvars files, plans an Azure landing zone or workload in Terraform, asks about azurerm or azapi, AVM modules, a provider upgrade, state, or a Terraform GitHub Actions workflow, even if they do not ask for a review by name.
---

# Terraform on Azure standards

This is the skill version of the Copilot rule file `terraform-azure.instructions.md`.
That file is the full rule list. This skill keeps the rules that matter most, adds the
reasoning, and says where to push hard and where to stay quiet.

Treat Terraform as production code. It creates identities, opens networks, and deletes data.

## Sources

- Merged from three `github/awesome-copilot` instruction files:
  `azure-verified-modules-terraform`, `generate-modern-terraform-code-for-azure`, and
  `terraform-azure`. The stricter rule won on every conflict.
- Azure Verified Modules specifications (`azure.github.io/Azure-Verified-Modules`).
- HashiCorp language docs (`developer.hashicorp.com/terraform/language`).
- The ECC repository (`affaan-m/ECC`, `skills/terraform-patterns`): its saved-plan approval
  gate and `prevent_destroy` guidance are added here.

## Workflow

1. Read `terraform.tf` and `.terraform.lock.hcl` first: Terraform, provider, and module versions.
2. Read `variables.tf` and one environment's `.tfvars`. The variable contract is the module's API.
3. Check identity and secrets: managed identity, Key Vault, nothing secret in code or tfvars.
4. Check that adding the next instance (subnet, app, rule) is a map entry, not a code change.
5. Say plainly what you could not validate without a plan or an apply.

## Look it up, never guess

Never write a version, a resource argument, or a function from memory.

- Provider versions: `https://registry.terraform.io/v1/providers/hashicorp/azurerm/versions`
- Module versions: `https://registry.terraform.io/v1/modules/Azure/{module}/azurerm/versions`
- Resource arguments: the azurerm provider docs on the registry.
- AVM index CSVs: the `Azure/Azure-Verified-Modules` repo, `docs/static/module-indexes/`.

If you cannot look it up in this session, say so and leave `# TODO(version)`.

## Core rules

**Layout.** One file, one job: `terraform.tf`, `providers.tf`, `variables.tf`, `locals.tf`,
`main.tf`, `outputs.tf`. Split large files by domain with matching suffixes
(`main.networking.tf`, `variables.networking.tf`).

**One root module, environments by values only.** Environment folders hold only `.tfvars` and
`backend.hcl`. All module calls live in the one root. This is the Terraform form of "no
special-case branches": a change cannot be tested in dev and skipped in prod.

**Open for extension.** Repetition comes from a typed `map(object({...}))` with `optional()`
defaults and `for_each`. New behaviour arrives as a new optional attribute whose default keeps
today's behaviour. Changing a type, a key, or a default is a breaking change.

**Values in tfvars, mappings in locals.** Names, tags, and lookups are built once in
`locals.tf`. Nothing that differs by environment is hardcoded in `.tf`.

**Outputs are the public API.** Give consumers what they need to compose (`id`, `name`,
endpoints, identity principal IDs), keyed as maps for `for_each` resources. Do not export
internals.

**Azure Verified Modules first.** Use an AVM where one exists. Start from its published example.
Write a local module in AVM style only where none exists. A module that wraps one resource and
adds nothing is a shallow module; do not write it.

**Version policy.** Major bump: report it, do not apply it. Minor or patch: suggest it, do not
apply it. A `0.x` minor counts as a major. Never run `init -upgrade` as a side effect. Never mix
a version bump with a functional change.

**Identity and secrets.** Managed identity over secrets. Key Vault with RBAC where a secret must
exist. Ephemeral values and write-only arguments where supported, so secrets stay out of state.
State is a secret store: private, RBAC, encrypted. `subscription_id` comes from
`ARM_SUBSCRIPTION_ID`.

**Safe apply.** CI runs `plan -out=tfplan`, a human reviews that plan, and `apply tfplan`
applies exactly what was reviewed. OIDC, never a stored client secret. `apply` sits behind a
GitHub environment with required reviewers. Put `lifecycle { prevent_destroy = true }` on
stateful resources whose loss is not recoverable (databases, Key Vaults, storage with data).
Use `moved`, `import`, and `removed` blocks to refactor; never hand-edit state.

## What can be validated where

Be honest about this in every answer.

| Where | Checks |
|---|---|
| Local, no credentials | `fmt -check`, `init -backend=false` + `validate`, `terraform test` with `mock_provider`, tflint (azurerm ruleset), checkov or trivy |
| Needs a subscription | `plan`, SKU and region availability, name collisions, quota |
| Only at apply | Azure Policy deny, RBAC on the deploy identity, capacity, global name uniqueness, OIDC subject match, eventual-consistency failures |

One script holds every credential-free check, and the workflow calls that same script.

## Where practitioners disagree

1. **Folder per environment.** Upstream calls it an antipattern. Here it is allowed when the
   folders hold only values. The antipattern is duplicated root logic.
2. **Workspaces and Terragrunt.** Both are valid ways to separate environments. If the repo uses
   one, follow it. Do not introduce one without asking.
3. **`azapi` versus `azurerm`.** `azurerm` by default. `azapi` for preview features or missing
   resources, with a comment and a tracking link.

## Review output

Group findings as **Blocking** (secret in code, tfvars, or output; hardcoded subscription;
silent version bump; apply not gated; destructive change on a stateful resource without a
guard) / **Should fix** (count for a collection, logic per environment, shallow wrapper module,
missing types or descriptions) / **Optional** (file splits, naming). End with the
"not validated" list.
