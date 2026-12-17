terraform {
  required_version = ">= 1.9.0"

  required_providers {
    synology = {
      source  = "synology-community/synology"
      version = "0.6.11"
    }
  }

  backend "azurerm" {
    resource_group_name  = "rg-tfstate-homelab"
    storage_account_name = "sttfstatemvnhomelab"
    container_name       = "tfstate"
    key                  = "synology/nas.tfstate"
  }
}
