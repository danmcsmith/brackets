import * as THREE from 'three';

/** The camera's lens: shallow focus, then highlight roll-off and a faint vignette. */
export class Lens {
  private readonly target: THREE.WebGLRenderTarget;
  private readonly screen: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();

  constructor(focus: number, blur: boolean) {
    this.target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
    this.target.depthTexture = new THREE.DepthTexture(1, 1);
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.screen = new THREE.Mesh(triangle, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      defines: { TAPS: 30 },
      uniforms: {
        picture: { value: this.target.texture }, depth: { value: this.target.depthTexture },
        size: { value: new THREE.Vector2() }, near: { value: 1 }, far: { value: 1 },
        focus: { value: focus }, blur: { value: blur ? 1 : 0 },
      },
      vertexShader: 'varying vec2 uv0; void main() { uv0 = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 uv0;
        uniform sampler2D picture, depth;
        uniform vec2 size;
        uniform float near, far, focus, blur;
        float away(vec2 uv) { return near * far / (far - texture2D(depth, uv).r * (far - near)); }
        // Radius of the blur as a share of the picture's height. The whole plane is sharp.
        float circle(float d) { return clamp((abs(d - focus) - 1.7) * .0085, 0., .011); }
        void main() {
          vec3 sum = texture2D(picture, uv0).rgb;
          if (blur > 0.) {
            float here = away(uv0), own = circle(here), total = 1., most = .011;
            // Pixels on the outline of a sharp thing stay sharp, or its edge would turn jagged.
            vec2 px = 1. / size;
            own = min(own, circle(min(min(away(uv0 + vec2(px.x, 0.)), away(uv0 - vec2(px.x, 0.))), min(away(uv0 + vec2(0., px.y)), away(uv0 - vec2(0., px.y))))));
            for (int i = 1; i <= TAPS; i++) {
              float k = float(i), r = sqrt(k / float(TAPS)) * most, a = k * 2.399963;
              vec2 uv = uv0 + vec2(cos(a) * size.y / size.x, sin(a)) * r;
              float d = away(uv), c = circle(d);
              // Nothing behind a sharp thing may bleed over it.
              if (d > here) c = min(c, own * 1.5);
              float w = smoothstep(r - .0012, r + .0012, c) * step(.0004, max(own, d < here ? c : 0.));
              sum += texture2D(picture, uv).rgb * w;
              total += w;
            }
            sum /= total;
          }
          float peak = max(sum.r, max(sum.g, sum.b));
          if (peak > .8) sum *= (1. - .04 / (peak - .6)) / peak;
          vec2 c = uv0 - .5;
          sum *= 1. - .1 * smoothstep(.3, .95, dot(c, c) * 2.);
          gl_FragColor = vec4(sum, 1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 128.;
        }`,
    }));
    this.screen.frustumCulled = false;
    this.scene.add(this.screen);
  }

  set blur(on: boolean) {
    this.screen.material.uniforms.blur!.value = on ? 1 : 0;
  }

  resize(width: number, height: number) {
    this.target.setSize(width, height);
    this.screen.material.uniforms.size!.value.set(width, height);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const u = this.screen.material.uniforms;
    u.near!.value = camera.near;
    u.far!.value = camera.far;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
}
