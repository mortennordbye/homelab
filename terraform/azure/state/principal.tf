# Service principal that reads and writes Terraform state and nothing else.
# scripts/tf signs in with it, so plans run without an az login.
data "azuread_client_config" "current" {}

resource "azuread_application" "tfstate" {
  display_name = "homelab-terraform-state"
  owners       = [data.azuread_client_config.current.object_id]
}

resource "azuread_service_principal" "tfstate" {
  client_id = azuread_application.tfstate.client_id
  owners    = [data.azuread_client_config.current.object_id]
}

# Expires after two years. Rotate with: terraform apply -replace=azuread_application_password.tfstate
resource "azuread_application_password" "tfstate" {
  application_id = azuread_application.tfstate.id
  display_name   = "scripts-tf"
}

resource "azurerm_role_assignment" "tfstate_blob" {
  scope                = azurerm_storage_account.tfstate.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azuread_service_principal.tfstate.object_id
}
