# Alert runbooks

One section per alert in `k8s/talos/infra/kube-prometheus-stack/homelab-alerts.yaml` and the Loki rules in `k8s/talos/infra/loki/`. The
SLO alerts that Pyrra generates have sections too. The chart's etcd and Alertmanager rule
groups have one section each. Every rule's `runbook_url` points at its section here. The
Discord message carries the link.
[`../../apps/reelsmith/README.md`](../../apps/reelsmith/README.md#alerts) documents
Reelsmith's alerts, and
[`../../apps/mindland/README.md`](../../apps/mindland/README.md#alerts) the `Raccoon*` alerts.

All commands assume the Homelab kubeconfig:
`export KUBECONFIG=~/Documents/Code/github/Homelab/terraform/proxmox/hyper-cluster/k8s/talos/kubeconfig`.

Every section has the same order: what the alert means, what users see, how to find the
cause, how to fix it. If you do not find the fix within 30 minutes, write down what you
ruled out and open an entry in [incidents.md](incidents.md).

## SLOs

### ErrorBudgetBurn

The public-site probe SLO ([slos.md](slos.md)) spends its 28-day budget too fast. The
`exhaustion` label says when the budget runs out at this rate. `long` and `short` name the
window pair. `instance` names the site.

Users see the site failing or flapping from outside.

- Check the site: `curl -sI https://<instance>`.
- Open the Pyrra detail view at https://pyrra.local.bigd.no for the error rate over time.
- Probe detail: `probe_http_status_code{job="public-sites"}`, `probe_ssl_earliest_cert_expiry`
  and `probe_duration_seconds` in Prometheus. A status code of 0 means DNS, TLS or a
  timeout. Any other code means the app or Traefik.
- If `InternetDown` fires at the same time, the cause is the home line, not the site.

Fix the cause as for [PublicSiteDown](#publicsitedown). Then check the budget that is left
and apply the [error budget policy](slos.md#error-budget-policy).

### SLOMetricAbsent

The metric behind an SLO no longer exists. The SLO then reads as perfect but measures
nothing. For the probe SLO the metric is `probe_success{job="public-sites"}`.

No user impact by itself. The paging SLO is blind.

- `kubectl -n monitoring get pods -l app.kubernetes.io/name=prometheus-blackbox-exporter`
- `kubectl -n monitoring get probe public-sites`
- Prometheus targets page, job `public-sites`.

Fix the exporter or the Probe. Then check that `probe_success` is back.

## Workloads

### ContainerRestartingFrequently

A container restarted more than 3 times in 15 minutes. Warning, not sent to Discord.

Users may see short errors while it restarts.

- `kubectl -n <namespace> logs <pod> -c <container> --previous`
- `kubectl -n <namespace> describe pod <pod>` for the last state and exit code. Exit code
  137 is a kill, often OOM. See [ContainerOOMKilled](#containeroomkilled).

Fix the crash in the app or its config. A failing liveness probe also restarts the
container. Compare the probe timing with the start time of the app.

### DeploymentUnavailable

A Deployment wants replicas but has had none available for 15 minutes. KEDA scale-to-zero
apps do not fire this alert, because their spec replicas are 0.

The app is down.

- `kubectl -n <namespace> describe deploy <deployment>` and the newest ReplicaSet's events.
- `kubectl -n <namespace> get pods`, then `describe` a pod. `Pending` is a scheduling
  problem: resources, the GPU, or a PVC on another host. `ImagePullBackOff` is the tag.
  `CrashLoopBackOff` is the app.
- A PVC stuck attaching on Proxmox CSI: see [`../storage/README.md`](../storage/README.md).

Roll back: revert the commit that changed it. For a Kargo-promoted app, promote the
previous freight ([`../delivery/kargo.md`](../delivery/kargo.md)).

### StatefulSetUnavailable

A StatefulSet wants replicas but has had none ready for 15 minutes. The StatefulSets are the
Authentik database (`identity/authentik-postgresql`), Loki, Tempo, Prometheus, Alertmanager,
the Argo CD application controller and the Trivy server.

The app is down. Loki down silences the UniFi and kube-audit alerts. Authentik's database down
stops every sign-in.

- `kubectl -n <namespace> describe statefulset <name>` and `kubectl -n <namespace> get pods`.
- A pod stuck in `ContainerCreating` is usually its volume
  ([`../storage/README.md`](../storage/README.md)).

### DaemonSetUnavailable

A DaemonSet pod has been unavailable for 20 minutes. While a node is NotReady or unreachable,
this alert is muted, because the node alert names the cause.

The node without the pod loses that function: `cilium` is the pod network, the CSI node
plugins mount volumes, `alloy` ships logs, `falco` watches syscalls.

- `kubectl -n <namespace> get pods -o wide -l <selector>`, then `describe` the pod that is
  not Ready.

### PodCrashLooping

A container has been in CrashLoopBackOff for 10 minutes. This alert fires also when an old
pod still serves during a rolling update. In that case the new revision is broken.

Users may see nothing yet. But the rollout is stuck, and the next eviction takes the app
down.

- `kubectl -n <namespace> logs <pod> -c <container> --previous`
- `kubectl -n <namespace> rollout history deploy/<name>` to see what changed.

Revert the change through Git. Do not run `kubectl rollout undo`. Argo CD puts the broken
revision back.

### ContainerOOMKilled

A container was OOM-killed in the last 10 minutes. Warning, not sent to Discord.

Requests in flight fail when the container dies.

- `kubectl -n <namespace> describe pod <pod>` for the limit.
- Memory against limit for the namespace on the SPOG Workloads row.

Raise the memory limit in the app's manifest. If usage climbs without a plateau, find the
leak.

## Platform

### ArgoCDAppDegraded

An Argo CD Application has not been Healthy for 15 minutes. Warning, not sent.

The impact depends on the app. Degraded health usually means that one of its resources is
failing.

- `kubectl -n argocd describe application <name>`
- The Argo CD UI shows which resource is unhealthy.

Fix the failing resource through Git ([`../delivery/argocd.md`](../delivery/argocd.md#gotchas)).

### ArgoCDAppSyncStuck

An Application has been OutOfSync or Unknown for 20 minutes. Unknown with health still
Healthy is a manifest generation failure (ComparisonError). Warning, not sent.

Changes on `main` do not reach the cluster.

- `kubectl -n argocd get application <name> -o jsonpath='{range .status.conditions[*]}{.type}: {.message}{"\n"}{end}'`
- Render locally: `kustomize build --enable-helm k8s/talos/<apps|infra>/<name>`.
- Permanent drift on a field the server defaults: `kubectl diff --field-manager=argocd-controller`
  shows it.

Fix the render error, or spell out the defaulted field in the manifest.

### ExternalSecretNotReady

An ExternalSecret has been NotReady for 30 minutes. Warning, not sent.

The existing Secret keeps its last value. Nothing breaks until a pod needs a new or
rotated value.

- `kubectl -n <namespace> describe externalsecret <name>` for the error.
- Usual causes: the Bitwarden id in `remoteRef.key` is wrong, the secret is not in the
  Homelab project, or the machine account token expired.

See [`../secrets/README.md`](../secrets/README.md#gotchas).

### CertificateExpiringSoon

A cert-manager certificate expires within 7 days. cert-manager renews at 30 days left.
Renewal has therefore failed for more than three weeks.

When it expires, browsers refuse the site.

- `kubectl -n <namespace> describe certificate <name>`, then the newest CertificateRequest,
  Order and Challenge.
- DNS-01 failures are usually the Cloudflare API token.

See [`../network/certificates.md`](../network/certificates.md#renewal).

### KubeHpaMaxedOut

A CPU or memory HPA has been at max replicas for 15 minutes. KEDA HPAs are excluded.
Warning, not sent.

The app may be slow under load.

- `kubectl -n <namespace> describe hpa <name>`

Raise `maxReplicas` or the resource requests, or find what drives the load.

### KubeJobFailed

A Job failed. For a Job from a CronJob, no later run has succeeded. The alert clears on the
next successful run.

- `kubectl -n <namespace> describe job <job>` for the reason.
- `kubectl -n <namespace> logs job/<job>` for the output, while the pod exists.
- A pod with status `Evicted` or `Rejected` points to the node, not to the job.

Delete a failed Job that has no CronJob when you have read the cause.

### PersistentVolumeFillingUp

A PVC has less than 3 % of its space free, or less than 20 % free and full within 4 days at
the rate of the last 6 hours. The app's writes fail when it fills. A database stops.

Static NFS volumes (no storage class) are not checked. They report the whole NAS volume, and
the [NAS alerts](#nasvolumealmostfull) cover it.

- `kubectl -n <namespace> exec <pod> -- du -sh /<mount>/*` to find what grew.

Cut retention or delete what should not be there. To grow the PVC, raise its
`resources.requests.storage` in Git. Both `proxmox-local` and the NFS classes allow
expansion ([`../storage/README.md`](../storage/README.md)).

## Media stack

### ArrQueueStuck

Sonarr or Radarr has queue items in a warning or error state for 2 hours. These items wait
for a manual import or removal. They never clear on their own.

New episodes or films stop arriving.

Open Activity > Queue in the app and read the item's message. Then import the item by hand
or remove it. See [`../../apps/media-stack/README.md`](../../apps/media-stack/README.md).

### MediaRootFolderLow

A Sonarr or Radarr root folder has less than 200 GB free. Imports fail when it fills.

- NAS Volume 1 usage on the SPOG NAS row.

Free space on the NAS, or remove media that is no longer wanted.

### ArrAppUnreachable

exportarr reports the app's API as down for 20 minutes while the exporter itself runs.

The app's UI and automation are down.

- `kubectl -n <namespace> logs deploy/<job>`
- `kubectl -n <namespace> get pods`

The usual cause is a crashed app or a changed API key in its ExternalSecret.

### MediaExporterDown

Prometheus has not scraped a media stack exporter for 20 minutes. The other media alerts
are blind.

- `kubectl -n arr-stack get pods`

Restart or fix the exporter sidecar.

### QbittorrentDisconnected

qBittorrent has had no connection for 30 minutes. It runs inside the gluetun VPN pod, so
the cause is the tunnel.

Downloads stall.

- `kubectl -n gluetun-vpn logs deploy/gluetun -c gluetun`

Restart the pod if the tunnel does not come back. Check the VPN credentials if it never
connects.

## Backups

### BackupJobStale

`etcd-backup`, a `*-db-backup` or a `*-backup-check` CronJob has not succeeded in 26 hours,
or has been scheduled and never succeeded.

No user impact now. The next restore would lose more data.

- `kubectl -n <namespace> get jobs,pods`, then the failed pod's logs.
- `volsync-backup-check` prints `STALE` for each repository without a recent snapshot. Look for
  a leftover manual trigger: `kubectl -n <namespace> get replicationsource <name> -o jsonpath='{.spec.trigger}'`.

Fix the job and run it once by hand: `kubectl -n <namespace> create job --from=cronjob/<cronjob> <cronjob>-manual`.
Restore paths are in [`../backups/restore.md`](../backups/restore.md).

### PostgresBaseBackupStale

The newest CloudNativePG base backup in Garage is more than 26 hours old. WAL archiving
continues. But a restore has to replay all WAL since the last base backup, and retention
cannot drop old WAL.

- `kubectl -n <namespace> get scheduledbackup,backup`: the newest Backup's phase and
  error.
- The `plugin-barman-cloud` container logs on the instance that ran it, and Garage
  ([`../data/cloudnative-pg.md`](../data/cloudnative-pg.md)).
- When the cause is fixed, take one backup by hand with a `Backup` object of `method: plugin`.

### RestoreTestFailed

The monthly restore test did not pass, or has not passed for 32 days. The backups may not
restore.

- `kubectl -n backup-check logs job/<latest restore-test job> --all-containers`
- `kubectl -n logeverylift logs job/<latest logeverylift-db-restore-test job>` when that is the CronJob named in the alert

Find the layer that failed. Run that restore by hand as
[`../backups/restore.md`](../backups/restore.md#testing) describes. Treat a failure as an
incident. An unverified backup is not a backup.

### VolSyncBackupStale

A VolSync ReplicationSource is out of sync, or its current sync has not completed, for more
than 6 hours.

- `kubectl -n <namespace> describe replicationsource <name>`
- logs of the `volsync-src-<name>` pod.

The usual cause is a locked restic repository, or a PVC that could not be snapshotted. See
[`../backups/restore.md`](../backups/restore.md#app-volume-volsync).

## Data

### PostgresDown

A CloudNativePG Cluster has pods, but no instance reports itself as primary. The app cannot
write. Each Cluster needs a PodMonitor (as in `k8s/talos/apps/logeverylift/cnpg-cluster.yaml`),
or this fires for it.

- `kubectl -n <namespace> get cluster <name>`: the phase says whether a failover is in
  progress or stuck.
- `kubectl -n <namespace> get pods -l cnpg.io/cluster=<name>` and the `postgres` container
  logs. A pod stuck in `ContainerCreating` is usually the NFS
  volume ([`../storage/README.md`](../storage/README.md#synology-nfs)).
- The operator's view: `kubectl -n cnpg-system logs deploy/cnpg-cloudnative-pg`.

More in [`../data/postgres.md`](../data/postgres.md).

### PostgresWalArchivingFailing

A CloudNativePG primary cannot ship WAL to Garage. Unarchived WAL stays on the
instance volume. This ends with a full volume and a stopped primary. Every minute of
it is missing from point-in-time restore.

- `kubectl -n <namespace> get cluster` and the `ContinuousArchiving` condition.
- The `plugin-barman-cloud` container logs on the primary show the S3 error.
- Garage itself: `kubectl -n garage get pods`, its logs, and `garage status`
  ([`../data/cloudnative-pg.md`](../data/cloudnative-pg.md)). An S3 `403` points at
  the key or the bucket grant. A timeout points at the `garage` network policy.

## Control plane

### etcd

Any `etcd*` alert from the chart's etcd group. The ones that reach Discord:

| Alert | Means |
|---|---|
| `etcdMembersDown` | a member has been down for 20 minutes: one more loss stops the cluster (raised to critical in `values.yaml`) |
| `etcdInsufficientMembers` | fewer than two of the three members answer the scrape: quorum is lost |
| `etcdNoLeader` | a member has no leader for a minute |
| `etcdHighNumberOfFailedGRPCRequests` | over 5 % of a gRPC method's requests fail |
| `etcdGRPCRequestsSlow` | p99 gRPC latency above 150 ms |
| `etcdHighFsyncDurations` | p99 WAL fsync above 1 s, the disk under etcd is too slow |
| `etcdDatabaseQuotaLowSpace` | the database is above 95 % of its quota; at 100 % etcd goes read-only |

Without quorum or a leader, the Kubernetes API stops accepting writes. No deploys, no
rescheduling, and Argo CD and cert-manager stall. Running pods keep serving.

```bash
export TALOSCONFIG=~/Documents/Code/github/Homelab/terraform/proxmox/hyper-cluster/k8s/talos/talosconfig
talosctl -n 10.3.10.31,10.3.10.32,10.3.10.33 etcd status
talosctl -n 10.3.10.31 etcd members
talosctl -n 10.3.10.31 etcd alarm list
talosctl -n <ip> logs etcd
```

- A member missing from `etcd status`: check its VM and Proxmox host first
  ([ProxmoxHostDown](#proxmoxhostdown)), then `talosctl -n <ip> service etcd`.
- Slow fsync or gRPC: the control plane disks are on each host's `local-lvm`. Look on the
  Proxmox row of SPOG for a backup, VolSync or Tdarr job that saturates that host's disk.
- Quota: run `talosctl -n <ip> etcd defrag` on one member at a time, never on two at once.
  Then run `talosctl -n <ip> etcd alarm disarm` if `alarm list` shows `NOSPACE`.

If a majority of members is lost, restore from the etcd snapshot
([`../backups/restore.md`](../backups/restore.md#etcd)). Do not remove or reset a member while
quorum is in doubt. See [`../cluster/talos.md`](../cluster/talos.md#remove-a-node).

## Kubernetes audit

The Loki ruler reads the API server audit log that Alloy collects from the control planes
(`k8s/talos/infra/loki/kube-audit-rules.yaml`). Alloy keeps only the lines the rules read.
To see them: `{job="kube-audit"} | json` in Grafana Explore. Talos keeps the full log on
each control plane for about 12 hours:
`talosctl -n <ip> read /var/log/audit/kube/kube-apiserver.log`.

If an alert looks real, act before you investigate. Every Kubernetes secret may be readable
to the attacker. Start with the credential that the alert names.

### KubeAdminFromUnexpectedSource

A cluster-admin certificate (group `system:masters`) was used from an address outside
10.3.10.0/24 and the WireGuard VPN (192.168.3.0/24). The alert names the user and the
address. A pod address (10.244.x.x) means that a workload holds the admin kubeconfig.

1. `talos:admin` from a pod address: find the pod with `kubectl get pods -A -o wide | grep <ip>`.
2. `admin` (the kubeconfig): the file or a copy of it has leaked. Rotate the Kubernetes CA
   with Talos ([`../cluster/talos.md`](../cluster/talos.md)), then issue a new kubeconfig.
3. If you used a new VPN or network that is not in the list, add its range to the rule.

### KubeServiceAccountExec

A service account used `exec`, `attach` or `port-forward` on a pod. Only the CloudNativePG
operator does that, to run `/controller/manager backup` each night, and the rule ignores
that one command. Your own `kubectl exec` uses the `admin` user and does not alert.

1. Find the pod that holds the service account: the alert names the account as
   `system:serviceaccount:<namespace>:<name>`.
2. Delete that pod and rotate anything it could read. Then read what it ran:
   `{job="kube-audit"} |= "<account>" | json` in Grafana Explore.

### KubeServiceAccountForbidden

A service account got more than 5 "forbidden" answers in 10 minutes. A stolen token that
tests its rights looks like this. A broken chart upgrade that lost a Role looks the same.

1. See what it asked for:
   `{job="kube-audit"} |= "<account>" |= "\"code\":403" | json` in Grafana Explore.
2. Requests that match the app's job after an upgrade: fix the Role in Git. Anything else:
   treat the pod as hacked, as in [KubeServiceAccountExec](#kubeserviceaccountexec).

### KubeRbacChangedOutsideArgo

A Role, ClusterRole or binding changed, and Argo CD or a known operator did not change it.
A Kubernetes upgrade from the laptop patches the bootstrap RBAC and fires this once. That is
expected.

1. See the change: `{job="kube-audit"} |= "rbac.authorization.k8s.io" | json` in Grafana
   Explore. The line holds the user, the object and the source address.
2. Not an upgrade and not you: delete the object or let Argo CD sync it back, then treat the
   user's credential as leaked.
3. A new operator that manages its own RBAC: add its service account to the rule.

### KubeAuditLogMissing

No audit lines reached Loki for 1 hour. While this fires, the other alerts in this group
cannot fire.

- `kubectl -n monitoring logs <alloy pod on a control plane>`: errors from
  `loki.source.file "kube_audit"` or the Loki writer.
- On a control plane: `talosctl -n <ip> ls /var/log/audit/kube`. The file must exist.

### LokiRulerFailing

The Loki ruler failed to run a rule, or failed to send to Alertmanager, for 15 minutes. The
UniFi and kube-audit alerts may then be silent.

- `kubectl -n monitoring logs loki-0 -c loki | grep -i -E "rule|notif"`: a LogQL error names
  the rule group. A send error names the Alertmanager URL.
- A rule change in `k8s/talos/infra/loki/*-rules.yaml` is the usual cause. Run its query in
  Grafana Explore.

## Alerting

### Alertmanager

Any `Alertmanager*` alert from the chart's Alertmanager group. The ones that reach Discord:

| Alert | Means |
|---|---|
| `AlertmanagerFailedReload` | the last config reload failed; the replica keeps running the previous config |
| `AlertmanagerConfigInconsistent` | the two replicas run different configs |
| `AlertmanagerMembersInconsistent`, `AlertmanagerClusterDown` | the replicas do not see each other, or half or more are down |
| `AlertmanagerClusterCrashlooping` | half or more of the replicas restarted more than 4 times in 10 min |
| `AlertmanagerClusterFailedToSendAlerts` | every replica fails to deliver to one integration (`discord`, or `webhook` for the heartbeat) |

A failing Discord integration cannot announce itself on Discord. That alert arrives when
delivery works again, or appears in the weekly review. The Cloudflare watchdog catches a
dead Alertmanager instead ([README.md](README.md#alert-path)).

```bash
kubectl -n monitoring get pods -l app.kubernetes.io/name=alertmanager
kubectl -n monitoring logs alertmanager-kube-prometheus-stack-alertmanager-0 -c config-reloader
kubectl -n monitoring logs alertmanager-kube-prometheus-stack-alertmanager-0 -c alertmanager
```

- Reload failure or inconsistent config: the last change to `alertmanager.config` in
  `k8s/talos/infra/kube-prometheus-stack/values.yaml`, or a changed key in the
  `alertmanager-discord-webhook` or `alertmanager-heartbeat` secrets. Revert in Git.
- Failed sends to `discord`: the webhook may be revoked. Rotate it as in
  [`../secrets/README.md`](../secrets/README.md#rotation-and-refresh). Failed sends to `webhook`: see the
  watchdog notes in [`../network/cloudflare.md`](../network/cloudflare.md#watchdog-worker).

## Network

### InternetDown

Every internet probe has failed for a minute. This message arrives after the line is back,
with the start time.

Every public site is down for visitors, and nothing reaches Discord until the line returns.
For one hour after the outage, `InternetRecentlyDown` mutes the alerts it sets off
([README.md](README.md#alert-path)).

- The UniFi gateway's system log in Loki (`{application="unifi_system_log"}`) shows whether
  the WAN dropped.
- `probe_duration_seconds{job="internet"}` for latency before the drop.

Nothing to fix in the cluster. If outages repeat, report them to the ISP with the outage
history from the SPOG Internet row.

### PublicSiteDown

A public site has failed through public DNS and Cloudflare for 5 minutes while the internet
is up.

The site is down for visitors.

- `curl -sI https://<instance>` from outside the LAN.
- `kubectl -n <namespace> get pods,httproute`.
- `probe_http_status_code`: 0 is DNS, TLS or a timeout. 5xx is the app or Traefik. 52x
  means that Cloudflare cannot reach the origin.
- Traefik public gateway: `kubectl -n traefik get pods` and its logs.

See [`../network/traefik.md`](../network/traefik.md) and
[`../network/cloudflare.md`](../network/cloudflare.md).

### InternalSiteDown

A `local.bigd.no` host has failed through the gateway's DNS and Traefik's private gateway for
20 minutes.

The app is unreachable on the LAN and over Tailscale, even if its pods are running.

- `kubectl -n <namespace> get pods,httproute`. The HTTPRoute status says whether the gateway
  accepted the route.
- `probe_http_status_code{job="internal-sites"}`: 0 is DNS, TLS or a timeout. 404 is a route
  that no longer matches the host. 5xx is the app or a backend with no endpoints.
- DNS: the name must be in `aliases` in `terraform/unifi/dns/records.tf`.
- TLS: `kubectl -n traefik get certificate`. The `*.local.bigd.no` wildcard covers one label.
- Traefik private gateway: `kubectl -n traefik get pods` and its logs.

Remove a host from the `internal-sites` Probe when it moves to KEDA scale to zero. Otherwise
the probe keeps it awake.

### UniFiConsoleAccess

Someone signed in to the UniFi console (Network or Protect). The Loki ruler reads the
`ADMIN_ACCESS` events that unpoller copies from the gateway's system log. The alert text
holds the account and the source IP. Home Assistant's own sign-ins do not alert.

If it was you, do nothing. If not, act at once. The console holds the camera recordings.

1. In UniFi OS, open Settings > Admins & Users. Remove the account, or reset its password.
2. Sign out all sessions of your ui.com account, and change its password. Check that MFA is
   still on.
3. Check the AUDIT events for what the account did:
   `{job="unpoller", category="AUDIT"} | json` in Grafana Explore.
4. If the source IP is on the LAN, find the device in UniFi and take it off the network.

### CameraNetworkBlocked

The UniFi firewall blocked traffic into or out of the camera network. The alert text
names the device, the target and the policy, for example
`MacBook Pro was blocked from accessing 10.3.30.10 by the Block Internal -> Camera Firewall Policy.`
Nothing on another network has a reason to talk to a camera
([camera zone](../network/unifi.md#camera-zone)).

- `Block <zone> -> Camera`: a device tried to reach a camera. If it was your own test,
  do nothing. If not, treat the device as hacked: find it in UniFi, take it off the
  network, and check what else it reached.
- `Block Camera -> <zone>`: a camera tried to reach out. A camera talks only to
  Protect, so treat the camera as hacked. Unplug it or block it in UniFi, then check
  for a firmware update in Protect before you connect it again.
- More context: `{job="unpoller", category="SECURITY"} | json` in Grafana Explore.

### UniFiHoneypotTouched

A device contacted a honeypot address (`.5` in each network,
[honeypot](../network/unifi.md#honeypot)). No real service uses these addresses, so the
device scans the network. The alert text names the device.

1. If it was your own test or a network scanner you ran, do nothing.
2. If not, treat the device as hacked. Find it in UniFi by name or MAC, and block it or
   take it off the network.
3. Look for other events from it:
   `{job="unpoller", category="SECURITY"} | json` in Grafana Explore.

### UniFiEventsMissing

Loki has no UniFi system log from unpoller for 3 hours. While this fires,
`UniFiConsoleAccess`, `CameraNetworkBlocked` and `UniFiHoneypotTouched` cannot fire.

- `kubectl -n monitoring logs deploy/unpoller`: a failed sign-in to the gateway, or
  push errors to Loki.
- The `unpoller` account on the console must still exist and have read access.

## User journeys

### UserJourneyFailing

A real browser signed in as the synthetic user failed the same step of a user journey on
three runs in a row ([README.md](README.md#user-journeys)).

Users probably see the same failure, even when the site's probes are green.

- The step and the page URL it failed on: `kubectl -n synthetics logs job/<newest
  logeverylift-journey-*>`, line `step <name> failed at <url>`.
- A fresh run: `kubectl -n synthetics create job journey-manual
  --from=cronjob/logeverylift-journey`.
- The latest logeverylift promotion: Kargo project `logeverylift-cd` and its newest
  `kargo/promotion/prod` PR. A failure directly after a deploy is a regression. Roll back:
  promote the previous Freight.
- Only `login` fails: check the synthetic user's password or the account itself before the
  app.
- `open-workout` fails: the synthetic user's program was renamed, deleted or emptied.

Delete `journey-manual` when done.

### UserJourneyNotRunning

No logeverylift journey result has reached Prometheus for 30 minutes.
`UserJourneyFailing` cannot fire.

- `kubectl -n synthetics get cronjob,jobs,pods`. An OOMKilled pod is Chromium over its 1 GiB.
- `kubectl -n synthetics get externalsecret`: the password must sync.
- The job log ends in a remote-write error: check the `synthetics` rule in the `prometheus`
  CiliumNetworkPolicy, or `enableRemoteWriteReceiver` in the chart values.

## NAS

### NasDiskUnhealthy

DSM reports a disk as not normal.

No impact while the RAID holds. A second failure loses data.

Check Storage Manager > HDD/SSD on nas.local.bigd.no and replace the disk.

### NasRaidDegraded

DSM reports the RAID as degraded (status 11) or crashed (status 12).

The NAS holds the media, every NFS volume and every backup. First stop all writes to it.
Then check Storage Manager on nas.local.bigd.no.

### NasRaidBusy

DSM runs a task on the RAID, for example a scheduled data scrub (status 13). This is info,
so it does not reach Discord.

No action. The data is safe. NFS volumes and backups are slower until the task ends.
Storage Manager on nas.local.bigd.no shows the progress.

### NasVolumeAlmostFull

Volume 1 is over 90 % full. It holds the media, the cluster volumes and every backup. The
alert stays open for 6 hours after the volume drops under 90 %.

Writes, including backups, fail when it fills.

Free space: old media first, then backup retention on PBS
([`../backups/pbs.md`](../backups/pbs.md)).

### NasVolumeFillingUp

At the rate of the last 24 hours, Volume 1 is full within 4 days. This alert fires before
`NasVolumeAlmostFull` when something writes fast. The usual causes are a large download, a
backup that grew, or a log that grows without limit.

Find the writer before you free space. DSM > Storage Manager > Volume 1 shows usage per
shared folder. The cluster volumes are under the `k8s-volumes` share. The same fixes as for
[NasVolumeAlmostFull](#nasvolumealmostfull) apply.

### NasMetricsDown

Prometheus has not reached the NAS over SNMPv3 for 30 minutes. The NAS alerts are blind.

- `kubectl -n monitoring logs deploy/snmp-exporter`
- DSM > Terminal & SNMP: check that SNMP is still on and that user `snmp-exporter` still
  exists.

## Proxmox

### ProxmoxHostDown

The Proxmox cluster reports a host offline for 5 minutes. Its Talos VMs are down with it.

Pods on those VMs reschedule, except those pinned to the node (the GPU node, proxmox-local
PVCs).

Check the host's power and network, then the Proxmox UI. See
[`../cluster/proxmox.md`](../cluster/proxmox.md).

### ProxmoxStorageAlmostFull

A Proxmox storage is over 85 % full. `local-lvm` holds the proxmox-local PVCs, where
Proxmox CSI leaves orphaned volumes. `pbs` holds every VM backup. Host-local storages are
named `<host>/<storage>`. Shared ones (`pbs`, `nfs-vmstore`) alert once, without a host. The
alert stays open for 6 hours after the storage drops under 85 %.

- For `local-lvm`, compare `lvs` on the host with `kubectl get pv`. Volumes with no PV
  are orphans ([`../storage/README.md`](../storage/README.md#deleting-a-pvc)).

### ProxmoxStorageFillingUp

A Proxmox storage is over half full, and at the rate of the last 24 hours it is full within
4 days.

- `local-lvm`: a PVC on `proxmox-local` grows, or orphaned volumes accumulate. Check as
  for [ProxmoxStorageAlmostFull](#proxmoxstoragealmostfull).
- `pbs`: backups grow faster than prune and GC remove them
  ([`../backups/pbs.md`](../backups/pbs.md)).

### ProxmoxMetricsDown

Prometheus has not reached the Proxmox API for 30 minutes. The Proxmox alerts are blind.

- `kubectl -n monitoring logs deploy/pve-exporter`
- Check that the `prometheus@pve` token in Bitwarden is still valid.

### ProxmoxHostHot

A host's CPU has been above 90 °C for 10 minutes. The i5-11400T throttles at 100 °C.

Workloads on that host slow down.

Check for a blocked fan or dust, and find what loads the host.

### ProxmoxSensorsDown

Prometheus has not reached node-exporter on any Proxmox host for 30 minutes. ProxmoxHostHot
is blind.

- `systemctl status prometheus-node-exporter` on the hosts.
- `terraform/proxmox/hyper-cluster/datacenter/sensors.tf` installs it.
