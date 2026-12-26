"use client";

import { RoundedBox } from "@/components/scene/RoundedBox";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { cloth, clothNormal } from "@/components/materials/cloth";
import { useEase } from "../openable";
import { Interactive } from "../interaction";
import type { Dict } from "@/lib/i18n";
import { useRoomLang } from "../lang";

/** Everything woven: rugs, curtains and the pleated blind. */

const text: Dict<{
  curtains: string;
  open: string;
  close: string;
  blind: string;
  lower: string;
  raise: string;
  lookOutside: string;
}> = {
  en: {
    curtains: "the curtains",
    open: "open",
    close: "close",
    blind: "the blind",
    lower: "lower",
    raise: "raise",
    lookOutside: "and look outside",
  },
  no: {
    curtains: "gardinene",
    open: "trekke fra",
    close: "trekke for",
    blind: "plisségardinen",
    lower: "trekke ned",
    raise: "trekke opp",
    lookOutside: "og se ut",
  },
};

/** The basket weave, drawn rather than fetched: golden nubs in staggered
 *  rows over paler threads, three centimetres to a tile. */
function weaveTexture() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const x = c.getContext("2d")!;
  x.fillStyle = "#4a3c2b";
  x.fillRect(0, 0, 32, 32);
  // the threads the nubs sit on
  x.fillStyle = "#5c4c38";
  for (let y = 0; y < 32; y += 8) x.fillRect(0, y + 3, 32, 2);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 8 + (row % 2 ? 4 : 0) + 4;
      const cy = row * 8 + 4;
      x.fillStyle = "#735b33";
      x.beginPath();
      x.ellipse(cx % 32, cy, 3.4, 2.6, 0, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#866b3e";
      x.beginPath();
      x.ellipse((cx % 32) - 0.6, cy - 0.7, 1.8, 1.2, 0, 0, Math.PI * 2);
      x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** The binding: twisted cord, as diagonal strands, one per 1.2cm. */
function cordTexture() {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const x = c.getContext("2d")!;
  x.fillStyle = "#4f4132";
  x.fillRect(0, 0, 16, 16);
  x.strokeStyle = "#665542";
  x.lineWidth = 4;
  for (let k = -16; k < 32; k += 8) {
    x.beginPath();
    x.moveTo(k, 16);
    x.lineTo(k + 16, 0);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * The sisal rug under the sofa: a basket weave field in a wide, raised cord
 * binding. Well under the value real sisal has, for the reason the bed linen
 * is: a light floor area under the lamps reads as a lightbox.
 *
 * Origin at the centre, on the floor.
 */
export function JuteRug({
  position,
  width,
  depth,
}: {
  position: [number, number, number];
  width: number;
  depth: number;
}) {
  const BORDER = 0.05;
  const field = useMemo(() => {
    const t = weaveTexture();
    t.repeat.set(width / 0.03, depth / 0.03);
    return t;
  }, [width, depth]);
  const cord = useMemo(() => {
    const t = cordTexture();
    t.repeat.set(width / 0.012, depth / 0.012);
    return t;
  }, [width, depth]);
  useEffect(
    () => () => {
      field.dispose();
      cord.dispose();
    },
    [field, cord],
  );

  return (
    <group position={position}>
      {/* the field, on a thin base */}
      <mesh position={[0, 0.004, 0]} receiveShadow>
        <boxGeometry args={[width - BORDER, 0.008, depth - BORDER]} />
        <meshStandardMaterial color="#4a3c2b" roughness={0.97} metalness={0} />
      </mesh>
      <mesh position={[0, 0.0082, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width - BORDER * 2, depth - BORDER * 2]} />
        <meshStandardMaterial map={field} normalMap={clothNormal("jute", [width, depth])} roughness={0.97} metalness={0} />
      </mesh>
      {/* the binding, four strips standing proud of the field the way a
          whipped edge does */}
      {(
        [
          [0, (depth - BORDER) / 2, width, BORDER],
          [0, -(depth - BORDER) / 2, width, BORDER],
          [(width - BORDER) / 2, 0, BORDER, depth - BORDER * 2],
          [-(width - BORDER) / 2, 0, BORDER, depth - BORDER * 2],
        ] as const
      ).map(([x, z, w, d]) => (
        <RoundedBox key={`${x},${z}`} position={[x, 0.007, z]} args={[w, 0.014, d]} radius={0.006} smoothness={3} receiveShadow>
          <meshStandardMaterial map={cord} roughness={0.96} metalness={0} />
        </RoundedBox>
      ))}
    </group>
  );
}

/** The runner's whole face, painted once: an olive border, a cream band
 *  and a pale field of small rosettes. Darker than the cotton, as the rugs are. */
function runnerTexture() {
  const W = 256;
  const H = 732;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const OLIVE = "#666a45";
  const CREAM = "#a99f84";
  const INK = "#6f6350";
  x.fillStyle = OLIVE;
  x.fillRect(0, 0, W, H);
  // a dotted line just inside the olive edge
  x.fillStyle = CREAM;
  for (let y = 14; y < H - 14; y += 10) {
    x.fillRect(10, y, 3, 3);
    x.fillRect(W - 13, y, 3, 3);
  }
  for (let xx = 14; xx < W - 14; xx += 10) {
    x.fillRect(xx, 10, 3, 3);
    x.fillRect(xx, H - 13, 3, 3);
  }
  // the cream band, then a dark rule, then the field
  x.fillStyle = CREAM;
  x.fillRect(30, 30, W - 60, H - 60);
  x.fillStyle = INK;
  x.fillRect(38, 38, W - 76, H - 76);
  x.fillStyle = "#b3a98d";
  x.fillRect(46, 46, W - 92, H - 92);
  // the rosettes: a ring with a dot, on a staggered grid
  const step = 22;
  for (let row = 0, y = 58; y < H - 58; row++, y += step) {
    for (let xx = 58 + (row % 2 ? step / 2 : 0); xx < W - 58; xx += step) {
      x.strokeStyle = INK;
      x.lineWidth = 2;
      x.beginPath();
      x.arc(xx, y, 7, 0, Math.PI * 2);
      x.stroke();
      x.fillStyle = INK;
      x.fillRect(xx - 1.5, y - 1.5, 3, 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * The hall runner: a printed cotton runner with tasselled fringes at both ends.
 * Origin at the centre, on the floor; long side along local z.
 */
export function HallRunner({
  position,
  rotation = [0, 0, 0],
  width,
  length,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  width: number;
  length: number;
}) {
  const map = useMemo(() => runnerTexture(), []);
  useEffect(() => () => map.dispose(), [map]);
  const TASSELS = 12;
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.0025, 0]} receiveShadow>
        <boxGeometry args={[width, 0.005, length]} />
        <meshStandardMaterial color="#555838" roughness={0.97} metalness={0} />
      </mesh>
      <mesh position={[0, 0.0052, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={map} normalMap={cloth("linen", [width, length]).normalMap} roughness={0.96} metalness={0} />
      </mesh>
      {/* the fringes: a tassel every few centimetres across each end */}
      {[-1, 1].flatMap((end) =>
        Array.from({ length: TASSELS }, (_, k) => {
          const tx = -width / 2 + (width / TASSELS) * (k + 0.5);
          return (
            <mesh
              key={`${end},${k}`}
              position={[tx, 0.004, end * (length / 2 + 0.03)]}
              rotation={[Math.PI / 2, 0, (k % 3) * 0.08 - 0.08]}
            >
              <cylinderGeometry args={[0.004, 0.007, 0.06, 6]} />
              <meshStandardMaterial color="#b1a68a" roughness={0.95} metalness={0} />
            </mesh>
          );
        }),
      )}
    </group>
  );
}

/** The mat's face: woven rows in two sage greens, a cream line round the
 *  edge and a row of stepped diamonds. */
function matTexture() {
  const W = 448;
  const H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const CREAM = "#a39c7e";
  x.fillStyle = "#4f5a40";
  x.fillRect(0, 0, W, H);
  x.strokeStyle = CREAM;
  x.lineWidth = 3;
  x.strokeRect(17, 17, W - 34, H - 34);
  x.fillStyle = "#5d694b";
  x.fillRect(26, 26, W - 52, H - 52);
  // Stepped, because a weave draws a diagonal in blocks.
  const diamond = (cx: number, r: number, colour: string) => {
    x.fillStyle = colour;
    for (let k = -r; k <= r; k += 6) {
      const w = r - Math.abs(k) + 6;
      x.fillRect(cx - w, H / 2 + k - 3, w * 2, 6);
    }
  };
  for (let k = 0; k < 4; k++) {
    const cx = 74 + k * 100;
    diamond(cx, 60, CREAM);
    diamond(cx, 48, "#434d37");
    diamond(cx, 24, CREAM);
    diamond(cx, 12, "#5d694b");
  }
  // the threads, each a little lighter or darker than its neighbour
  for (let y = 0; y < H; y += 2) {
    for (let xx = (y % 4) * 2; xx < W; xx += 8) {
      const v = Math.abs(Math.sin(xx * 12.9 + y * 78.2) * 43758.5) % 1;
      x.fillStyle = v > 0.5 ? `rgba(255,248,220,${(v - 0.5) * 0.22})` : `rgba(0,0,0,${(0.5 - v) * 0.4})`;
      x.fillRect(xx, y, 7, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The small green mat inside the front door, flat-woven like the runner.
 *  Origin at the centre, on the floor. */
export function DoorMat({ position, width, depth }: { position: [number, number, number]; width: number; depth: number }) {
  const map = useMemo(() => matTexture(), []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={position}>
      <mesh position={[0, 0.002, 0]} receiveShadow>
        <boxGeometry args={[width, 0.004, depth]} />
        <meshStandardMaterial color="#454f38" roughness={0.97} metalness={0} />
      </mesh>
      <mesh position={[0, 0.0042, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={map} normalMap={clothNormal("jute", [width, depth])} roughness={0.98} metalness={0} />
      </mesh>
    </group>
  );
}

/**
 * A pleated blind, pulled most of the way down as it is in the photograph.
 * One plane with a stripe: the window is seen from across a 2.3m room and
 * never square on, and a stack of real pleat quads costs thirty draw calls to
 * say the same thing.
 */
function pleatTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 32;
  const x = c.getContext("2d")!;
  const band = x.createLinearGradient(0, 0, 0, 16);
  band.addColorStop(0, "#5e594c");
  band.addColorStop(0.5, "#9c9483");
  band.addColorStop(1, "#5e594c");
  x.fillStyle = band;
  x.fillRect(0, 0, 4, 32);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Beige, and deliberately a low-value one. The pair is nearly 7 square metres
 *  — by far the largest single colour in the flat — so at the value real
 *  unbleached cotton has it becomes a lightbox on the one wall that is supposed
 *  to be reading as night. Same reasoning as LINEN in bedroom.tsx. */
const CURTAIN = "#9a8f7b";

/**
 * One panel of gathered fabric, hanging from local y 0 up to `height` and
 * running from local x 0 out to `dir * width`.
 *
 * The folds are baked into the plane rather than modelled as slabs, which is
 * what makes the gather work: sliding the panel open scales this geometry down
 * in x, and the waves bunch closer together exactly as cloth does. Slabs would
 * have to overlap each other instead, and a curtain that slides without
 * gathering leaves half the window covered when it is open.
 *
 * Local x 0 is the OUTER edge — the end that stays put — so scaling x is all
 * the animation needs.
 */
function curtainPanel(width: number, height: number, dir: 1 | -1) {
  const folds = Math.max(4, Math.round(width / 0.19));
  /* Ten segments a fold, not five. At five the wave is sampled too coarsely to
     shade as a curve and the panel comes out as hard vertical stripes — a
     venetian blind in cloth colours. */
  const g = new THREE.PlaneGeometry(width, height, folds * 10, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + width / 2) / width;
    /* A second, slower wave over the first. One clean sine is a corrugated
       sheet; beating two makes the folds sit unevenly the way hung cloth
       does. */
    const fold = Math.sin(u * folds * Math.PI * 2);
    const drift = Math.sin(u * Math.PI * 2 * 1.7 + 0.8);
    p.setZ(i, fold * 0.03 * (0.78 + 0.22 * drift));
  }
  g.translate((dir * width) / 2, height / 2, 0);
  g.computeVertexNormals();
  return g;
}

/**
 * Curtains: a pair on a ceiling track, floor length, that draw to the sides.
 *
 * They start open, because what is outside the glass is the only thing in the
 * flat you cannot walk to and shutting it away by default would throw it out.
 * Pressing either panel works the pair, the way a cord does — a panel you can
 * only slide on its own is two objects where the room has one.
 *
 * Origin at the centre of the run, at the hem; local +x along the track, local
 * +z into the room.
 */
export function Curtains({
  position,
  rotation = [0, 0, 0],
  width,
  height,
  /** How much of its drawn width a panel keeps once gathered. */
  gather = 0.3,
  track = { length: width + 0.1, x: 0 },
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  width: number;
  height: number;
  gather?: number;
  /** The rail, when it runs on past the cloth: its length and centre. */
  track?: { length: number; x: number };
}) {
  const txt = text[useRoomLang()];
  const half = width / 2;
  const left = useMemo(() => curtainPanel(half, height, 1), [half, height]);
  const right = useMemo(() => curtainPanel(half, height, -1), [half, height]);
  useEffect(
    () => () => {
      left.dispose();
      right.dispose();
    },
    [left, right],
  );

  const [shut, setShut] = useState(false);
  const l = useRef<THREE.Group>(null);
  const r = useRef<THREE.Group>(null);
  /* `useEase` also flags the shadow map, which these need more than anything
     else in the flat: 7 square metres crossing the only window. */
  useEase(shut, (t) => {
    const s = gather + (1 - gather) * t;
    l.current?.scale.setX(s);
    r.current?.scale.setX(s);
  });

  return (
    <group position={position} rotation={rotation}>
      {/* The track, and a bracket at each end. It is screwed to the ceiling
          rather than over the window, which is what makes the drop read as
          full height instead of as a blind that grew. */}
      <mesh position={[track.x, height + 0.03, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.011, 0.011, track.length, 10]} />
        <meshStandardMaterial color="#8d9298" roughness={0.34} metalness={0.85} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[track.x + s * (track.length / 2 - 0.01), height + 0.055, 0]}>
          <boxGeometry args={[0.02, 0.05, 0.02]} />
          <meshStandardMaterial color="#8d9298" roughness={0.4} metalness={0.8} />
        </mesh>
      ))}

      <Interactive
        label={txt.curtains}
        verb={shut ? txt.open : txt.close}
        onActivate={() => setShut((v) => !v)}
      >
        <group>
          {([[left, l, -half], [right, r, half]] as const).map(([geo, ref, x], i) => (
            <group key={i} ref={ref} position={[x, 0, 0]}>
              <mesh geometry={geo} castShadow receiveShadow>
                <meshStandardMaterial
                  {...cloth("linen", [half, height])}
                  color={CURTAIN}
                  roughness={0.94}
                  metalness={0}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          ))}
        </group>
      </Interactive>
    </group>
  );
}

/** How much of the drop the pleats stack into when the blind is raised. */
const BLIND_STACK = 0.09;

export function PleatedBlind({
  position,
  rotation = [0, 0, 0],
  width,
  drop,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  width: number;
  drop: number;
}) {
  const txt = text[useRoomLang()];
  const map = useMemo(() => {
    const t = pleatTexture();
    t.repeat.set(1, drop / 0.03);
    return t;
  }, [drop]);

  /* Raised, the same pleats squeeze into a stack under the head rail, which is
     what scaling the plane does to its stripe. */
  const [raised, setRaised] = useState(false);
  const cloth = useRef<THREE.Mesh>(null);
  const rail = useRef<THREE.Mesh>(null);
  useEase(raised, (t) => {
    const h = drop + (BLIND_STACK - drop) * t;
    cloth.current?.scale.setY(h / drop);
    cloth.current?.position.setY(-h / 2);
    rail.current?.position.setY(-h - 0.012);
  });

  return (
    <group position={position} rotation={rotation}>
      <Interactive
        label={txt.blind}
        verb={raised ? txt.lower : txt.raise}
        detail={raised ? undefined : txt.lookOutside}
        onActivate={() => setRaised((v) => !v)}
      >
        <mesh ref={cloth} position={[0, -drop / 2, 0]} castShadow receiveShadow>
          <planeGeometry args={[width, drop]} />
          <meshStandardMaterial map={map} roughness={0.95} metalness={0} side={THREE.DoubleSide} />
        </mesh>
        {/* bottom rail, the one hard edge in an otherwise soft object */}
        <mesh ref={rail} position={[0, -drop - 0.012, 0]} castShadow>
          <boxGeometry args={[width + 0.01, 0.024, 0.022]} />
          <meshStandardMaterial color="#7d7768" roughness={0.7} metalness={0} />
        </mesh>
      </Interactive>
    </group>
  );
}
