import { Matrix4, Vector4 } from 'three';

// Bounds in bottom-left UV coordinates, as sampled by a portal shader.
// The previous oblique clipping row and W must survive the off-axis crop.
export function createPreviewCrop() {
  const corners = Array.from({ length: 4 }, () => new Vector4());
  const edge = new Vector4(), project = new Matrix4(), remap = new Matrix4();
  return function fit(camera, frame, width, height, pad = 4) {
    if (!(width > 0 && height > 0)) return null;
    project.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const c = Math.cos(frame.yaw), s = Math.sin(frame.yaw);
    let left = 1, bottom = 1, right = 0, top = 0;
    function include(v) {
      const x = .5 + .5 * v.x / v.w, y = .5 + .5 * v.y / v.w;
      left = Math.min(left, x); right = Math.max(right, x);
      bottom = Math.min(bottom, y); top = Math.max(top, y);
    }
    for (let i = 0; i < 4; i++) {
      const dx = (i & 1 ? .5 : -.5) * frame.width;
      corners[i].set(frame.x + dx * c, frame.y + (i & 2 ? .5 : -.5) * frame.height,
        frame.z - dx * s, 1).applyMatrix4(project);
    }
    const near = Math.max(camera.near, .00001);
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      if (a.w < near) continue;
      include(a);
      for (const j of [i ^ 1, i ^ 2]) {
        const b = corners[j];
        if (b.w < near) include(edge.lerpVectors(a, b, (a.w - near) / (a.w - b.w)));
      }
    }
    left = Math.max(0, left); bottom = Math.max(0, bottom);
    right = Math.min(1, right); top = Math.min(1, top);
    if (!(right > left && top > bottom)) return null;
    // Tile rounding keeps allocations stable as the eye moves past an edge.
    const lo = (x, n) => Math.max(0, Math.floor((x * n - pad) / 32) * 32);
    const hi = (x, n) => Math.min(n, Math.ceil((x * n + pad) / 32) * 32);
    const x = lo(left, width), y = lo(bottom, height);
    const w = hi(right, width) - x, h = hi(top, height) - y;
    const u = x / width, v = y / height, du = w / width, dv = h / height;
    return { x: u, y: v, w: du, h: dv, width: w, height: h, fullWidth: width, fullHeight: height,
      apply(remote) {
        remap.set(1 / du, 0, 0, (1 - 2 * u - du) / du,
          0, 1 / dv, 0, (1 - 2 * v - dv) / dv,
          0, 0, 1, 0, 0, 0, 0, 1);
        remote.projectionMatrix.premultiply(remap);
        remote.projectionMatrixInverse.copy(remote.projectionMatrix).invert();
      },
      bind(uniform) { uniform.value.set(u, v, du, dv); },
    };
  };
}
