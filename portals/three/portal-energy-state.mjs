import {portalSequence} from '../portal-sequence.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};

// All animation channels share one phase. Changing opening speed must never
// jump the light pattern independently of the vortex.
export function energyState(progress, connected=true) {
  const sequence=portalSequence(progress),on=connected?smooth(progress/.12):0;
  return {...sequence,
    white:on*(1-sequence.ignition),
    amount:on*sequence.ignition,
    power:on*sequence.ignition*(1.3-.5*sequence.settled),
    speed:1.1+1.8*sequence.ignition*(1-sequence.settled),
  };
}

export function advanceEnergyPhase(phase,dt,state,animate) {
  return phase+(animate&&state.door>0?Math.max(0,Math.min(dt,.1))*state.speed:0);
}
