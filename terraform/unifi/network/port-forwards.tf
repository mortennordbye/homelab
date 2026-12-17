locals {
  # Cilium LB-IPAM VIPs, see k8s/talos/infra/cilium and terraform/unifi/dns.
  traefik_public = "10.3.10.101"
}

# Every public host is proxied by Cloudflare, so only its edges need 80 and 443. The ranges copy
# trustedIPs in k8s/talos/infra/traefik/values.yaml (cloudflare.com/ips-v4).
resource "unifi_firewall_group" "cloudflare" {
  name = "cloudflare-edges"
  type = "address-group"
  members = [
    "173.245.48.0/20",
    "103.21.244.0/22",
    "103.22.200.0/22",
    "103.31.4.0/22",
    "141.101.64.0/18",
    "108.162.192.0/18",
    "190.93.240.0/20",
    "188.114.96.0/20",
    "197.234.240.0/22",
    "198.41.128.0/17",
    "162.158.0.0/15",
    "104.16.0.0/13",
    "104.24.0.0/14",
    "172.64.0.0/13",
    "131.0.72.0/22",
  ]
}

resource "unifi_port_forward" "http" {
  name     = "trefik-http"
  protocol = "tcp_udp"

  wan = {
    interface  = "wan"
    ip_address = "any"
    port       = "80"
  }

  forward = {
    ip   = local.traefik_public
    port = "80"
  }

  source_limiting = {
    enabled           = true
    type              = "firewall_group"
    firewall_group_id = unifi_firewall_group.cloudflare.id
  }
}

# UDP for HTTP/3 on the websecure entrypoint.
resource "unifi_port_forward" "https" {
  name     = "trefik-https"
  protocol = "tcp_udp"

  wan = {
    interface  = "wan"
    ip_address = "any"
    port       = "443"
  }

  forward = {
    ip   = local.traefik_public
    port = "443"
  }

  source_limiting = {
    enabled           = true
    type              = "firewall_group"
    firewall_group_id = unifi_firewall_group.cloudflare.id
  }
}

resource "unifi_port_forward" "plex" {
  name     = "plex"
  protocol = "tcp_udp"

  wan = {
    interface  = "wan"
    ip_address = "any"
    port       = "32400"
  }

  forward = {
    ip   = local.plex
    port = "32400"
  }
}
