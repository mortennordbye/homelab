# Nothing uses SSH to the NAS; DSM and the API are the admin paths.
resource "synology_api" "terminal" {
  api     = "SYNO.Core.Terminal"
  method  = "set"
  version = 3

  parameters = {
    enable_ssh    = "false"
    enable_telnet = "false"
  }
}
