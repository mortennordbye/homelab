"use client";

import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lathe, once, surface, sweep, type V3 } from "./geo";
import { STEEL, drawn } from "./parts";
import { eased } from "./softgoods";
import { MATTE, POLISHED, ribbon } from "./wearables";

const R = 0.075;

/** The printed label, with the gauge's dial in the square under it. */
const print = () =>
  drawn("extinguisher", 256, 512, (g) => {
    g.fillStyle = "#d9d2c4";
    g.fillRect(0, 0, 256, 512);
    g.textAlign = "center";
    g.fillStyle = "#7d201d";
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = "#efe8da";
    g.font = "bold 27px sans-serif";
    g.fillText("BRANNSLUKKER", 128, 42);
    g.fillStyle = "#2c2b2a";
    g.font = "bold 22px sans-serif";
    g.fillText("6 KG PULVER", 128, 94);
    // How to use it, in three pictures: pull the pin, aim low, squeeze.
    for (const [i, line] of ["TREKK UT SIKRINGEN", "SIKT MOT FLAMMENE", "KLEM INN HENDELEN"].entries()) {
      const y = 112 + i * 50;
      g.strokeStyle = "#2c2b2a";
      g.lineWidth = 2;
      g.strokeRect(16, y, 42, 42);
      g.font = "bold 28px sans-serif";
      g.fillText(String(i + 1), 37, y + 31);
      g.font = "bold 15px sans-serif";
      g.fillText(line, 156, y + 27);
    }
    for (const [i, [letter, colour]] of ([["A", "#4e6b3c"], ["B", "#8c2f22"], ["C", "#2f5670"]] as const).entries()) {
      g.fillStyle = colour;
      g.fillRect(32 + i * 66, 270, 58, 46);
      g.fillStyle = "#efe8da";
      g.font = "bold 34px sans-serif";
      g.fillText(letter, 61 + i * 66, 305);
    }
    const [x, y] = [128, 420];
    g.fillStyle = "#e4dfd2";
    g.fillRect(0, 336, 256, 176);
    g.lineWidth = 24;
    for (const [a, b, colour] of [[0.8, 1.25, "#a03328"], [1.25, 1.75, "#4f7a3d"], [1.75, 2.2, "#a03328"]] as const) {
      g.strokeStyle = colour;
      g.beginPath();
      g.arc(x, y, 56, a * Math.PI, b * Math.PI);
      g.stroke();
    }
    g.strokeStyle = "#2c2b2a";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 12, y - 62);
    g.stroke();
  });

const printed = () =>
  once("extinguisher-print", () => {
    // Bent round the cylinder, 1 mm clear of it.
    const label = surface(14, 1, (i, j) => {
      const a = (i / 14 - 0.5) * 1.62;
      return [Math.sin(a) * (R + 0.001), 0.2 + (j ? 0.158 : 0), Math.cos(a) * (R + 0.001)];
    }, (i, j) => [i / 14, 0.36 + j * 0.64]);
    const dial = surface(20, 1, (i, j) => {
      const a = (i / 20) * Math.PI * 2;
      return [Math.cos(a) * 0.0135 * (1 - j), 0.527 + Math.sin(a) * 0.0135 * (1 - j), 0.0352];
    }, (i, j) => {
      const a = (i / 20) * Math.PI * 2;
      return [0.5 + Math.cos(a) * 0.29 * (1 - j), 0.18 + Math.sin(a) * 0.145 * (1 - j)];
    });
    return mergeGeometries([label, dial])!;
  });

const lever = (path: V3[]) => ribbon(eased(path, 14), () => [0, 1, 0], 0.019, 0.004, 0.003);

/** Foot, levers, hose and nozzle, and the strap that holds it to the body. */
const rubber = () =>
  once("extinguisher-black", () =>
    mergeGeometries([
      lathe([[0.07, 0.056], [0.0765, 0.055], [0.078, 0.05], [0.079, 0.006], [0.077, 0], [0, 0]], 36),
      lathe([[R - 0.001, 0.182], [R + 0.0018, 0.181], [R + 0.0018, 0.167], [R - 0.001, 0.166]], 36),
      lever([[-0.016, 0.549, 0], [0.02, 0.552, 0], [0.05, 0.549, 0], [0.074, 0.54, 0], [0.084, 0.532, 0]]),
      lever([[-0.02, 0.56, 0], [-0.004, 0.571, 0], [0.026, 0.58, 0], [0.064, 0.58, 0], [0.088, 0.572, 0]]),
      sweep(eased([[-0.012, 0.526, 0], [-0.04, 0.53, 0.002], [-0.072, 0.51, 0.006], [-0.089, 0.46, 0.01], [-0.09, 0.38, 0.012], [-0.087, 0.29, 0.012], [-0.087, 0.2, 0.012]], 26), 0.0078, 8),
      sweep([[-0.087, 0.212, 0.012], [-0.087, 0.2, 0.012], [-0.087, 0.16, 0.012], [-0.088, 0.105, 0.013]], (t) => 0.0098 + 0.004 * t, 10),
    ])!,
  );

const fittings = () =>
  once("extinguisher-steel", () => {
    const pin: V3[] = Array.from({ length: 15 }, (_, k) => {
      const a = (k / 14) * Math.PI * 2;
      return [-0.004 + Math.cos(a) * 0.012, 0.552 + Math.sin(a) * 0.012, 0.02];
    });
    return mergeGeometries([
      lathe([[0, 0.505], [0.024, 0.505], [0.027, 0.502], [0.027, 0.49], [0.024, 0.487], [0.02, 0.487]], 20),
      // The valve block, and the brow of the gauge standing out of it.
      lathe([[0, 0.557], [0.013, 0.557], [0.0165, 0.553], [0.0165, 0.51], [0.019, 0.503], [0, 0.503]], 16),
      lathe([[0.0132, 0.0345], [0.0142, 0.037], [0.0162, 0.036], [0.0165, 0.032], [0.0165, 0.02], [0.008, 0.012]], 20, "z").translate(0, 0.527, 0),
      sweep(pin, 0.0014, 5),
      sweep([[-0.004, 0.564, -0.014], [-0.004, 0.564, 0.02]], 0.0016, 5),
    ])!;
  });

/** The extinguisher by the way out: the one saturated thing in the flat, kept
 *  dark so it reads as enamel. Its label faces local +z. */
export function Extinguisher({ position, rotation }: { position: V3; rotation: V3 }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh
        geometry={once("extinguisher-body", () =>
          lathe([[0, 0.492], [0.021, 0.492], [0.0215, 0.474], [0.027, 0.467], [0.043, 0.461], [0.058, 0.45], [0.069, 0.434], [0.0742, 0.414], [R, 0.394], [R, 0.38], [R, 0.06], [R, 0.05], [0.07, 0.044]], 36))}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...POLISHED} color="#8a2420" />
      </mesh>
      <mesh geometry={rubber()} castShadow receiveShadow><meshStandardMaterial {...MATTE} color="#2c2b2a" /></mesh>
      <mesh geometry={fittings()} castShadow={false} receiveShadow><meshStandardMaterial {...STEEL} /></mesh>
      <mesh geometry={printed()} castShadow={false} receiveShadow><meshStandardMaterial map={print()} roughness={0.6} metalness={0} /></mesh>
    </group>
  );
}
