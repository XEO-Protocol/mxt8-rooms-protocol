import { createPreviewCrop } from './preview-crop.mjs';
import * as THREE from 'three';
import { aimPortalCamera, cameraFrame } from './paired-camera.mjs';
import { localPoint } from '../portal-math.mjs';
import { energyState } from './portal-energy-state.mjs';
import { createPortalBloom } from './portal-bloom.mjs';

export function mountDoor({ scene, frame, hinge, style, views, swing = 1.72, pair, beforePreview }) {
  // A negotiated pair owns the native sheet and its smaller live crop.
  // Passing only frame retains the original, full-rectangle contract.
  if (pair) frame = pair.localFrame;
  const { sheet: { matrix: basis }, travel } = cameraFrame(frame);
  const effect = style({ scene, frame, ...views, aperture: pair?.aperture });
  if (pair && !effect.apertureAware) {
    effect.dispose?.();
    effect.material.dispose();
    throw new TypeError('Use an effect that masks the agreed opening');
  }
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(frame.width, frame.height), effect.material);
  sheet.matrix.copy(basis);
  sheet.matrixAutoUpdate = false;
  sheet.visible = false;
  scene.add(sheet);
  // A free-standing threshold can have a frame without a swinging leaf.
  const closedAngle = hinge?.rotation.y;
  return {
    scene, frame, travel, sheet, effect, opening: pair?.source ?? frame, beforePreview,
    update(progress, seconds, motion = true) {
      const state = { ...energyState(progress), progress };
      if (hinge) hinge.rotation.y = closedAngle + state.door * swing;
      sheet.visible = progress > 0;
      effect.update(state, seconds, motion);
      return state;
    },
    dispose() {
      if (hinge) hinge.rotation.y = closedAngle;
      effect.dispose?.();
      sheet.removeFromParent();
      sheet.geometry.dispose();
      effect.material.dispose();
    },
  };
}

export function createPortalRenderer(renderer) {
  const view = new THREE.WebGLRenderTarget(1, 1, { samples: Math.min(4, renderer.capabilities.maxSamples) });
  const surroundings = new THREE.WebGLRenderTarget(1, 1);
  view.texture.colorSpace = surroundings.texture.colorSpace = THREE.SRGBColorSpace;
  const bloom = createPortalBloom(renderer);
  const crop = createPreviewCrop();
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
    const rect = source.effect.material.uniforms?.viewRect;
    const bounds = destination && rect ? crop(camera, source.opening, w, h) : null;
    if (destination && rect && !bounds) return;
    if (bounds) bounds.bind(rect);
    else if (rect) rect.value.set(0, 0, 1, 1);
    view.setSize(bounds?.width ?? w, bounds?.height ?? h);
    if (source.effect.captureSurroundings) surroundings.setSize(w, h);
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
        bounds?.apply(remoteCamera);
        destination.beforePreview?.(remoteCamera, view.width, view.height);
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
