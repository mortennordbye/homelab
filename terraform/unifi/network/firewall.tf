# User-defined zone policies. The controller's predefined policies (the
# Block All defaults between zones) are not managed here. Every policy below
# opens one hole in one of them, so each must name one host and port.
#
# The provider cannot set `index`: a new policy is appended to its zone pair,
# and only the console can reorder them. Order does not matter for allow-only
# policies.

locals {
  home_assistant = "10.3.10.15"

  # Cilium LB-IPAM VIP from k8s/talos/apps/plex-media-stack/plex.yaml. The WAN
  # port forward for 32400 also targets this VIP, so hairpinned traffic matches.
  plex = "10.3.10.103"

  # Cilium LB-IPAM VIP from k8s/talos/apps/innestemme/service.yaml.
  innestemme = "10.3.10.99"

  # Cilium LB-IPAM VIP from k8s/talos/infra/traefik/service-private.yaml.
  traefik_private = "10.3.10.102"

  lg_tv_mac = local.reservations["lg-tv"].mac
}

data "unifi_firewall_zone" "internal" {
  name = "Internal"
}

data "unifi_firewall_zone" "iot" {
  name = "Unsecure Zone"
}

data "unifi_firewall_zone" "hotspot" {
  name = "Hotspot"
}

# Home Assistant connects out to ESPHome (6053), Hue, Sonos and the rest, so
# the trusted side reaches IoT freely and IoT only answers.
resource "unifi_firewall_policy" "trusted_to_iot" {
  name                 = "Allow Internal to Unsecure Zone"
  action               = "ALLOW"
  protocol             = "all"
  ip_version           = "BOTH"
  create_allow_respond = true

  source = {
    zone_id         = data.unifi_firewall_zone.internal.id
    matching_target = "NETWORK"
    network_ids     = [unifi_network.trusted.id]
  }

  destination = {
    zone_id         = data.unifi_firewall_zone.iot.id
    matching_target = "ANY"
  }
}

# IoT DHCP hands out Home Assistant as its DNS server (AdGuard add-on), and
# ESPHome voice satellites fetch TTS audio from HA over 8123.
resource "unifi_firewall_policy" "iot_to_home_assistant" {
  name                 = "IoT -> Home Assistant"
  action               = "ALLOW"
  protocol             = "tcp_udp"
  ip_version           = "BOTH"
  create_allow_respond = true

  source = {
    zone_id         = data.unifi_firewall_zone.iot.id
    matching_target = "NETWORK"
    network_ids     = [unifi_network.iot.id]
  }

  destination = {
    zone_id            = data.unifi_firewall_zone.internal.id
    matching_target    = "IP"
    ips                = [local.home_assistant]
    port_matching_type = "SPECIFIC"
    port               = "53,8123"
  }
}

resource "unifi_firewall_policy" "tv_to_plex" {
  name                 = "LG TV -> Plex"
  action               = "ALLOW"
  protocol             = "tcp"
  ip_version           = "BOTH"
  create_allow_respond = true
  logging              = true

  source = {
    zone_id         = data.unifi_firewall_zone.iot.id
    matching_target = "CLIENT"
    client_macs     = [local.lg_tv_mac]
  }

  destination = {
    zone_id            = data.unifi_firewall_zone.internal.id
    matching_target    = "IP"
    ips                = [local.plex]
    port_matching_type = "SPECIFIC"
    port               = "32400"
  }
}

# The Voice PE fetches spoken answers from innestemme, the engine that replaces Assist for it.
resource "unifi_firewall_policy" "voice_pe_to_innestemme" {
  name                 = "Voice PE -> innestemme"
  action               = "ALLOW"
  protocol             = "tcp"
  ip_version           = "BOTH"
  create_allow_respond = true

  source = {
    zone_id         = data.unifi_firewall_zone.iot.id
    matching_target = "CLIENT"
    client_macs     = [local.reservations["voice-living-room"].mac]
  }

  destination = {
    zone_id            = data.unifi_firewall_zone.internal.id
    matching_target    = "IP"
    ips                = [local.innestemme]
    port_matching_type = "SPECIFIC"
    port               = "9090"
  }
}

# The TV shows the assistant's screen from https://jarvis.local.bigd.no. Cast receivers are HTTPS
# pages that upgrade plain-http media, so the TV goes through Traefik, not the engine's 9090.
resource "unifi_firewall_policy" "tv_to_jarvis" {
  name                 = "LG TV -> jarvis"
  action               = "ALLOW"
  protocol             = "tcp"
  ip_version           = "BOTH"
  create_allow_respond = true

  source = {
    zone_id         = data.unifi_firewall_zone.iot.id
    matching_target = "CLIENT"
    client_macs     = [local.lg_tv_mac]
  }

  destination = {
    zone_id            = data.unifi_firewall_zone.internal.id
    matching_target    = "IP"
    ips                = [local.traefik_private]
    port_matching_type = "SPECIFIC"
    port               = "443"
  }
}

# Logged copies of the Block All defaults into the camera zone. Each block reaches
# Loki through remote syslog and alerts as CameraNetworkBlocked.
resource "unifi_firewall_policy" "block_to_camera" {
  for_each = {
    internal = data.unifi_firewall_zone.internal.id
    iot      = data.unifi_firewall_zone.iot.id
    hotspot  = data.unifi_firewall_zone.hotspot.id
  }

  name       = "Block ${each.key} -> Camera"
  action     = "BLOCK"
  protocol   = "all"
  ip_version = "BOTH"
  logging    = true

  source = {
    zone_id         = each.value
    matching_target = "ANY"
  }

  destination = {
    zone_id         = unifi_firewall_zone.camera.id
    matching_target = "ANY"
  }
}
