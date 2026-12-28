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
import type { Trip } from "@/components/place/WayIn";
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
const loadOutside = () => import("@/components/place/fjord/Outside");
const Outside = dynamic(loadOutside, { ssr: false });

/** How long the way lasts when the other side is ready at once, in ms. */
const TUNNEL = { server: 1300, fjord: 250 };
const TUNNEL_BACK = 900;

/** iOS ends the page when both scenes are in memory, so a phone only ever holds one. */
const isPhone = () => window.matchMedia("(pointer: coarse)").matches;
/** The tunnel covers the screen after this, in ms. */
const COVERED = 200;
/** React Three Fiber gives a canvas's memory back 500 ms after it is removed. */
const RELEASE = 800;

/** A place that cannot be loaded or drawn sends the visitor home. */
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
  const [trip, setTrip] = useState<Trip>("server");
  /** The other place exists. */
  const [there, setThere] = useState(false);
  const [stowed, setStowed] = useState(false);
  const since = useRef(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  /** Replaces whatever was still to come. */
  const plan = useCallback((...steps: [ms: number, run: () => void][]) => {
    timers.current.forEach(window.clearTimeout);
    timers.current = steps.map(([ms, run]) => window.setTimeout(run, ms));
  }, []);

  // Fetched at the way in, so that the walk in hides most of the wait. A failure shows on the way in.
  const near = useCallback(
    (to: Trip) =>
      void (to === "server" ? loadInside() : loadOutside().then((m) => m.prepare(isPhone()))).catch(() => {}),
    [],
  );
  const enter = useCallback((to: Trip) => {
    since.current = performance.now();
    setTrip(to);
    setWhere("in");
    if (isPhone()) plan([COVERED, () => setStowed(true)], [COVERED + RELEASE, () => setThere(true)]);
    else setThere(true);
  }, [plan]);
  const drawn = useCallback(
    () => plan([Math.max(0, TUNNEL[trip] - (performance.now() - since.current)), () => setWhere("there")]),
    [plan, trip],
  );
  const back = useCallback(() => setWhere("flat"), []);
  const home = useCallback(() => {
    setWhere("out");
    if (isPhone()) plan([COVERED, () => setThere(false)], [COVERED + RELEASE, () => setStowed(false)]);
    else
      plan([
        TUNNEL_BACK,
        () => {
          setThere(false);
          setWhere("flat");
        },
      ]);
  }, [plan]);

  const Place = trip === "server" ? Inside : Outside;
  // The provider also covers the loading screen, which renders in PlaceScene's place.
  return (
    <RoomLangContext value={lang}>
      <PlaceScene
        shelf={shelf}
        career={career}
        source={source}
        where={where}
        stowed={stowed}
        onNear={near}
        onEnter={enter}
        onBack={back}
      />
      {there && (
        <Fallback onError={home}>
          <Place go={where === "there"} onDrawn={drawn} home={home} />
        </Fallback>
      )}
      <Tunnel on={where === "in" || where === "out"} back={where === "out"} dark={trip === "fjord"} />
    </RoomLangContext>
  );
}
