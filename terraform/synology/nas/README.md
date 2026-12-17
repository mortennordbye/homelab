# Synology: NAS

The NFS rules of the DS1522+ as code: which clients can mount each share, and with
which settings. SSH and Telnet are off. Terraform signs in as the DSM service account `terraform`.

## Use

State is in the shared azurerm backend under `synology/nas.tfstate`. The credentials
come from Secrets Manager as environment variables, so there is no `terraform.tfvars`.

```bash
export SYNOLOGY_PASSWORD=$(BWS_ACCESS_TOKEN=$(bws-token) bws secret get 99e0a984-b29e-45ca-a022-b52301217641 --output json | jq -r .value)
export SYNOLOGY_OTP_SECRET=$(BWS_ACCESS_TOKEN=$(bws-token) bws secret get 8ee51d72-f503-426d-a053-b5230121d8b3 --output json | jq -r .value)
../../../scripts/tf init
../../../scripts/tf plan
../../../scripts/tf apply
```

Each run signs in with a new 2FA code. DSM refuses a code it has seen, so wait 30
seconds between two runs.

Docs: [`docs/platform/storage/nas.md`](../../../docs/platform/storage/nas.md).
