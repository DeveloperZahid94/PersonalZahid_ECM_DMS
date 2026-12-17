import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry,
  DoubleSide, Euler, Group, InstancedMesh, LatheGeometry, Material, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, PCFSoftShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, SRGBColorSpace, Scene,
  ShadowMaterial, SpotLight, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import {
  JarFill, almond, cashew, pistachioKernel, pistachioShell, raisin, resin, saffron, seeded, walnut,
} from '../../../../shared/components/nut-bowl/nut-shapes';

export interface JarSpec {
  fill: JarFill;
  name: string;
  /** Flood colour, as a CSS hex. */
  color: string;
}

/** Where each part of the story starts and ends, as a share of the scroll. */
export const ACTS = {
  lineup: [0, 0.12],
  close: [0.15, 0.3],
  burst: [0.36, 0.62],
  pack: [0.72, 1],
} as const;

export interface StageOptions {
  jars: JarSpec[];
  brand: string;
  accent: string;
  /** Phones: fewer triangles, no shadows from the side jars. */
  light: boolean;
  still: boolean;
  /** Screen positions (px) of the weight clusters, once per drawn frame. */
  onFrame: (clusters: { x: number; y: number }[], shown: number) => void;
}

const R = 0.62;
const H = 1.42;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** 0 before `a`, 1 after `b`, eased between. */
const ramp = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Honey is dark where you look along it and glows where light comes straight through. */
function amber(material: MeshPhysicalMaterial): MeshPhysicalMaterial {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float along = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
        float depth = smoothstep( 0.05, 0.95, along );
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.34, 0.16, 0.05 ), depth );
        totalEmissiveRadiance *= mix( 1.0, 0.18, depth );`);
  };
  return material;
}

interface Piece {
  meshes: { mesh: InstancedMesh; offset: Matrix4 }[];
  index: number;
  home: Vector3;
  spin: Quaternion;
  axis: Vector3;
  cluster: number;
  out: Vector3;
  late: number;
  grow: boolean;
}

interface Jar {
  group: Group;
  glass: Group;
  lid: Group;
  honey?: Mesh;
  core?: Mesh;
  pieces: Piece[];
  pools: InstancedMesh[];
  lit: { material: MeshStandardMaterial; color: Color; env: number }[];
  glow: number;
}

/**
 * The shop window: jars on a dark stage. `progress` (0 to 1, from scrolling) tells the story:
 * a line-up, a close-up, the jar bursting into its pack sizes, and the box closing on it.
 */
export function createStage(canvas: HTMLCanvasElement, opts: StageOptions) {
  // A phone screen is fine enough to do without antialiasing, which would take four times the memory.
  const renderer = new WebGLRenderer({ canvas, antialias: !opts.light, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const trash: (BufferGeometry | Material | CanvasTexture)[] = [];
  const keep = <T extends BufferGeometry | Material | CanvasTexture>(x: T): T => {
    trash.push(x);
    return x;
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 60);

  // A photo studio to reflect: black room, tall soft boxes. This is what makes glass look like glass.
  const studio = new Scene();
  studio.add(new Mesh(keep(new BoxGeometry(20, 20, 20)), keep(new MeshBasicMaterial({ color: 0x0b0709, side: BackSide }))));
  const softbox = (x: number, y: number, z: number, w: number, h: number, power: number) => {
    const m = new Mesh(keep(new PlaneGeometry(w, h)), keep(new MeshBasicMaterial({ color: new Color(power, power * 0.96, power * 0.9), side: DoubleSide })));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  softbox(-7, 1.5, 3, 1.6, 9, 9);
  softbox(7, 1, 2.5, 1.1, 9, 7);
  softbox(0, 8.5, 0, 7, 3, 6);
  softbox(3, 1, -8, 5, 7, 1.6);
  softbox(-1.5, 2, 9, 2.4, 2.4, 2.2);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(studio, 0.03);
  scene.environment = env.texture;

  const key = new SpotLight(0xfff1df, 260, 16, 0.5, 0.75, 1.9);
  key.position.set(-1.1, 6.4, 4.4);
  key.castShadow = true;
  key.shadow.mapSize.set(opts.light ? 512 : 1024, opts.light ? 512 : 1024);
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  scene.add(key, key.target);
  const rimL = new PointLight(0xffffff, 26, 12);
  rimL.position.set(-3.4, 1.4, -2.4);
  const rimR = rimL.clone();
  rimR.position.set(3.4, 0.4, -2.2);
  scene.add(rimL, rimR);

  const world = new Group();
  scene.add(world);

  // Stage floor, plinth and the ring of light above it.
  const floor = new Mesh(keep(new PlaneGeometry(30, 14)), keep(new ShadowMaterial({ opacity: 0.5 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -H / 2 - 0.2;
  floor.receiveShadow = true;
  world.add(floor);
  const plinth = new Group();
  const disc = new Mesh(keep(new CylinderGeometry(0.98, 1.06, 0.16, 72)), keep(new MeshStandardMaterial({ color: 0x1b1015, roughness: 0.35, metalness: 0.7 })));
  disc.position.y = -H / 2 - 0.1;
  disc.receiveShadow = true;
  const edgeMat = keep(new MeshBasicMaterial({ color: 0xffffff, transparent: true }));
  const edge = new Mesh(keep(new TorusGeometry(1.0, 0.009, 8, 120)), edgeMat);
  edge.rotation.x = Math.PI / 2;
  edge.position.y = -H / 2 - 0.02;
  const poolMat = keep(new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false, map: keep(radial()) }));
  const pool = new Mesh(keep(new CircleGeometry(2.7, 48)), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -H / 2 - 0.19;
  plinth.add(disc, edge, pool);
  const haloMat = keep(new MeshBasicMaterial({ color: new Color(2.6, 2.45, 2.2), transparent: true }));
  const halo = new Mesh(keep(new TorusGeometry(0.95, 0.018, 10, 120)), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.34;
  world.add(plinth, halo);

  // ---- Shared shapes --------------------------------------------------------
  const detail = opts.light ? 0.34 : 0.46;
  const wall: Vector2[] = [new Vector2(0, -H / 2), new Vector2(R * 0.82, -H / 2)];
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    wall.push(new Vector2(R * 0.82 + Math.sin(a) * R * 0.18, -H / 2 + (1 - Math.cos(a)) * 0.14));
  }
  wall.push(new Vector2(R, H / 2 - 0.22));
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    wall.push(new Vector2(R - (1 - Math.cos(a)) * 0.1, H / 2 - 0.22 + Math.sin(a) * 0.13));
  }
  wall.push(new Vector2(R - 0.1, H / 2), new Vector2(R - 0.13, H / 2));
  const glassGeo = keep(new LatheGeometry(wall, 72));
  const honeyWall = wall.slice(0, -4).map((v) => new Vector2(Math.max(0, v.x - 0.035 * (v.x ? 1 : 0)), v.y * 0.97));
  honeyWall.push(new Vector2(0, honeyWall[honeyWall.length - 1].y + 0.01));
  const honeyGeo = keep(new LatheGeometry(honeyWall, 64));
  const labelGeo = keep(new CylinderGeometry(R + 0.006, R + 0.006, 0.66, 48, 1, true, -1.12, 2.24));
  const lidGeo = keep(new CylinderGeometry(R - 0.05, R - 0.03, 0.2, 72));
  const lidTop = keep(new CylinderGeometry(R - 0.09, R - 0.05, 0.035, 72));
  const ridge = keep(new TorusGeometry(R - 0.028, 0.011, 8, 90));

  const nutParts = (() => {
    const I = new Matrix4();
    const turn = (x: number, y: number, z: number, ry: number) =>
      new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(1, 1, 1));
    const big = (g: BufferGeometry, x: number, y = x, z = x) => keep(g.scale(x, y, z));
    const A = big(almond(detail), 0.66);
    const C = big(cashew(detail), 0.62);
    const W = big(walnut(opts.light ? 0.34 : 0.44), 0.62);
    const Ra = big(raisin(detail), 0.95);
    const D = big(raisin(detail), 1.25, 1.4, 1.3);
    const K = big(pistachioKernel(detail), 0.8);
    const S = big(pistachioShell(detail), 0.8);
    // One cell of comb: a six-sided cup, filled almost to the brim.
    const cell = keep(new LatheGeometry([[0, -0.075], [0.1, -0.075], [0.104, 0.07], [0.086, 0.078], [0.078, 0.05], [0, 0.044]].map(([x, y]) => new Vector2(x, y)), 6));
    const shellOffsets = [turn(0, -0.01, 0.022, 0.16), turn(0, -0.01, -0.022, Math.PI - 0.16)];
    return {
      almond: [{ g: A, c: '#9a4718', r: 0.55, o: I }],
      cashew: [{ g: C, c: '#e8c48a', r: 0.5, o: I }],
      walnut: [{ g: W, c: '#a06d3a', r: 0.7, o: I }],
      raisin: [{ g: Ra, c: '#4a1a2c', r: 0.42, o: I }],
      'golden-raisin': [{ g: Ra, c: '#e2a425', r: 0.38, o: I }],
      date: [{ g: D, c: '#7a3419', r: 0.34, o: I }],
      'dark-date': [{ g: D, c: '#2a1a1f', r: 0.3, o: I }],
      pistachio: [
        { g: K, c: '#93b53f', r: 0.6, o: I },
        { g: S, c: '#dcbd86', r: 0.5, o: shellOffsets[0] },
        { g: S, c: '#dcbd86', r: 0.5, o: shellOffsets[1] },
      ],
      saffron: [{ g: big(saffron(detail), 0.82), c: '#b5140a', r: 0.5, o: I }],
      shilajit: [{ g: big(resin(detail), 0.95), c: '#1d100a', r: 0.14, o: I }],
      honey: [{ g: cell, c: '#d27a06', r: 0.16, o: I }],
    };
  })();
  type PartKind = keyof typeof nutParts;
  const MIX: PartKind[] = ['almond', 'cashew', 'pistachio', 'walnut', 'raisin'];

  // Resting places: against the glass, where they can be seen, and heaped at the top.
  const homes = (() => {
    const rand = seeded(5);
    const list: Vector3[] = [];
    const rows = 8;
    for (let row = 0; row < rows; row++) {
      for (let k = 0; k < 12; k++) {
        const a = ((k + (row % 2) / 2) / 12) * Math.PI * 2 + rand() * 0.22;
        const r = 0.385 - rand() * 0.04;
        list.push(new Vector3(Math.cos(a) * r, mix(-H / 2 + 0.2, H / 2 - 0.36, row / (rows - 1)) + rand() * 0.06, Math.sin(a) * r));
      }
    }
    for (let k = 0; k < 18; k++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 0.3;
      list.push(new Vector3(Math.cos(a) * r, H / 2 - 0.27 + rand() * 0.07, Math.sin(a) * r));
    }
    return list;
  })();
  // Which cluster each piece joins when the jar bursts: a small, a middle and a large heap.
  const SHARE = [0.16, 0.32, 0.52];
  const clusterOf = homes.map((_, i) => {
    const t = ((i * 37) % homes.length) / homes.length;
    return t < SHARE[0] ? 0 : t < SHARE[0] + SHARE[1] ? 1 : 2;
  });

  // ---- Jars -----------------------------------------------------------------
  const repeats = opts.jars.length >= 7 ? 1 : Math.ceil(7 / opts.jars.length);
  const slots = Array.from({ length: opts.jars.length * repeats }, (_, i) => opts.jars[i % opts.jars.length]);
  const labels = new Map(opts.jars.map((j) => [j, keep(labelTexture(j.name, opts.brand, j.color))]));

  const jars: Jar[] = slots.map((spec) => {
    const group = new Group();
    const glass = new Group();
    const lid = new Group();
    const lit: Jar['lit'] = [];
    const light = <T extends MeshStandardMaterial>(material: T, envPower: number): T => {
      keep(material);
      lit.push({ material, color: material.color.clone(), env: envPower });
      return material;
    };

    const front = light(new MeshPhysicalMaterial({
      color: 0xffffff, transparent: true, opacity: 0.13, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, specularIntensity: 1,
    }), 1.5);
    const back = light(new MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05, side: BackSide, depthWrite: false }), 1);
    const g1 = new Mesh(glassGeo, back);
    const g2 = new Mesh(glassGeo, front);
    g1.userData['clear'] = g2.userData['clear'] = true;
    g1.renderOrder = 1;
    g2.renderOrder = 3;
    const label = new Mesh(labelGeo, light(new MeshStandardMaterial({ map: labels.get(spec)!, roughness: 0.55 }), 0.5));
    label.position.y = -0.1;
    label.castShadow = true;
    glass.add(g1, g2, label);

    const metal = light(new MeshStandardMaterial({ color: '#d9b36a', roughness: 0.26, metalness: 1 }), 1.2);
    const cap = new Mesh(lidGeo, metal);
    const top = new Mesh(lidTop, metal);
    top.position.y = 0.11;
    const ring = new Mesh(ridge, metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.07;
    cap.castShadow = true;
    lid.add(cap, top, ring);

    const kindFor = (i: number): PartKind => (spec.fill === 'mix' ? MIX[i % MIX.length] : spec.fill);
    const used = [...new Set(homes.map((_, i) => kindFor(i)))];
    const pools: InstancedMesh[] = [];
    const byKind = new Map<PartKind, Piece['meshes']>();
    for (const k of used) {
      byKind.set(k, nutParts[k].map((part) => {
        const material = spec.fill === 'honey'
          ? light(new MeshPhysicalMaterial({ color: part.c, roughness: part.r, clearcoat: 1, clearcoatRoughness: 0.12, emissive: '#8a3200', emissiveIntensity: 0.4, flatShading: true }), 0.8)
          : light(new MeshStandardMaterial({ color: part.c, roughness: part.r }), 0.45);
        const mesh = new InstancedMesh(part.g, material, homes.length);
        mesh.count = 0;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        pools.push(mesh);
        group.add(mesh);
        return { mesh, offset: part.o };
      }));
    }

    const rand = seeded(71);
    const shade = new Color();
    const comb = new Quaternion().setFromEuler(new Euler(0.95, 0.3, 0.12));
    const inCluster = [0, 0, 0];
    const pieces = homes.map((home, i): Piece => {
      const meshes = byKind.get(kindFor(i))!;
      const index = meshes[0].mesh.count;
      const s = 0.8 + rand() * 0.34;
      for (const { mesh } of meshes) {
        mesh.count = index + 1;
        mesh.setColorAt(index, shade.setScalar(s));
      }
      const cluster = clusterOf[i];
      const reach = [0.3, 0.42, 0.56][cluster];
      const dir = new Vector3(rand() * 2 - 1, (rand() * 2 - 1) * 0.62, rand() * 2 - 1);
      if (dir.length() > 1) dir.normalize();
      if (spec.fill === 'honey') {
        // Cells join into one slab per weight, each tipped toward the viewer.
        const at = hexCell(inCluster[cluster]++);
        return {
          meshes, index, home, cluster, spin: comb, axis: new Vector3(0.3, 1, 0).normalize(), late: Math.min(0.3, at.length() * 0.07), grow: true,
          out: new Vector3(at.x * 0.164, (index % 3) * 0.006, at.y * 0.164).applyQuaternion(comb),
        };
      }
      return {
        meshes, index, home, cluster,
        spin: new Quaternion().setFromEuler(new Euler(rand() * 6.3, rand() * 6.3, rand() * 6.3)),
        axis: new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
        out: dir.multiplyScalar(reach),
        late: rand() * 0.3,
        grow: false,
      };
    });

    let honey: Mesh | undefined;
    let core: Mesh | undefined;
    if (spec.fill === 'honey') {
      honey = new Mesh(honeyGeo, light(amber(new MeshPhysicalMaterial({
        color: '#c96f02', roughness: 0.12, clearcoat: 0.6, transparent: true, opacity: 0.96, emissive: '#a03c00', emissiveIntensity: 0.45,
      })), 0.35));
      honey.castShadow = true;
      honey.renderOrder = 2;
      group.add(honey);
    } else {
      // A dark heart, so no light shows through between the nuts.
      const heart = new Mesh(keep(new CylinderGeometry(0.28, 0.28, H - 0.5, 20)), light(new MeshStandardMaterial({ color: '#2b140c', roughness: 1 }), 0));
      heart.position.y = -0.08;
      group.add(heart);
      core = heart;
    }
    group.add(glass, lid);
    world.add(group);
    return { group, glass, lid, honey, core, pieces, pools, lit, glow: -1 };
  });

  // ---- The box ----------------------------------------------------------------
  const box = new Group();
  const flaps: { hinge: Group; axis: 'x' | 'z'; sign: number; second: boolean }[] = [];
  {
    const W = 1.78;
    const T = 1.9;
    const D = 1.62;
    const card = keep(new MeshStandardMaterial({ color: new Color(opts.accent), roughness: 0.6 }));
    const inner = keep(new MeshStandardMaterial({ color: '#e6cfb2', roughness: 0.85 }));
    const print = keep(new MeshStandardMaterial({ map: keep(boxTexture(opts.brand, opts.accent)), roughness: 0.6 }));
    const panel = (w: number, h: number, outside: Material) => {
      const g = new Group();
      const geo = keep(new PlaneGeometry(w, h));
      const a = new Mesh(geo, outside);
      const b = new Mesh(geo, inner);
      b.rotation.y = Math.PI;
      b.position.z = -0.012;
      a.castShadow = b.receiveShadow = true;
      g.add(a, b);
      return g;
    };
    const wallPanel = (w: number, x: number, z: number, ry: number, m: Material) => {
      const p = panel(w, T, m);
      p.position.set(x, 0, z);
      p.rotation.y = ry;
      box.add(p);
    };
    wallPanel(W, 0, D / 2, 0, print);
    wallPanel(W, 0, -D / 2, Math.PI, print);
    wallPanel(D, W / 2, 0, Math.PI / 2, card);
    wallPanel(D, -W / 2, 0, -Math.PI / 2, card);
    const base = panel(W, D, inner);
    base.rotation.x = -Math.PI / 2;
    base.position.y = -T / 2 + 0.01;
    box.add(base);
    const flap = (w: number, l: number, x: number, z: number, ry: number, second: boolean) => {
      const turn = new Group();
      turn.position.set(x, T / 2, z);
      turn.rotation.y = ry;
      const hinge = new Group();
      const p = panel(w, l, card);
      p.position.y = l / 2;
      hinge.add(p);
      turn.add(hinge);
      box.add(turn);
      flaps.push({ hinge, axis: 'x', sign: -1, second });
    };
    flap(D * 0.98, W * 0.48, W / 2, 0, Math.PI / 2, false);
    flap(D * 0.98, W * 0.48, -W / 2, 0, -Math.PI / 2, false);
    flap(W, D / 2 + 0.004, 0, D / 2, 0, true);
    flap(W, D / 2 + 0.004, 0, -D / 2, Math.PI, true);
  }
  box.visible = false;
  world.add(box);

  // ---- State --------------------------------------------------------------------
  let wide = true;
  let target = 0;
  let p = 0;
  let spot = 0;
  let spotTo = 0;
  let picked = 1;
  const pickedGlow = [0, 1, 0];
  let spin = 0;
  let tiltX = 0;
  let tiltY = 0;
  let mx = 0;
  let my = 0;
  let last = 0;
  let frame = 0;
  let visible = true;
  let dead = false;
  let lastFront: Jar | undefined;

  const m = new Matrix4();
  const out = new Matrix4();
  const pos = new Vector3();
  const rot = new Quaternion();
  const twist = new Quaternion();
  const size = new Vector3();
  const centre = new Vector3();
  const tone = new Color();
  const BURST_Y = [1.28, 0.36, -0.82];

  const wrap = (v: number) => {
    const n = jars.length;
    return ((((v + n / 2) % n) + n) % n) - n / 2;
  };
  const front = () => jars[((Math.round(spot) % jars.length) + jars.length) % jars.length];

  const layJar = (jar: Jar, burst: number, t: number) => {
    const lift = ramp(burst, 0, 0.45);
    jar.lid.position.set(0.18 * lift, H / 2 + 0.015 + lift * (wide ? 1.72 : 2.5), 0);
    jar.lid.rotation.set(lift * 0.5, lift * 5, -lift * 0.34);
    const sink = ramp(burst, 0.1, 0.8);
    jar.glass.position.y = -sink * 2.35;
    if (jar.core) jar.core.visible = burst < 0.16;
    if (jar.honey) {
      const s = 1 - ramp(burst, 0.12, 0.5);
      jar.honey.visible = s > 0.01;
      jar.honey.scale.setScalar(Math.max(0.001, s));
      jar.honey.position.y = -sink * 1.2;
    }
    for (const nut of jar.pieces) {
      const k = ramp(burst, 0.1 + nut.late, 0.7 + nut.late);
      const chosen = pickedGlow[nut.cluster];
      const spread = 1 + chosen * 0.12;
      centre.set(nut.out.x * spread, BURST_Y[nut.cluster] + nut.out.y * spread, nut.out.z * spread);
      centre.y += Math.sin(t * 0.9 + nut.late * 20) * 0.02 * k;
      pos.copy(nut.home).lerp(centre, k);
      twist.setFromAxisAngle(nut.axis, nut.grow ? (1 - k) * 2.5 : k * (2.4 + t * 0.12));
      rot.copy(twist).multiply(nut.spin);
      const s = nut.grow ? k * 0.92 : 1;
      size.setScalar(Math.max(0.0001, s) * (1 + chosen * 0.08 * k));
      m.compose(pos, rot, size);
      for (const part of nut.meshes) part.mesh.setMatrixAt(nut.index, out.multiplyMatrices(m, part.offset));
    }
    for (const mesh of jar.pools) mesh.instanceMatrix.needsUpdate = true;
  };

  const relight = (jar: Jar, glow: number) => {
    if (Math.abs(jar.glow - glow) < 0.004) return;
    jar.glow = glow;
    for (const l of jar.lit) {
      l.material.color.copy(l.color).multiplyScalar(mix(0.035, 1, glow));
      l.material.envMapIntensity = l.env * mix(0.2, 1, glow);
      if (l.material.emissiveIntensity && l.material.emissive.getHex()) l.material.emissiveIntensity = mix(0.02, 0.45, glow);
    }
  };

  const draw = (t: number, dt: number) => {
    const ease = 1 - Math.exp(-dt * 6);
    p += (target - p) * (opts.still ? 1 : 1 - Math.exp(-dt * 7.5));
    if (Math.abs(target - p) < 0.0002) p = target;
    spot += (spotTo - spot) * (opts.still ? 1 : 1 - Math.exp(-dt * 5.5));
    tiltX += (mx - tiltX) * ease;
    tiltY += (my - tiltY) * ease;
    for (let i = 0; i < 3; i++) pickedGlow[i] += ((i === picked ? 1 : 0) - pickedGlow[i]) * ease;

    const close = ramp(p, ACTS.lineup[1], ACTS.close[0] + 0.05);
    const burst = ramp(p, ACTS.close[1] - 0.01, ACTS.burst[0] + 0.06) * (1 - ramp(p, ACTS.burst[1], ACTS.pack[0] - 0.02));
    const boxed = ramp(p, ACTS.burst[1] + 0.05, ACTS.pack[0] + 0.02);
    const drop = ramp(p, ACTS.pack[0], ACTS.pack[0] + 0.08);
    const shut = ramp(p, ACTS.pack[0] + 0.07, ACTS.pack[0] + 0.17);
    const turn = ramp(p, ACTS.pack[0] + 0.12, 0.95);

    const now = front();
    const gap = wide ? 1.62 : 1.5;
    if (now !== lastFront) {
      // Only the jar in the light throws a shadow.
      for (const jar of jars) jar.group.traverse((o) => (o.castShadow = jar === now && !o.userData['clear']));
      lastFront = now;
    }
    for (const [i, jar] of jars.entries()) {
      const at = wrap(i - spot);
      const near = Math.max(0, 1 - Math.abs(at));
      const isFront = jar === now;
      const away = isFront ? 0 : close;
      jar.group.visible = (isFront || away < 0.98) && Math.abs(at) < (wide ? 3.7 : 1.9);
      if (!jar.group.visible) continue;
      // A shallow arc, the others stepping back and leaning away.
      const x = at * gap + Math.sign(at) * near * 0.1 + Math.sign(at) * Math.min(1, Math.abs(at)) * 0.28;
      jar.group.position.set(x + Math.sign(at || 1) * away * 5, -Math.abs(at) * 0.02, -Math.min(2.4, Math.abs(at) * 0.62) - away * 1.5);
      jar.group.rotation.set(0, at * -0.28, at * 0.035);
      const scale = mix(0.94, 1.12, near);
      jar.group.scale.setScalar(scale);
      relight(jar, Math.max(near * near, isFront ? close : 0) * (1 - away));
    }

    // The chosen jar: steps aside for the words, turns once, bursts, then goes into the box.
    spin += dt * 0.16 * (1 - boxed);
    const g = now.group;
    const aside = close * (1 - boxed);
    g.position.x += (wide ? 0.95 * aside * (1 - burst) : 0) + (wide ? 0.62 * burst : -0.42 * burst);
    g.position.y += (wide ? 0 : 0.62 * aside * (1 - burst)) + drop * -0.1 + boxed * (1 - drop) * 1.35 - burst * 0.02;
    g.position.z += close * (1 - boxed) * 0.5 * (1 - burst);
    g.rotation.y += mix(0, Math.PI * 2, ramp(p, ACTS.lineup[1], 0.22)) + Math.sin(spin * 2.2) * 0.12 * (1 - close) + tiltX * 0.35 * (1 - burst) + burst * Math.sin(spin * 2.4) * 0.3;
    g.rotation.x += tiltY * 0.08;
    g.scale.multiplyScalar(mix(mix(1, 1.16, aside * (1 - burst)), 1.02, boxed) * mix(1, wide ? 0.82 : 0.74, burst) * mix(1, 0.9, drop));
    layJar(now, burst, t);

    box.visible = boxed > 0.01 && shut * turn < 2;
    if (box.visible) {
      box.position.set(wide ? 0.95 * turn : 0, mix(-4.2, -0.1, boxed) + (wide ? 0 : 1.12 * turn), 0);
      box.scale.setScalar(wide ? 1 : mix(0.92, 0.8, turn));
      box.rotation.y = mix(-0.5, Math.PI * 2 + 0.36, turn) * 1 + mix(-0.2, 0, turn) + tiltX * 0.2;
      box.rotation.x = mix(0.34, 0.12, turn);
      for (const f of flaps) {
        const c = f.second ? ramp(shut, 0.4, 1) : ramp(shut, 0, 0.6);
        f.hinge.rotation.x = mix(0.95, -Math.PI / 2 + (f.second ? 0.012 : 0.03), c);
      }
      if (shut > 0.98) g.visible = false;
    }

    const gone = 1 - close;
    plinth.visible = gone > 0.01;
    plinth.scale.setScalar(Math.max(0.001, mix(0.6, 1, gone)));
    edgeMat.opacity = gone;
    poolMat.opacity = gone * 0.28;
    halo.visible = gone > 0.01;
    haloMat.opacity = gone;
    halo.position.y = 1.34 + close * 1.6;
    floor.visible = boxed < 0.5 || true;
    floor.position.y = mix(-H / 2 - 0.2, -1.08, boxed);
    (floor.material as ShadowMaterial).opacity = 0.5 * (1 - burst * 0.75);
    key.intensity = mix(260, 330, close);
    key.angle = mix(0.42, 0.72, close);
    key.target.position.set(0, 0, 0);

    // The lights take the colour of what is in front.
    const spec = slots[jars.indexOf(now)];
    tone.set(spec.color).lerp(new Color('#ffffff'), 0.2);
    rimL.color.lerp(tone, ease);
    rimR.color.lerp(tone, ease);
    edgeMat.color.lerp(tone, ease);
    poolMat.color.lerp(tone, ease);

    const far = wide ? 9.4 : 10.6;
    camera.position.set(tiltX * 0.35, mix(0.55, 0.35, close) + boxed * 1.15 - tiltY * 0.12, far + burst * (wide ? 1.4 : 1.9) + boxed * 1.1);
    camera.lookAt(0, mix(wide ? 0.06 : 0.2, 0, close), 0);
    renderer.render(scene, camera);

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    opts.onFrame(
      BURST_Y.map((y, i) => {
        pos.set(([0.34, 0.5, 0.66][i] + 0.06) * g.scale.x + g.position.x, y * g.scale.y + g.position.y, g.position.z).project(camera);
        return { x: ((pos.x + 1) / 2) * w, y: ((1 - pos.y) / 2) * h };
      }),
      burst,
    );
  };

  let sharp = 1;
  let pace = 12;
  let changed = 0;
  const start = performance.now();
  const loop = (now: number) => {
    if (dead) return;
    frame = requestAnimationFrame(loop);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    const took = now - last;
    const dt = Math.min(0.05, took / 1000);
    last = now;
    // Cannot keep up here? Draw fewer pixels rather than fewer frames.
    if (now - start > 1200 && took < 250) {
      pace += (took - pace) * 0.08;
      if (pace > 22 && sharp > 0.6 && now - changed > 500) {
        sharp *= 0.84;
        changed = now;
        pace = 16;
        resize();
      }
    }
    draw((now - start) / 1000, dt);
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const budget = opts.light ? 1.5e6 : 2.2e6;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75, Math.sqrt(budget / (w * h))) * sharp);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    wide = camera.aspect > 1;
    // Tall screens need a wider lens to hold the line-up.
    camera.fov = wide ? 26 : 30;
    camera.updateProjectionMatrix();
    if (opts.still) draw(0, 0.016);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    mx = (e.clientX / window.innerWidth - 0.5) * 2;
    my = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(canvas);
  window.addEventListener('pointermove', onMove, { passive: true });

  for (const jar of jars) layJar(jar, 0, 0);
  resize();
  // Build every shader now, the box included, so nothing stops to compile in mid-scroll.
  box.visible = true;
  renderer.compile(scene, camera);
  box.visible = false;
  if (!opts.still) frame = requestAnimationFrame(loop);

  return {
    setProgress(value: number) {
      target = clamp(value);
      if (opts.still) draw(0, 0.016);
    },
    /** Brings jar `index` to the front, the short way round. */
    show(index: number) {
      const n = opts.jars.length;
      const now = ((Math.round(spotTo) % n) + n) % n;
      let by = index - now;
      if (by > n / 2) by -= n;
      if (by < -n / 2) by += n;
      // With only two products, always step forward so it never looks like it bounces back.
      spotTo = Math.round(spotTo) + by;
      if (opts.still) draw(0, 0.016);
    },
    /** Steps the line-up by one, in the direction asked for. */
    step(by: number) {
      spotTo = Math.round(spotTo) + by;
      if (opts.still) draw(0, 0.016);
    },
    pick(cluster: number) {
      picked = cluster;
    },
    /**
     * `leaving` hands the graphics memory back at once. Phones have little of it, and a browser
     * that runs out stops painting parts of later pages. The canvas cannot be drawn on again.
     */
    dispose(leaving = false) {
      dead = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      jars.forEach((j) => j.pools.forEach((x) => x.dispose()));
      trash.forEach((x) => x.dispose());
      env.dispose();
      pmrem.dispose();
      key.shadow.dispose();
      renderer.dispose();
      if (leaving) renderer.forceContextLoss();
    },
  };
}

/** The nth cell of a honeycomb, spiralling out from the middle. */
function hexCell(n: number): Vector2 {
  if (n === 0) return new Vector2();
  let ring = 1;
  let first = 1;
  while (n >= first + ring * 6) first += ring++ * 6;
  const side = Math.floor((n - first) / ring);
  const along = (n - first) % ring;
  const corner = (k: number) => new Vector2(Math.cos((k * Math.PI) / 3), Math.sin((k * Math.PI) / 3)).multiplyScalar(ring);
  return corner(side).lerp(corner(side + 1), along / ring);
}

// ---- Printed surfaces ------------------------------------------------------------
const FONT = "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif";

function paint(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  fn(canvas.getContext('2d')!);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Largest size at which every line fits the width. */
function fit(c: CanvasRenderingContext2D, lines: string[], width: number, max: number): number {
  let size = max;
  for (const line of lines) {
    c.font = `900 ${size}px ${FONT}`;
    const w = c.measureText(line).width;
    if (w > width) size *= width / w;
  }
  return Math.floor(size);
}

/** Splits a name over two lines, as evenly as the words allow. */
export function twoLines(name: string): string[] {
  const words = name.trim().toUpperCase().split(/\s+/);
  if (words.length < 2) return words;
  let best = 1;
  let gap = Infinity;
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (d < gap) {
      gap = d;
      best = i;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

function labelTexture(name: string, brand: string, color: string): CanvasTexture {
  return paint(1024, 490, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 490);
    c.fillStyle = '#fff6ea';
    c.fillRect(0, 0, 1024, 16);
    c.fillRect(0, 474, 1024, 16);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 46px ${FONT}`;
    c.fillText(brand.toUpperCase(), 512, 66, 800);
    const lines = twoLines(name);
    const size = fit(c, lines, 700, lines.length > 1 ? 190 : 270);
    c.font = `900 ${size}px ${FONT}`;
    lines.forEach((l, i) => c.fillText(l, 512, 268 + (i - (lines.length - 1) / 2) * size * 0.86));
  });
}

function boxTexture(brand: string, color: string): CanvasTexture {
  return paint(1024, 1093, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 1093);
    c.strokeStyle = '#fff6ea';
    c.lineWidth = 12;
    c.strokeRect(56, 56, 912, 981);
    c.fillStyle = '#fff6ea';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const lines = twoLines(brand.replace(/[-_]+/g, ' '));
    const size = fit(c, lines, 800, 400);
    c.font = `900 ${size}px ${FONT}`;
    lines.forEach((l, i) => c.fillText(l, 512, 560 + (i - (lines.length - 1) / 2) * size * 0.86));
  });
}

function radial(): CanvasTexture {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
