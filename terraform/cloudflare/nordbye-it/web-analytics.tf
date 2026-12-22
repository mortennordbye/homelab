# Adopted, not created: removing a resource here deletes the site and its history.
#
# The beacon tag is in portfolio/src/app/layout.tsx, so auto_install stays off.
# With it on, the edge injects a second copy and counts every view twice.

resource "cloudflare_web_analytics_site" "portfolio" {
  account_id   = data.cloudflare_zone.this.account.id
  zone_tag     = data.cloudflare_zone.this.zone_id
  auto_install = false
}
