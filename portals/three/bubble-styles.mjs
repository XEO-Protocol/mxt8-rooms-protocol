import { ShaderMaterial, Vector2, Vector4 } from 'three';

// Optional local presentations. Both use the host's single, cropped view.
// An operator may select either one independently at each end.
export function deepSpace(context) { return createBubble(context, false); }
export function doorGlow(context) { return createBubble(context, true); }

function createBubble({ view, frame, aperture = frame }, fitted) {
  const { width, height, corner = 0, eye = 1.4 } = aperture;
  const radius = Math.min(width, height) / 2;
  const uniforms = {
    view: { value: view },
    viewRect: { value: new Vector4(0, 0, 1, 1) },
    halfSize: { value: new Vector2(width / 2, height / 2) },
    centre: { value: Math.max(radius, Math.min(eye, height - radius)) },
    floorOffset: { value: frame.height / 2 },
    corner: { value: corner },
    phase: { value: 0 }, reveal: { value: 0 }, ignition: { value: 0 },
    proximity: { value: 1 },
  };
  const material = new ShaderMaterial({
    name: fitted ? 'White glow' : 'Deep space', toneMapped: false, uniforms,
    defines: fitted ? { FIT_DOOR: 1 } : {},
    vertexShader: /* glsl */ `
      varying vec2 surface;
      varying vec3 observer;
      varying vec4 projected;
      uniform float floorOffset;
      void main() {
        // The sheet is upright and unscaled. Take the dot product with each
        // local axis so translated and rotated rooms give the same parallax.
        observer = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
        observer.y += floorOffset;
        surface = position.xy + vec2(0., floorOffset);
        projected = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = projected;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 surface;
      varying vec3 observer;
      varying vec4 projected;
      uniform vec2 halfSize;
      uniform vec4 viewRect;
      uniform sampler2D view;
      uniform float corner, centre, phase, reveal, ignition, proximity;

      #ifndef FIT_DOOR
      // Deterministic placement. Nothing moves in the sky at a fixed viewpoint.
      vec3 starLayer(float depth, float pitch, float gain, vec2 footprint) {
        float lift = depth / max(.025, observer.z);
        vec2 samplePoint = (surface + (surface - observer.xy) * lift) / pitch;
        vec2 cells = max(vec2(.0001), footprint * (1. + lift) / pitch);
        vec2 id = floor(samplePoint) + vec2(depth, -depth);
        vec3 h = fract(id.xyx * vec3(.1637, .1731, .1379));
        h += dot(h, h.zxy + 17.17);
        vec3 seed = fract((h.xyz + h.zxy) * h.yxz);
        vec2 offset = (fract(samplePoint) - .15 - .70 * seed.xy) / cells;
        float power = seed.z * seed.z;
        power *= power;
        float focus = smoothstep(.95, 1., power);
        float d = dot(offset, offset);
        float core = exp2(-d / (.38 + .25 * power + .21 * focus));
        float halo = .032 * focus * exp2(-d * .10);
        float strength = (.01 + .15 * power + .62 * focus) * gain;
        float visible = 1. - smoothstep(.14, .3, max(cells.x, cells.y));
        return mix(vec3(.58,.8,1.), vec3(1.,.98,.95), seed.x) * (core + halo) * strength * visible;
      }

      #endif
      void main() {
        // Floor-aligned rectangle with the agreed radius on the top corners.
        vec2 local = surface - vec2(0., halfSize.y);
        float bend = local.y > 0. ? corner : 0.;
        vec2 box = abs(local) - halfSize + bend;
        float limit = length(max(box, 0.)) + min(max(box.x, box.y), 0.) - bend;
        #ifdef FIT_DOOR
        // Inset a soft moving edge from the agreed door outline. Stay in
        // physical metres and preserve the narrower end's aspect ratio.
        vec2 n = local / halfSize;
        float angle = atan(n.y + .00001, n.x + .00001);
        float waves = .036 * sin(4. * angle + 1.76 * phase)
                    + .027 * cos(5. * angle - 1.32 * phase + .7)
                    + .013 * sin(9. * angle - 1.05 * phase);
        vec2 edge = .855 * halfSize * reveal;
        float rounding = min(edge.x, edge.y) * .30;
        vec2 q = abs(local) - edge + rounding;
        float softBox = length(max(q, 0.)) + min(0., max(q.x, q.y)) - rounding;
        float inset = min(halfSize.x, halfSize.y);
        float bubble = max(softBox, limit + .115 * inset) - waves * inset * reveal;
        #else
        vec2 p = surface - vec2(0., centre);
        float angle = atan(p.y + .00001, p.x + .00001);
        float fold = .90 + .048 * sin(3. * angle + 1.8 * phase)
                         + .033 * cos(4. * angle - 1.52 * phase)
                         + .017 * sin(7. * angle + .93 * phase);
        float radius = min(halfSize.x, halfSize.y);
        float bubble = length(p) - radius * fold * reveal;
        #endif
        // Near the sill the whole agreed passage clears. Neither the live
        // picture nor the moving outline can widen the negotiated opening.
        float clear = limit + (1. - reveal) * min(halfSize.x, halfSize.y);
        float threshold = mix(clear, bubble, smoothstep(.14, 1.03, observer.z));
        float cut = max(limit, threshold);
        float aa = max(.001, fwidth(cut));
        vec2 dx = dFdx(surface), dy = dFdy(surface);
        vec2 footprint = sqrt(dx * dx + dy * dy);
        vec3 colour;
        if (cut < 0. && reveal > .001) {
          vec2 uv = projected.xy / projected.w * .5 + .5;
          vec2 crop = (uv - viewRect.xy) / viewRect.zw;
          colour = texture2D(view, clamp(crop, .0001, .9999)).rgb;
        } else {
          #ifdef FIT_DOOR
          float light = .5 + .5 * cos(14. * cut - 2. * phase + 4. * angle);
          colour = mix(vec3(.79,1.17,1.55),vec3(1.54,1.21,.89),light);
          #else
          colour = starLayer(88., 1.37, .77, footprint)
                 + starLayer(16., .53, 1., footprint)
                 + starLayer(3.2, .42, 1.29, footprint);
          #endif
        }
        vec3 pearl = vec3(.84,.9,1.) + .16 * cos(vec3(1.,3.,5.) + angle * 3. - phase);
        float line = exp(-abs(cut) / (.005 + .8 * aa));
        float glow = exp(-abs(cut) * 25.);
        colour += pearl * (4.2 * line + .65 * glow) * ignition * proximity;
        gl_FragColor = vec4(colour, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const spill = { intensity: 0 };
  return {
    material, apertureAware: true, spill,
    bloom: () => spill.intensity,
    update(state, seconds, motion) {
      if (motion && state.door > 0) uniforms.phase.value += Math.min(.1, seconds);
      uniforms.reveal.value = state.reveal;
      uniforms.ignition.value = state.ignition;
      spill.intensity = (fitted ? .43 : .31) * state.ignition;
    },
  };
}
