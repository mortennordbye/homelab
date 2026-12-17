# Terraform

Terraform manages what is around the cluster: Proxmox, the Talos VMs, PBS, the Tailscale
router, UniFi, Cloudflare and the NFS rules on the NAS. Each stack is its own root with its own state, run by hand
from a laptop. Argo CD takes over after the Talos stack has installed it.

## Stacks

[![The Proxmox, UniFi, Cloudflare and Synology roots each keep their state under their own prefix in the sttfstatemvnhomelab storage account, which the azure/state root creates](../../assets/diagrams/cluster-terraform.svg)](../../assets/diagrams/cluster-terraform.svg)

| Root | Manages | State key |
|---|---|---|
| [`azure/state`](../../../terraform/azure/state/README.md) | the storage account that holds every other stack's state | `critical/do-not-delete-state-backend.tfstate` |
| [`proxmox/hyper-cluster/datacenter`](../../../terraform/proxmox/hyper-cluster/datacenter/README.md) | Proxmox VE Datacenter and node level ([`proxmox.md`](proxmox.md)) | `proxmox/hyper-cluster/datacenter.tfstate` |
| [`proxmox/hyper-cluster/k8s/talos`](../../../terraform/proxmox/hyper-cluster/k8s/talos/README.md) | the six Talos VMs, machine config, Cilium and the first Argo CD install ([`talos.md`](talos.md)) | `proxmox/hyper-cluster/talos-genesis.tfstate` |
| [`proxmox/hyper-cluster/tailscale`](../../../terraform/proxmox/hyper-cluster/tailscale/README.md) | the subnet router VM and the tailnet policy ([`remote-access.md`](../network/remote-access.md)) | `proxmox/hyper-cluster/tailscale.tfstate` |
| [`proxmox/pbs`](../../../terraform/proxmox/pbs/README.md) | Proxmox Backup Server ([`pbs.md`](../backups/pbs.md)) | `proxmox/pbs.tfstate` |
| [`unifi/network`](../../../terraform/unifi/network/README.md) | the UniFi site ([`unifi.md`](../network/unifi.md)) | `unifi/network.tfstate` |
| [`unifi/dns`](../../../terraform/unifi/dns/README.md) | `local.bigd.no` records ([`dns.md`](../network/dns.md)) | `unifi/dns.tfstate` |
| [`cloudflare/nordbye-it`](../../../terraform/cloudflare/nordbye-it/README.md), [`bigd-no`](../../../terraform/cloudflare/bigd-no/README.md), [`logeverylift-com`](../../../terraform/cloudflare/logeverylift-com/README.md) | the three public zones ([`cloudflare.md`](../network/cloudflare.md)) | `cloudflare/<stack>.tfstate` |
| [`cloudflare/watchdog`](../../../terraform/cloudflare/watchdog/README.md) | the watchdog Worker | `cloudflare/watchdog.tfstate` |
| [`synology/nas`](../../../terraform/synology/nas/README.md) | the NFS rules on the NAS ([`nas.md`](../storage/nas.md)) | `synology/nas.tfstate` |

The Proxmox and PBS stacks log in with Proxmox tokens that are created by hand.
[`BOOTSTRAP.md`](../../../terraform/proxmox/BOOTSTRAP.md) has the steps and the order to
apply `pbs` and `datacenter` in.

## State backend

State lives in Azure: resource group `rg-tfstate-homelab`, storage account
`sttfstatemvnhomelab`, container `tfstate`, with blob versioning on
([`main.tf`](../../../terraform/azure/state/main.tf)). Every other root names these in a
`backend "azurerm"` block with its own `key`. `azure/state` stores its own state in the
same container. It uses an empty `backend "azurerm" {}` that a gitignored `backend.conf`
fills ([`version.tf`](../../../terraform/azure/state/version.tf)). Its README has the
two-stage bootstrap.

The backend blocks carry no credentials. Two logins can fill them:

- `scripts/tf` runs `terraform` as the service principal `homelab-terraform-state`. It reads
  the credentials from the Secrets Manager secret `terraform-state-principal` and sets the
  `ARM_*` variables. The principal has `Storage Blob Data Contributor` on the state storage
  account and no other Azure role, so it works for every stack whose providers do not call
  Azure. Use it in place of `terraform`, for example
  `scripts/tf -chdir=terraform/unifi/network plan`.
- `azure/state` manages Azure itself, so it needs a human login. Its `azurerm` provider sets
  `use_cli = true`. Run `az login` by hand in the repo. A `chpwd` hook in `~/.zshrc` sets
  `AZURE_CONFIG_DIR=~/.azure-homelab` inside the repo, so this login stays apart from any
  work login.

The principal's secret expires after two years. To rotate it, run
`terraform apply -replace=azuread_application_password.tfstate` in `azure/state`. Then
write the new `tfstate_principal` output into the Secrets Manager secret, as the
[`azure/state` README](../../../terraform/azure/state/README.md) shows.

## Local files

Git holds a `terraform.tfvars.example` for every stack but `azure/state`. The real values are gitignored
(`*.tfvars`, `backend.conf`, `kubeconfig`, `talosconfig` in
[`.gitignore`](../../../.gitignore)) and exist only on the laptop that runs Terraform.

| Stack | Needs | Writes |
|---|---|---|
| `azure/state` | `terraform.tfvars` (`subscription_id`), `backend.conf` | |
| `proxmox/hyper-cluster/datacenter` | `terraform.tfvars` (`proxmox_api_token`, `pbs_backup_token`) | |
| `proxmox/hyper-cluster/k8s/talos` | `terraform.tfvars` (Proxmox token, nodes, versions) | `kubeconfig`, `talosconfig` |
| `proxmox/hyper-cluster/tailscale` | `terraform.tfvars` (Proxmox token, SSH password, Tailscale OAuth client) | |
| `proxmox/pbs` | `terraform.tfvars` (`pbs_api_token`) | |
| `unifi/network`, `unifi/dns` | `terraform.tfvars` (`unifi_api_key`; network also the Wi-Fi passphrases and DDNS tokens) | |
| `cloudflare/*` | `terraform.tfvars` (`cloudflare_api_token`) | |
| `cloudflare/watchdog` | also `account_id` in `terraform.tfvars`, and `BW_ACCESS_TOKEN` and `BW_ORGANIZATION_ID` in the shell for the Bitwarden provider | |

The Talos stack's `kubeconfig` and `talosconfig` are the cluster's admin credentials.
[`convert-secrets.sh`](../../../terraform/proxmox/hyper-cluster/k8s/talos/convert-secrets.sh)
turns the stack's `talos_secrets` output into a talosctl secrets bundle.

## Backing up the local files

[`scripts/backup-secrets.sh`](../../../scripts/backup-secrets.sh) zips the paths listed in
[`.backup-manifest`](../../../.backup-manifest) and the paths between the `# backup:start`
and `# backup:end` markers in `.gitignore`. It puts the zip in an AES-256 encrypted disk
image (`.dmg`), copies the image over SMB to the NAS share `shared-data` under
`documents/IT/Repo-Hidden-Files-Backups/Homelab/`, opens the copy to verify it, and keeps the
newest 14. The image password is in the owner's Bitwarden vault, not in Secrets Manager, so
no pod and no agent can open an image. verksted mounts an empty folder over this path. Only paths are in the repo, never contents. The manifest lists the Talos `kubeconfig`,
`talosconfig` and `controlplane.yaml`, every stack's `terraform.tfvars`, and
`azure/state/backend.conf`. A new stack's gitignored files need a line there.

```sh
scripts/backup-secrets.sh --list      # what would be backed up, and what is missing
scripts/backup-secrets.sh --dry-run   # build and verify the image locally, no upload
scripts/backup-secrets.sh             # prompts for the image password and the NAS login, uploads, verifies
```

To restore, open the `.dmg` (it asks for the image password), then run
`unzip /Volumes/<name>/<name>.zip` at the repo root. Where it fits among the other backups:
[`../backups/README.md`](../backups/README.md).

## CI

[`ci-terraform.yaml`](../../../.github/workflows/ci-terraform.yaml) runs on pull requests
and pushes to `main` that touch `terraform/`. It runs `terraform fmt -check -recursive`, then
`init -backend=false` and `validate` in every directory that holds a `.tf` file, so a new
root is covered without a change to the workflow. It has no credentials and never reads
state. `plan` and `apply` stay on the laptop, because the Proxmox and UniFi APIs are LAN-only.
