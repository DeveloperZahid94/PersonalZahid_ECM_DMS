import {
  ACESFilmicToneMapping, Clock, Color, DirectionalLight, DoubleSide, Euler, Group, HemisphereLight, InstancedMesh,
  LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PMREMGenerator,
  PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, SRGBColorSpace, Scene, ShadowMaterial, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { almond, cashew, pistachioKernel, pistachioShell, raisin, seeded, walnut } from './nut-shapes';

interface Nut {
  parts: { mesh: InstancedMesh; index: number; offset: Matrix4 }[];
  home: Vector3;
  spin: Quaternion;
  delay: number;
  drop: number;
  hop: number;
}

export interface NutBowlOptions {
  accent: string;
  still: boolean;
}

/**
 * A ceramic bowl that fills with nuts and dried fruit. Every form is generated
 * (no model files). Returns a controller; call `dispose` when done.
 */
export function createNutBowl(canvas: HTMLCanvasElement, opts: NutBowlOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.36;

  const camera = new PerspectiveCamera(30, 1, 0.1, 60);

  scene.add(new HemisphereLight(0xfff0e4, 0x3a0a1c, 0.5));
  const key = new DirectionalLight(0xfff3e2, 2.7);
  key.position.set(-3.2, 6.5, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 16 });
  scene.add(key);
  const rim = new PointLight(new Color(opts.accent).lerp(new Color('#ffffff'), 0.25), 34, 14);
  rim.position.set(3.4, 1.8, -2.6);
  scene.add(rim);

  const stage = new Group();
  scene.add(stage);

  const floor = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ opacity: 0.36 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.92;
  floor.receiveShadow = true;
  stage.add(floor);

  // Bowl: outer wall, rounded lip, inner wall.
  const profile: Vector2[] = [new Vector2(0, -0.9), new Vector2(0.62, -0.9), new Vector2(0.66, -0.83)];
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 0.5;
    profile.push(new Vector2(0.66 + Math.sin(a) * 1.0, -0.83 + (1 - Math.cos(a)) * 0.98));
  }
  profile.push(new Vector2(1.67, 0.2), new Vector2(1.63, 0.235), new Vector2(1.585, 0.2));
  for (let i = 18; i >= 0; i--) {
    const a = (i / 18) * Math.PI * 0.5;
    profile.push(new Vector2(0.58 * (i ? 1 : 0) + Math.sin(a) * 1.0, -0.72 + (1 - Math.cos(a)) * 0.88));
  }
  const bowl = new Mesh(
    new LatheGeometry(profile, 120),
    new MeshPhysicalMaterial({ color: '#f1e9ea', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2, side: DoubleSide }),
  );
  bowl.castShadow = bowl.receiveShadow = true;
  stage.add(bowl);

  const matte = (color: string, roughness: number) => new MeshStandardMaterial({ color, roughness });
  const waxy = (color: string, roughness: number) =>
    new MeshPhysicalMaterial({ color, roughness, clearcoat: 0.35, clearcoatRoughness: 0.45 });

  const I = new Matrix4();
  const place = (x: number, y: number, z: number, ry: number) =>
    new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(1, 1, 1));
  const shellMat = waxy('#d8b67c', 0.52);
  shellMat.side = DoubleSide;

  const kinds = [
    { share: 0.27, parts: [{ g: almond(), m: matte('#8f4c22', 0.66), o: I }] },
    { share: 0.24, parts: [{ g: cashew(), m: waxy('#e3bb7a', 0.5), o: I }] },
    {
      share: 0.21,
      parts: [
        { g: pistachioKernel(), m: matte('#86a838', 0.6), o: I },
        { g: pistachioShell(), m: shellMat, o: place(0, -0.01, 0.028, 0.16) },
        { g: pistachioShell(), m: shellMat, o: place(0, -0.01, -0.028, Math.PI - 0.16) },
      ],
    },
    { share: 0.14, parts: [{ g: walnut(), m: matte('#8a5a30', 0.7), o: I }] },
    { share: 0.14, parts: [{ g: raisin(), m: waxy('#5b1f2b', 0.4), o: I }] },
  ];

  // Where each nut comes to rest: a heaped mound in the bowl, plus a few spilled on the table.
  const rand = seeded(11);
  const homes: Vector3[] = [];
  const settle = (count: number, minGap: number, sample: () => Vector3) => {
    for (let tries = 0, placed = 0; placed < count && tries < count * 90; tries++) {
      const p = sample();
      if (homes.every((h) => h.distanceTo(p) > minGap)) {
        homes.push(p);
        placed++;
      }
    }
  };
  settle(158, 0.245, () => {
    const r = Math.sqrt(rand()) * 1.4;
    const a = rand() * Math.PI * 2;
    const top = 0.82 - 0.3 * r * r;
    // Lower nuts must sit closer to the middle, or they would push through the wall.
    const y = Math.max(top - rand() * 0.3, r > 0.9 ? 0.04 + (r - 0.9) * 0.36 : -1);
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
  const spilled = homes.length;
  settle(13, 0.5, () => {
    const a = -0.5 + rand() * 4.1;
    const r = 1.75 + rand() * 1.15;
    return new Vector3(Math.cos(a) * r, -0.79, Math.sin(a) * r * 0.8);
  });

  const meshes: InstancedMesh[] = [];
  const pools = kinds.map((k) =>
    k.parts.map((part) => {
      const mesh = new InstancedMesh(part.g, part.m, homes.length);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      stage.add(mesh);
      meshes.push(mesh);
      return { mesh, offset: part.o };
    }),
  );

  const tint = new Color();
  const nuts: Nut[] = homes.map((home, i) => {
    let pick = rand();
    let kind = 0;
    while (kind < kinds.length - 1 && pick > kinds[kind].share) pick -= kinds[kind++].share;
    const shade = 0.86 + rand() * 0.26;
    const parts = pools[kind].map(({ mesh, offset }) => {
      const index = mesh.count++;
      mesh.setColorAt(index, tint.setScalar(shade));
      return { mesh, index, offset };
    });
    const flat = i >= spilled;
    return {
      parts,
      home,
      spin: new Quaternion().setFromEuler(
        flat ? new Euler(Math.PI / 2, 0, rand() * 6.3) : new Euler(rand() * 6.3, rand() * 6.3, rand() * 6.3),
      ),
      delay: flat ? 0.9 + rand() * 0.5 : 0.1 + (home.y + 0.4) * 0.75 + rand() * 0.35,
      drop: 2.6 + rand() * 1.6,
      hop: 0,
    };
  });

  const m = new Matrix4();
  const out = new Matrix4();
  const pos = new Vector3();
  const rot = new Quaternion();
  const twist = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const axis = new Vector3(0.6, 0.5, 0.62).normalize();
  let hopAt = -10;

  /** Falls, then two small bounces. 0 = in the air, 1 = at rest. */
  const landing = (t: number) => {
    const n = 7.5625;
    const d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  };

  const pose = (t: number) => {
    for (const nut of nuts) {
      const k = landing(Math.min(1, Math.max(0, (t - nut.delay) / 0.85)));
      const h = Math.min(1, Math.max(0, (t - hopAt) / 0.75));
      const hop = nut.hop * 4 * h * (1 - h);
      pos.copy(nut.home);
      pos.y += (1 - k) * nut.drop + hop;
      twist.setFromAxisAngle(axis, (1 - k) * 2.4 + hop * 2.6);
      rot.copy(twist).multiply(nut.spin);
      m.compose(pos, rot, one);
      for (const part of nut.parts) part.mesh.setMatrixAt(part.index, out.multiplyMatrices(m, part.offset));
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  };

  let tx = 0;
  let ty = 0;
  const onPointer = (e: PointerEvent) => {
    tx = (e.clientX / window.innerWidth - 0.5) * 0.7;
    ty = (e.clientY / window.innerHeight - 0.5) * 0.16;
  };

  const render = () => renderer.render(scene, camera);
  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole bowl in frame whatever the shape of the card.
    const far = Math.max(1, 1.16 / camera.aspect);
    camera.position.set(0, 3.7 * far, 6.7 * far);
    camera.lookAt(0, -0.02, 0);
    camera.updateProjectionMatrix();
    if (frozen) render();
  };

  let frozen = opts.still;
  let visible = true;
  let frame = 0;
  let last = 0;
  let slow = 0;
  let settled = false;
  const clock = new Clock();

  const loop = (now: number) => {
    if (frozen) return;
    frame = requestAnimationFrame(loop);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    if (now - last < 15) return;
    const dt = now - last;
    last = now;
    const t = clock.getElapsedTime();
    const moving = t < 3.2 || t - hopAt < 0.9;
    if (moving) {
      pose(t);
      settled = false;
    } else if (!settled) {
      pose(t);
      settled = true;
    }
    // On a device that cannot keep up, finish the scene and hold a still frame.
    if (t > 1 && dt > 90 && ++slow > 12) {
      pose(99);
      frozen = true;
    }
    stage.rotation.y += (tx + Math.sin(t * 0.22) * 0.12 - stage.rotation.y) * 0.05;
    stage.rotation.x += (ty - stage.rotation.x) * 0.05;
    render();
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(canvas);
  window.addEventListener('pointermove', onPointer, { passive: true });

  if (frozen) pose(99);
  resize();
  if (!frozen) frame = requestAnimationFrame(loop);

  return {
    /** Gives the bowl a shake: the nuts hop and settle. */
    toss() {
      const t = clock.getElapsedTime();
      if (frozen || t < 3 || t - hopAt < 0.8) return;
      hopAt = t;
      for (const [i, nut] of nuts.entries()) nut.hop = i < spilled && nut.home.y > 0.15 ? 0.15 + Math.random() * 0.5 : 0;
    },
    dispose() {
      frozen = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointer);
      stage.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((x) => x.dispose());
        }
      });
      meshes.forEach((mesh) => mesh.dispose());
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      // Hand the graphics memory back at once: phones have little of it.
      renderer.forceContextLoss();
    },
  };
}
