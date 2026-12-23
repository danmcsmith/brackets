import * as THREE from 'three';
import { createCraft } from '../craft/materials';
import { createCloud } from '../props/cloud';
import { createPlane } from '../props/plane';
import type { Puppet } from '../props/puppet';
import { createBackdrop } from './backdrop';
import { Lens } from './lens';
import type { Sky } from './sky';
import { Strings } from './strings';

const STAGE_HEIGHT = 9; // scene units from top to bottom of the window, at the puppets' depth
const FIELD = 24; // degrees: a long lens, as for photographing something small
const DISTANCE = STAGE_HEIGHT / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD / 2));
const BACK = -2.6;

interface Place { x: number; y: number; z: number; size: number }

/** Where things hang. On a narrow window everything stays above the word, so no string ever crosses it. */
function layout(width: number): { plane: Place; cloud: Place } {
  const wide = THREE.MathUtils.smoothstep(width / STAGE_HEIGHT, 0.75, 1.25);
  const mix = (narrow: number, broad: number) => THREE.MathUtils.lerp(narrow, broad, wide);
  const reach = Math.min(width, 18);
  return {
    plane: { x: mix(-0.085, -0.25) * reach, y: mix(2.25, 2.42), z: 0, size: mix(Math.min(1, width / 4.5), 1.34) },
    cloud: { x: mix(0.34, 0.355) * reach, y: mix(3.75, 1.75), z: mix(-1.5, -1.1), size: mix(0.42, 1) },
  };
}

/** A warm softbox, a cool window and a dark hall, for brass and varnish to reflect. */
function createReflections(renderer: THREE.WebGLRenderer) {
  const hall = new THREE.Scene();
  hall.background = new THREE.Color('#6f7f92');
  const lamp = (colour: string, strength: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    hall.add(m);
  };
  lamp('#ffe2b8', 9, 5, 4, -5, 6, 5);
  lamp('#bfe0ff', 3, 3, 7, 8, 1, 2);
  lamp('#3a2a22', 1, 14, 8, 0, -6, 2);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(hall, 0.03);
  pmrem.dispose();
  return texture;
}

export async function openTheatre(canvas: HTMLCanvasElement, sky: Sky) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const modest = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = createReflections(renderer);
  const camera = new THREE.PerspectiveCamera(FIELD, 1, 6, 40);
  camera.position.z = DISTANCE;

  const key = new THREE.DirectionalLight(sky.key.colour, sky.key.strength);
  // From the right, so the plane's shadow falls away from the word.
  key.position.set(4.6, 7, 11);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(modest ? 1024 : 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  scene.add(key, new THREE.HemisphereLight(sky.fill.sky, sky.fill.ground, sky.fill.strength));

  const backdrop = createBackdrop(sky, BACK);
  scene.add(backdrop.group);

  const craft = createCraft(modest ? 0.6 : 1);
  const plane = await createPlane(craft);
  const cloud = createCloud(craft, modest ? 96 : 160);
  const strings = new Strings();
  scene.add(strings.group);
  const hang = (puppet: Puppet, leans: number[]) => {
    puppet.body.rotation.order = 'YXZ';
    scene.add(puppet.body);
    puppet.ties.forEach((tie, i) => strings.add(tie, leans[i]!));
  };
  hang(plane, [0.1, -0.06, 0.16]);
  hang(cloud, [-0.14, 0.12]);

  const lens = new Lens(DISTANCE, true);
  let quality = modest ? 1 : 2; // 2: everything, 1: fewer pixels, 0: no shallow focus either
  let places = layout(16);

  const resize = () => {
    const width = canvas.clientWidth || innerWidth, height = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.5, 2][quality]!));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    lens.resize(canvas.width, canvas.height);
    lens.blur = quality > 0;
    const across = STAGE_HEIGHT * camera.aspect, deeper = (DISTANCE - BACK) / DISTANCE;
    backdrop.resize(across * deeper * 1.01, STAGE_HEIGHT * deeper * 1.01);
    places = layout(across);
    const s = key.shadow.camera;
    s.left = -Math.min(across, 20) * 0.62; s.right = -s.left; s.top = 8; s.bottom = -7; s.near = 1; s.far = 30;
    s.updateProjectionMatrix();
  };

  const top = (z: number) => ((DISTANCE - z) / DISTANCE) * (STAGE_HEIGHT / 2);
  const pose = (t: number) => {
    // Slow waves whose lengths share no common beat, so the sway never visibly repeats.
    const drift = (a: number, b: number, c = 0) => Math.sin(t * a + c) * 0.65 + Math.sin(t * b + c * 2.7) * 0.35;
    const p = places.plane, c = places.cloud;
    const swing = drift(0.41, 0.263);
    plane.body.position.set(p.x + swing * 0.2 * p.size, p.y + drift(0.53, 0.347, 1.3) * 0.09, p.z);
    plane.body.rotation.set(0.2 + drift(0.61, 0.43, 2) * 0.045, -0.5 + drift(0.23, 0.171, 0.6) * 0.13, 0.1 + drift(0.47, 0.31, 0.9) * 0.05);
    plane.body.scale.setScalar(p.size);
    plane.play?.(t);
    cloud.body.position.set(c.x + drift(0.19, 0.127, 4) * 0.16 * c.size, c.y + drift(0.29, 0.21, 2.2) * 0.07, c.z);
    cloud.body.rotation.set(0, -0.12 + drift(0.17, 0.113, 3) * 0.09, drift(0.33, 0.223, 5) * 0.022);
    cloud.body.scale.setScalar(c.size);
    scene.updateMatrixWorld();
    strings.update((z) => top(z) + 0.6, (z) => (top(z) * 2) / canvas.height);
  };
  const draw = (t: number) => {
    pose(t);
    lens.render(renderer, scene, camera);
  };

  resize();
  draw(8);
  if (import.meta.env.DEV) Object.assign(window, { theatre: { draw, stop: () => renderer.setAnimationLoop(null), renderer } });

  let t = 8, before = 0, frames = 0, spent = 0, stalls = 0;
  const tick = (now: number) => {
    const step = (now - before) / 1000;
    before = now;
    // One long pause is a tab that was hidden. Several in a row are a device that can't keep up.
    if (step > 0.25) {
      if (++stalls > 4 && quality > 0) { stalls = 0; quality--; resize(); }
      if (stalls < 2) return;
    } else stalls = 0;
    t += Math.min(step, 0.25);
    draw(t);
    // Judge the speed two seconds at a time, and give something up if it falls behind.
    frames++; spent += step;
    if (spent > 2) {
      if (frames / spent < (modest ? 33 : 50) && quality > 0) { quality--; resize(); }
      frames = spent = 0;
    }
  };
  const start = () => {
    renderer.setAnimationLoop(still.matches ? null : tick);
    if (still.matches) draw(8);
  };
  still.addEventListener('change', start);
  document.addEventListener('visibilitychange', () => (document.hidden ? renderer.setAnimationLoop(null) : start()));
  addEventListener('resize', () => { resize(); draw(t); });
  canvas.addEventListener('webglcontextlost', () => { renderer.setAnimationLoop(null); canvas.remove(); });
  start();
}
