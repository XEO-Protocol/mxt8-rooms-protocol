import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompanion } from '../examples/visits/companion.mjs';
import { createCompanionPresence } from '../examples/visits/companion-presence.mjs';
import { fallback } from '../examples/visits/avatar.mjs';
import { fixtureLook } from '../examples/visits/hosts.mjs';

test('a companion is a visual on one human and sharing is a separate per-visit choice',()=>{
  const owner={}, observer={}, hall={}, gallery={};
  let now=0, allowed=true;
  const presence=createCompanionPresence({now:()=>now,mayShow:(who,room)=>allowed && who===owner && room===hall});
  const friend=createCompanion({look:fallback,style:'orbit',name:'Private'}, {mayAppear:()=>true});
  assert.ok(friend.follow(hall));
  const body={...friend.body(hall),role:'admin',history:['private'],commands:['open']};
  const state={room:hall,revision:1,viewer:observer,viewerRoom:hall};
  const grant={...state,body,consent:true};
  assert.equal(presence.show(owner,{...grant,consent:false}),false);
  assert.equal(presence.forViewer(owner,state),null);
  assert.ok(presence.show(owner,grant));
  assert.equal(presence.forViewer(owner,{...state,preview:true}),null);
  assert.equal(presence.forViewer(owner,{...state,viewer:owner}),null);
  assert.equal(presence.forViewer(owner,{...state,viewerRoom:gallery}),null);
  assert.deepEqual(presence.forViewer(owner,state),{look:fallback,style:'orbit'});
  assert.equal(presence.forViewer(owner,{...state,revision:2}),null);
  assert.equal(presence.forViewer(owner,state),null);
  assert.ok(presence.show(owner,grant));
  allowed=false;
  assert.equal(presence.forViewer(owner,state),null);
  allowed=true;
  assert.equal(presence.forViewer(owner,state),null);
  assert.ok(presence.show(owner,grant));
  now=900000;
  assert.equal(presence.forViewer(owner,state),null);
  assert.equal(presence.show(owner,{...grant,room:gallery}),false);
  assert.equal(presence.show(owner,{...grant,body:{look:{...fallback,url:'private'}}}),false);
  assert.equal(createCompanionPresence().show(owner,grant),false);
});

test('a companion can trail a handhold without replacing its human or granting a third person access',()=>{
  const room={}, owner={}, viewer={};
  const presence=createCompanionPresence({mayShow:()=>true});
  const friend=createCompanion({look:fixtureLook,style:'orbit',name:'Ivy'},{mayAppear:()=>true});
  assert.ok(friend.follow(room));
  const state={room,revision:2,viewerRoom:room,viewer};
  for(const people of [1,2,4,1]){
    const body=friend.body(room,{people});
    assert.ok(presence.show(owner,{...state,body,consent:true}));
    const other=presence.forViewer(owner,state);
    assert.deepEqual(other,people===1 ? {look:fixtureLook} : {look:{...fallback,tint:fixtureLook.tint},style:'orbit'});
  }
  presence.clear(owner);
  assert.equal(presence.forViewer(owner,state),null);
});
