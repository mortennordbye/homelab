"use client";

// Client wrapper: `next/dynamic` with `ssr: false` is not allowed in a Server
// Component, and the room needs three.js kept out of the main bundle. The page
// itself stays a Server Component so it can read the case studies and
// certifications straight off disk and pass them in — no API route, no fetch,
// and the shelf is populated the moment the room mounts.

import dynamic from "next/dynamic";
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
  // The provider also covers the loading screen, which renders in PlaceScene's place.
  return (
    <RoomLangContext value={lang}>
      <PlaceScene shelf={shelf} career={career} source={source} />
    </RoomLangContext>
  );
}
