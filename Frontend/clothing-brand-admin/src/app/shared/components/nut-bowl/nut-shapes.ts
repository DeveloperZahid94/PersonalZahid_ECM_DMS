import { BufferAttribute, BufferGeometry, CatmullRomCurve3, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Nuts and dried fruit, generated in code (no model files). `detail` scales the number of
// triangles: 1 for close-ups, about 0.4 when there are hundreds on screen.

export type NutKind = 'mix' | 'almond' | 'cashew' | 'pistachio' | 'walnut' | 'raisin' | 'golden-raisin' | 'date' | 'dark-date';

/** What a 3D jar can hold. */
export type JarFill = NutKind | 'honey' | 'saffron' | 'shilajit';

/** Repeatable randomness, so the bowl is composed the same way on every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const seg = (full: number, detail: number) => Math.max(7, Math.round(full * detail));

/** Moves every vertex with `fn` and recomputes the normals. */
function sculpt(g: BufferGeometry, fn: (v: Vector3) => void): BufferGeometry {
  const p = g.getAttribute('position') as BufferAttribute;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export const almond = (detail = 1) =>
  sculpt(new SphereGeometry(0.2, seg(40, detail), seg(28, detail)), (v) => {
    const t = v.y / 0.2;
    const taper = t > 0 ? 1 - 0.55 * t * t : 1 - 0.12 * t * t;
    const ridge = 1 + 0.035 * Math.sin(Math.atan2(v.z, v.x) * 13);
    v.set(v.x * taper * ridge * 0.86, v.y * 1.5, v.z * taper * ridge * 0.5);
  });

export const cashew = (detail = 1) => {
  const path = new CatmullRomCurve3(
    Array.from({ length: 9 }, (_, i) => {
      const a = -0.35 + (i / 8) * 3.5;
      return new Vector3(Math.cos(a) * 0.2, Math.sin(a) * 0.23, 0);
    }),
  );
  const rings = seg(44, detail);
  const sides = seg(18, detail);
  const g = new TubeGeometry(path, rings, 0.105, sides, false);
  const p = g.getAttribute('position') as BufferAttribute;
  const c = new Vector3();
  const v = new Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    path.getPointAt(t, c);
    const fat = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 6)) * (0.82 + 0.3 * t);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(fat).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
};

export const walnut = (detail = 1) =>
  sculpt(new SphereGeometry(0.25, seg(72, detail), seg(52, detail)), (v) => {
    const n = v.clone().normalize();
    // Long winding folds either side of a deep seam, like a shelled half.
    const side = Math.abs(n.x);
    const wind = Math.sin(n.y * 9 + Math.sin(side * 8 + n.z * 5) * 1.7);
    const folds = 1 - Math.abs(wind) ** 0.6;
    const seam = Math.exp(-((n.x * 8) ** 2)) * 0.24;
    v.multiplyScalar(1.02 - folds * 0.15 - seam);
    v.set(v.x * 1.06, v.y * 1.16, v.z * 0.74);
  });

export const raisin = (detail = 1) =>
  sculpt(new SphereGeometry(0.115, seg(30, detail), seg(22, detail)), (v) => {
    const a = Math.atan2(v.z, v.x);
    const w = Math.sin(a * 7 + v.y * 22) * 0.1 + Math.sin(a * 3 - v.y * 34) * 0.08;
    v.multiplyScalar(1 + w);
    v.y *= 1.4;
    v.z *= 0.8;
  });

/** Half a pistachio shell: a pointed cup. Used twice, opened like a beak. */
export const pistachioShell = (detail = 1) =>
  sculpt(new SphereGeometry(0.175, seg(30, detail), seg(22, detail), 0, Math.PI), (v) => {
    const t = v.y / 0.175;
    v.set(v.x * (t > 0 ? 1 - 0.35 * t * t : 1) * 0.86, v.y * 1.32, v.z * 0.82);
  });

export const pistachioKernel = (detail = 1) =>
  sculpt(new SphereGeometry(0.135, seg(26, detail), seg(20, detail)), (v) => {
    const t = v.y / 0.135;
    v.set(v.x * (t > 0 ? 1 - 0.35 * t * t : 1) * 0.84, v.y * 1.4, v.z * 0.72);
  });

/** A broken piece of shilajit resin: smooth, glassy, with soft dents. */
export const resin = (detail = 1) =>
  sculpt(new SphereGeometry(0.16, seg(34, detail), seg(24, detail)), (v) => {
    const n = v.clone().normalize();
    const dents = Math.sin(n.x * 4.1 + 1) * Math.sin(n.y * 3.7) * 0.12 + Math.sin(n.z * 5.3 + n.x * 2.2) * 0.07;
    v.multiplyScalar(1 + dents);
    v.set(v.x * 1.2, v.y * 0.86, v.z);
  });

/** A pinch of saffron: thin curved threads that open out at one end. */
export const saffron = (detail = 1) => {
  const rand = seeded(3);
  const steps = seg(20, detail);
  const threads = Array.from({ length: 11 }, () => {
    const bend = (rand() - 0.5) * 0.16;
    const path = new CatmullRomCurve3([
      new Vector3(-0.17, 0, 0), new Vector3(-0.05, bend, bend * 0.6), new Vector3(0.06, bend * 0.7, -bend), new Vector3(0.18, -bend * 0.3, 0),
    ]);
    const g = new TubeGeometry(path, steps, 0.0095, 5, false);
    const p = g.getAttribute('position') as BufferAttribute;
    const ring = new Vector3();
    const v = new Vector3();
    for (let i = 0; i <= steps; i++) {
      path.getPointAt(i / steps, ring);
      const wide = 0.7 + 1.9 * (i / steps) ** 5;
      for (let j = 0; j <= 5; j++) {
        const k = i * 6 + j;
        v.fromBufferAttribute(p, k).sub(ring).multiplyScalar(wide).add(ring);
        p.setXYZ(k, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    return g.rotateZ((rand() - 0.5) * 2.4).rotateY(rand() * 6.3).translate((rand() - 0.5) * 0.12, (rand() - 0.5) * 0.12, (rand() - 0.5) * 0.12);
  });
  return mergeGeometries(threads);
};
