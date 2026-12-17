# The authentik admin UI stays on auth.local.bigd.no. The public host serves only the sign-in
# flows that forward-auth for hub.bigd.no needs.
resource "cloudflare_ruleset" "firewall_custom" {
  zone_id = data.cloudflare_zone.this.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [
    {
      description = "Block the authentik admin UI on the public host"
      expression  = "(http.host eq \"auth.bigd.no\" and starts_with(http.request.uri.path, \"/if/admin\"))"
      action      = "block"
      enabled     = true
    },
  ]
}

# The Free plan allows one rule, a 10 second period and only the path in the expression.
# Only authentik serves /api/v3/flows/executor/ in this zone.
resource "cloudflare_ruleset" "ratelimit" {
  zone_id = data.cloudflare_zone.this.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_ratelimit"

  rules = [
    {
      description = "Limit authentik sign-in requests per IP"
      expression  = "(starts_with(http.request.uri.path, \"/api/v3/flows/executor/\"))"
      action      = "block"
      enabled     = true
      ratelimit = {
        characteristics     = ["ip.src", "cf.colo.id"]
        period              = 10
        requests_per_period = 20
        mitigation_timeout  = 10
      }
    },
  ]
}
