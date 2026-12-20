# blog.nordbye.it is served by the portfolio at nordbye.it/blog, and post paths
# are the same on both hosts. Rules run in order and the first match wins, so
# the catch-all stays last.
# The blog.nordbye.it record stays proxied, or no rule sees the request.
resource "cloudflare_ruleset" "redirect" {
  zone_id     = data.cloudflare_zone.this.zone_id
  name        = "default"
  kind        = "zone"
  phase       = "http_request_dynamic_redirect"
  description = "blog.nordbye.it to nordbye.it/blog"

  rules = [
    {
      ref         = "blog_feed"
      description = "Hugo feeds to the new feed"
      expression  = "http.host eq \"blog.${var.zone_name}\" and http.request.uri.path in {\"/index.xml\" \"/blog/index.xml\"}"
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = false
          target_url = {
            value = "https://${var.zone_name}/blog/index.xml"
          }
        }
      }
    },
    {
      ref         = "blog_posts"
      description = "Posts and their files keep their path"
      expression  = "http.host eq \"blog.${var.zone_name}\" and starts_with(http.request.uri.path, \"/blog/\")"
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = true
          target_url = {
            expression = "concat(\"https://${var.zone_name}\", http.request.uri.path)"
          }
        }
      }
    },
    {
      ref         = "blog_rest"
      description = "Home, about, tag and list pages to the blog index"
      expression  = "http.host eq \"blog.${var.zone_name}\""
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = false
          target_url = {
            value = "https://${var.zone_name}/blog/"
          }
        }
      }
    },
  ]
}
