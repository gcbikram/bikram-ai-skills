---
description: "Terraform on Azure: solution structure, Azure Verified Modules, version policy, multi-environment layout, and what can be validated locally."
applyTo: "**/*.tf,**/*.tfvars,**/*.tf.json,**/*.tfvars.json,**/*.tflint.hcl,**/*.tfstate,**/.terraform.lock.hcl"
---

# Terraform on Azure Guidelines

## Purpose

Rules for writing and reviewing Terraform that deploys Azure. This file merges three upstream
`awesome-copilot` instruction files into one:

- `azure-verified-modules-terraform.instructions.md` (AVM discovery, naming, versions, module repo checks)
- `generate-modern-terraform-code-for-azure.instructions.md` (file layout, modules, variables, state)
- `terraform-azure.instructions.md` (anti-patterns, secrets, Azure specifics, folder structure)

Where those three disagreed, the stricter rule won. Cross-links between them are now section
links inside this file. The upstream general file
[terraform.instructions.md](https://github.com/github/awesome-copilot/blob/main/instructions/terraform.instructions.md)
is not merged here: it is cloud-neutral and AWS-flavoured. This file is the Azure answer.

Treat Terraform as production code. It mints identities, opens networks, and deletes data.

## When you are unsure, look it up

Never guess a version number, a resource argument, or a function name.

| Question | Source of truth |
|---|---|
| Language syntax, functions, blocks | https://developer.hashicorp.com/terraform/language |
| Latest provider version | `https://registry.terraform.io/v1/providers/hashicorp/azurerm` |
| All provider versions | `https://registry.terraform.io/v1/providers/hashicorp/azurerm/versions` |
| Latest module version | `https://registry.terraform.io/v1/modules/Azure/{module}/azurerm/versions` |
| Module inputs, outputs, examples | `https://registry.terraform.io/modules/Azure/{module}/azurerm/latest` |
| Resource arguments | https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs |
| Azure naming rules | https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-best-practices/resource-naming |

If a lookup is not possible in the current session, say so and leave a `# TODO(version)` marker
rather than writing a version from memory.

## Design principles

### Separation of concerns

One file has one job. A reader looking for the network should not have to read the storage code.

- `terraform.tf` — `terraform {}` block, `required_version`, `required_providers`, backend.
- `providers.tf` — `provider` blocks and their aliases. Merge into `terraform.tf` only in a tiny root.
- `variables.tf` — inputs. Declarations only, never values.
- `locals.tf` — computed values, maps, name construction. No resources.
- `main.tf` — resources and module calls.
- `outputs.tf` — outputs.
- `data.tf` — data sources, when there are more than a handful.

When a file grows past roughly 200 lines, split it by domain and keep the suffix consistent
across the set: `main.networking.tf` pairs with `variables.networking.tf` and
`outputs.networking.tf`. Never split by arbitrary line count.

Use `snake_case` for variables, locals, outputs, modules, and resource labels.

### Open for extension, closed for modification

Adding the next instance of a thing must not require editing a resource block. Drive
repetition from a typed map input, so a new subnet, a new rule, or a new environment is a new
map entry in a `.tfvars` file.

```hcl
# variables.tf — the contract, opened once
variable "subnets" {
  type = map(object({
    address_prefixes  = list(string)
    service_endpoints = optional(list(string), [])
    nsg_key           = optional(string)
  }))
  description = "Subnets to create in the spoke VNet, keyed by a stable short name."
  default     = {}
  nullable    = false
}

# main.networking.tf — closed to modification
resource "azurerm_subnet" "this" {
  for_each = var.subnets

  name                 = "snet-${each.key}-${local.suffix}"
  resource_group_name  = azurerm_resource_group.this.name
  virtual_network_name = azurerm_virtual_network.this.name
  address_prefixes     = each.value.address_prefixes
  service_endpoints    = each.value.service_endpoints
}
```

Rules that follow from this:

- New optional behaviour arrives as a new `optional()` attribute or a new variable **with a
  default that preserves current behaviour**. That is an extension.
- Changing a variable's type, removing an attribute, renaming a map key, or changing a default
  is a breaking change to every consumer. Call it out and version it.
- Never fork a shared module to satisfy one caller. Add an input to the module instead.
- Never add `if environment == "prod"` branches inside a module. Push the difference out to an
  input and set it in that environment's `.tfvars`.
- Keep the module hierarchy shallow. A module wrapping a single resource with no added logic
  earns nothing.

## Folder structure

Keep one root module. Environments differ only by values, never by logic. Each environment gets
its own directory holding only the files that environment needs.

```text
my-azure-app/
├── infra/                            # the only root module (AZD compatible)
│   ├── terraform.tf                  # required_version, required_providers, backend
│   ├── providers.tf                  # provider blocks
│   ├── locals.tf                     # maps, naming, tag composition
│   ├── main.tf                       # module calls and resources
│   ├── main.networking.tf
│   ├── variables.tf
│   ├── variables.networking.tf
│   ├── outputs.tf
│   └── environments/
│       ├── dev/
│       │   ├── dev.tfvars            # values only
│       │   └── backend.hcl           # backend key/container for this env
│       ├── test/
│       │   ├── test.tfvars
│       │   └── backend.hcl
│       └── prod/
│           ├── prod.tfvars
│           └── backend.hcl
├── modules/                          # local modules, only if not covered by an AVM
├── tests/                            # *.tftest.hcl
├── .github/workflows/
└── README.md
```

```bash
terraform -chdir=infra init -backend-config=environments/prod/backend.hcl
```

```bash
terraform -chdir=infra plan -var-file=environments/prod/prod.tfvars
```

- An environment directory contains `.tfvars` and backend config. Nothing else. No `.tf` files,
  no resources, no module calls.
- Every module call and every resource lives centrally in the root module, so all environments
  execute the same code path and a change cannot be tested in dev but skipped in prod.
- The rejected patterns are branch-per-environment, repository-per-environment, and
  copy-of-the-root-module-per-environment. Those all let the logic drift.
- Terragrunt, workspaces, or a stacks feature change this layout. If one is in use, follow it and
  say so in the README.
- Never change an existing folder structure without the user agreeing first.

## Variables, tfvars, and locals

**Values live in `.tfvars`. Declarations live in `variables.tf`. Mappings live in `locals.tf`.**

Variables:

- Every variable has an explicit `type` and a `description`. No exceptions.
- Give a sensible default for anything genuinely optional, and no default for anything the
  caller must decide (subscription, environment name, address space).
- Set `nullable = false` on collection variables so `for_each` never sees `null`.
- Use `validation` blocks for values with a known shape: allowed environment names, CIDR
  formats, SKU lists, length limits imposed by Azure.
- Mark secrets `sensitive = true`. Do not write `sensitive = false` explicitly.
- Prefer object types with `optional(type, default)` over long flat lists of loosely related
  scalars.

tfvars:

- All environment-specific values go in the environment's `.tfvars`.
- Never hardcode a value in `.tf` that differs between environments, and never inline a value
  that a reviewer would want to see in one place: SKUs, sizes, counts, retention days, CIDRs,
  subscription and tenant IDs, region.
- Never put a secret in `.tfvars`. See [Secrets](#secrets-and-identity).
- Commit `.tfvars`. Do not commit `*.auto.tfvars` holding personal overrides; add those to
  `.gitignore`.

Locals:

- All mapping, lookup, and name construction belongs in `locals.tf`, not scattered inline.
- Keep the map data itself in a variable when an environment may need to change it; keep the
  transformation in locals.
- Type locals precisely and keep each one to one idea.

```hcl
locals {
  suffix = "${var.workload}-${var.environment}-${local.location_short}"

  location_short = lookup(var.location_abbreviations, var.location, substr(var.location, 0, 3))

  common_tags = merge(
    {
      workload    = var.workload
      environment = var.environment
      owner       = var.owner
      managed_by  = "terraform"
    },
    var.additional_tags,
  )

  # Fan the flat subnet input out to the NSG associations that need it.
  subnet_nsg_associations = {
    for key, subnet in var.subnets : key => subnet.nsg_key
    if subnet.nsg_key != null
  }
}
```

## Outputs

An output is the module's public API. Under-exposing forces the consumer to reach into state or
re-query Azure; over-exposing turns internals into a contract you must keep.

Give consumers enough to compose without guessing:

- Identifiers they must reference: `id`, `name`, `resource_group_name`, `location`.
- Connection details they cannot derive: FQDNs, endpoint URIs, principal IDs of managed
  identities, private endpoint IPs.
- For `for_each` resources, output the whole map keyed the same way as the input, not a list.
  A list reorders; a map is stable.
- Every output has a `description`.
- `sensitive = true` for anything secret, and prefer outputting a Key Vault secret **reference**
  over the secret value.

Do not output raw provider objects wholesale, computed values the consumer already passed in, or
anything no caller reads.

```hcl
output "subnet_ids" {
  description = "Map of subnet key to subnet resource ID, keyed as in var.subnets."
  value       = { for key, subnet in azurerm_subnet.this : key => subnet.id }
}

output "app_identity_principal_id" {
  description = "Principal ID of the app's user-assigned managed identity, for RBAC grants."
  value       = azurerm_user_assigned_identity.app.principal_id
}
```

## Modules and Azure Verified Modules

Any significant resource should use an Azure Verified Module (AVM) if one exists. AVMs track the
Well-Architected Framework, are maintained by Microsoft, and cut the code you own.

Discovery:

- Terraform Registry: search `avm` plus the service name, filter by the **Partner** tag.
- Official indexes (latest on `main`; pin to a release tag if you need a point-in-time list):
  - `https://raw.githubusercontent.com/Azure/Azure-Verified-Modules/refs/heads/main/docs/static/module-indexes/TerraformResourceModules.csv`
  - `https://raw.githubusercontent.com/Azure/Azure-Verified-Modules/refs/heads/main/docs/static/module-indexes/TerraformPatternModules.csv`
  - `https://raw.githubusercontent.com/Azure/Azure-Verified-Modules/refs/heads/main/docs/static/module-indexes/TerraformUtilityModules.csv`
- Documentation: https://azure.github.io/Azure-Verified-Modules/

Naming:

| Type | Source pattern | Example |
|---|---|---|
| Resource | `Azure/avm-res-{service}-{resource}/azurerm` | `Azure/avm-res-storage-storageaccount/azurerm` |
| Pattern | `Azure/avm-ptn-{pattern}/azurerm` | `Azure/avm-ptn-aks-enterprise/azurerm` |
| Utility | `Azure/avm-utl-{utility}/azurerm` | `Azure/avm-utl-regions/azurerm` |

Using one:

1. Start from the module's published example, not from memory.
2. Replace `source = "../../"` with the registry source.
3. Look up the current version and pin it. See [Versions](#versions-and-upgrades).
4. Set `enable_telemetry = true` unless the user has opted out.
5. Read every input and output before wiring it up.

```hcl
module "storage_account" {
  source  = "Azure/avm-res-storage-storageaccount/azurerm"
  version = "0.6.4" # look up the current version; do not copy this one

  enable_telemetry    = true
  name                = "st${local.suffix_compact}"
  resource_group_name = module.resource_group.name
  location            = var.location
  tags                = local.common_tags
}
```

If no AVM exists, write a local module **in the style of** AVM so it can be contributed upstream
later. Skip AVM only when the user names a private internal registry or explicitly declines it.

## Versions and upgrades

### New code

- Target the latest stable Terraform and the latest stable provider and module versions.
- Look every one of them up. Do not write a version from memory.
- Pin `required_version` and every provider with a pessimistic constraint.
- Pin module versions. Exact (`version = "0.6.4"`) for production, `~> x.y` when you want patches.
- Commit `.terraform.lock.hcl`. Run `terraform providers lock` for every platform your CI and
  your developers use.

```hcl
terraform {
  required_version = "~> 1.15"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 5.1"
    }
  }
}
```

Current stable releases at the time of writing (2026-08-15), to be re-checked, never assumed:
Terraform `1.15.8`, `hashicorp/azurerm` `5.1.0`, `Azure/azapi` `2.12.0`.

### Existing code: never upgrade silently

This applies to providers, modules, and `required_version`, when adding a dependency, consuming
a new module, or refactoring.

- **Major version bump: do not change it.** Report it. Give the current version, the latest
  version, the link to the upgrade guide or changelog, and the breaking changes that touch this
  code. Then stop and wait for the user.
- **Minor or patch bump: suggest it, do not apply it.** Say what it fixes or adds. Change it only
  when the user tells you to.
- **A `0.x` module (most AVMs) has no stable API.** Treat a `0.x` minor bump as a major bump.
- Applies to `.terraform.lock.hcl` too. Do not run `terraform init -upgrade` as a side effect of
  another task.
- The only exception is a direct instruction from the user, or a security advisory the user has
  asked you to act on. Say which one you are acting under.
- Never mix a version bump with a functional change in the same commit.

## Providers

- Use `azurerm` for almost everything. It is stable and covers most services.
- Use `azapi` only for a preview feature or a resource `azurerm` does not have yet. Comment the
  block saying why, and link the tracking issue. Both providers can coexist.
- Do not add another provider (`random`, `tls`, `time`, `null`) or an external module without
  asking. Where one is genuinely needed, comment why.
- Never hardcode `subscription_id` in the provider block. Source it from the
  `ARM_SUBSCRIPTION_ID` environment variable.
- Never put credentials in the provider block.

```hcl
provider "azurerm" {
  features {}
  # subscription_id comes from ARM_SUBSCRIPTION_ID.
}
```

## Secrets and identity

- The best secret is one that does not exist. Use Managed Identity, preferably user-assigned, in
  place of service principals, passwords, and keys.
- Use ephemeral values and write-only arguments (Terraform 1.11+) so secrets never reach state.
  Check module docs for support.
- Where a secret must exist, put it in Key Vault with RBAC, not access policies.
- Never write a secret to a `.tf`, a `.tfvars`, a local file, a log, or git.
- State contains every attribute in plaintext. Treat the state container as a secret store:
  private endpoint, RBAC, encryption, no public access.
- Isolate sensitive attributes from other attributes and do not output them unless a consumer
  genuinely needs them.

## Azure specifics

Naming and tagging:

- Follow the Cloud Adoption Framework naming convention. Build names in `locals.tf` from a
  workload, environment, and region abbreviation so they are consistent and predictable.
- Watch Azure's per-resource limits: storage accounts and Key Vaults are globally unique, lower
  case, and length limited. Validate in the variable, not at apply time.
- Apply `local.common_tags` to everything. Allow an environment to add tags through a variable.

Resource groups:

- Use an existing resource group when the user names one. Create a new one only when needed, and
  confirm first.

Networking:

- Check for an existing VNet or subnet ID before creating network resources. Many solutions land
  in an existing hub-and-spoke landing zone.
- Use NSGs and ASGs. Deny by default.
- Use private endpoints for PaaS. Where a public endpoint is required, restrict it with the
  resource firewall and comment the exception.

Security:

- Least privilege on every role assignment. Scope to the resource, not the subscription.
- Enable diagnostic settings and send them somewhere retained.
- Do not disable a security feature for convenience.

Cost:

- Size for the environment. Non-production should be cheaper, not structurally different.
- Confirm budget before creating expensive resources. Ask for cost constraints if none are given.

## State

- Remote backend in Azure Storage, with state locking and encryption at rest and in transit.
- One state file per environment, separated by container or key. Never share state across
  environments.
- Never commit state. `.gitignore` must cover `*.tfstate`, `*.tfstate.*`, `.terraform/`, and
  `*.auto.tfvars`.
- Read `*.tfstate` and `.terraform/**` only. Every change goes through the Terraform CLI or HCL.
- Use `moved`, `import`, and `removed` blocks to refactor addresses. Do not hand-edit state.

## Local testing versus workflow-only projects

Assume the project is deployed only by a workflow such as GitHub Actions. Decide deliberately
what a developer can check on their machine, and be honest about what they cannot.

### Runs locally with no Azure credentials

```bash
terraform fmt -check -recursive
```

```bash
terraform -chdir=infra init -backend=false && terraform -chdir=infra validate
```

- `terraform fmt -check -recursive` — formatting.
- `terraform init -backend=false` then `terraform validate` — syntax, types, references, missing
  required arguments. This is the main local gate.
- `terraform test` with `mock_provider` (Terraform 1.7+) — assertions about the plan without
  contacting Azure. Put these in `tests/*.tftest.hcl`.
- `tflint` with the azurerm ruleset — deprecated arguments, invalid instance types, naming.
- `checkov`, `trivy config`, or `tfsec` — security posture of the configuration.
- `terraform-docs` — documentation drift.
- Variable `validation` blocks fire during plan, so mocked tests catch bad tfvars values.

### Needs credentials and a real subscription

- `terraform plan`. It reads remote state and calls Azure for every data source, so it needs
  backend access, `ARM_SUBSCRIPTION_ID`, and a signed-in identity. Ask before running it.
- Anything the provider validates server-side: SKU availability in a region, name collisions,
  quota, private DNS zone resolution.

### Cannot be validated before apply, anywhere

Say so rather than implying the checks are complete.

- Azure Policy deny rules and the deploy identity's RBAC. Both fail at apply time.
- Regional capacity and quota.
- Global name uniqueness against resources you cannot see.
- Apply-time ordering, eventual consistency, and long provisioning failures.
- Drift caused by portal changes since the last apply.
- The workflow's OIDC federated credential, which only matches from the workflow's own subject
  claim. It cannot be exercised locally.

### Keep local and CI identical

- Put every credential-free check in one script (`scripts/validate.sh` or a `Makefile` target)
  and have the workflow call **that same script**. Two copies of the check list will drift.
- Document in the README exactly how to run a plan against a sandbox subscription, including the
  environment variables required.
- Use OIDC in the workflow, never a stored client secret.
- Gate `apply` behind a GitHub environment with required reviewers.
- Save the plan (`terraform plan -out=tfplan`), have a human review that plan, and apply that
  exact file (`terraform apply tfplan`). Never re-plan inside the apply step.
- Put `lifecycle { prevent_destroy = true }` on stateful resources whose loss cannot be
  recovered: databases, Key Vaults, and storage accounts that hold data.
- Never run `apply` against production from a workstation.
- Ensure idempotency: a second `apply` must report no changes.

## Anti-patterns

Configuration:

- Hardcoding a value that should be a variable.
- `terraform import` as a routine workflow.
- `local-exec` or `remote-exec` provisioners, unless there is no alternative and it is commented.
- Conditional logic dense enough that a reviewer cannot predict the plan.
- `depends_on` where the resource is already referenced implicitly. Remove it. Never
  `depends_on` a module output.
- `count` for a collection. Use `count` for 0-or-1 and `for_each` for many, keyed by a stable
  string so an insert does not re-create unrelated resources.
- Data sources inside reusable modules. Acceptable in a root module; pass explicit inputs to
  modules instead.
- Unused resource blocks, variables, and outputs. Inventory them and offer to remove them.

Security:

- Secrets in `.tf`, `.tfvars`, or state.
- Wildcard role assignments or `0.0.0.0/0` network rules.
- Disabling a security control to make an apply pass.
- Default passwords or keys.

Operational:

- Applying to production without testing the same code in a lower environment.
- Running Terraform for production from a local machine.
- Manual portal changes to Terraform-managed resources.
- Ignoring state corruption or an inconsistency instead of fixing it.
- Silently upgrading a provider or module version. See [Versions](#versions-and-upgrades).

## Contributing to an AVM module repository

This section applies **only when the repository being edited is an AVM module itself**, not when
a solution consumes one. In an AVM module repo, these checks are mandatory before opening or
updating a pull request, and PR validation fails without them:

```bash
./avm pre-commit
```

```bash
./avm tflint
```

```bash
./avm pr-check
```

Process detail: https://azure.github.io/Azure-Verified-Modules/contributing/terraform/testing/

Follow the AVM specifications for file naming and structure (TFNFR1 to TFNFR4), variable typing
and descriptions (TFNFR17, TFNFR18, TFNFR20), sensitive value handling (TFNFR19, TFNFR22,
TFNFR23), dynamic blocks and defaults (TFNFR12, TFNFR13), iteration (TFNFR7), locals
(TFNFR31, TFNFR33), and version pinning (TFFR3).

## Documentation

- Update `README.md` whenever variables, outputs, or usage change.
- Generate the reference table with `terraform-docs` so it cannot go stale.
- Update the architecture diagram after each significant infrastructure change.
- Comments explain why, not what. A comment restating the resource type earns nothing.

## Review checklist

1. Does each file hold one concern, and are values in `.tfvars` rather than `.tf`?
2. Can the next instance be added by editing a map in `.tfvars`, with no change to a resource
   block?
3. Is every mapping and constructed name in `locals.tf`?
4. Does every variable have a `type`, a `description`, and a sensible default or no default?
5. Do the outputs give a consumer everything it needs, keyed stably, with descriptions?
6. Was an AVM checked for before hand-writing a resource?
7. Were all versions looked up, pinned, and the lock file committed?
8. Is any version bump reported and left unapplied rather than made silently?
9. Do all environments share one root module, with environment directories holding only tfvars
   and backend config?
10. Are secrets absent from code, tfvars, and outputs, with Managed Identity used where possible?
11. Is `subscription_id` sourced from `ARM_SUBSCRIPTION_ID` rather than hardcoded?
12. Does one script hold every credential-free check, and does the workflow call it?
13. Has the answer stated plainly what could not be validated without an apply?
