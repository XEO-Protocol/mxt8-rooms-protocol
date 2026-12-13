import * as THREE from 'three';

// All architecture is built from primitives. Use the real frame and hinge from your own scene.
export function createStudio(isGarage, wide = false) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(isGarage ? 0x495657 : 0xc0a591);
  const width = wide ? 2.42 : 1.32, height = wide ? 2.92 : 2.28;
  const frame = { x: 0, y: height / 2, z: 0, yaw: 0, width, height };
  const materials = new Map(), geometries = [];
  function box(parent, width, height, depth, x, y, z, colour) {
    if (!materials.has(colour)) materials.set(colour, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.8 }));
    const geometry = new THREE.BoxGeometry(width, height, depth);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, materials.get(colour));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const wall = isGarage ? 0x586363 : 0xcda988;
  const trim = isGarage ? 0x384744 : 0x744f39;
  const accent = isGarage ? 0xe2b35c : 0xb95e36;
  box(scene, 8, 0.12, 9, 0, -0.06, 3.3, isGarage ? 0x5e6260 : 0xaa8769);
  for (const sign of [-1, 1])
    box(scene, 4 - width/2, 3.5, 0.2, sign * (2 + width/4), 1.75, -0.13, wall);
  box(scene, width, 3.5 - height, 0.2, 0, (height + 3.5)/2, -0.13, wall);
  box(scene, 0.1, 3.5, 7.2, -3.95, 1.75, 3.5, wall);
  box(scene, 0.1, 3.5, 7.2, 3.95, 1.75, 3.5, wall);
  box(scene, 8, 3.5, 0.15, 0, 1.75, 7, wall);
  box(scene, 8, 0.12, 7.2, 0, 3.55, 3.5, isGarage ? 0x69716d : 0xe7cfb7);
  for (const side of [-1, 1]) box(scene, 0.11, height+.10, 0.16, side * (width/2+.055), height/2+.05, 0.03, trim);
  box(scene, width+.22, 0.10, 0.16, 0, height+.05, 0.03, trim);
  const hinge = new THREE.Group();
  hinge.position.set(width/2, 0, 0.075);
  scene.add(hinge);
  box(hinge, width-.02, height-.02, 0.055, -width/2, height/2, 0, trim);
  for (const y of [height/4+.02, 3*height/4]) box(hinge, width-.28, height/2-.23, 0.025, -width/2, y, 0.04, isGarage ? 0x4a5956 : 0x956b4b);
  box(hinge, 0.15, 0.045, 0.085, .20-width, 1.04, 0.08, 0xd9bb80);

  // Architectural details make the direction and parallax through the opening legible.
  for (const z of [0.8, 2.4, 4, 5.6, 6.9]) {
    box(scene, 0.09, 3.4, 0.15, -3.86, 1.7, z, trim);
    box(scene, 0.09, 3.4, 0.15, 3.86, 1.7, z, trim);
  }
  for (const z of [0.36, 3.0, 6.0]) box(scene, 7.8, 0.012, 0.035, 0, 0.007, z, accent);
  if (isGarage) {
    for (const x of [-1.45, 1.45]) {
      box(scene, 2.6, 0.11, 0.6, x, 0.89, 6.25, accent);
      for (const offset of [-1, 1]) box(scene, 0.13, 0.85, 0.52, x + offset, 0.43, 6.25, trim);
    }
    for (const x of [-2.3, -0.8, 0.8, 2.3]) box(scene, 1.2, 0.73, 0.1, x, 1.84, 6.85, 0x304b45);
  } else {
    for (const [x, y, colour] of [[-1.35, 1.7, 0xdbad72], [0, 1.9, 0xb65b3f], [1.35, 1.7, 0x719080]]) {
      box(scene, 1.05, 1.32, 0.06, x, y, 6.87, trim);
      box(scene, 0.94, 1.2, 0.07, x, y, 6.81, colour);
    }
  }
  scene.add(new THREE.HemisphereLight(0xfff1d9, 0x807777, 1.7));
  const sun = new THREE.DirectionalLight(0xffe5c8, 2.1);
  sun.position.set(-2, 4, 3);
  scene.add(sun);
  return { scene, frame, hinge, dispose() {
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
  } };
}
