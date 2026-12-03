const clamp=x=>Math.max(0,Math.min(1,x));
export function greenPortalState(energy,connected=true) {
  const charge=connected?clamp(energy.white+energy.amount):0;
  return {charge,growth:.055+.88*energy.reveal,amount:charge*(.22+.78*energy.ignition),
    light:charge*(4.5+3.8*energy.ignition-1.8*energy.settled),
    reveal:energy.reveal,settled:energy.settled};
}
// Opening still completes while motion is paused. Organic circulation does not.
export function advanceGreenPhase(phase,dt,motion) {
  return phase+(motion?Math.max(0,Math.min(.1,dt))*.72:0);
}
