import * as THREE from 'three';
import { worldPoint, localPoint } from '../portal-math.mjs';
import { energyState } from './portal-energy-state.mjs';
import { createPortalBloom } from './portal-bloom.mjs';

function frameMatrix(frame) {
  return new THREE.Matrix4().makeRotationY(frame.yaw).setPosition(frame.x, frame.y, frame.z);
}

export function mountDoor({ scene, frame, hinge, style, views, swing = 1.72 }) {
  const basis = frameMatrix(frame);
  const floor = worldPoint({ x: 0, y: -frame.height / 2, z: 0 }, frame);
  const travel = basis.clone().setPosition(floor.x, floor.y, floor.z);
  const effect = style({ scene, frame, ...views });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(frame.width, frame.height), effect.material);
  sheet.matrix.copy(basis);
  sheet.matrixAutoUpdate = false;
  sheet.visible = false;
  scene.add(sheet);
  const closedAngle = hinge.rotation.y;
  return {
    scene, frame, travel, sheet, effect,
    update(progress, seconds, motion = true) {
      const state = { ...energyState(progress), progress };
      hinge.rotation.y = closedAngle + state.door * swing;
      sheet.visible = progress > 0;
      effect.update(state, seconds, motion);
      return state;
    },
    dispose() {
      hinge.rotation.y = closedAngle;
      effect.dispose?.();
      sheet.removeFromParent();
      sheet.geometry.dispose();
      effect.material.dispose();
    },
  };
}

// Paired-camera transform and oblique clipping follow the Three.js portal and Reflector examples.
// The floor-aligned half turn matches throughPose() in the walking controller.
const halfTurn = new THREE.Matrix4().makeRotationY(Math.PI);
function aimPortalCamera(camera, source, destination, remote) {
  const transform = destination.travel.clone().multiply(halfTurn)
    .multiply(source.travel.clone().invert()).multiply(camera.matrixWorld);
  transform.decompose(remote.position, remote.quaternion, remote.scale);
  remote.near = camera.near;
  remote.far = camera.far;
  remote.updateMatrixWorld();
  remote.projectionMatrix.copy(camera.projectionMatrix);

  const normal = new THREE.Vector3(0, 0, 1).transformDirection(destination.travel);
  const centre = new THREE.Vector3().setFromMatrixPosition(destination.sheet.matrix);
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, centre).applyMatrix4(remote.matrixWorldInverse);
  const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const p = remote.projectionMatrix.elements;
  const opposite = new THREE.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
  clip.multiplyScalar(2 / clip.dot(opposite));
  p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
  remote.projectionMatrixInverse.copy(remote.projectionMatrix).invert();
}

export function createPortalRenderer(renderer) {
  const view = new THREE.WebGLRenderTarget(1, 1, { samples: Math.min(4, renderer.capabilities.maxSamples) });
  const surroundings = new THREE.WebGLRenderTarget(1, 1);
  view.texture.colorSpace = surroundings.texture.colorSpace = THREE.SRGBColorSpace;
  const bloom = createPortalBloom(renderer);
  const remoteCamera = new THREE.PerspectiveCamera();
  const size = new THREE.Vector2();
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  // The external opening shows only a locally drawn colour. Never fetch an external world to paint it.
  const externalBackdrop = new THREE.Scene();
  externalBackdrop.background = new THREE.Color(0x182c42);

  function capture(source, destination, camera) {
    renderer.getDrawingBufferSize(size);
    const scale = Math.min(1, 1152 / Math.max(size.x, size.y));
    const w = Math.max(1, Math.round(size.x * scale)), h = Math.max(1, Math.round(size.y * scale));
    if (view.width !== w || view.height !== h) {
      view.setSize(w, h);
      surroundings.setSize(w, h);
    }
    const previous = renderer.getRenderTarget(), xr = renderer.xr.enabled;
    const hidden = [source, destination].filter(Boolean).flatMap(door => [door.sheet, door.effect.visuals])
      .filter(Boolean).map(object => [object, object.visible]);
    try {
      for (const [object] of hidden) object.visible = false;
      renderer.xr.enabled = false;
      renderer.setRenderTarget(view);
      renderer.clear();
      if (destination) {
        aimPortalCamera(camera, source, destination, remoteCamera);
        renderer.render(destination.scene, remoteCamera);
      } else {
        renderer.render(externalBackdrop, camera);
      }
      if (source.effect.captureSurroundings) {
        renderer.setRenderTarget(surroundings);
        renderer.clear();
        renderer.render(source.scene, camera);
      }
    } finally {
      for (const [object, visible] of hidden) object.visible = visible;
      renderer.setRenderTarget(previous);
      renderer.xr.enabled = xr;
    }
  }

  return {
    views: { view: view.texture, surroundings: surroundings.texture },
    render(source, camera, state, destination = null) {
      camera.updateWorldMatrix(true, false);
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const uniforms = source.effect.material.uniforms;
      if (uniforms?.localToClip) uniforms.localToClip.value.multiplyMatrices(projection, source.sheet.matrix);
      const position = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const z = localPoint(position, source.frame).z;
      const proximity = THREE.MathUtils.smoothstep(z, 0.035, 0.27);
      if (uniforms?.proximity) uniforms.proximity.value = proximity;
      source.effect.setProximity?.(proximity);
      source.sheet.updateWorldMatrix(true, false);
      if (source.sheet.visible && z > 0 && frustum.setFromProjectionMatrix(projection).intersectsObject(source.sheet)) {
        capture(source, destination, camera);
      }
      const strength = source.effect.bloom?.(state) ?? 0;
      bloom.render(source.scene, camera, source.sheet.visible && strength > 0, strength);
    },
    dispose() { view.dispose(); surroundings.dispose(); bloom.dispose(); },
  };
}
