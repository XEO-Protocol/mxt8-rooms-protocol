/*
 * Rounded-box mask, tangential refraction, weighted RGB dispersion and rim
 * shimmer adapted from Yousuf-developer/liquid-glass-carousel,
 * lib/carousel/engine.js (blob e6baa554b2eb07fcbbe0bf1c2eda70156321c6e9).
 * MXT8 changes: world-space doorway, animated growth, local/remote scene
 * sampling, liquid bevel, perspective projection and threshold fade.
 * No carousel imagery, fonts, React or GSAP code is included.
 *
 * MIT License
 * Copyright (c) 2026 Yousuf Soomro
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import * as T from 'three';

export function createLiquidPortal(view, surroundings, width, height) {
  return new T.ShaderMaterial({
    name: 'MXT8 liquid doorway', toneMapped: false, side: T.FrontSide,
    uniforms: {
      view: { value: view }, surroundings: { value: surroundings },
      halfSize: { value: new T.Vector2(width / 2, height / 2) },
      viewRect: { value: new T.Vector4(0, 0, 1, 1) }, localToClip: { value: new T.Matrix4() },
      time: { value: 0 }, reveal: { value: 0 }, ignition: { value: 0 },
      settled: { value: 0 }, proximity: { value: 1 },
    },
    vertexShader: /* glsl */`
      varying vec2 local;
      varying vec4 screen;
      void main() {
        local = position.xy;
        screen = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = screen;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D view, surroundings;
      uniform vec2 halfSize;
      uniform mat4 localToClip; uniform vec4 viewRect;
      uniform float time, reveal, ignition, settled, proximity;
      varying vec2 local;
      varying vec4 screen;

      float sdRoundBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
      }
      vec2 project(vec2 p) {
        vec4 clip = localToClip * vec4(p, 0.0, 1.0);
        return clip.xy / clip.w * .5 + .5;
      }
      vec2 safeUV(vec2 p) { return clamp((p-viewRect.xy)/viewRect.zw, vec2(.001), vec2(.999)); }
      float ridge(float d, float centre, float width) {
        return exp(-pow((d - centre) / width, 2.0));
      }
      void main() {
        vec2 uv = screen.xy / screen.w * .5 + .5;
        // A tiny circular seed becomes a tall, softly rounded doorway.
        float doorwayShape=smoothstep(.45,1.,reveal);
        vec2 size=mix(vec2(.022+.36*reveal),halfSize-vec2(.018),doorwayShape);
        float corner=mix(size.x*.97,.17,doorwayShape);
        float angle = atan(local.y + .000001, local.x + .000001);
        float wave = sin(angle * 7.0 + time * 1.05) * .55
                   + sin(angle * 13.0 - time * .72) * .25;
        float ripple = wave * mix(.003, .009, reveal);
        float d = sdRoundBox(local, size, corner) + ripple;
        float aa = max(fwidth(d), .001);
        float inside = 1.0 - smoothstep(-aa, aa, d);
        float thickness = mix(.014, .068, reveal);
        float rim = ridge(d, -.019, thickness);
        // Finite-distance gradient follows the rounded rectangle's sides,
        // unlike a radial direction which would pinch at the long edges.
        vec2 n = normalize(vec2(
          sdRoundBox(local + vec2(.001, 0.), size, corner) - sdRoundBox(local - vec2(.001, 0.), size, corner),
          sdRoundBox(local + vec2(0., .001), size, corner) - sdRoundBox(local - vec2(0., .001), size, corner)
        ) + vec2(.000001));
        vec2 tangent = vec2(-n.y, n.x);
        vec2 bent = local + (n * (.07 + wave * .025) + tangent * wave * .052) * rim * proximity;
        vec2 baseUV = project(bent);
        vec2 dispersion = (project(local + n * .024) - uv) * rim * proximity;
        vec3 refracted = vec3(0.0), weights = vec3(0.0);
        // Five samples rather than the upstream carousel's sixteen. The
        // untouched centre remains a precise view through the paired camera.
        for (int i = 0; i < 5; i++) {
          float t = float(i) / 4.0;
          vec3 sampleColor = texture2D(view, safeUV(baseUV + dispersion * (t - .5))).rgb;
          vec3 w = vec3(exp(-pow(t / .38, 2.0)), exp(-pow((t - .5) / .38, 2.0)), exp(-pow((t - 1.) / .38, 2.0)));
          refracted += sampleColor * w;
          weights += w;
        }
        refracted /= max(weights, vec3(.001));
        vec3 reflection = texture2D(surroundings, clamp(project(local - n * .24 + tangent * wave * .12), vec2(.001), vec2(.999))).rgb;
        float flow = .65 + .35 * sin(angle * 6.0 - time * 1.4 + wave * 2.0);
        vec3 pearl = mix(vec3(.05, .55, .95), vec3(.78, .94, 1.), .5 + .5 * sin(angle * 3.0 + time * .37));
        vec3 glass = mix(refracted, reflection, .48) * (.44 + .55 * flow);
        // Alternating dark refraction and bright shoulder gives the rim a
        // rounded liquid-glass profile without covering the central view.
        glass += pearl * (.24 + .3 * flow);
        glass += vec3(.95, 1., 1.) * ridge(d, -.010, .011) * (1.4 + 2.6 * flow);
        glass += pearl * ridge(d, -.057, .012) * 1.5;
        glass *= 1.0 - .45 * ridge(d, -.034, .012);
        vec3 clearView = texture2D(view, safeUV(uv)).rgb;
        vec3 interior = mix(clearView, glass, rim * proximity);
        // White light fills the doorway first. The liquid opening displaces
        // that light as it grows, leaving a pearly border when it settles.
        // The wooden door naturally occludes this emissive plane as it swings.
        vec2 polar=local/halfSize;
        float radius=length(polar),theta=atan(polar.y+.000001,polar.x+.000001);
        // Several independently twisting filament scales make the opening
        // read as a rotating volume, while leaving the paired-camera centre.
        float spiral=theta*3.-radius*13.+time*2.1+sin(theta*5.-radius*7.+time)*.36;
        float broad=pow(.5+.5*sin(spiral),8.);
        float fine=pow(.5+.5*sin(spiral*3.7+radius*9.-time*1.3),28.);
        float electric=pow(.5+.5*sin(theta*19.+radius*25.+sin(theta*37.-time*2.)*.8-time*1.7),65.);
        vec3 storm=vec3(.003,.025,.07)+reflection*.12;
        storm+=vec3(.035,.30,.55)*broad*2.+vec3(.42,.85,1.)*fine*3.2;
        storm+=vec3(.15,.65,1.)*electric*1.8;
        vec3 membrane=mix(vec3(4.5,4.7,5.),storm,ignition);
        membrane += pearl * ridge(d, .014, .045) * .24 * ignition;
        vec3 color = mix(membrane, interior, inside * ignition);
        color += pearl * ridge(d, 0., .006) * 3.5 * ignition * proximity;
        color+=vec3(.06,.55,1.)*(fine*.30+electric*.28)*rim*ignition*proximity;
        float seed = exp(-dot(local, local) / .002);
        color += pearl * seed * ignition * (1.0 - smoothstep(0., .1, reveal)) * 1.1;
        // No screen-sized flash or lingering vignette on crossing the plane.
        color = mix(clearView, color, mix(1.0, proximity, settled));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
