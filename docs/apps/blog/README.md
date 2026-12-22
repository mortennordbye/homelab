# Blog

The blog is part of the portfolio at [nordbye.it/blog](https://nordbye.it/blog/). Posts are MDX
files in `portfolio/src/content/blog/`; [`../portfolio/README.md`](../portfolio/README.md#blog)
describes them.

blog.nordbye.it serves no pages. Cloudflare answers every request with a 301 to the same post
on nordbye.it ([`../../platform/network/cloudflare.md`](../../platform/network/cloudflare.md#nordbyeit)).

The Hugo site under [`blog/`](../../../blog/) still builds and runs, with the
[Northlight](https://github.com/mortennordbye/northlight) theme and nginx, but gets no public
traffic. The rest of this page describes that app.

## Where it runs

| Instance | Namespace | Address | Replicas |
|---|---|---|---|
| prod | `blog` | `blog.nordbye.it`, public through Cloudflare | 1 to 3, KEDA cron, never zero |
| stage | `stage-blog` | `blog-stage.local.bigd.no` | 0 to 1, wakes on the first request |

KEDA and the interceptor are in
[`../../platform/delivery/keda.md`](../../platform/delivery/keda.md).

## Deploy

[`build-blog.yaml`](../../../.github/workflows/build-blog.yaml) builds
`ghcr.io/mortennordbye/homelab/blog` on a push to `main`. Kargo promotes the tag to stage, then
to prod through a pull request. The prod promotion purges the Cloudflare cache
([`../../platform/delivery/kargo.md`](../../platform/delivery/kargo.md)).

The text and cover style guides in `portfolio/branding/blog/` are local working files and not in the repo. They
still apply to posts in the portfolio.

The manifests are in [`k8s/talos/apps/blog/`](../../../k8s/talos/apps/blog/) and
[`k8s/talos/apps/blog-stage/`](../../../k8s/talos/apps/blog-stage/).
