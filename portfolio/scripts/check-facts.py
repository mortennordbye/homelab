"""Compare the portfolio with the OpenSelf profile, the source of the career facts.

Runs on the laptop only: the readable profile is never in CI. Changes nothing, except that
--reviewed writes the current profile versions to cv/openself.json.

cv/openself.json is git-ignored, because OpenSelf ids and customer names must stay out of this repo:
  work      case study slug -> ids of the profile entries it is written from
  reviewed  profile entry id -> the profile commit its portfolio text was last read against
  names     more hidden names to look for
  allow     name -> path globs where the word is not the customer
"""

import fnmatch
import json
import os
import re
import subprocess
import sys
from pathlib import Path

PORTFOLIO = Path(__file__).resolve().parent.parent
REPO = PORTFOLIO.parent
HOME = Path(os.environ.get("OPENSELF_HOME", "~/Documents/Code/github/openself/my-openself")).expanduser()
PROFILE = HOME / "profile"
MAP = PORTFOLIO / "cv/openself.json"
CONTENT = PORTFOLIO / "src/content"

MONTHS = {m: f"{i:02}" for i, names in enumerate(
    ("jan", "feb", "mar", "apr", "may mai", "jun", "jul", "aug", "sep", "oct okt", "nov", "dec des"), 1)
    for m in names.split()}
LEGAL = re.compile(r"\s+(AS|ASA|SA|Holding AS)$")


def month(text):
    """'Oct 2026' -> '2026-10', '2018' -> '2018', 'Present' -> 'ongoing'."""
    text = text.strip().lower()
    if text in ("present", "nå"):
        return "ongoing"
    m = re.fullmatch(r"(?:([a-zæøå]+)\.? )?(\d{4})", text)
    if not m or (m[1] and m[1][:3] not in MONTHS):
        sys.exit(f"cannot read the date {text!r}")
    return f"{m[2]}-{MONTHS[m[1][:3]]}" if m[1] else m[2]


def period(text):
    parts = re.split(r"\s*[–—]\s*|\s+-\s+", text)
    return month(parts[0]), month(parts[-1])


def same(a, b):
    """Equal at the precision both sides have: 2018 matches 2018-08."""
    n = min(len(a), len(b))
    return a == b if "ongoing" in (a, b) else a[:n] == b[:n]


def resume(path):
    """[{role, company, period}] of the experience list."""
    return [dict(zip(("role", "company", "period"), m)) for m in re.findall(
        r'^    role: "(.+?)",\n    company: "(.+?)",\n(?:    location: .+\n)?    period: "(.+?)",$',
        path.read_text(), re.M)]


def shift(ym, months):
    n = int(ym[:4]) * 12 + int(ym[5:]) - 1 + months
    return f"{n // 12}-{n % 12 + 1:02}"


def spans(e):
    """[(start, end)] of an employment. The site shows one with a break as two jobs."""
    out, start = [], e.get("start")
    for b in sorted(e.list("breaks")):
        first, last = b.split("/")
        out.append((start, shift(first, -1)))
        start = shift(last, 1)
    return out + [(start, e.get("end"))]


def frontmatter(path, key):
    m = re.search(rf'^{key}: "(.+)"$', path.read_text().split("\n---", 1)[0], re.M)
    return m[1] if m else ""


def unmentioned(path, text):
    """The stack items of a case study that its profile entries never mention, versions ignored."""
    stack = re.search(r"^stack:(.*?)^\w", path.read_text().split("\n---", 1)[0], re.M | re.S)[1]
    for item in re.findall(r'"(.+?)"', stack):
        parts = [re.sub(r"\s\d+$", "", x).lower() for x in re.split(r" [/+] ", item)]
        if not any(x in text for x in parts):
            yield item


def main():
    if not PROFILE.is_dir():
        sys.exit(f"no readable profile at {PROFILE} (set OPENSELF_HOME, or run `make pull` there)")
    if not MAP.is_file():
        sys.exit(f"{MAP.relative_to(REPO)} is missing: restore it from the backup")
    sys.path.insert(0, str(HOME / "openself"))
    from openself import export, model

    profile = model.load_profile(PROFILE)
    links = json.loads(MAP.read_text())
    jobs = [(e, *span) for e in profile.of_type("employment") for span in spans(e)]
    assignments = {e.id: e for e in profile.of_type("assignment")}
    wrong, notes, used = [], [], {}

    for path in (CONTENT / "resume.ts", CONTENT / "no/resume.ts"):
        shown = resume(path)
        if len(shown) != len(jobs):
            wrong.append(f"{path.name}: {len(shown)} jobs, the profile has {len(jobs)}")
        for job in shown:
            start, end = period(job["period"])
            where = f"{path.relative_to(CONTENT)}: {job['role']}, {job['period']}"
            match = [j for j in jobs if same(start, j[1])]
            if len(match) != 1:
                wrong.append(f"{where}: no single employment starts then")
                continue
            e, _, ended = match[0]
            used.setdefault(e.id, set()).add("resume")
            for a in assignments.values():
                if a.get("employment") == e.id:
                    used.setdefault(a.id, set()).add("resume")
            # The Norwegian page translates titles and some employers, so only its dates are compared.
            if path.parent == CONTENT and LEGAL.sub("", job["company"]) != LEGAL.sub("", e.get("employer")):
                wrong.append(f"{where}: employer is {e.get('employer')!r}")
            if not same(end, ended):
                wrong.append(f"{where}: the profile says it ended {ended}")
            if path.parent == CONTENT and job["role"] != e.get("title"):
                wrong.append(f"{where}: title is {e.get('title')!r}")

    cases = {p.name.removesuffix(".mdx"): p for p in (CONTENT / "work").glob("*.mdx") if not p.name.endswith(".no.mdx")}
    for slug in sorted(cases.keys() | links["work"].keys()):
        ids = links["work"].get(slug)
        if slug not in cases or ids is None:
            wrong.append(f"{slug}: " + ("not linked to the profile" if slug in cases else "linked, but the page is gone"))
            continue
        missing = [i for i in ids if i not in profile.entries]
        if missing:
            wrong.append(f"{slug}: not in the profile: {', '.join(missing)}")
            continue
        for i in ids:
            used.setdefault(i, set()).add(slug)
        text = "\n".join((PROFILE / model.find(PROFILE, i)).read_text() for i in ids).lower()
        if tech := list(unmentioned(cases[slug], text)):
            notes.append(f"{slug}: not in its profile entries: {', '.join(tech)}")
        sources = [profile.entries[i] for i in ids if profile.entries[i].get("start")]
        if sources:
            start, end = period(frontmatter(cases[slug], "period"))
            first = min(e.get("start") for e in sources)
            last = max(e.get("end") for e in sources)
            early = start < first[:len(start)]
            late = last != "ongoing" and (end == "ongoing" or end > last[:len(end)])
            if early or late:
                wrong.append(f"{slug}: {frontmatter(cases[slug], 'period')!r} is outside {first} to {last}")

    # names=False: this repo is public, so no customer is named, also those the profile allows.
    hidden = export.hidden(profile, names=False)
    words = {n for h in hidden for n in (h, LEGAL.sub("", h))} | set(links.get("names", []))
    pattern = re.compile(r"(?<!\w)(" + "|".join(map(re.escape, sorted(words, key=len, reverse=True))) + r")(?!\w)")
    files = subprocess.run(["git", "-C", REPO, "ls-files", "-co", "--exclude-standard", "-z"],
                           capture_output=True, text=True, check=True).stdout.split("\0")
    for name in filter(None, files):
        try:
            text = (REPO / name).read_text()
        except (UnicodeDecodeError, OSError):
            continue
        for n, line in enumerate(text.split("\n"), 1):
            allow = links.get("allow", {})
            if any(not any(fnmatch.fnmatch(name, g) for g in allow.get(hit, [])) for hit in pattern.findall(line)):
                # The name itself stays out of the output, which can end up in a pull request.
                wrong.append(f"{name}:{n}: has a hidden name")

    def version(i):
        return subprocess.run(["git", "-C", PROFILE, "log", "-1", "--format=%h", "--", model.find(PROFILE, i)],
                              capture_output=True, text=True, check=True).stdout.strip()

    now = {i: version(i) for i in sorted(used)}
    if "--reviewed" in sys.argv:
        only = [a for a in sys.argv[1:] if not a.startswith("-")]
        unknown = [i for i in only if i not in now]
        if unknown:
            sys.exit(f"not used by the portfolio: {', '.join(unknown)}")
        links["reviewed"] = {**links.get("reviewed", {}), **{i: now[i] for i in only or now}}
        MAP.write_text(json.dumps(links, indent=2, ensure_ascii=False) + "\n")
    stale = [i for i in now if links.get("reviewed", {}).get(i) != now[i]]

    for line in wrong:
        print(f"wrong   {line}")
    for line in notes:
        print(f"note    {line}")
    for i in stale:
        print(f"changed {i}: read it again for {', '.join(sorted(used[i]))}")
    print(f"{len(wrong)} wrong, {len(stale)} changed since the last review")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
