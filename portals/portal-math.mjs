// Metres, Y up. Frame centre is the middle of the opening, +Z faces into the room.
export function localPoint(point, frame) {
  const dx = point.x - frame.x, dz = point.z - frame.z;
  const c = Math.cos(frame.yaw), s = Math.sin(frame.yaw);
  return { x: c * dx - s * dz, y: point.y - frame.y, z: s * dx + c * dz };
}

export function worldPoint(point, frame) {
  const c = Math.cos(frame.yaw), s = Math.sin(frame.yaw);
  return {
    x: frame.x + c * point.x + s * point.z,
    y: frame.y + point.y,
    z: frame.z - s * point.x + c * point.z,
  };
}

export function throughPose(pose, source, destination) {
  const local = localPoint(pose, source);
  const next = worldPoint({ x: -local.x, y: local.y, z: -local.z }, destination);
  const floor = frame => frame.y - frame.height / 2;
  return { ...pose, ...next, y: pose.y + floor(destination) - floor(source),
    yaw: pose.yaw + destination.yaw + Math.PI - source.yaw };
}

// Test the segment, so a long step cannot skip the plane. Only the common opening is passable.
export function crossing(previous, next, frame, destination = frame, radius = 0.22) {
  const a = localPoint(previous, frame), b = localPoint(next, frame);
  if (a.z <= 0 || b.z > 0) return null;
  const t = a.z / (a.z - b.z);
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  const floorHeight = y + frame.height / 2;
  if (Math.abs(x) > Math.min(frame.width, destination.width) / 2 - radius ||
      floorHeight < 0.025 || floorHeight > Math.min(frame.height, destination.height) - 0.025) return null;
  return { t, x, y };
}
