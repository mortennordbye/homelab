locals {
  # Home Assistant runs the AdGuard add-on; every network resolves through it.
  dns_server = "10.3.10.15"
}

resource "unifi_network" "trusted" {
  name             = "Trusted"
  purpose          = "corporate"
  firewall_zone_id = data.unifi_firewall_zone.internal.id
  subnet           = "10.3.10.1/24"
  domain_name      = "local.bigd.no"

  dhcp_server = {
    enabled   = true
    start     = "10.3.10.6"
    stop      = "10.3.10.254"
    leasetime = "24h0m0s"

    dns = {
      servers = [local.dns_server]
    }
  }

  multicast_dns      = true
  igmp_snooping      = false
  network_isolation  = false
  internet_access    = true
  lte_lan            = false
  setting_preference = "manual"

  ipv6 = {
    interface_type = "none"
  }
}

resource "unifi_network" "iot" {
  name             = "IoT"
  purpose          = "corporate"
  firewall_zone_id = data.unifi_firewall_zone.iot.id
  vlan             = 20
  subnet           = "10.3.20.1/24"

  dhcp_server = {
    enabled   = true
    start     = "10.3.20.6"
    stop      = "10.3.20.254"
    leasetime = "24h0m0s"

    dns = {
      servers = [local.dns_server]
    }
  }

  multicast_dns      = true
  igmp_snooping      = false
  network_isolation  = true
  internet_access    = true
  lte_lan            = true
  setting_preference = "manual"

  ipv6 = {
    interface_type = "none"
  }
}

# The cameras' own zone: the controller's Block All defaults isolate it from every
# other zone, and firewall.tf logs each block. Protect on the gateway is the only peer.
resource "unifi_firewall_zone" "camera" {
  name = "Camera"
}

resource "unifi_network" "camera" {
  name             = "Camera"
  purpose          = "corporate"
  firewall_zone_id = unifi_firewall_zone.camera.id
  vlan             = 30
  subnet           = "10.3.30.1/24"

  # No DNS override: the cameras resolve through the gateway, because the zone
  # blocks Home Assistant's AdGuard.
  dhcp_server = {
    enabled   = true
    start     = "10.3.30.6"
    stop      = "10.3.30.254"
    leasetime = "24h0m0s"
  }

  # Off: the Camera zone isolates it, and the isolation policy would sit above
  # the logged blocks in firewall.tf.
  multicast_dns      = false
  igmp_snooping      = false
  network_isolation  = false
  internet_access    = false
  lte_lan            = false
  setting_preference = "manual"

  ipv6 = {
    interface_type = "none"
  }
}

resource "unifi_network" "guest" {
  name             = "Guest"
  purpose          = "guest"
  firewall_zone_id = data.unifi_firewall_zone.hotspot.id
  vlan             = 1000
  subnet           = "192.168.100.1/24"

  dhcp_server = {
    enabled   = true
    start     = "192.168.100.6"
    stop      = "192.168.100.254"
    leasetime = "24h0m0s"

    dns = {
      servers = [local.dns_server]
    }
  }

  multicast_dns      = false
  igmp_snooping      = false
  network_isolation  = false
  internet_access    = true
  lte_lan            = true
  setting_preference = "manual"

  ipv6 = {
    interface_type = "none"
  }
}

resource "unifi_wan" "internet_1" {
  name         = "Internet 1"
  networkgroup = "WAN"
  type         = "dhcp"
  type_v6      = "disabled"
  enabled      = true

  dns = {
    preference = "manual"
    primary    = local.dns_server
  }

  load_balance = {
    type              = "weighted"
    weight            = 99
    failover_priority = 1
  }

  provider_capabilities = {
    download_kilobits_per_second = 509000
    upload_kilobits_per_second   = 350000
  }
}

resource "unifi_wan" "internet_2" {
  name         = "Internet 2"
  networkgroup = "WAN2"
  type         = "dhcp"
  type_v6      = "disabled"
  enabled      = false

  load_balance = {
    type              = "failover-only"
    failover_priority = 2
  }
}
