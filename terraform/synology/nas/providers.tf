# Password and 2FA secret come from SYNOLOGY_PASSWORD and SYNOLOGY_OTP_SECRET, so they
# never reach the state. See README.md.
provider "synology" {
  host = "https://nas.local.bigd.no:5001"
  user = "terraform"

  # DSM serves its own self-signed certificate on the LAN.
  skip_cert_check = true
}
