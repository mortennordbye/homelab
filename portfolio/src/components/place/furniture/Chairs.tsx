"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { cloth } from "@/components/materials/cloth";
import { useDarkOak } from "@/components/materials/darkOak";
import { OAK } from "@/components/materials/oak";
import { RoundedBox } from "@/components/scene/RoundedBox";
import { BLACK, STEEL, frame, sweep, turned } from "./parts";

/** The darker of the two chairs at the small table. The flat has one oak and
 *  one walnut and they do not match, which is most of why they read as chairs
 *  somebody owns rather than a set that was bought for the render. */
export const WALNUT = "#4a3527";

/** Grain on a turned part: along its length, and round it. */
const TURNED_GRAIN: [number, number] = [0.4, 0.3];

/** Wool. Kept a warm grey-green so it sits between the oak and the ground
 *  without becoming a fifth material. */
const WOOL = "#3d423a";

/** A wooden part off the lathe: [radius, height] from y = 0 up, with the grain
 *  running its length. */
function spindle(points: [number, number][], seg: number) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const top = points[points.length - 1][1];
  for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setY(i, g.attributes.position.getY(i) / top);
  return g;
}

const SEAT_H = 0.45;
const CHAIR_W = 0.39;
const CHAIR_D = 0.37;
const BACK_H = 0.81;
/** How far the back leans off vertical. */
const LEAN = 0.14;
const LEG_L = SEAT_H - 0.026;
const POST_L = BACK_H - SEAT_H - 0.01;

const LEG = spindle(
  [[0, 0], [0.0095, 0], [0.0108, 0.004], [0.0122, 0.09], [0.0165, 0.15], [0.0168, 0.156], [0.0142, 0.163], [0.0142, 0.168], [0.0178, 0.176], [0.0192, 0.25], [0.0178, 0.35], [0.0135, LEG_L]],
  18,
);
const POST = spindle([[0.0135, 0], [0.0158, 0.05], [0.0152, 0.14], [0.0118, POST_L]], 16);
const STICK = spindle([[0.0058, 0], [0.0078, 0.11], [0.0066, 0.24], [0.0052, 0.34]], 12);
const STRETCHER_L = CHAIR_W - 0.13;
const STRETCHER = spindle([[0.0072, 0], [0.0108, STRETCHER_L / 2], [0.0072, STRETCHER_L]], 12);

/** A Windsor seat: an oval with a soft edge, dished in the middle. */
const SEAT = sweep(
  CHAIR_W,
  CHAIR_W,
  CHAIR_W / 2,
  [[0.03, -0.036], [0.012, -0.031], [0.002, -0.02], [0, -0.012], [0.002, -0.005], [0.007, -0.0008], [0.014, 0], [0.034, -0.001], [0.07, -0.005], [0.12, -0.0085]],
  { cap: true, up: true, seg: 11 },
);

/** The crest rail: a flat bar bent round the sitter, so its ends come forward,
 *  thinned toward them. Origin at its middle. */
const CREST = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 0.345, 20, 20);
  g.rotateZ(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const k = Math.min(1, (0.1725 - Math.abs(x)) / 0.014);
    const end = 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - (1 - k) ** 2));
    p.setY(i, p.getY(i) * 0.0215 * end + 0.006 * (1 - (x / 0.17) ** 2));
    p.setZ(i, p.getZ(i) * 0.0095 * end + (x / 0.13) ** 2 * 0.016);
  }
  g.computeVertexNormals();
  return g;
})();

/**
 * A spindle-back wooden chair, of the two in the flat: one light oak, one
 * walnut. Hand-built rather than scanned: a Windsor is turned parts, which is
 * what the lathe gives.
 *
 * Origin on the floor at the seat's centre, local +z out of the back, the
 * direction the sitter faces.
 */
export function WoodChair({
  position,
  rotation = [0, 0, 0],
  tone = OAK.case,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  /** Which of the two it is. The flat has one of each and they do not match. */
  tone?: string;
}) {
  const grain = useDarkOak(TURNED_GRAIN, true);
  // The grain map is mid-grey, so the tone is raised to come out as named.
  const tint = useMemo(() => new THREE.Color(tone).multiplyScalar(2.2), [tone]);
  const wood = <meshStandardMaterial {...grain} color={tint} roughness={0.56} metalness={0} />;
  /** Where the back meets the seat. */
  const BACK_Z = -CHAIR_D / 2 + 0.045;

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={SEAT} position={[0, SEAT_H, -0.012]} scale={[1, 1, CHAIR_D / CHAIR_W]} castShadow receiveShadow>
        {wood}
      </mesh>

      {/* Four turned legs, splayed out and back the way a stick chair's are.
          Nothing below the seat casts: small meshes inside furniture pay for a
          point light's cube map six times over. */}
      {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz]) => (
        <group key={`${sx}${sz}`} position={[sx * (CHAIR_W / 2 - 0.075), LEG_L / 2, sz * (CHAIR_D / 2 - 0.06)]} rotation={[-sz * 0.09, 0, sx * 0.08]}>
          <mesh geometry={LEG} position={[0, -LEG_L / 2, 0]}>
            {wood}
          </mesh>
        </group>
      ))}
      {/* one stretcher each way, low down, where a stick chair carries them */}
      {[-1, 1].map((sz) => (
        <mesh key={sz} geometry={STRETCHER} position={[STRETCHER_L / 2, 0.17, sz * (CHAIR_D / 2 - 0.056)]} rotation={[0, 0, Math.PI / 2]}>
          {wood}
        </mesh>
      ))}
      <mesh geometry={STRETCHER} position={[0, 0.17, -STRETCHER_L / 2]} rotation={[Math.PI / 2, 0, 0]}>
        {wood}
      </mesh>

      {/* The back leans as one: two posts, five sticks between them, and the
          crest they all stand into. */}
      <group position={[0, SEAT_H - 0.008, BACK_Z]} rotation={[-LEAN, 0, 0]}>
        {[-1, 1].map((sx) => (
          <mesh key={sx} geometry={POST} position={[sx * (CHAIR_W / 2 - 0.05), 0, 0.022]} castShadow>
            {wood}
          </mesh>
        ))}
        {[-2, -1, 0, 1, 2].map((i) => (
          <mesh key={i} geometry={STICK} position={[i * 0.052, 0, (i / 2) ** 2 * 0.011]}>
            {wood}
          </mesh>
        ))}
        <mesh geometry={CREST} position={[0, POST_L - 0.006, 0]} castShadow>
          {wood}
        </mesh>
      </group>
    </group>
  );
}

const TASK_W = 0.47;
const TASK_D = 0.45;
const TASK_SEAT = 0.46;
/** Top of the backrest. Higher than a dining chair and lower than a gaming
 *  one, which is the difference between the two shapes at this distance. */
const BACK_TOP = 1.0;
const TASK_BACK = BACK_TOP - 0.6;
const TASK_LEAN = 0.16;
/** Star radius. Wider than the seat, or the chair reads as tipping. */
const STAR = 0.32;

/** One arm of the star, tapering out from the hub along +z. */
const ARM = sweep(0.056, 0.04, 0.012, [[0, 0.02], [0.007, STAR * 0.6], [0.0125, STAR - 0.006], [0.0145, STAR]], { cap: true, seg: 3 });
const WHEEL = turned([[0.022, 0], [0.026, 0.002], [0.026, 0.0085], [0.0225, 0.0105], [0.012, 0.0105], [0.011, 0.0095]], 5);
const COLUMN = turned([[0.06, 0.06], [0.06, 0.1], [0.052, 0.118], [0.043, 0.124], [0.043, 0.2], [0.0405, 0.202], [0.0405, 0.26], [0.038, 0.262], [0.038, 0.315], [0.034, 0.318], [0.021, 0.319]]);
const PAD = sweep(
  TASK_W,
  TASK_D,
  0.1,
  [[0.016, -0.026], [0.004, -0.018], [0, -0.006], [0, 0.01], [0.0045, 0.024], [0.016, 0.034], [0.036, 0.039], [0.08, 0.0405], [0.15, 0.038]],
  { cap: true, up: true, seg: 7 },
);
const PAN = sweep(TASK_W, TASK_D, 0.1, [[0.09, -0.05], [0.03, -0.044], [0.01, -0.034], [0.008, -0.024], [0.03, -0.022]], { up: true, seg: 7 });
const SHELL = [[0, -0.004], [0, 0.006], [0.004, 0.014], [0.012, 0.018], [0.03, 0.019]] as const;
const SHELL_FRONT = sweep(0.44, TASK_BACK, 0.085, SHELL, { seg: 7 });
const SHELL_BACK = sweep(0.44, TASK_BACK, 0.085, SHELL, { seg: 7, cap: true });
const BACK_PAD = sweep(
  0.4,
  TASK_BACK - 0.04,
  0.07,
  [[0, 0], [0, 0.007], [0.005, 0.016], [0.018, 0.0225], [0.05, 0.025], [0.11, 0.0235]],
  { cap: true, seg: 7 },
);
const LUMBAR = sweep(0.34, 0.13, 0.06, [[0, 0], [0.012, 0.0045], [0.03, 0.0095], [0.05, 0.0115]], { cap: true, seg: 6 });
const REST = sweep(0.056, 0.235, 0.024, [[0.012, -0.016], [0.002, -0.011], [0, -0.004], [0, 0.004], [0.004, 0.01], [0.014, 0.0135]], { cap: true, up: true });

/**
 * The desk chair: a five-star task chair on castors, with a gas lift, a
 * shaped seat pad, a lumbar back on a single spine and loop arms.
 *
 * Origin on the floor under the column, local +z the direction the sitter
 * faces. Nothing below the seat casts a shadow, for the reason `WoodChair`
 * gives.
 */
export function TaskChair({
  position,
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const nylon = <meshStandardMaterial {...BLACK} color="#26282b" />;
  const steel = <meshStandardMaterial {...STEEL} color="#8b8f93" roughness={0.26} />;
  const pad = <meshStandardMaterial {...cloth("linen", [TASK_W, TASK_D])} color={WOOL} roughness={0.95} metalness={0} />;

  return (
    <group position={position} rotation={rotation}>
      {/* Five arms and five castors. The arms taper and drop toward the floor,
          so the star sits on its rim rather than lying flat like a plate. */}
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation={[0, (i / 5) * Math.PI * 2 + Math.PI / 5, 0]}>
          <mesh geometry={ARM} position={[0, 0.089, 0]} rotation={[0.09, 0, 0]}>
            {nylon}
          </mesh>
          {/* castor: twin wheels under a hood, on a short stem, each trailing
              its own way */}
          <group position={[0, 0, STAR - 0.014]} rotation={[0, i * 1.9, 0]}>
            <mesh position={[0, 0.053, 0]}>
              <cylinderGeometry args={[0.0075, 0.0075, 0.022, 10]} />
              {steel}
            </mesh>
            <RoundedBox position={[0, 0.034, -0.006]} args={[0.007, 0.03, 0.042]} radius={0.003} smoothness={1}>
              {nylon}
            </RoundedBox>
            {[-1, 1].map((s) => (
              <mesh key={s} geometry={WHEEL} position={[s * 0.0045, 0.0262, -0.008]} rotation={[0, 0, (-s * Math.PI) / 2]}>
                {nylon}
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* the hub and its telescoping shroud, then the steel of the gas lift */}
      <mesh geometry={COLUMN}>{nylon}</mesh>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.0165, 0.0165, 0.13, 20]} />
        {steel}
      </mesh>

      {/* The tilt mechanism under the pan, and its two paddles. */}
      <RoundedBox position={[0, TASK_SEAT - 0.09, -0.01]} args={[0.17, 0.05, 0.24]} radius={0.012} smoothness={3}>
        {nylon}
      </RoundedBox>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.135, TASK_SEAT - 0.088, s * 0.05]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.005, 0.005, 0.12, 10]} />
            {steel}
          </mesh>
          <RoundedBox position={[s * 0.065, 0, 0]} args={[0.045, 0.008, 0.024]} radius={0.0035} smoothness={2}>
            {nylon}
          </RoundedBox>
        </group>
      ))}

      {/* The seat, tipped a degree back the way a seat with any tension on it
          sits: the pad, with the shell it is upholstered onto under it. */}
      <group position={[0, TASK_SEAT - 0.03, 0.01]} rotation={[-0.035, 0, 0]}>
        <mesh geometry={PAD} castShadow receiveShadow>
          {pad}
        </mesh>
        <mesh geometry={PAN}>{nylon}</mesh>
      </group>

      {/* The spine: one arm off the back of the mechanism, leaning with the
          backrest. A task chair carries its back on this and nothing else,
          which is the gap under the lumbar that gives the shape away. */}
      <RoundedBox position={[0, TASK_SEAT - 0.085, -TASK_D / 2 + 0.05]} args={[0.07, 0.022, 0.16]} radius={0.008} smoothness={2}>
        {nylon}
      </RoundedBox>
      <RoundedBox
        position={[0, TASK_SEAT + 0.075, -TASK_D / 2 - 0.022]}
        rotation={[-TASK_LEAN, 0, 0]}
        args={[0.068, 0.35, 0.022]}
        radius={0.009}
        smoothness={2}
        castShadow
      >
        {nylon}
      </RoundedBox>

      {/* Backrest, on the spine and leaning off it. The shell stands a little
          proud of the pad on all four sides, so the back reads as a shell with
          something stretched in it. */}
      <group
        position={[
          0,
          BACK_TOP - TASK_BACK / 2,
          -TASK_D / 2 + 0.035 - Math.sin(TASK_LEAN) * (BACK_TOP - TASK_BACK / 2 - TASK_SEAT),
        ]}
        rotation={[-TASK_LEAN, 0, 0]}
      >
        <mesh geometry={SHELL_FRONT} castShadow receiveShadow>
          {nylon}
        </mesh>
        <mesh geometry={SHELL_BACK} rotation={[0, Math.PI, 0]} castShadow>
          {nylon}
        </mesh>
        {/* a raised rib round the back of the shell, as a moulding has */}
        <mesh geometry={frame(0.36, TASK_BACK - 0.08, 0.06, 0.008, 0.003, 0.0014)} position={[0, 0, -0.0188]} rotation={[0, Math.PI, 0]}>
          {nylon}
        </mesh>
        <mesh geometry={BACK_PAD} position={[0, 0, 0.012]} castShadow>
          {pad}
        </mesh>
        {/* lumbar swell, low on the back where one belongs */}
        <mesh geometry={LUMBAR} position={[0, -TASK_BACK / 2 + 0.11, 0.0345]}>
          {pad}
        </mesh>
      </group>

      {/* Loop arms: an upright off the seat and a pad along the top. Kept
          below the desk's 0.755 apron so the chair can be pushed in without a
          rest standing on the desk. */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * (TASK_W / 2 + 0.012), 0, 0]}>
          <RoundedBox position={[-sx * 0.05, TASK_SEAT - 0.068, -0.03]} args={[0.13, 0.014, 0.05]} radius={0.005} smoothness={2}>
            {nylon}
          </RoundedBox>
          <RoundedBox position={[0, TASK_SEAT + 0.055, -0.03]} args={[0.022, 0.26, 0.05]} radius={0.008} smoothness={2} castShadow>
            {nylon}
          </RoundedBox>
          <mesh geometry={REST} position={[0, TASK_SEAT + 0.196, 0.02]} castShadow>
            {nylon}
          </mesh>
        </group>
      ))}
    </group>
  );
}
