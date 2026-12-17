# Nightly backup of every guest to the PBS datastore on the Synology. Failures
# reach Discord through the notification matcher in notifications.tf.
# One job per host, 45 minutes apart: PBS runs on the NAS with 2 vCPUs, and three hosts
# at once made its API time out and fail a guest.
locals {
  backup_jobs = {
    hyper1 = {
      id       = "backup-40e80644-aab2"
      schedule = "03:00"
    }
    hyper2 = {
      id       = "backup-hyper2"
      schedule = "03:45"
    }
    hyper3 = {
      id       = "backup-hyper3"
      schedule = "04:30"
    }
  }
}

moved {
  from = proxmox_backup_job.daily
  to   = proxmox_backup_job.daily["hyper1"]
}

resource "proxmox_backup_job" "daily" {
  for_each = local.backup_jobs

  id             = each.value.id
  node           = each.key
  schedule       = each.value.schedule
  storage        = "pbs"
  all            = true
  exclude        = ["1000"]
  mode           = "snapshot"
  compress       = "zstd"
  enabled        = true
  notes_template = "{{guestname}}"
  # Must be set: bpg/proxmox 0.117+ plans clearing it when unset.
  notification_mode = "notification-system"
  fleecing = {
    enabled = false
  }
  prune_backups = {
    keep-daily   = "1"
    keep-weekly  = "1"
    keep-monthly = "1"
  }
}
