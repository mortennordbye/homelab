"use client";

import { useEffect, useState } from "react";
import { statusSnapshot } from "@/content/infrastructure";
import {
  feedState,
  fetchClusterStatus,
  isStale,
  type ClusterStatus,
  type FeedState,
} from "@/lib/cluster-feed";

/** Refetches every 60s so a room left open doesn't quietly go stale. */
export function useInfraFeed() {
  const [feed, setFeed] = useState<FeedState>("loading");
  const [status, setStatus] = useState<ClusterStatus | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      fetchClusterStatus({ cache: "no-store" })
        .then((data) => {
          if (cancelled) return;
          setStatus(data);
          setFeed(feedState(data));
        })
        .catch(() => {
          if (!cancelled) setFeed("snapshot");
        });
    };

    load();
    const timer = setInterval(load, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const nodes = status?.nodes ?? statusSnapshot.nodes;
  const argocd = status?.argocd ?? statusSnapshot.argocd;
  const stale = isStale(status?.generatedAt);
  const healthy =
    nodes.ready === nodes.total &&
    argocd.sync === "Synced" &&
    argocd.health === "Healthy";

  return {
    feed,
    status,
    nodes,
    argocd,
    stale,
    /** A green light on old data is a lie: never "operational" when stale. */
    ok: healthy && !stale && feed === "live",
  };
}

export type Repo = {
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  url: string;
};

type RepoFeed = { repos: Repo[]; projects: Repo[] };

/* One request per page load, shared by every reader in the room. Cleared on
   failure so a later mount can try again. */
let repoFeed: Promise<RepoFeed> | null = null;
function loadRepoFeed(): Promise<RepoFeed> {
  repoFeed ??= fetch("/api/v1/github")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j: Partial<RepoFeed>) => ({ repos: j.repos ?? [], projects: j.projects ?? [] }))
    .catch((e: unknown) => {
      repoFeed = null;
      throw e;
    });
  return repoFeed;
}

/**
 * The pinned repositories, from `/api/v1/github`. The names live in
 * `content/repos.ts`; everything else on them is live.
 *
 * An empty list is the correct failure and every consumer has to render it as
 * one: the room does not invent projects it could not fetch.
 */
export function useRepos(): Repo[] {
  const [repos, setRepos] = useState<Repo[]>([]);
  useEffect(() => {
    let cancelled = false;
    loadRepoFeed()
      .then((f) => {
        if (!cancelled) setRepos(f.repos.slice(0, 4));
      })
      .catch(() => {
        if (!cancelled) setRepos([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return repos;
}

export type ProjectFeed = {
  state: "loading" | "ok" | "failed";
  byName: Map<string, Repo>;
};

/** The shelf's projects, keyed by lower-case name. Same failure rule as
 *  `useRepos`: a repo missing here has no live figures, never invented ones. */
export function useProjectRepos(): ProjectFeed {
  const [feed, setFeed] = useState<ProjectFeed>({ state: "loading", byName: new Map() });
  useEffect(() => {
    let cancelled = false;
    loadRepoFeed()
      .then((f) => {
        if (!cancelled)
          setFeed({ state: "ok", byName: new Map(f.projects.map((r) => [r.name.toLowerCase(), r])) });
      })
      .catch(() => {
        if (!cancelled) setFeed({ state: "failed", byName: new Map() });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return feed;
}
