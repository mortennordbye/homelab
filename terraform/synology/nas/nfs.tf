# synology_api never reads DSM back: a rule changed in DSM does not show in a plan.
# Change NFS rules here only.

locals {
  talos_nodes = [
    "10.3.10.31",
    "10.3.10.32",
    "10.3.10.33",
    "10.3.10.34",
    "10.3.10.35",
    "10.3.10.36",
  ]

  nfs_clients = {
    "pve-vmstore" = ["10.3.10.12", "10.3.10.13", "10.3.10.14"]
    "pve-backup"  = ["10.3.10.11"]
    "k8s-backups" = concat(local.talos_nodes, ["10.3.10.15"])
    "shared-data" = local.talos_nodes
    "k8s-volumes" = local.talos_nodes
  }

  # root_squash: "root" is DSM's "No mapping", "all_admin" is "Map all users to admin".
  # insecure allows non-privileged client ports, crossmnt lets mounted subfolders through.
  nfs_options = {
    "pve-vmstore" = {
      root_squash = "root"
      crossmnt    = false
      insecure    = false
    }
    "pve-backup" = {
      root_squash = "root"
      crossmnt    = true
      insecure    = false
    }
    "k8s-backups" = {
      root_squash = "root"
      crossmnt    = true
      insecure    = true
    }
    "shared-data" = {
      root_squash = "all_admin"
      crossmnt    = false
      insecure    = false
    }
    "k8s-volumes" = {
      root_squash = "root"
      crossmnt    = true
      insecure    = true
    }
  }
}

resource "synology_api" "nfs" {
  for_each = local.nfs_clients

  api     = "SYNO.Core.FileServ.NFS.SharePrivilege"
  method  = "save"
  version = 1

  parameters = {
    share_name = each.key
    rule = jsonencode([
      for client in each.value : merge(local.nfs_options[each.key], {
        client    = client
        privilege = "rw"
        async     = true
        security_flavor = {
          sys                = true
          kerberos           = false
          kerberos_integrity = false
          kerberos_privacy   = false
        }
      })
    ])
  }
}
