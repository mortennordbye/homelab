# Verksted

Verksted is a sandbox for agent sessions. It is a web app that runs LLM-driven shell sessions
in tmux. Each session can clone repos, install tooling, run code as root, start containers and
query the cluster. The separate `mortennordbye/verksted` repo builds its image,
`ghcr.io/mortennordbye/verksted`. The manifests live in
[`k8s/talos/apps/verksted/`](../../../k8s/talos/apps/verksted/kustomization.yaml).
reelsmith's nightly render also runs on this pod, from the clone under
`/data/repos/reelsmith` ([`../reelsmith/README.md`](../reelsmith/README.md)).

[![The verksted pod behind the private gateway, its dind sidecar, its storage, and what agent sessions can reach](../../assets/diagrams/verksted-pod.svg)](../../assets/diagrams/verksted-pod.svg)

| | |
|---|---|
| URL | `https://verksted.local.bigd.no` |
| Namespace | `verksted` |
| Delivery | Kargo project `verksted-cd`, straight to prod through a promotion PR ([`../../platform/delivery/kargo.md`](../../platform/delivery/kargo.md)) |
| Backup | VolSync, nightly at 01:40 ([`../../platform/backups/README.md`](../../platform/backups/README.md)) |

## Pod

One replica with `Recreate`, because the data PVC is ReadWriteOnce
([`deployment.yaml`](../../../k8s/talos/apps/verksted/deployment.yaml)). A node affinity
keeps it off the control planes: dind is privileged, and node root on a control plane gives
the etcd keys. Two containers:

| Container | Image | Runs as | Resources |
|---|---|---|---|
| `verksted` | `ghcr.io/mortennordbye/verksted` (tag set by Kargo in `kustomization.yaml`) | root, `allowPrivilegeEscalation: false`, seccomp `RuntimeDefault` | 1 CPU / 6Gi requested, 6 CPU / 10Gi limit (3 CPU by day, see below) |
| `dind` | `docker:29-dind` | privileged | 100m / 256Mi requested, 2 CPU / 2Gi limit |

The app talks to the Docker daemon at `tcp://localhost:2375` over the pod's shared network
namespace. This is plain TCP with TLS off. `VK_AGENT_USER=vk-agent` stays unset because the
Synology share refuses uid 1001, so agent processes run as root.

A restart ends every tmux session, so the probes are lenient. Liveness on `/api/health`
fails only after six 30 s misses. Readiness on `/api/ready` checks tmux and a write to the
sessions directory. The startup probe allows 30 minutes.

A render in Blender uses every core it gets and makes hyper2's fan loud. The CronJob
`cpu-schedule` ([`cpu-schedule.yaml`](../../../k8s/talos/apps/verksted/cpu-schedule.yaml))
runs every 10 minutes and resizes the running `verksted` container in place, with no
restart: 6 CPU from 01:30 to 06:30 Europe/Oslo for the nightly reelsmith render, 3 CPU at
other times. The Deployment keeps 6 CPU, so a new pod starts with 6 and gets the day cap at
the next run. The job has its own ServiceAccount that can only read pods and patch
`pods/resize` in `verksted`. The sessions do not get its token.

## Film render

`truestory-render` ([`film-render.yaml`](../../../k8s/talos/apps/verksted/film-render.yaml)) is a
CronJob. It runs every 10 minutes and draws the films that the sessions on this pod make. It uses
the iGPU of `genesis-worker-01`, because the CPU of this pod is too slow. It shares the iGPU with
Plex and Tdarr ([`gpu-passthrough.md`](../../platform/cluster/gpu-passthrough.md)). The script is
`/data/truestory/cluster-render.sh` on the data PVC, and its log is `render.log` next to it. Without
a ready film the run ends at once.

## Storage

| Mount | Source | Access | Holds |
|---|---|---|---|
| `/data` (both containers) | PVC `verksted-data`, 20Gi, `syno-nfs-csi` | read-write | repos, session state, per-agent HOME, `settings.json` |
| `/var/lib/docker` (dind) | `emptyDir` | read-write | images and containers; lost on restart, overlayfs needs local disk |
| `/mnt/reelsmith` | NFS `/volume1/shared-data`, subPath `media/reelsmith` | read-write | reelsmith's editorial profile, voice reference and history stores |
| `/mnt/backups` | NFS `/volume1/shared-data`, subPath `backups/verksted` | read-write | the app's own nightly export (`VK_BACKUP_DIR`) |
| `/mnt/shared` | NFS `/volume1/shared-data`, whole share | read-only | documents the assistant may read (`DOCS_DIR`) |
| `/mnt/shared/documents/IT/Repo-Hidden-Files-Backups/Homelab` | `emptyDir`, 1Mi | read-only | nothing: hides the laptop secrets backups from sessions |

dind mounts `/data` at the same path, because bind mounts resolve in the daemon's own
filesystem. Without it, `docker compose up` under `/data` mounts an empty directory.

VolSync backs up `verksted-data` with restic to `/volume1/k8s-backups/volsync` on the NAS.
It keeps 14 daily, 8 weekly and 6 monthly
([`volsync.yaml`](../../../k8s/talos/apps/verksted/volsync.yaml)). The restic password is
the shared Bitwarden item behind the `verksted-data-restic` ExternalSecret. The NFS mounts
are not in that backup. The share has its own backups on the NAS.

## Exposure

The HTTPRoute attaches to `traefik-gateway-private` only, with hostname
`verksted.local.bigd.no`. The app is reachable from the LAN and over Tailscale, not from the
internet ([`httproute.yaml`](../../../k8s/talos/apps/verksted/httproute.yaml)). Authentik
forward-auth guards every path except the `/outpost.goauthentik.io/` callback. Only the group
`verksted-users` gets in, and a sign-in lasts 7 days
([`middleware-authentik.yaml`](../../../k8s/talos/apps/verksted/middleware-authentik.yaml),
[`verksted-blueprint.yaml`](../../../k8s/talos/infra/authentik/verksted-blueprint.yaml)). The
app has no login of its own, so a path to the Service that skips this route has no auth.
When Authentik is down, verksted is closed. The internal DNS alias is in
`terraform/unifi/dns/records.tf`.

The CiliumNetworkPolicy allows ingress to port 8080 from Traefik and from the host. Egress
goes to the cluster, the Kubernetes API and the internet: sessions clone repos, reach
package registries and LLM APIs, and dind pulls images. The LAN is blocked (Proxmox, PBS,
the NAS, the gateway, Home Assistant), except the LoadBalancer VIPs `10.3.10.100/29`, so
`*.local.bigd.no` works
([`ciliumnetworkpolicy.yaml`](../../../k8s/talos/apps/verksted/ciliumnetworkpolicy.yaml)).
A session that must reach a LAN host needs a new egress rule. The policy keeps other pods
off the dind port 2375.

## Cluster access

The pod runs as ServiceAccount `verksted`. Every agent session uses its token for
`kubectl` ([`rbac.yaml`](../../../k8s/talos/apps/verksted/rbac.yaml)). Two
ClusterRoleBindings give it the following:

- the built-in `view` ClusterRole, cluster-wide, which excludes Secrets;
- ClusterRole `verksted-agent`: read on nodes, PersistentVolumes, StorageClasses, CRDs,
  APIServices, `metrics.k8s.io`, and everything in `argoproj.io` and `kargo.akuity.io`;
- one write verb, `create` on Kargo `promotions`, for re-promoting older Freight. A prod
  promotion still waits on its PR merge.

## Security

- Anything an LLM session decides to run executes as root in the `verksted` container,
  with the ServiceAccount token above. It reaches the cluster and the internet, not the
  LAN. A wider RBAC widens what every session can do.
- A session can start a privileged container through dind and so get root on its node.
  The Authentik sign-in and the worker-only affinity limit that path; they do not close it.
- The `verksted` namespace carries the Pod Security label `privileged` for enforce, audit
  and warn, because the dind sidecar needs `privileged: true`
  ([`namespace.yaml`](../../../k8s/talos/apps/verksted/namespace.yaml)). Any pod in the
  namespace may be privileged. The namespace also carries
  `volsync.backube/privileged-movers: "true"`.
- The whole NAS share is mounted read-only at `/mnt/shared`, so a session can read every
  file on it, except the laptop secrets backups, which an empty mount hides. Two subfolders
  of the same share are mounted writable.
- Falco exempts the verksted image from the drop-and-execute and sensitive-file-read rules.
  It exempts the dind sidecar from a few rules pinned to this namespace. Container-escape and
  kernel-module rules still apply. See the Falco section of
  [`../../platform/observability/README.md`](../../platform/observability/README.md).
