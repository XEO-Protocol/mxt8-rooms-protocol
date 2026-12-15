// The host supplies local factories returning {root, update, dispose}.
// Snapshot IDs and any companion visuals come from its admitted roster.
export function createBodies({ avatar, light, follower, attach, clear }) {
  const entries = new Map();
  function remove(id) {
    const item = entries.get(id);
    item.friend?.dispose();
    item.body.dispose();
    entries.delete(id);
  }
  function render(snapshot, seconds, motion = true) {
    const ids = new Set(snapshot.map(p => p.id));
    if (ids.size !== snapshot.length) throw new Error('Duplicate occupant');
    for (const id of entries.keys()) if (!ids.has(id)) remove(id);
    const party = snapshot.filter(p => p.slot >= 0).sort((a,b) => a.slot-b.slot);
    const tail = party.at(-1);
    let trailing = 0;
    for (const p of snapshot) {
      const style = p.light ?? p.style;
      const key = JSON.stringify([p.look, style]);
      if (entries.has(p.id) && entries.get(p.id).key !== key) remove(p.id);
      if (!entries.has(p.id)) {
        const body = p.look.kind === 'light' ? light(p.look.tint, style) : avatar(p.look);
        attach(body.root);
        entries.set(p.id, { key, body });
      }
      const entry = entries.get(p.id);
      const { body } = entry;
      const alongside = p.slot >= 0 && party.some(other => other.hand && other.id !== p.id);
      body.root.position.set(p.x, p.look.kind === 'light' && alongside ? -.56 : 0, p.z);
      body.update(seconds, { motion: motion && !alongside && !p.hand, hand: p.hand });
      // Each approved visual is attached to its owner's entry. No extra
      // session or invitation. The straight test lane faces +Z. Curved
      // paths should sample the same trail used for human followers.
      const visual = follower && p.companion;
      const friendKey = visual ? JSON.stringify(visual) : null;
      if (friendKey !== entry.friendKey) {
        entry.friend?.dispose();
        entry.friend = visual ? follower(visual) : null;
        if (entry.friend) attach(entry.friend.root);
        entry.friendKey = friendKey;
      }
      if (entry.friend) {
        const behind = p.slot >= 0 && party.length > 1;
        const origin = behind ? tail : p;
        const z = behind ? origin.z - .62*trailing++ : origin.z;
        entry.friend.update(seconds,{motion, owner:{x:origin.x,z,yaw:Math.PI}, behind, clear});
      }
    }
  }
  return { render, dispose() { for (const id of entries.keys()) remove(id); } };
}
