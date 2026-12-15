// Integration check for two trusted local checkouts. No dynamic code from a
// place or profile. Run inside Rooms with the Avatar SDK cloned beside it.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as T from 'three';
import { createLane } from './together.mjs';
import { createBodies } from './bodies.mjs';
import { createCompanion } from './companion.mjs';
import { createCompanionPresence } from './companion-presence.mjs';
import { createHosts } from './hosts.mjs';
import { passage } from './passage.mjs';
import { openingWindow, pairOpenings } from '../../portals/walkthrough.mjs';

const folder = resolve(process.argv[2] ?? '../mxt8-avatar-protocol');
const {createAvatarSDK, selection, parse, fallback} = await import(pathToFileURL(resolve(folder,'sdk.mjs')));
const pip = parse(readFileSync(resolve(folder,'examples/pip.json'),'utf8'));
const atrium = createAvatarSDK(T,{face:'miso'});
const summer = createAvatarSDK(T,{face:'nova',finish:'toon'});
const scene = new T.Scene(), room = new T.Scene();
const aView = createBodies({...atrium,attach:mesh=>scene.add(mesh)});
const bView = createBodies({...summer,attach:mesh=>room.add(mesh)});
const lane = createLane();
const orbit=selection({look:{...fallback,tint:'#ffb43d'},style:'orbit'});
const lead=lane.connect({look:pip}), friend=lane.connect({look:pip,style:'orbit'});
const invite = visitor => {
  assert.ok(lead.invite(visitor.id));
  assert.ok(visitor.answer(visitor.view().offer.id,true));
};
const walk = (narrow=false) => {
  for(let i=0;i<24;i++) lane.step(.1,narrow);
  return lead.view().bodies;
};
invite(friend);
const pair=walk();
const companion=createCompanion({look:pip,style:'orbit',name:'Home'},{mayAppear:()=>true});
const audience=createCompanionPresence({mayShow:()=>true});
const viewer={};
assert.ok(companion.follow(scene));
const grant={room:scene,revision:0,consent:true,body:companion.body(scene,{people:2})};
assert.ok(audience.show(lead,grant));
pair[0].companion=audience.forViewer(lead,{...grant,viewer,viewerRoom:scene});
assert.equal(pair[0].companion.look.kind,'light');
assert.equal(pair[0].companion.name,undefined);
aView.render(pair,0);
assert.equal(scene.children.length,3);
assert.equal(scene.children[0].getObjectByName('leftHand').rotation.z,.21);
assert.equal(scene.children[2].getObjectByName('rightHand').rotation.z,-.21);
audience.clear(lead);
const third=lane.connect(orbit);
invite(third);
const line=walk(true);
aView.render(line,1);
assert.deepEqual(line.map(p=>p.light),[null,'orbit','orbit']);
assert.equal(scene.children.length,3);
assert.equal(scene.children.filter(root=>root.getObjectByName('head')).length,1);

// One opening, each human approves each leg. Poses are fixed test sweeps.
const actors=line.map(({id})=>({id,side:'hall',revision:0,linked:true,token:'02',route:'summer'}));
const opening={...openingWindow(0,4000,180000),token:'02'};
const frame={x:0,y:1.05,z:0,yaw:0,width:.9,height:2.1};
let now=5000;
const showSides=()=>{
  const roster=side=>line.filter((_,i)=>actors[i].side===side);
  aView.render(roster('hall'),now/1000,false);
  bView.render(roster('summer'),now/1000,false);
  assert.equal(scene.children.length+room.children.length,3);
};
function leg(route) {
  const gate=passage({opening,route,pair:pairOpenings(frame,frame),read:p=>p,
    admit:()=>true,clear:()=>true,now:()=>now,
    commit(person,arrival){
      person.side=arrival.route;
      person.revision++;
      showSides();
      return true;
    }});
  return actors.map(person=>{
    person.route=route;
    const ticket=gate.consentFor(person);
    assert.ok(ticket.answer(true));
    const from={x:0,y:1.4,z:.06,yaw:0};
    return ()=>ticket.cross(from,{...from,z:-.06});
  });
}
let visit=scene;
for(const [route,to,from] of [['summer',room,scene],['hall',scene,room]]) {
  for(const cross of leg(route)){
    assert.ok(cross());
    assert.equal(cross(),false);
  }
  assert.equal(to.children.length,3);
  assert.equal(from.children.length,0);
  const next={};
  assert.ok(companion.arrived(visit,next));
  assert.equal(companion.body(visit),null);
  assert.ok(companion.body(next));
  visit=next;
}
const split=leg('summer');
assert.ok(split[0]());
now=opening.until;
assert.equal(split[1](),false);
assert.equal(split[2](),false);
assert.equal(scene.children.length,2);
assert.equal(room.children.length,1);
aView.dispose();
bView.dispose();
assert.equal(scene.children.length+room.children.length,0);

const hosts=createHosts();
hosts.policy.supported.push('style');
const guest=hosts.visitor(orbit);
const attempt=guest.prepare(guest.offer(),{look:true,style:true});
assert.equal(guest.enter(attempt.id),'entered');
assert.deepEqual(selection(guest.destination()),orbit);
assert.equal(guest.end(attempt.id),'returned');
console.log('PASS: connected SDK rigs, hand contact, companion consent, Orbit, round trip, expiry and disposal');
