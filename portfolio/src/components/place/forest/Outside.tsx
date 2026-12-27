"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Kbd } from "@/components/primitives/Kbd";
import type { MoveInput } from "../FirstPerson";
import { useRoomLang } from "../lang";
import { Walk } from "../server/Walk";
import { SHARPNESS, Sharpness } from "../Sharpness";
import { BUTTON, OnContextLost, Ready, SHADE, StillShadows, TAP } from "../stage";
import { TouchLook, TouchStick } from "../Touch";
import { Forest } from "./Forest";
import { FOREST } from "./layout";
import { text } from "./text";
import { WayBack } from "./WayBack";

/** The forest behind the coats. */
export default function Outside({
  go,
  onDrawn,
  home,
}: {
  /** The dark is gone. */
  go: boolean;
  onDrawn: () => void;
  home: () => void;
}) {
  const t = text[useRoomLang()];
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [compiled, setCompiled] = useState(false);
  const onCompiled = useCallback(() => setCompiled(true), []);
  const [sharpness, setSharpness] = useState(coarse ? 2 : 0);
  const move = useRef<MoveInput>({ x: 0, y: 0 });

  useEffect(() => {
    if (!go) return;
    const key = (e: KeyboardEvent) => {
      if (e.code === "KeyQ" && !e.repeat && !e.metaKey && !e.ctrlKey) home();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, home]);

  return (
    <div data-testid="forest" className="fixed inset-0 z-[210] touch-none bg-[#101d31]">
      <Canvas
        frameloop={compiled ? "always" : "never"}
        shadows="percentage"
        dpr={[1, SHARPNESS[sharpness]]}
        camera={{ fov: FOREST.fov, near: 0.05, far: 90, position: FOREST.start }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        }}
      >
        <Suspense fallback={null}>
          <Forest small={coarse}>
            <WayBack />
          </Forest>
          <StillShadows />
          <Ready onCompiled={onCompiled} onDrawn={onDrawn} />
        </Suspense>
        <Walk land={FOREST} go={go} paused={!go} move={move} onOut={home} />
        <TouchLook enabled={coarse && go} onTap={() => {}} />
        <OnContextLost run={home} />
        {compiled && sharpness < SHARPNESS.length - 1 && (
          <Sharpness key={sharpness} onSlow={() => setSharpness((s) => s + 1)} />
        )}
      </Canvas>
      {go && (
        <button type="button" onClick={home} className={`${BUTTON} left-6 ${coarse ? TAP : ""}`} style={SHADE}>
          {!coarse && <Kbd className="mr-2">Q</Kbd>}
          {t.back}
        </button>
      )}
      {go && !coarse && (
        <p className="pointer-events-none absolute bottom-6 left-6 z-20 font-mono text-[11px] text-fg-3" style={SHADE}>
          {t.controls}
        </p>
      )}
      {go && coarse && <TouchStick move={move} />}
    </div>
  );
}
