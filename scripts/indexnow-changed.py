#!/usr/bin/env python3
"""Print the sitemap URLs whose text changed since the last run.

Usage: indexnow-changed.py https://nordbye.it state.json > urls.txt
Without a state file it prints every URL. It writes the new state to state.json.
EXPECTED_BUILD is the commit to wait for. Without it, any build other than the last one counts.
"""
import hashlib
import json
import os
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

site, state_file = sys.argv[1].rstrip("/"), sys.argv[2]
WAIT_SECONDS = int(os.environ.get("WAIT_SECONDS", "600"))
EXPECTED = os.environ.get("EXPECTED_BUILD", "")
BUILD = re.compile(r"/commit/([0-9a-f]{7,40})")


def get(url):
    # The query passes the Cloudflare cache, which can hold the page from the previous image.
    # Cloudflare answers 403 to the default Python user agent.
    request = urllib.request.Request(f"{url}?indexnow={time.time_ns()}", headers={"User-Agent": "nordbye-indexnow"})
    try:
        with urllib.request.urlopen(request, timeout=30) as r:
            return r.read().decode()
    except OSError as e:
        print(f"{url}: {e}", file=sys.stderr)
        return ""


def build_of(html):
    found = BUILD.search(html)
    return found and found.group(1)


def fingerprint(html):
    description = re.findall(r'<meta name="description" content="([^"]*)"', html)
    text = re.sub(r"(?s)<(script|style)\b.*?</\1>|<!--.*?-->|<[^>]+>", " ", html)
    text = text.replace(build_of(html) or "", "")
    return hashlib.sha256(" ".join([*description, *text.split()]).encode()).hexdigest()


def page(url, build):
    # During a rollout, old and new pods answer in turn.
    for _ in range(30):
        html = get(url)
        if build_of(html) == build:
            return url, fingerprint(html)
        time.sleep(2)
    raise SystemExit(f"{url} does not serve build {build}")


old = json.load(open(state_file)) if os.path.exists(state_file) else {"build": None, "pages": {}}
deadline = time.time() + WAIT_SECONDS
while time.time() < deadline:
    build = build_of(get(site + "/"))
    if build and (EXPECTED.startswith(build) if EXPECTED else build != old["build"]):
        break
    time.sleep(10)
# After a timeout, the live build counts: a newer promotion can replace the expected one.
build = build_of(get(site + "/"))

urls = re.findall(r"<loc>([^<]+)</loc>", get(site + "/sitemap.xml"))
if not urls or not build:
    raise SystemExit(f"{site} has no sitemap URLs or no build id")
with ThreadPoolExecutor(4) as pool:
    pages = dict(pool.map(lambda u: page(u, build), urls))

# A page that left the sitemap is submitted too, so that the engines see it is gone.
changed = [u for u in {**pages, **old["pages"]} if pages.get(u) != old["pages"].get(u)]
json.dump({"build": build, "pages": pages}, open(state_file, "w"))
print(f"build {old['build']} -> {build}: {len(changed)} of {len(pages)} pages changed", file=sys.stderr)
print("\n".join(changed))
