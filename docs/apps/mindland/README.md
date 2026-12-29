# Mindland

Mindland is a small world with one raccoon. Claude is his mind: he sees a picture of what is
around him, thinks, and decides what he does. He can die. The separate `mortennordbye/mindland`
repo builds the image, `ghcr.io/mortennordbye/mindland`. The manifests live in
[`k8s/talos/apps/mindland/`](../../../k8s/talos/apps/mindland/kustomization.yaml).

| | |
|---|---|
| URL | `https://mindland.local.bigd.no`, private gateway |
| Namespace | `mindland` |
| Delivery | by hand: a commit that changes `newTag` in `kustomization.yaml` |
| Cost | at most `DAILY_LIMIT_USD` a day for the Claude API |
| Key | Secrets Manager `mindland-anthropic-api-key` |

The app, its metrics and its alerts use the name `raccoon`.

## Pod

One replica with `Recreate`, because only one world may live from one folder
([`deployment.yaml`](../../../k8s/talos/apps/mindland/deployment.yaml)). It runs as uid 10001 with
no capabilities and a read-only root. A hidden Chromium draws what he sees on the CPU, so there is
no CPU limit. The first picture after a start is the slow one. If it takes more than 180 seconds,
the app ends it and he cannot think.

The pod runs on any worker and prefers the one on `hyper1`, which has the most free processor.

| Port | Serves | Reached by |
|---|---|---|
| 8940 | the window | Traefik |
| 9464 | `/metrics`, and `/healthz` for the probes | Prometheus and the kubelet. `METRICS_PORT` must stay set |
| 8941 | the admin page, only on `127.0.0.1` | `kubectl port-forward` |

## Exposure

The window has no sign-in, and `ADMIN_IN_WINDOW=on` gives an Admin button to everybody who can open
it. Every device on the LAN and the VPN can read his thoughts and use the admin tools. Set it to
`off` before the app ever gets a route on the public gateway.

`WINDOW_HOSTS` must hold every name under which the window is opened. Another name gets a 421. Only
`/healthz` answers under every name.

The CiliumNetworkPolicy lets him reach only `api.anthropic.com`. DNS answers for that one name only,
so `ndots: 1` in the Deployment must stay.

## Storage

His life is in `/data/life` on the PVC `mindland-data` (5Gi, `syno-nfs-csi`). The app keeps a copy
of him in the same folder at each start and every 2 hours.

VolSync copies the volume to `k8s-backups` every 6 hours
([`volsync.yaml`](../../../k8s/talos/apps/mindland/volsync.yaml)). That share has snapshots and goes to
Google Drive each night. So a lost volume costs him at most 6 hours, and a lost NAS about a day.
To bring him back, follow [App volume (VolSync)](../../platform/backups/restore.md#app-volume-volsync)
with `<ns>` = `mindland`, `<app>` = `mindland` and `<pvc>` = `mindland-data`.

## Update by hand

1. Read what changed in the app repo. An update can change his saved life, and an older image can
   refuse a life that a newer image saved.
2. Set `newTag` in `kustomization.yaml`, through a pull request.
3. Argo CD restarts the pod. He is saved first, and he feels that he slept.

Renovate ignores this image, and there is no Kargo project.

## Stop the world

```bash
kubectl --context admin@genesis -n mindland scale deploy/mindland --replicas=0
```

Argo CD ignores `replicas`, so the world stays stopped until you scale it to 1. A tool can change
him only while the world is stopped.

## Tools pod

It mounts the volume with the image that runs now. Kyverno holds the pods here to Pod Security `restricted`.

```bash
IMAGE=$(kubectl --context admin@genesis -n mindland get deploy mindland \
  -o jsonpath='{.spec.template.spec.containers[0].image}')
kubectl --context admin@genesis apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: mindland-tools
  namespace: mindland
spec:
  restartPolicy: Never
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 10001
    runAsGroup: 10001
    fsGroup: 10001
    seccompProfile: {type: RuntimeDefault}
  containers:
    - name: tools
      image: $IMAGE
      command: ["sleep", "3600"]
      env:
        - {name: DATA_DIR, value: /data/life}
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities: {drop: ["ALL"]}
      resources:
        requests: {cpu: 50m, memory: 128Mi}
        limits: {memory: 512Mi}
      volumeMounts:
        - {name: data, mountPath: /data}
        - {name: tmp, mountPath: /tmp}
  volumes:
    - {name: data, persistentVolumeClaim: {claimName: mindland-data}}
    - {name: tmp, emptyDir: {}}
EOF
```

`kubectl --context admin@genesis -n mindland exec -it mindland-tools -- node tools/revisions.ts list`
shows the copies, and `restore <name>` puts one back. Delete the pod before you start the world.

## Begin a new life

`npm run new-life` lays a life away only after a death. To move a life away while he lives, for
example a trial life:

1. Stop the world and start the tools pod.
2. Move his folder. It stays on the same volume:
   `kubectl --context admin@genesis -n mindland exec mindland-tools -- mv /data/life /data/old-life-1`
3. Delete the tools pod.
4. If the new life gets another land, change `SEED` in a pull request and wait until Argo CD is
   synced. `SEED` counts only at the first start of a life.
5. Scale to 1. The first start with an empty folder begins a new life.

To get the old life back, stop the world and move the folders the other way.

## Alerts

They are in [`monitoring.yaml`](../../../k8s/talos/apps/mindland/monitoring.yaml). All of them reach
Discord at once, the warnings too.

| Alert | Means | Action |
|---|---|---|
| `RaccoonWorldIsDown` | no metrics for 10 minutes | check the pod, then its logs |
| `RaccoonDoesNotThink` | he is awake, but no thought worked for 15 minutes | look for `thought failed` in the logs: the API, the key or the hidden browser |
| `RaccoonCannotAct` | his mind cannot act for half an hour, and money is not the reason | look at `raccoon_cannot_act_reason`, then for `thought failed` in the logs |
| `RaccoonDoesNotSee` | no picture for his mind for 15 minutes. He thinks on without one | look for `no picture` in the logs: the hidden browser |
| `RaccoonHasNoMind` | he runs with `MIND` off after a life with a mind | set `MIND` to `on` |
| `RaccoonMoneyLimitReached` | the money for today is used, or too little is left for one more thought | nothing: he goes on after midnight |
| `RaccoonIsUnhappy` | a low mood for 8 hours | look at the admin page, or visit him |
| `RaccoonIsInDanger`, `RaccoonIsDying` | his body is very weak | look at the admin page |
| `RaccoonIsNearTheEndOfHisLife` | he is very old | nothing |
| `RaccoonDied` | his life ended | nothing breaks: the world goes on without him |
| `RaccoonPartOfHisWorldBroke` | a fault in a side part. He lives on, but that part can be quiet until the next start | look for `side part` in the logs. When it began with a new word in `GROW`, take that word away |
| `RaccoonIsNotSaved` | the disk does not take his files | do not restart the pod. Check the space on the volume |
| `RaccoonNoGoodRevision` | no good copy for 6 hours | look for `No revision` in the logs |
| `RaccoonNoSecondCopy` | no copy on the second volume for 6 hours | look for `No second copy` in the logs |
| `RaccoonCameBackFromACopy` | his files were broken at a start | check the NAS |
