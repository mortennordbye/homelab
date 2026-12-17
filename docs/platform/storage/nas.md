# NAS

The Synology DS1522+ (DSM 7.3) at `10.3.10.10` (`nas.local.bigd.no`) holds the NFS shares
for the cluster, Proxmox and PBS. Its NFS rules are in Terraform:
[`terraform/synology/nas`](../../../terraform/synology/nas/README.md). The other DSM
settings for backups are in [`../backups/README.md`](../backups/README.md#configured-outside-git).

## NFS rules

Each share admits only the hosts that mount it. Any other host on the LAN gets
`Permission denied`.

| Share | Clients | Squash | Used by |
|---|---|---|---|
| `pve-vmstore` | `10.3.10.12`, `.13`, `.14` (hyper1 to hyper3) | No mapping | Proxmox storage `nfs-vmstore`: template, ISO, snippets |
| `pve-backup` | `10.3.10.11` (PBS) | No mapping | the PBS datastore ([`../backups/pbs.md`](../backups/pbs.md)) |
| `k8s-backups` | the six Talos nodes `10.3.10.31` to `.36`, and Home Assistant `10.3.10.15` | No mapping | backup jobs, VolSync, Home Assistant backups |
| `shared-data` | the six Talos nodes | Map all users to admin | media, downloads, audiobooks, verksted |
| `k8s-volumes` | the six Talos nodes | No mapping | `syno-nfs-csi` volumes and static PVs |

All rules are read/write, `sys` security, async. `k8s-backups` and `k8s-volumes` allow
non-privileged client ports. The laptop reaches `shared-data` over SMB, which these rules
do not touch.

A new host that must mount a share, such as a new Talos node, needs its address in
[`nfs.tf`](../../../terraform/synology/nas/nfs.tf) before it can mount.

## How Terraform changes them

The provider has no NFS resource. The stack uses its generic `synology_api` resource,
which calls `SYNO.Core.FileServ.NFS.SharePrivilege` `save` with the full rule list of a
share. This resource never reads DSM back. A rule changed by hand in DSM does not show in
`terraform plan`, and the next apply of that share overwrites it. Change NFS rules only in
the repo.

To check that DSM matches the repo, run `showmount -e nas.local.bigd.no` and compare it
with `nfs.tf`. DSM reports `kerberos_integrity: true` for `10.3.10.34` on the three Talos
shares, although Terraform saves it as `false`. A save does not change this, and the NAS has
no Kerberos, so it has no effect.

## Services

SSH and Telnet are off ([`services.tf`](../../../terraform/synology/nas/services.tf)).
Nothing uses them: DSM on port 5001 and its API are the admin paths. SMB accepts SMB2 and
newer, set by hand in DSM. QuickConnect stays on by choice.

## The service account

Terraform signs in as the DSM user `terraform`:

| Setting | Value |
|---|---|
| Group | `administrators`. DSM changes NFS rules only for an admin and has no delegation for them. |
| Password | Secrets Manager `synology-terraform-password` |
| 2FA | on. The TOTP secret is Secrets Manager `synology-terraform-otp-secret`, and the provider computes the code. The 2FA emergency email is the owner's. |
| Applications | DSM only. SMB, AFP, FTP, SFTP, rsync, WebDAV, File Station, Universal Search, Virtual Machine Manager, Hyper Backup and Mail are denied. |
| Shared folders | No access on every share |

Anyone who can read the two secrets can control the NAS. The `bws` tokens that read the
Homelab project therefore give NAS admin.

To create the account again on a new NAS, sign in to DSM as an admin and:

1. Create the user `terraform` in `administrators`, with a random password. Store the
   password in Secrets Manager.
2. Set the applications and the shared folder permissions as in the table.
3. Sign in as `terraform` and turn on 2-factor authentication in Personal, Security. Store
   the secret key that DSM shows under "Can't scan the QR code?" in Secrets Manager.
4. Put the two new secret ids in the stack's [`README.md`](../../../terraform/synology/nas/README.md)
   and run `plan` and `apply`.
