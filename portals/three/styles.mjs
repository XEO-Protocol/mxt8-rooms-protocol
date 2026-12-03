import * as THREE from 'three';
import { createLiquidPortal } from './liquid-portal.mjs';
import { createPortalEnergy, createPortalLightCookie } from './portal-energy.mjs';
import { advanceEnergyPhase } from './portal-energy-state.mjs';
import { createGreenPortal, createGreenEnergy, createGreenLightCookie } from './garage-green-portal.mjs';
import { advanceGreenPhase, greenPortalState } from './garage-portal-style.mjs';
import { worldPoint } from '../portal-math.mjs';

function projectedEffect(scene, frame, material, cookie, energy) {
  const spill = new THREE.PointLight(0xffffff, 0, 3.4, 2);
  const position = worldPoint({ x: 0, y: 0, z: 0.28 }, frame);
  spill.position.set(position.x, position.y, position.z);
  scene.add(spill);
  return {
    material, spill, visuals: energy.visuals,
    setProximity: energy.setProximity,
    apply(state, phase) {
      const uniforms = material.uniforms;
      uniforms.time.value = phase;
      uniforms.ignition.value = state.ignition;
      uniforms.reveal.value = state.reveal;
      uniforms.settled.value = state.settled;
      energy.update(state, phase);
    },
    dispose() {
      energy.dispose();
      cookie.texture.dispose();
      spill.removeFromParent();
      spill.dispose();
    },
  };
}

export function summerLiquid({ scene, frame, view, surroundings }) {
  const material = createLiquidPortal(view, surroundings, frame.width, frame.height);
  const cookie = createPortalLightCookie();
  const effect = projectedEffect(scene, frame, material, cookie, createPortalEnergy(scene, frame, cookie));
  const cyan = new THREE.Color(0x38cfff);
  let phase = 0;
  return {
    ...effect, captureSurroundings: true,
    bloom: state => 1.05 + 0.55 * (1 - state.settled),
    update(state, seconds, motion) {
      phase = advanceEnergyPhase(phase, seconds, state, motion);
      if (state.amount > 0) cookie.draw(phase);
      effect.spill.color.set(0xf4fbff).lerp(cyan, state.ignition * 0.2);
      effect.spill.intensity = state.white * 15 + state.power * 7.5;
      effect.apply(state, phase);
    },
  };
}

export function garageGreen({ scene, frame, view, surroundings }) {
  const material = createGreenPortal(THREE, view, surroundings, frame.width, frame.height);
  const cookie = createGreenLightCookie(THREE);
  const effect = projectedEffect(scene, frame, material, cookie, createGreenEnergy(THREE, scene, frame, cookie));
  effect.spill.color.set(0x99ff21);
  let phase = 0;
  return {
    ...effect, bloom: () => 0.64,
    update(state, seconds, motion) {
      phase = advanceGreenPhase(phase, seconds, motion && state.progress > 0);
      if (state.progress > 0) cookie.draw(phase);
      const green = greenPortalState(state);
      material.uniforms.charge.value = green.charge;
      effect.spill.intensity = green.light;
      effect.apply(state, phase);
    },
  };
}
