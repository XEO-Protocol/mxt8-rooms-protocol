import test from 'node:test';
import assert from 'node:assert/strict';
import { aimAtDoor } from '../controls/aim.mjs';
test('the centre ray must reach the clear opening on the visitor side', () => {
  for (const yaw of [0, Math.PI/2, Math.PI, -Math.PI/2]) {
    const door = { x:2, y:1.05, z:3, width:.9, height:2.1, yaw };
    const eye = { x:2 + 2*Math.sin(yaw), y:1.7, z:3 + 2*Math.cos(yaw), yaw, pitch:-.3 };
    assert.ok(aimAtDoor(eye, door, 3));
    for (const change of [{yaw:yaw+Math.PI}, {pitch:.5}, {yaw:yaw+.35}, {x:NaN}])
      assert.equal(aimAtDoor({...eye,...change},door,3), null);
    assert.equal(aimAtDoor(eye,door,1.8), null);
    assert.equal(aimAtDoor(eye,door,3,()=>false), null);
    assert.equal(aimAtDoor(eye,{...door,yaw:yaw+Math.PI},3), null);
  }
});
