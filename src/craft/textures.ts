import * as THREE from 'three';

// Every texture is drawn here at start-up, so there is nothing to download and nothing to license.
// Red and green hold the surface direction, blue the height.

const SIZE = 512;

/** A small repeatable random source, so the set looks the same on every visit. */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Draw = (g: CanvasRenderingContext2D, r: () => number) => void;

function relief(seed: number, base: number, depth: number, draw: Draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = `rgb(${base} ${base} ${base})`;
  g.fillRect(0, 0, SIZE, SIZE);
  g.lineCap = 'round';
  draw(g, random(seed));
  const from = g.getImageData(0, 0, SIZE, SIZE).data;
  const to = new Uint8Array(SIZE * SIZE * 4);
  const at = (x: number, y: number) => from[(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)) * 4]!;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = ((at(x - 1, y) - at(x + 1, y)) / 255) * depth;
      const dy = ((at(x, y - 1) - at(x, y + 1)) / 255) * depth;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * SIZE + x) * 4;
      to[i] = (dx / len) * 127.5 + 127.5;
      to[i + 1] = (dy / len) * 127.5 + 127.5;
      to[i + 2] = at(x, y);
      to[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(to, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Draws a stroke, and again across each edge it leaves by, so that the texture tiles. */
function tiled(g: CanvasRenderingContext2D, x: number, y: number, reach: number, path: (x: number, y: number) => void) {
  for (const ox of [-SIZE, 0, SIZE]) {
    for (const oy of [-SIZE, 0, SIZE]) {
      if (x + ox > -reach && x + ox < SIZE + reach && y + oy > -reach && y + oy < SIZE + reach) {
        g.beginPath();
        path(x + ox, y + oy);
        g.stroke();
      }
    }
  }
}

const fibres = (count: number, length: number, width: number, curl: number): Draw => (g, r) => {
  for (let i = 0; i < count; i++) {
    const shade = 40 + (i / count) * 130 + r() * 70;
    g.strokeStyle = `rgb(${shade} ${shade} ${shade} / .75)`;
    g.lineWidth = width * (0.6 + r());
    const a = r() * Math.PI * 2, l = length * (0.5 + r()), bend = (r() - 0.5) * curl;
    tiled(g, r() * SIZE, r() * SIZE, l * 1.5, (x, y) => {
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.cos(a + bend) * l * 0.5, y + Math.sin(a + bend) * l * 0.5,
        x + Math.cos(a) * l, y + Math.sin(a) * l,
      );
    });
  }
};

export const felt = () => relief(1, 60, 1.5, fibres(7000, 34, 1.3, 2.4));
export const wool = () => relief(2, 40, 2.2, fibres(2600, 58, 3, 4.5));

/** Brushed paint over long grain, which runs along u. */
export const wood = () => relief(3, 128, 1.1, (g, r) => {
  for (let i = 0; i < 900; i++) {
    const shade = 90 + r() * 90;
    g.strokeStyle = `rgb(${shade} ${shade} ${shade} / .45)`;
    g.lineWidth = 0.6 + r() * 2.4;
    const l = 90 + r() * 240, wave = (r() - 0.5) * 7;
    tiled(g, r() * SIZE, r() * SIZE, l, (x, y) => {
      g.moveTo(x, y);
      g.bezierCurveTo(x + l * 0.3, y + wave, x + l * 0.6, y - wave, x + l, y);
    });
  }
});

export const cork = () => relief(4, 170, 2.4, (g, r) => {
  for (let i = 0; i < 1500; i++) {
    const shade = r() < 0.3 ? 20 + r() * 50 : 120 + r() * 120;
    g.strokeStyle = `rgb(${shade} ${shade} ${shade} / .8)`;
    g.lineWidth = 3 + r() * r() * 17;
    const a = r() * 6.3, l = r() * 9;
    tiled(g, r() * SIZE, r() * SIZE, 30, (x, y) => {
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    });
  }
});
