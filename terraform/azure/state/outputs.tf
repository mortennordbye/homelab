output "backend_config" {
  description = "Backend configuration for migration"
  value = {
    resource_group_name  = azurerm_resource_group.homelab.name
    storage_account_name = azurerm_storage_account.tfstate.name
    container_name       = azurerm_storage_container.tfstate.name
    key                  = "critical/do-not-delete-state-backend.tfstate"
  }
}

# The value of the Secrets Manager secret terraform-state-principal.
output "tfstate_principal" {
  description = "Credentials for scripts/tf"
  sensitive   = true
  value = jsonencode({
    client_id       = azuread_application.tfstate.client_id
    client_secret   = azuread_application_password.tfstate.value
    tenant_id       = data.azuread_client_config.current.tenant_id
    subscription_id = var.subscription_id
  })
}
