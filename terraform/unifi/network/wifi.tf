# The controller's Default user group; the provider has no data source for it.
locals {
  default_user_group = "c2e159f8-1f47-44ff-a856-197f094873b6"
}

data "unifi_ap_group" "all" {
  name = "All APs"
}

resource "unifi_wlan" "trusted" {
  name          = "Eden-Trusted"
  network_id    = unifi_network.trusted.id
  user_group_id = local.default_user_group
  security      = "wpapsk"
  passphrase    = var.wifi_passphrases["trusted"]

  pmf_mode = "optional"

  ap_group = {
    ids = [data.unifi_ap_group.all.id]
  }

  wpa = {
    mode = "wpa2"
  }

  wpa3 = {
    support    = true
    transition = true
  }

  wlan_band      = "both"
  wlan_bands     = ["2g", "5g"]
  bss_transition = true
  group_rekey    = 0
  no2ghz_oui     = true
}

# 2.4 GHz only: ESPHome and most IoT radios have no 5 GHz.
resource "unifi_wlan" "iot" {
  name          = "Eden-IoT"
  network_id    = unifi_network.iot.id
  user_group_id = local.default_user_group
  security      = "wpapsk"
  passphrase    = var.wifi_passphrases["iot"]

  pmf_mode = "optional"

  ap_group = {
    ids = [data.unifi_ap_group.all.id]
  }

  wpa = {
    mode = "wpa2"
  }

  wpa3 = {
    support    = true
    transition = true
  }

  wlan_band      = "2g"
  wlan_bands     = ["2g"]
  bss_transition = true
  group_rekey    = 0
  no2ghz_oui     = false
}

resource "unifi_wlan" "guest" {
  name          = "Eden-Guest"
  network_id    = unifi_network.guest.id
  user_group_id = local.default_user_group
  security      = "wpapsk"
  passphrase    = var.wifi_passphrases["guest"]
  is_guest      = true

  pmf_mode = "optional"

  ap_group = {
    ids = [data.unifi_ap_group.all.id]
  }

  wpa = {
    mode = "wpa2"
  }

  wpa3 = {
    support    = true
    transition = true
  }

  l2_isolation = true

  wlan_band      = "both"
  wlan_bands     = ["2g", "5g"]
  bss_transition = true
  group_rekey    = 0
  no2ghz_oui     = true
}

# Only the cameras join it. Broadcast: the Protect app cannot join a hidden SSID reliably.
resource "unifi_wlan" "camera" {
  name          = "Eden-Camera"
  network_id    = unifi_network.camera.id
  user_group_id = local.default_user_group
  security      = "wpapsk"
  passphrase    = var.wifi_passphrases["camera"]

  pmf_mode = "optional"

  ap_group = {
    ids = [data.unifi_ap_group.all.id]
  }

  wpa = {
    mode = "wpa2"
  }

  wpa3 = {
    support    = true
    transition = true
  }

  l2_isolation   = true
  wlan_band      = "both"
  wlan_bands     = ["2g", "5g"]
  bss_transition = true
  group_rekey    = 0
  no2ghz_oui     = true
}
