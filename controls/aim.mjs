// Y up, looking along -Z at zero yaw. Supply the actual *clear* opening.
// A visible button in the HUD is not a ray hit. Check readiness and the
// current opening token again on the action edge, after any menu handling.
export function aimAtDoor(eye, door, range, clear = () => true) {
  if (!eye || !door || ![eye.x, eye.y, eye.z, eye.yaw, eye.pitch, door.x,
    door.y, door.z, door.yaw, door.width, door.height, range].every(Number.isFinite) ||
    door.width <= 0 || door.height <= 0 || range <= 0 || Math.abs(eye.pitch) >= Math.PI/2) return null;
  const c = Math.cos(door.yaw), s = Math.sin(door.yaw);
  const dx = eye.x - door.x, dz = eye.z - door.z;
  const depth = dx*s + dz*c, facing = Math.cos(eye.yaw - door.yaw);
  if (depth <= 0 || facing < .72) return null;
  const horizontal = depth / facing;
  const distance = horizontal / Math.cos(eye.pitch);
  const side = dx*c - dz*s - Math.sin(eye.yaw - door.yaw)*horizontal;
  const y = eye.y + Math.tan(eye.pitch)*horizontal;
  if (distance > range || Math.abs(side) > door.width/2 || Math.abs(y-door.y) > door.height/2) return null;
  const point = { x: door.x+c*side, y, z: door.z-s*side };
  return clear(eye, point) ? { distance, point } : null;
}
