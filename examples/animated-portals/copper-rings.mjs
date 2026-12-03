import * as THREE from 'three';

// Copy this file into your world. The textures come from the operator's own renderer.
export function copperRings({ view }) {
  const material = new THREE.ShaderMaterial({
    uniforms: { view: { value: view }, reveal: { value: 0 }, time: { value: 0 } },
    vertexShader: `
      varying vec2 doorUV;
      varying vec4 screen;
      void main() {
        doorUV = uv * 2.0 - 1.0;
        screen = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = screen;
      }`,
    fragmentShader: `
      uniform sampler2D view;
      uniform float reveal, time;
      varying vec2 doorUV;
      varying vec4 screen;
      void main() {
        vec2 screenUV = screen.xy / screen.w * 0.5 + 0.5;
        float radius = length(doorUV);
        float edge = radius - 0.90 * reveal;
        float ring = 0.5 + 0.5 * cos(32.0 * edge - time * 2.0);
        vec3 copper = mix(vec3(0.26, 0.06, 0.02), vec3(1.0, 0.58, 0.21), ring);
        vec3 destination = texture2D(view, screenUV).rgb;
        gl_FragColor = vec4(mix(destination, copper, smoothstep(-0.05, 0.04, edge)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return {
    material,
    update(state, seconds, motion) {
      material.uniforms.reveal.value = state.reveal;
      if (motion && state.progress > 0) material.uniforms.time.value += seconds;
    },
  };
}
