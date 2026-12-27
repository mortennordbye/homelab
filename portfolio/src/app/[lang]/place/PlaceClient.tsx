"use client";

// Client wrapper: `next/dynamic` with `ssr: false` is not allowed in a Server
// Component, and the room needs three.js kept out of the main bundle. The page
// itself stays a Server Component so it can read the case studies and
// certifications straight off disk and pass them in — no API route, no fetch,
// and the shelf is populated the moment the room mounts.

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState } from "react";
import type { Where } from "@/components/place/PlaceScene";
import { Tunnel } from "@/components/place/server/Tunnel";
import type { CareerData, ShelfData } from "@/components/place/shelf";
import type { SourceExcerpt } from "@/lib/source-excerpt";
import type { Lang } from "@/lib/i18n";
import { RoomLoading } from "@/components/place/RoomLoading";
import { RoomLangContext } from "@/components/place/lang";

const PlaceScene = dynamic(() => import("@/components/place/PlaceScene"), {
  ssr: false,
  // Same screen the room shows once it has mounted, so the handover from
  // "chunk loading" to "assets loading" is not a visible cut.
  loading: () => <RoomLoading />,
});

const loadInside = () => import("@/components/place/server/Inside");
const Inside = dynamic(loadInside, { ssr: false });

/** How long the tunnel lasts when the other side is ready at once, in ms. */
const TUNNEL = 1300;
const TUNNEL_BACK = 900;

/** A server that cannot be loaded or drawn sends the visitor home. */
class Fallback extends Component<{ onError: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function PlaceClient({
  lang,
  shelf,
  career,
  source,
}: {
  lang: Lang;
  shelf: ShelfData;
  career: CareerData;
  source: SourceExcerpt;
}) {
  const [where, setWhere] = useState<Where>("flat");
  const since = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const next = useCallback((to: Where, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setWhere(to), ms);
  }, []);

  // Fetched at the bench, so that the pull hides most of the wait. A failure shows on the way in.
  const near = useCallback(() => void loadInside().catch(() => {}), []);
  const enter = useCallback(() => {
    since.current = performance.now();
    setWhere("in");
  }, []);
  const drawn = useCallback(
    () => next("server", Math.max(0, TUNNEL - (performance.now() - since.current))),
    [next],
  );
  const home = useCallback(() => {
    setWhere("out");
    next("flat", TUNNEL_BACK);
  }, [next]);

  // The provider also covers the loading screen, which renders in PlaceScene's place.
  return (
    <RoomLangContext value={lang}>
      <PlaceScene
        shelf={shelf}
        career={career}
        source={source}
        where={where}
        onNearServer={near}
        onEnterServer={enter}
      />
      {where !== "flat" && (
        <Fallback onError={home}>
          <Inside go={where === "server"} onDrawn={drawn} home={home} />
        </Fallback>
      )}
      <Tunnel on={where === "in" || where === "out"} back={where === "out"} />
    </RoomLangContext>
  );
}
