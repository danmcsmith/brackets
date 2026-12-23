import * as THREE from 'three';

const VERTEX = 'varying vec2 uv0; void main() { uv0 = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';

/** The camera's lens: shallow focus, then highlight roll-off and a faint vignette. */
export class Lens {
  private readonly sharp = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) });
  private readonly measured = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly screen: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly measure: THREE.ShaderMaterial;
  private readonly finish: THREE.ShaderMaterial;

  constructor(focus: number, public blur: boolean) {
    // Writes each pixel's colour with its distance. The outline of a near thing counts as near all the way across,
    // or the blur behind it would pick up its colour and draw a ghost around it.
    this.measure = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: {
        picture: { value: this.sharp.texture }, depth: { value: this.sharp.depthTexture },
        px: { value: new THREE.Vector2() }, near: { value: 1 }, far: { value: 1 },
      },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        varying vec2 uv0;
        uniform sampler2D picture, depth;
        uniform vec2 px;
        uniform float near, far;
        void main() {
          float d = 1.;
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) d = min(d, texture2D(depth, uv0 + vec2(x, y) * px).r);
          gl_FragColor = vec4(texture2D(picture, uv0).rgb, near * far / (far - d * (far - near)));
        }`,
    });
    this.finish = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      defines: { TAPS: 30 },
      uniforms: { picture: { value: null }, shape: { value: 1 }, focus: { value: focus }, blur: { value: 1 } },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        varying vec2 uv0;
        uniform sampler2D picture;
        uniform float shape, focus, blur;
        // Radius of the blur as a share of the picture's height. The whole plane is sharp.
        float circle(float d) { return clamp((abs(d - focus) - 1.7) * .0085, 0., .011); }
        void main() {
          vec4 here = texture2D(picture, uv0);
          vec3 sum = here.rgb;
          float own = circle(here.a);
          if (blur > 0. && own > .0004) {
            float total = 1.;
            for (int i = 1; i <= TAPS; i++) {
              float k = float(i), r = sqrt(k / float(TAPS)) * .011, a = k * 2.399963;
              vec4 there = texture2D(picture, uv0 + vec2(cos(a) * shape, sin(a)) * r);
              float w = smoothstep(r - .0012, r + .0012, min(circle(there.a), own * 1.5));
              sum += there.rgb * w;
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
    });
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.screen = new THREE.Mesh(triangle, this.measure);
    this.screen.frustumCulled = false;
    this.scene.add(this.screen);
  }

  resize(width: number, height: number) {
    this.sharp.setSize(width, height);
    this.measured.setSize(width, height);
    this.measure.uniforms.px!.value.set(1 / width, 1 / height);
    this.finish.uniforms.shape!.value = height / width;
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.measure.uniforms.near!.value = camera.near;
    this.measure.uniforms.far!.value = camera.far;
    renderer.setRenderTarget(this.sharp);
    renderer.render(scene, camera);
    if (this.blur) {
      this.screen.material = this.measure;
      renderer.setRenderTarget(this.measured);
      renderer.render(this.scene, this.camera);
    }
    this.finish.uniforms.picture!.value = (this.blur ? this.measured : this.sharp).texture;
    this.finish.uniforms.blur!.value = this.blur ? 1 : 0;
    this.screen.material = this.finish;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
}
