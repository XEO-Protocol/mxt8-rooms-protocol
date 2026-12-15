// A bounded, data-only profile. Hosts own the scene and choose the renderer.
export const version = 'mxt8-avatar/0.1.0-draft.1';
export const maxBytes = 8192;
export const fallback = Object.freeze({version,kind:'light',tint:'#94fbea'});
export const joints = Object.freeze({
  body:[0,0.91,0], head:[0,1.39,0], leftHand:[0.37,0.92,0],
  rightHand:[-0.37,0.92,0], leftFoot:[0.15,0.25,0], rightFoot:[-0.15,0.25,0]
});
for(const v of Object.values(joints)) Object.freeze(v);
export const shapes = ['box','sphere','cylinder','cone','ring','gem'];
const bounded=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
const vec=(v,lo,hi)=>Array.isArray(v)&&v.length===3&&[0,1,2].every(i=>bounded(v[i],lo,hi));
const colour=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function validate(v) {
  const figure=v?.kind==='figure';
  if(!exact(v,figure?['version','kind','tint','parts']:['version','kind','tint']) ||
    v.version!==version || (!figure&&v.kind!=='light') || !colour(v.tint))
    throw Error('Expected this version, light or figure, a #RRGGBB tint and only supported fields.');
  if(figure) {
    if(!Array.isArray(v.parts)||v.parts.length<1||v.parts.length>32)throw Error('Use 1 to 32 parts.');
    for(const [i,p] of v.parts.entries()){
      if(!exact(p,['joint','shape','at','size','colour'])||typeof p.joint!=='string'||
        !Object.hasOwn(joints,p.joint)||!shapes.includes(p.shape)||!vec(p.at,-.75,.75)||
        !vec(p.size,.005,1.5)||!colour(p.colour)) throw Error('Invalid part '+(i+1));
      const origin=joints[p.joint];
      for(let a=0;a<3;a++){
        const mid=origin[a]+p.at[a], half=p.size[a]/2;
        if(mid-half<(a===1?0:-.8)-1e-8||mid+half>(a===1?2.2:.8)+1e-8)
          throw Error('Part '+(i+1)+' exceeds the neutral bounds.');
      }
    }
  }
  return v;
}
export function parse(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>maxBytes)throw Error('Expected a UTF-8 JSON document of at most 8192 bytes.');
  return validate(JSON.parse(text));
}
