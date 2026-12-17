#!/usr/bin/env bash
#
# backup-secrets.sh — snapshot a repo's local-only / git-ignored files into an
# encrypted disk image and copy it to the NAS over SMB.
#
# These files hold real secrets and unversioned work (kubeconfigs, tfvars,
# drafts, …). Git ignores them on purpose, so a lost laptop loses them.
# This script bundles the files listed in the repo's backup sources into a
# timestamped .zip, wraps the zip in an AES-256 encrypted disk image (.dmg),
# copies the image to an SMB share on the NAS (one subfolder per repo), keeps
# the newest $KEEP images, and unmounts the share. The share is readable by
# more than you (pods mount it), so the zip never reaches it unencrypted.
#
# The script reads and merges two backup sources (either may be absent): a block
# between the "# backup:start" / "# backup:end" markers in the repo's .gitignore
# and a standalone .backup-manifest. A path listed in both becomes one entry.
#
# Only file PATHS live in the repo (both sources) — never their contents.
#
# Requires: macOS (mount_smbfs, diskutil, hdiutil), git, and zip/unzip (built in).
#
# Reuse in another repo:
#   1. Copy this script into the repo (e.g. scripts/).
#   2. List the files to back up in either place (or both): a
#      "# backup:start" / "# backup:end" block in .gitignore, or a
#      .backup-manifest in the repo root.
#   3. Run it. The archive and NAS subfolder are named after the repo folder.
#
# Usage:
#   scripts/backup-secrets.sh            # snapshot + copy to the NAS
#   scripts/backup-secrets.sh --list     # print the backup list and exit
#   scripts/backup-secrets.sh --dry-run  # build the image in $TMPDIR, skip upload
#   scripts/backup-secrets.sh --help     # show usage
#
# Backup sources (repo-relative paths, one per line; # comments and blank lines
# ignored; globs allowed, no spaces in paths). The script reads and merges both:
#   - a marker block in .gitignore, so a listed path is git-ignored AND backed up:
#       # backup:start
#       path/to/secret.file
#       # backup:end
#   - a standalone .backup-manifest listing paths the same way.
#
# Config (override via env):
#   NAS_HOST         NAS hostname             (default nas.local.bigd.no)
#   NAS_SHARE        SMB share name           (default shared-data)
#   NAS_BACKUP_ROOT  parent dir on the share  (default documents/IT/Repo-Hidden-Files-Backups)
#   NAS_DIR          already-mounted share root; skip mounting
#   MANIFEST_FILE    manifest path            (default <repo-root>/.backup-manifest)
#   GITIGNORE_FILE   file holding the block   (default <repo-root>/.gitignore)
#   KEEP             snapshots to retain      (0 = keep all, default 14)
#
# Auth: the script always prompts for the image password (twice) and the SMB
# username and password. Keep the image password in your Bitwarden vault; without
# it no image opens. mount_smbfs asks for the SMB password itself: no sudo,
# nothing stored. The NAS needs SMB enabled and the share accessible to that
# user. Or mount the share in Finder and pass NAS_DIR.
#
# Restore:
#   open <share>/.../<repo>/<file>.dmg    # asks for the image password
#   unzip /Volumes/<file>/<file>.zip      # at the repo root: restores the tree
#
set -euo pipefail

NAS_HOST="${NAS_HOST:-nas.local.bigd.no}"
NAS_SHARE="${NAS_SHARE:-shared-data}"
NAS_BACKUP_ROOT="${NAS_BACKUP_ROOT:-documents/IT/Repo-Hidden-Files-Backups}"
NAS_DIR="${NAS_DIR:-}"
KEEP="${KEEP:-14}"

# The lines between these two markers in .gitignore are the backup paths.
BACKUP_BEGIN='# backup:start'
BACKUP_END='# backup:end'

log()  { printf '\033[0;34m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[0;33m[skip]\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[0;31m[err]\033[0m %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<EOF
Usage: $(basename "$0") [--list | --dry-run | --help]

Snapshot this repo's git-ignored files (from a .gitignore backup block and/or
.backup-manifest) into a timestamped .zip inside an encrypted .dmg, and copy the
image to the NAS over SMB.

  (no args)    snapshot + copy to the NAS
  --list       print the backup list and exit
  --dry-run    build and verify the image in \$TMPDIR, skip the upload
  --help       show this help

Backup-source format and env-var config are documented at the top of this script.
EOF
}

# --- Parse arguments -------------------------------------------------------
MODE=run
case "${1:-}" in
  "")                 MODE=run ;;
  --list)             MODE=list ;;
  --dry-run)          MODE=dry ;;
  -h|--help)          usage; exit 0 ;;
  *)                  usage >&2; die "unknown argument: $1" ;;
esac

# --- Locate the repo and its manifest --------------------------------------
REPO_ROOT="$(git rev-parse --show-toplevel)" || die "not inside the git repo"
cd "$REPO_ROOT"
REPO="$(basename "$REPO_ROOT")"
MANIFEST_FILE="${MANIFEST_FILE:-$REPO_ROOT/.backup-manifest}"
GITIGNORE_FILE="${GITIGNORE_FILE:-$REPO_ROOT/.gitignore}"
NAS_SUBDIR="$NAS_BACKUP_ROOT/$REPO"

[[ -f "$MANIFEST_FILE" || -f "$GITIGNORE_FILE" ]] \
  || die "no backup source — add a '$BACKUP_BEGIN' block to .gitignore or a .backup-manifest at the repo root"

# Emit candidate paths from both sources: the marker block in .gitignore, then
# the standalone .backup-manifest. Either file may be absent.
collect_patterns() {
  if [[ -f "$GITIGNORE_FILE" ]]; then
    awk -v b="$BACKUP_BEGIN" -v e="$BACKUP_END" \
      '$0==b {f=1; next} $0==e {f=0} f' "$GITIGNORE_FILE"
  fi
  [[ -f "$MANIFEST_FILE" ]] && cat "$MANIFEST_FILE"
}

# Merge both sources: present[] = files that exist, missing[] = listed but
# absent. A path listed in both sources becomes one entry. Dedup uses
# space-delimited string sets (bash 3.2 has no associative arrays). This is safe
# because backup paths may not contain spaces.
present=()
missing=()
seen_present=" "
seen_missing=" "
while IFS= read -r raw || [[ -n "$raw" ]]; do
  line="${raw#"${raw%%[![:space:]]*}"}"   # trim leading whitespace
  line="${line%"${line##*[![:space:]]}"}" # trim trailing whitespace
  [[ -z "$line" || "$line" == '#'* ]] && continue
  if matches="$(compgen -G "$line" 2>/dev/null)"; then
    while IFS= read -r m; do
      [[ -f "$m" ]] || continue
      [[ "$seen_present" == *" $m "* ]] && continue
      seen_present+="$m "
      present+=("$m")
    done <<< "$matches"
  else
    [[ "$seen_missing" == *" $line "* ]] && continue
    seen_missing+="$line "
    missing+=("$line")
  fi
done < <(collect_patterns)

if [[ "$MODE" == list ]]; then
  log "Backup list (.gitignore block + .backup-manifest):"
  if (( ${#present[@]} )); then for f in "${present[@]}"; do printf '  \033[0;32m•\033[0m %s\n' "$f"; done; fi
  if (( ${#missing[@]} )); then for f in "${missing[@]}"; do printf '  \033[0;31m✗\033[0m %s (missing)\n' "$f"; done; fi
  exit 0
fi

if (( ${#missing[@]} )); then for f in "${missing[@]}"; do warn "$f not found"; done; fi
(( ${#present[@]} )) || die "nothing to back up — manifest matched no existing files"

# --- Build the archive -----------------------------------------------------
STAMP="$(date +%Y%m%d-%H%M%S)"
NAME="${REPO}-$(hostname -s)-${STAMP}"
ARCHIVE="$NAME.zip"
IMAGE="$NAME.dmg"

# Cleanup handles both the temp build dir and the SMB mount (if we mounted one).
TMP="$(mktemp -d)"
MNT=""
MOUNTED=false
cleanup() {
  # Always unmount a share this script mounted. A plain umount can fail while
  # the share is busy, so a forced unmount is the fallback.
  if $MOUNTED; then
    umount "$MNT" 2>/dev/null || diskutil unmount force "$MNT" >/dev/null 2>&1 || true
  fi
  [[ -n "$MNT" ]] && rmdir "$MNT" 2>/dev/null || true
  rm -rf "$TMP"
}
trap cleanup EXIT

log "Bundling ${#present[@]} files → $ARCHIVE"
for f in "${present[@]}"; do printf '  \033[0;32m•\033[0m %s\n' "$f"; done
# Paths are repo-relative (the cwd is the repo root), so the zip restores into
# the same tree on extract.
mkdir "$TMP/src"
zip -q "$TMP/src/$ARCHIVE" "${present[@]}"
log "Archive size: $(du -h "$TMP/src/$ARCHIVE" | cut -f1)"

IMAGE_PW=""
while [[ -z "$IMAGE_PW" ]]; do
  read -r -s -p "Image password (keep it in your Bitwarden vault): " IMAGE_PW </dev/tty; echo
done
read -r -s -p "Image password again: " pw2 </dev/tty; echo
[[ "$IMAGE_PW" == "$pw2" ]] || die "the two passwords differ"
unset pw2

# -stdinpass reads a NUL-terminated password, so it never shows in the process list.
printf '%s\0' "$IMAGE_PW" | hdiutil create -quiet -stdinpass -encryption AES-256 \
  -format UDZO -volname "$NAME" -srcfolder "$TMP/src" "$TMP/$IMAGE" \
  || die "hdiutil create failed"
rm -f "$TMP/src/$ARCHIVE"
log "Encrypted image: $IMAGE ($(du -h "$TMP/$IMAGE" | cut -f1))"

# Open the image with the password and CRC-test the zip inside, so a run never
# reports success for an image that cannot be opened.
verify_image() {
  local img="$1" mp="$TMP/verify"
  mkdir -p "$mp"
  printf '%s\0' "$IMAGE_PW" | hdiutil attach -quiet -stdinpass -readonly -nobrowse \
    -mountpoint "$mp" "$img" || die "verify failed: $img does not open with this password"
  local ok=true n
  unzip -tqq "$mp/$ARCHIVE" >/dev/null 2>&1 || ok=false
  n="$(zipinfo -1 "$mp/$ARCHIVE" 2>/dev/null | grep -cv '/$' || true)"
  hdiutil detach -quiet "$mp" || hdiutil detach -quiet -force "$mp" || true
  $ok || die "verify failed: the zip inside $img is unreadable or corrupt"
  [[ "$n" == "${#present[@]}" ]] || die "verify failed: expected ${#present[@]} files, $img has $n"
  log "Verified $n files in $img"
}

if [[ "$MODE" == dry ]]; then
  verify_image "$TMP/$IMAGE"
  out="${TMPDIR:-/tmp}/$IMAGE"
  cp "$TMP/$IMAGE" "$out"
  log "--dry-run: wrote $out, skipped upload"
  exit 0
fi

# --- Resolve the destination: a share you mounted yourself, or mount it -----
if [[ -n "$NAS_DIR" ]]; then
  [[ -d "$NAS_DIR" ]] || die "NAS_DIR '$NAS_DIR' is not a directory (is the share mounted?)"
  BASE="$NAS_DIR"
else
  NAS_USER=""
  while [[ -z "$NAS_USER" ]]; do read -r -p "NAS username: " NAS_USER </dev/tty; done
  # macOS refuses to mount the same SMB share twice ("File exists"). If the
  # share is already mounted (Finder, or a prior run), reuse it. Do not unmount
  # it on exit, because this script did not open it.
  existing="$(/sbin/mount | awk -v sh="/$NAS_SHARE" '/\(smbfs/ && $1 ~ sh"$" {print $3; exit}')"
  if [[ -n "$existing" ]]; then
    log "//$NAS_HOST/$NAS_SHARE already mounted at $existing — reusing it"
    BASE="$existing"
  else
    MNT="$(mktemp -d)"
    log "Mounting //$NAS_USER@$NAS_HOST/$NAS_SHARE — enter the NAS password when asked"
    # mount_smbfs prompts for the password itself; no sudo, nothing on disk.
    mount_smbfs "//${NAS_USER}@${NAS_HOST}/${NAS_SHARE}" "$MNT" \
      || die "SMB mount failed — check the username/password, that SMB is enabled on the NAS, and that '$NAS_USER' can access '$NAS_SHARE'"
    MOUNTED=true
    BASE="$MNT"
  fi
fi

# --- Copy, verify, prune ---------------------------------------------------
DEST="$BASE/$NAS_SUBDIR"
mkdir -p "$DEST"
log "Copying → $DEST/$IMAGE"
cp "$TMP/$IMAGE" "$DEST/"

# Read the image back from the NAS. This catches a truncated SMB write before
# the run reports success.
verify_image "$DEST/$IMAGE"
unset IMAGE_PW

if [[ "$KEEP" -gt 0 ]]; then
  log "Pruning to newest $KEEP snapshots"
  # Our archive names are timestamped (no spaces/newlines), so sorting by mtime
  # with `ls -t` is safe and simpler than a portable find-based sort.
  # shellcheck disable=SC2012
  ls -1t "$DEST/${REPO}-"*.dmg 2>/dev/null | tail -n +$((KEEP + 1)) \
    | while read -r old; do rm -f "$old"; done
fi

log "Done — $NAS_SUBDIR/$IMAGE on the NAS"
