locals {
  control_plane_nodes    = { for k, v in var.nodes : k => v if v.node_type == "controlplane" }
  worker_nodes           = { for k, v in var.nodes : k => v if v.node_type == "worker" }
  first_control_plane_ip = values(local.control_plane_nodes)[0].ip
  kubernetes_endpoint    = coalesce(var.cluster_vip, local.first_control_plane_ip)

  # Node firewall (docs/platform/cluster/talos.md#node-firewall). Talos itself accepts
  # loopback, established traffic, ICMP and pod-to-pod; the Cilium VIPs are not node
  # addresses, so the filter never sees them.
  cluster_sources = concat([for n in var.nodes : "${n.ip}/32"], ["10.244.0.0/16"])
  admin_sources = [
    "${cidrhost("${var.network_gateway}/${var.network_subnet_mask}", 0)}/${var.network_subnet_mask}",
    # The UniFi WireGuard VPN, terraform/unifi/network/remote-access.tf.
    "192.168.3.0/24",
  ]
  firewall_patch = join("\n---\n", concat(
    [yamlencode({
      apiVersion = "v1alpha1"
      kind       = "NetworkDefaultActionConfig"
      ingress    = "block"
    })],
    [for proto in ["tcp", "udp"] : yamlencode({
      apiVersion = "v1alpha1"
      kind       = "NetworkRuleConfig"
      name       = "cluster-${proto}"
      portSelector = {
        ports    = ["1-65535"]
        protocol = proto
      }
      ingress = [for c in local.cluster_sources : { subnet = c }]
    })],
    [yamlencode({
      apiVersion = "v1alpha1"
      kind       = "NetworkRuleConfig"
      name       = "admin-apis"
      portSelector = {
        ports    = [6443, 50000]
        protocol = "tcp"
      }
      ingress = [for c in local.admin_sources : { subnet = c }]
    })],
  ))
}

# Machine configs render the Kubernetes components at kubernetes_config_contract. A
# contract below the running version downgrades the control plane on the next apply.
check "kubernetes_config_contract_current" {
  assert {
    condition     = var.kubernetes_config_contract == var.kubernetes_version
    error_message = "kubernetes_config_contract (${var.kubernetes_config_contract}) differs from kubernetes_version (${var.kubernetes_version}). Applying machine configs now sets the control plane to ${var.kubernetes_config_contract}. Raise the contract once upgrade-k8s has finished."
  }
}

resource "talos_machine_secrets" "cluster" {
  talos_version = var.talos_secrets_contract

  # These secrets are the cluster CA, etcd certs and service account keys. Replacing them is
  # unrecoverable without the recovery flow in the README. prevent_destroy makes any plan that
  # would replace them fail with an error instead of a silent rebuild.
  lifecycle {
    prevent_destroy = true
  }
}

# Custom image with Intel microcode, QEMU guest agent and Intel GPU drivers.
#
# Only genesis-worker-01 uses i915: it has the hyper1 iGPU passed through for Plex QuickSync.
# The schematic is still fleet-wide. i915 is harmless on nodes without a GPU, and one schematic
# means one image to track. A change to this list changes the schematic ID, which
# machine.install.image references, so every node's config gets the new image and installs it
# at its next upgrade.
resource "talos_image_factory_schematic" "this" {
  schematic = yamlencode({
    customization = {
      systemExtensions = {
        officialExtensions = [
          "siderolabs/i915",
          "siderolabs/intel-ucode",
          "siderolabs/qemu-guest-agent",
        ]
      }
    }
  })
}

resource "proxmox_download_file" "talos_image" {
  for_each = toset(distinct([for node in var.nodes : node.proxmox_node]))

  node_name               = each.key
  content_type            = "iso"
  datastore_id            = var.proxmox_iso_storage
  file_name               = "talos-${var.talos_version}-${talos_image_factory_schematic.this.id}.img"
  url                     = "https://factory.talos.dev/image/${talos_image_factory_schematic.this.id}/${var.talos_version}/nocloud-amd64.raw.gz"
  decompression_algorithm = "gz"
  overwrite               = false

  # Ignore changes - upgrades done via talosctl
  lifecycle {
    ignore_changes = [file_name, url]
  }
}

data "talos_machine_configuration" "controlplane" {
  for_each = local.control_plane_nodes

  cluster_name       = var.cluster_name
  cluster_endpoint   = "https://${local.kubernetes_endpoint}:6443"
  machine_type       = "controlplane"
  machine_secrets    = talos_machine_secrets.cluster.machine_secrets
  talos_version      = var.talos_config_contract
  kubernetes_version = var.kubernetes_config_contract

  config_patches = [
    yamlencode({
      machine = {
        # Pin the installer. When unset, the provider fills it from its own build version, which
        # drifts on every provider bump, and points at the plain installer. That installer drops
        # the schematic's extensions on a reinstall from config.
        install = {
          image = "factory.talos.dev/installer/${talos_image_factory_schematic.this.id}:${var.talos_version}"
        }
        network = {
          hostname = each.key
          interfaces = [{
            interface = "eth0"
            addresses = ["${each.value.ip}/${var.network_subnet_mask}"]
            routes = [{
              network = "0.0.0.0/0"
              gateway = var.network_gateway
            }]
            dhcp = false
            vip = var.cluster_vip != "" ? {
              ip = var.cluster_vip
            } : null
          }]
        }
        # The GPU label comes from pci_mapping, so the capability is declared in the same place
        # as the hardware. Workloads that need QuickSync select on the label, not on a hostname.
        nodeLabels = merge(
          {
            "topology.kubernetes.io/region" = var.proxmox_cluster_name
            "topology.kubernetes.io/zone"   = each.value.proxmox_node
          },
          each.value.pci_mapping != null ? { "hardware.nordbye.it/gpu" = "intel-quicksync" } : {}
        )
        # Lets k8s/talos/infra/etcd-backup take etcd snapshots. From Talos 1.14 this block
        # moves to its own KubeTalosAPIAccessConfig document.
        features = {
          kubernetesTalosAPIAccess = {
            enabled                     = true
            allowedRoles                = ["os:etcd:backup"]
            allowedKubernetesNamespaces = ["etcd-backup"]
          }
        }
      }
      cluster = {
        allowSchedulingOnControlPlanes = true
        # Scraped by kube-prometheus-stack (kubeEtcd); /metrics and /health only, no client API.
        # etcd flags apply only on a node reboot; Talos neither restarts etcd on a spec change nor via API.
        etcd = {
          extraArgs = {
            "listen-metrics-urls" = "http://0.0.0.0:2381"
          }
        }
        network = {
          cni = {
            name = "none" # Cilium installed via Helm
          }
        }
        proxy = {
          disabled = true # Cilium kube-proxy replacement
        }
      }
    }),
    local.firewall_patch,
  ]
}

data "talos_machine_configuration" "worker" {
  for_each = local.worker_nodes

  cluster_name       = var.cluster_name
  cluster_endpoint   = "https://${local.kubernetes_endpoint}:6443"
  machine_type       = "worker"
  machine_secrets    = talos_machine_secrets.cluster.machine_secrets
  talos_version      = var.talos_config_contract
  kubernetes_version = var.kubernetes_config_contract

  config_patches = [
    yamlencode({
      machine = {
        # Pin the installer. When unset, the provider fills it from its own build version, which
        # drifts on every provider bump, and points at the plain installer. That installer drops
        # the schematic's extensions on a reinstall from config.
        install = {
          image = "factory.talos.dev/installer/${talos_image_factory_schematic.this.id}:${var.talos_version}"
        }
        network = {
          hostname = each.key
          interfaces = [{
            interface = "eth0"
            addresses = ["${each.value.ip}/${var.network_subnet_mask}"]
            routes = [{
              network = "0.0.0.0/0"
              gateway = var.network_gateway
            }]
            dhcp = false
          }]
        }
        # The GPU label comes from pci_mapping, so the capability is declared in the same place
        # as the hardware. Workloads that need QuickSync select on the label, not on a hostname.
        nodeLabels = merge(
          {
            "topology.kubernetes.io/region" = var.proxmox_cluster_name
            "topology.kubernetes.io/zone"   = each.value.proxmox_node
          },
          each.value.pci_mapping != null ? { "hardware.nordbye.it/gpu" = "intel-quicksync" } : {}
        )
        # Talos defaults (384Mi reserved, evict at 100Mi) let pods starve machined and hang
        # the node. A partial evictionHard map zeroes the omitted thresholds, so list all five.
        kubelet = {
          extraConfig = {
            # Must stay well under 85: eviction starts at 15% free, and image cleanup must run before it.
            imageGCHighThresholdPercent = 70
            imageGCLowThresholdPercent  = 60
            kubeReserved = {
              memory = "1Gi"
            }
            evictionHard = {
              "memory.available"   = "500Mi"
              "nodefs.available"   = "10%"
              "nodefs.inodesFree"  = "5%"
              "imagefs.available"  = "15%"
              "imagefs.inodesFree" = "5%"
            }
          }
        }
      }
      cluster = {
        network = {
          cni = {
            name = "none"
          }
        }
        proxy = {
          disabled = true
        }
      }
    }),
    local.firewall_patch,
  ]
}

resource "talos_machine_configuration_apply" "controlplane" {
  for_each = local.control_plane_nodes

  endpoint                    = each.value.ip
  node                        = each.value.ip
  client_configuration        = talos_machine_secrets.cluster.client_configuration
  machine_configuration_input = data.talos_machine_configuration.controlplane[each.key].machine_configuration
  apply_mode                  = "auto"

  timeouts = {
    create = "10m"
    update = "10m"
  }
}

resource "talos_machine_configuration_apply" "worker" {
  for_each = local.worker_nodes

  endpoint                    = each.value.ip
  node                        = each.value.ip
  client_configuration        = talos_machine_secrets.cluster.client_configuration
  machine_configuration_input = data.talos_machine_configuration.worker[each.key].machine_configuration
  apply_mode                  = "auto"

  timeouts = {
    create = "10m"
    update = "10m"
  }
}

resource "talos_machine_bootstrap" "cluster" {
  depends_on           = [talos_machine_configuration_apply.controlplane]
  endpoint             = local.first_control_plane_ip
  node                 = local.first_control_plane_ip
  client_configuration = talos_machine_secrets.cluster.client_configuration

  timeouts = {
    create = "10m"
  }
}

data "talos_client_configuration" "cluster" {
  cluster_name         = var.cluster_name
  client_configuration = talos_machine_secrets.cluster.client_configuration
  endpoints            = [for node in var.nodes : node.ip]
}

resource "local_sensitive_file" "talosconfig" {
  depends_on      = [talos_machine_bootstrap.cluster]
  content         = data.talos_client_configuration.cluster.talos_config
  filename        = "${path.module}/talosconfig"
  file_permission = "0600"
}

resource "talos_cluster_kubeconfig" "cluster" {
  depends_on = [talos_machine_bootstrap.cluster]

  endpoint             = local.first_control_plane_ip
  node                 = local.first_control_plane_ip
  client_configuration = talos_machine_secrets.cluster.client_configuration

  # Only an apply reissues the client certificate. The 720h default can expire unnoticed on a
  # cluster that nobody touches for months, so widen it to 90 days.
  certificate_renewal_duration = "2160h"

  timeouts = {
    create = "5m"
    read   = "1m"
  }
}
