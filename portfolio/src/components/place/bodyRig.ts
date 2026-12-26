import * as THREE from "three";

/**
 * Poses the body's skeleton from targets: where the hips, hands and feet are
 * and how they are turned. No clips, because a clip knows neither how high the
 * sofa is nor where the keyboard lies.
 *
 * Every rotation here is a turn away from the rest pose, in world space, with
 * the model facing +z. So nothing depends on how a bone's own axes lie.
 */

const { lerp } = THREE.MathUtils;

/** 1 for the left side, which is +x on a body that faces +z, and -1 for the right. */
export type Side = 1 | -1;
export const SIDES: Side[] = [1, -1];
const of = (s: Side) => (s === 1 ? 0 : 1);
const named = (name: string, s: Side) => `${name}_${s === 1 ? "L" : "R"}`;

export type Limb = {
  /** The wrist or the ankle. */
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  /** Where the elbow or the knee points. */
  pole: THREE.Vector3;
};

export type Pose = {
  hips: THREE.Vector3;
  pelvis: THREE.Quaternion;
  chest: THREE.Quaternion;
  head: THREE.Quaternion;
  feet: [Limb, Limb];
  hands: [Limb, Limb];
  /** 0 is a flat hand and 1 a fist. */
  curl: [number, number];
};

const limb = (): Limb => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), pole: new THREE.Vector3(0, 0, 1) });
export const newPose = (): Pose => ({
  hips: new THREE.Vector3(),
  pelvis: new THREE.Quaternion(),
  chest: new THREE.Quaternion(),
  head: new THREE.Quaternion(),
  feet: [limb(), limb()],
  hands: [limb(), limb()],
  curl: [0.3, 0.3],
});

const limbs = (p: Pose) => [...p.feet, ...p.hands];

export function copyPose(to: Pose, from: Pose) {
  return mixPose(to, from, from, 1);
}

/** `to` becomes `a` at 0 and `b` at 1. */
export function mixPose(to: Pose, a: Pose, b: Pose, k: number) {
  to.hips.lerpVectors(a.hips, b.hips, k);
  to.pelvis.slerpQuaternions(a.pelvis, b.pelvis, k);
  to.chest.slerpQuaternions(a.chest, b.chest, k);
  to.head.slerpQuaternions(a.head, b.head, k);
  const [la, lb] = [limbs(a), limbs(b)];
  limbs(to).forEach((l, i) => {
    l.at.lerpVectors(la[i].at, lb[i].at, k);
    l.turn.slerpQuaternions(la[i].turn, lb[i].turn, k);
    l.pole.lerpVectors(la[i].pole, lb[i].pole, k);
  });
  to.curl = [lerp(a.curl[0], b.curl[0], k), lerp(a.curl[1], b.curl[1], k)];
  return to;
}

const m = new THREE.Matrix4();
const n = new THREE.Matrix4();
const side = new THREE.Vector3();
const third = new THREE.Vector3();

function basis(out: THREE.Matrix4, dir: THREE.Vector3, hinge: THREE.Vector3) {
  side.copy(hinge).addScaledVector(dir, -hinge.dot(dir)).normalize();
  third.crossVectors(side, dir);
  return out.makeBasis(side, dir, third);
}

/** The turn that takes one direction and hinge onto another. */
export function turnTo(
  out: THREE.Quaternion,
  dir: THREE.Vector3,
  hinge: THREE.Vector3,
  dir0: THREE.Vector3,
  hinge0: THREE.Vector3,
) {
  basis(m, dir, hinge);
  basis(n, dir0, hinge0);
  return out.setFromRotationMatrix(m.multiply(n.transpose()));
}

type Joint = {
  bone: THREE.Object3D;
  parent: Joint | null;
  /** At rest, in world space with the model at the origin. */
  at0: THREE.Vector3;
  turn0: THREE.Quaternion;
  /** Now: the turn away from rest, and the place. */
  turn: THREE.Quaternion;
  at: THREE.Vector3;
};

const SPINE = ["Spine", "Spine1", "Spine2"];
const FINGERS = ["Index", "Middle", "Ring", "Pinky"];

const reach = new THREE.Vector3();
const bend = new THREE.Vector3();
const hinge = new THREE.Vector3();
const joint = new THREE.Vector3();
const dir = new THREE.Vector3();
const q = new THREE.Quaternion();
const world = new THREE.Quaternion();

export class BodyRig {
  private readonly joints = new Map<string, Joint>();
  private readonly base = new THREE.Quaternion();
  private readonly baseInverse = new THREE.Matrix4();
  /** Lengths and heights at rest, in metres. */
  readonly hipHeight: number;
  readonly neckHeight: number;
  readonly ankleHeight: number;
  readonly arm: number;
  readonly leg: number;

  constructor(model: THREE.Object3D) {
    model.updateMatrixWorld(true);
    const top = model.getObjectByName("Hips")!;
    top.parent!.getWorldQuaternion(this.base);
    this.baseInverse.copy(top.parent!.matrixWorld).invert();
    const add = (bone: THREE.Object3D, parent: Joint | null) => {
      const j: Joint = {
        bone,
        parent,
        at0: bone.getWorldPosition(new THREE.Vector3()),
        turn0: bone.getWorldQuaternion(new THREE.Quaternion()),
        turn: new THREE.Quaternion(),
        at: new THREE.Vector3(),
      };
      this.joints.set(bone.name, j);
      bone.children.forEach((c) => (c as THREE.Bone).isBone && add(c, j));
    };
    add(top, null);
    this.hipHeight = this.j("Hips").at0.y;
    this.neckHeight = this.j("Neck").at0.y;
    this.ankleHeight = this.j("Foot_L").at0.y;
    this.arm = this.length("UpperArm_L", "LowerArm_L") + this.length("LowerArm_L", "Hand_L");
    this.leg = this.length("UpperLeg_L", "LowerLeg_L") + this.length("LowerLeg_L", "Foot_L");
  }

  private j(name: string) {
    const j = this.joints.get(name);
    if (!j) throw new Error(`the body has no bone ${name}`);
    return j;
  }
  private length(a: string, b: string) {
    return this.j(a).at0.distanceTo(this.j(b).at0);
  }

  /** Where the joint is after its parent has turned. */
  private place(j: Joint) {
    if (j.parent) j.at.copy(j.at0).sub(j.parent.at0).applyQuaternion(j.parent.turn).add(j.parent.at);
    return j.at;
  }
  private write(j: Joint) {
    world.copy(j.turn).multiply(j.turn0);
    if (j.parent) q.copy(j.parent.turn).multiply(j.parent.turn0);
    else q.copy(this.base);
    j.bone.quaternion.copy(q.invert()).multiply(world);
  }

  private spine(p: Pose) {
    const hips = this.j("Hips");
    hips.at.copy(p.hips);
    hips.turn.copy(p.pelvis);
    SPINE.forEach((name, i) => {
      const j = this.j(name);
      this.place(j);
      j.turn.slerpQuaternions(p.pelvis, p.chest, (i + 1) / SPINE.length);
    });
    const neck = this.j("Neck");
    this.place(neck);
    neck.turn.slerpQuaternions(p.chest, p.head, 0.4);
    const head = this.j("Head_");
    this.place(head);
    head.turn.copy(p.head);
    return neck.at;
  }

  /** Puts the hips where the neck comes out at `neck`. */
  hangFrom(p: Pose, neck: THREE.Vector3) {
    p.hips.set(0, 0, 0);
    const from = this.spine(p);
    p.hips.subVectors(neck, from);
  }

  /** Where the neck is with this back. */
  neck(p: Pose) {
    return this.spine(p);
  }

  /** Where a hip or shoulder joint is, once the spine is posed. */
  root(p: Pose, name: "UpperLeg" | "UpperArm", s: Side, out: THREE.Vector3) {
    this.spine(p);
    if (name === "UpperArm") {
      const shoulder = this.j(named("Shoulder", s));
      this.place(shoulder);
      shoulder.turn.copy(p.chest);
    }
    return out.copy(this.place(this.j(named(name, s))));
  }

  /** Two bones to a target, bent toward the pole. */
  private limb(upper: Joint, lower: Joint, end: Joint, l: Limb, pole0: THREE.Vector3) {
    this.place(upper);
    const a = upper.at0.distanceTo(lower.at0);
    const b = lower.at0.distanceTo(end.at0);
    reach.copy(l.at).sub(upper.at);
    const d = THREE.MathUtils.clamp(reach.length(), Math.abs(a - b) + 0.01, (a + b) * 0.998);
    reach.normalize();
    bend.copy(l.pole).addScaledVector(reach, -l.pole.dot(reach)).normalize();
    const cos = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    joint.copy(reach).multiplyScalar(cos).addScaledVector(bend, Math.sqrt(1 - cos * cos)).multiplyScalar(a);
    hinge.crossVectors(bend, reach);

    const hinge0 = new THREE.Vector3().crossVectors(pole0, dir.copy(lower.at0).sub(upper.at0)).normalize();
    const rest = new THREE.Vector3();
    turnTo(upper.turn, dir.copy(joint).normalize(), hinge, rest.copy(lower.at0).sub(upper.at0).normalize(), hinge0);
    this.place(lower);
    dir.copy(reach).multiplyScalar(d).add(upper.at).sub(lower.at).normalize();
    turnTo(lower.turn, dir, hinge, rest.copy(end.at0).sub(lower.at0).normalize(), hinge0);
    this.place(end);
    end.turn.copy(l.turn);
    // The forearm rolls half the way with the hand, or the sleeve wrings at the cuff.
    q.copy(end.turn).multiply(world.copy(lower.turn).invert());
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const twist = 2 * Math.atan2(q.x * dir.x + q.y * dir.y + q.z * dir.z, q.w);
    lower.turn.premultiply(q.setFromAxisAngle(dir, twist * (pole0.z < 0 ? 0.5 : 0.15)));
  }

  /** The turn that points the fingers along `along` with the palm toward `palm`. */
  hand(s: Side, along: THREE.Vector3, palm: THREE.Vector3, out: THREE.Quaternion) {
    const { along0, palm0 } = this.restHand(s);
    return turnTo(out, dir.copy(along).normalize(), palm, along0, palm0);
  }
  private readonly rest: Partial<Record<Side, { along0: THREE.Vector3; palm0: THREE.Vector3; thumb: number }>> = {};
  private restHand(s: Side) {
    return (this.rest[s] ??= (() => {
      const at = (name: string) => this.j(named(name, s)).at0;
      const along0 = at("Middle1").clone().sub(at("Hand")).normalize();
      const palm0 = at("Index1").clone().sub(at("Pinky1")).cross(along0).normalize();
      // At rest the palms turn in and down.
      if (palm0.x * -s - palm0.y < 0) palm0.negate();
      // Which way round the palm the thumb is from the fingers.
      const thumb = Math.sign(palm0.clone().cross(along0).dot(at("Thumb3").clone().sub(at("Hand"))));
      return { along0, palm0, thumb };
    })());
  }

  /** Where a long thing lies in the right hand, in that bone's frame: its
   *  underside on the palm and its -z across the fingers, toward the thumb. */
  grip() {
    const hand = this.j("Hand_R");
    const { along0, palm0, thumb } = this.restHand(-1);
    const y = palm0.clone().addScaledVector(along0, -palm0.dot(along0)).normalize();
    const z = along0.clone().applyAxisAngle(y, thumb * GRIP).negate();
    const back = hand.turn0.clone().invert();
    const quaternion = new THREE.Quaternion()
      .setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z))
      .premultiply(back);
    const position = along0.clone().multiplyScalar(0.07).addScaledVector(z, -0.02).addScaledVector(y, 0.024).applyQuaternion(back);
    return { bone: hand.bone, position, quaternion };
  }

  apply(p: Pose) {
    this.spine(p);
    const hips = this.j("Hips");
    hips.bone.position.copy(p.hips).applyMatrix4(this.baseInverse);
    for (const s of SIDES) {
      const [thigh, shin, foot, toe] = ["UpperLeg", "LowerLeg", "Foot", "Toe"].map((x) => this.j(named(x, s)));
      this.limb(thigh, shin, foot, p.feet[of(s)], FORWARD);
      toe.turn.copy(foot.turn);

      const shoulder = this.j(named("Shoulder", s));
      this.place(shoulder);
      shoulder.turn.copy(p.chest);
      const [upper, lower, hand] = ["UpperArm", "LowerArm", "Hand"].map((x) => this.j(named(x, s)));
      this.limb(upper, lower, hand, p.hands[of(s)], BACKWARD);
      this.fingers(s, hand, p.curl[of(s)]);
    }
    this.joints.forEach((j) => this.write(j));
  }

  private fingers(s: Side, hand: Joint, curl: number) {
    const { along0, palm0, thumb } = this.restHand(s);
    const knuckle = new THREE.Vector3().crossVectors(along0, palm0).normalize();
    FINGERS.forEach((f, i) => {
      let prev = hand;
      for (let k = 1; k <= 3; k++) {
        const j = this.j(named(`${f}${k}`, s));
        // The little finger closes most, and the middle joint more than the others.
        const angle = curl * (1 + i * 0.08) * [1.1, 1.5, 0.9][k - 1];
        j.turn.copy(prev.turn).multiply(q.setFromAxisAngle(knuckle, angle));
        prev = j;
      }
    });
    let prev = hand;
    for (let k = 1; k <= 3; k++) {
      const j = this.j(named(`Thumb${k}`, s));
      j.turn.copy(prev.turn).multiply(q.setFromAxisAngle(k === 1 ? palm0 : knuckle, curl * (k === 1 ? -thumb * 0.35 : 0.2)));
      prev = j;
    }
  }
}

/** How far a held thing is turned from the fingers. */
export const GRIP = 0.95;

const FORWARD = new THREE.Vector3(0, 0, 1);
const BACKWARD = new THREE.Vector3(0, 0, -1);
export const pitched = (out: THREE.Quaternion, yaw: number, pitch: number) =>
  out.setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"));
