import * as THREE from 'three';

// Use this adapter when the two rooms own separate scene graphs.
export function cameraFrame(frame) {
  const matrix = new THREE.Matrix4().makeRotationY(frame.yaw).setPosition(frame.x, frame.y, frame.z);
  const travel = matrix.clone().setPosition(frame.x, frame.y - frame.height / 2, frame.z);
  return { travel, sheet: { matrix } };
}

// Paired-camera transform and oblique clipping follow the Three.js portal and Reflector examples.
// The floor-aligned half turn matches throughPose() in the walking controller.
const halfTurn = new THREE.Matrix4().makeRotationY(Math.PI);
export function aimPortalCamera(camera, source, destination, remote) {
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
