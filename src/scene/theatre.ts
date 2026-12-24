import * as THREE from 'three';
import { createCraft } from '../craft/materials';
import { createSun } from '../props/sun';
import { Constellation } from '../play/constellation';
import { Hands } from '../play/hands';
import type { Clock } from '../time/clock';
import { sceneFor, type Sun } from '../time/sun';
import { createBackdrop } from './backdrop';
import { createLand } from './land';
import { Lens } from './lens';
import { StageManager } from './manager';
import { makers, type PropName, type Stage } from './programme';
import { lookFor, type Look } from './sky';
import { Strings } from './strings';

const STAGE_HEIGHT = 9; // scene units from top to bottom of the window, at the puppets' depth
const FIELD = 24; // degrees: a long lens, as for photographing something small
const DISTANCE = STAGE_HEIGHT / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD / 2));
const BACK = -2.6;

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

/** Where the sun prop stands. It climbs and sinks with the real sun, and swings off to the side by day. */
function placeSun({ height, morning }: Sun, { width, wide }: Stage) {
  const { lerp, smoothstep } = THREE.MathUtils, w = Math.min(width, 19);
  const out = smoothstep(height, 4, 9);
  const reach = (wide ? 0.325 : 0.27) * w + out * (width * 0.56 + 1.8 - 0.3 * w);
  const low = wide ? -4.3 : -4.1, high = wide ? -1.5 : -1.3;
  return {
    x: lerp(reach, -reach, morning), y: lerp(low, high, THREE.MathUtils.clamp((height + 5) / 9, 0, 1)),
    tilt: out * 0.5 * (morning * 2 - 1), size: wide ? 1 : 0.62, visible: height > -8 && height < 9.2,
  };
}

export async function openTheatre(canvas: HTMLCanvasElement, clock: Clock) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const modest = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = createReflections(renderer);
  const camera = new THREE.PerspectiveCamera(FIELD, 1, 6, 40);
  camera.position.z = DISTANCE;

  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.setScalar(modest ? 1024 : 4096);
  key.shadow.radius = modest ? 5 : 8;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  const fill = new THREE.HemisphereLight();
  scene.add(key, fill);

  const craft = createCraft(modest ? 0.6 : 1);
  const backdrop = createBackdrop(BACK), land = createLand(craft), sun = createSun(craft), strings = new Strings();
  scene.add(backdrop.group, land.group, sun.group, strings.group);

  // Puppets are made one at a time. Only those in the opening picture are waited for.
  const making = new Map<PropName, Promise<void>>();
  let busy = 0;
  const make = (name: PropName) => {
    let made = making.get(name);
    if (!made) {
      busy++;
      made = makers[name](craft, modest ? 128 : 224).then(async (puppet) => {
        puppet.body.visible = true;
        await renderer.compileAsync(puppet.body, camera, scene);
        manager.add(name, puppet);
        scene.add(puppet.body);
        puppet.ties.forEach((tie) => strings.add(tie, puppet.body));
      });
      made = made.finally(() => { busy--; });
      making.set(name, made);
      made.catch(() => {}); // one missing prop is no reason to stop the show
    }
    return made;
  };
  const manager = new StageManager((name) => void make(name), clock.speed > 60 ? 2.5 : 1);

  const lens = new Lens(DISTANCE, true);
  let quality = 2; // 2: everything, 1: fewer pixels, 0: no shallow focus either
  let stage: Stage = { width: 16, wide: true, word: { half: 3, top: 1, bottom: -0.3 } };

  const constellation = new Constellation(craft.thread('#ffe3a3'));
  scene.add(constellation.group);
  const hands = new Hands(canvas, camera, manager, land.soft, constellation, () => stage);

  const resize = () => {
    const width = canvas.clientWidth || innerWidth, height = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(quality === 2 ? THREE.MathUtils.clamp(devicePixelRatio, 1.5, 2) : Math.min(devicePixelRatio, quality ? 1.5 : 1));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    lens.resize(canvas.width, canvas.height);
    lens.blur = quality > 0;
    const across = STAGE_HEIGHT * camera.aspect, deeper = (DISTANCE - BACK) / DISTANCE;

    const range = document.createRange();
    range.selectNodeContents(document.querySelector('h1')!);
    const word = range.getBoundingClientRect(), unit = STAGE_HEIGHT / height;
    stage = { width: across, wide: camera.aspect > 1.15, word: { half: (word.width / 2) * unit, top: STAGE_HEIGHT / 2 - (word.top + word.height * 0.08) * unit, bottom: STAGE_HEIGHT / 2 - word.bottom * unit } };
    backdrop.resize(across * deeper * 1.01, STAGE_HEIGHT * deeper * 1.01, stage.word.bottom * deeper);
    manager.resize(stage);
    land.resize(across, stage.wide);
    const s = key.shadow.camera;
    s.left = -Math.min(across, 28) * 0.62; s.right = -s.left; s.top = 8; s.bottom = -8; s.near = 1; s.far = 34;
    s.updateProjectionMatrix();
  };

  const light = (look: Look) => {
    key.color.setRGB(...look.key.colour, THREE.SRGBColorSpace);
    key.intensity = look.key.strength;
    key.position.set(...look.key.from).setLength(14);
    fill.color.setRGB(...look.fill.sky, THREE.SRGBColorSpace);
    fill.groundColor.setRGB(...look.fill.ground, THREE.SRGBColorSpace);
    fill.intensity = look.fill.strength;
    scene.environmentIntensity = look.hall;
  };

  const top = (z: number) => ((DISTANCE - z) / DISTANCE) * (STAGE_HEIGHT / 2);
  const pose = (t: number, dt = 0, atOnce = false) => {
    const now = clock.sun(), look = lookFor(now), at = placeSun(now, stage);
    light(look);
    sun.group.visible = at.visible;
    // It never shows before the hills are up to hide its arm.
    sun.group.position.set(at.x, at.y - (1 - look.land.rise) * 4, -2.25);
    sun.group.rotation.z = at.tilt;
    sun.group.scale.set(at.size, at.size, Math.min(1, at.size * 1.2));
    sun.dye(now.morning);
    sun.turn(t);
    backdrop.paint(look, sun.group.position);
    land.update(look, t);
    hands.update();
    land.soft.forEach(({ dents }) => dents.update(dt));
    const stars = manager.loose();
    for (const star of stars) star.glow = constellation.glow(star, star.glow, dt);
    manager.update(dt, sceneFor(now), atOnce);
    manager.pose(t);
    scene.updateMatrixWorld();
    constellation.update(dt, stars.length > 0, camera, stage);
    strings.update((z) => top(z) + 0.6, (z) => (top(z) * 2) / canvas.height);
  };
  const draw = (t: number, dt = 0, atOnce = false) => {
    pose(t, dt, atOnce);
    lens.render(renderer, scene, camera);
  };

  resize();
  const opening = sceneFor(clock.sun());
  await Promise.all(StageManager.opening(opening, stage).map(make));
  let t = 8;
  draw(t, 0, true);
  if (import.meta.env.DEV) Object.assign(window, { theatre: { hands, constellation, land, draw, pose, make, makers, manager, camera, sun: sun.group, stop: () => renderer.setAnimationLoop(null), renderer } });

  let before = 0, frames = 0, spent = 0, stalls = 0, slow = 0, was = 0, settled = false;
  const tick = (now: number) => {
    const step = (now - before) / 1000;
    before = now;
    // One long pause is a tab that was hidden. Several in a row are a device that can't keep up.
    if (step > 0.25) {
      if (++stalls > 4 && quality > 0) { stalls = 0; quality--; resize(); }
      if (stalls < 2) return;
    } else stalls = 0;
    const dt = Math.min(step, 0.25);
    t += dt;
    draw(t, dt);
    // Judge the speed two seconds at a time, but never while a puppet is being made, which always costs a few frames.
    if (busy) { frames = spent = 0; return; }
    frames++; spent += step;
    if (spent < 2) return;
    const speed = frames / spent;
    frames = spent = 0;
    if (was) {
      // If giving up pixels made no difference, pixels were not the trouble: some browsers cap the frame rate to save power.
      if (speed > 20 && speed < was * 1.15) { quality++; settled = true; resize(); }
      was = 0;
    } else if (!settled && quality > 0 && speed < (modest ? 33 : 50)) {
      if (++slow > 1) { slow = 0; was = speed; quality--; resize(); }
    } else slow = 0;
  };

  // Without motion, the picture is a still for the time of day, renewed once a minute.
  let stills = 0;
  const start = () => {
    clearInterval(stills);
    renderer.setAnimationLoop(still.matches ? null : tick);
    hands.allow(!still.matches);
    if (!still.matches) return;
    const renew = async () => {
      await Promise.allSettled(StageManager.opening(sceneFor(clock.sun()), stage).map(make));
      draw(8, 0, true);
    };
    void renew();
    stills = window.setInterval(renew, 60000);
  };
  still.addEventListener('change', start);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return start();
    clearInterval(stills);
    renderer.setAnimationLoop(null);
  });
  addEventListener('resize', () => { resize(); draw(t, 0, still.matches); });
  canvas.addEventListener('webglcontextlost', () => { renderer.setAnimationLoop(null); canvas.remove(); });
  start();

  // Make the rest while nothing else is happening, so that no entrance is held up.
  const rest = async () => {
    for (const name of Object.keys(makers) as PropName[]) {
      await new Promise((r) => setTimeout(r, 500));
      await make(name).catch(() => {});
    }
  };
  if (!still.matches) setTimeout(rest, 2500);
}
