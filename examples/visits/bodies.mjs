// Supply a local factory returning { root, update, dispose }. It must remove
// its root and free owned resources on disposal. No URL or script in a look.
export function createBodies({ avatar, light, attach }) {
  const entries = new Map();
  function remove(id) {
    entries.get(id).body.dispose();
    entries.delete(id);
  }
  function render(snapshot, seconds, motion = true) {
    const ids = new Set(snapshot.map(p => p.id));
    if (ids.size !== snapshot.length) throw new Error('Duplicate occupant');
    for (const id of entries.keys()) if (!ids.has(id)) remove(id);
    for (const p of snapshot) {
      const key = JSON.stringify([p.look, p.light]);
      if (entries.has(p.id) && entries.get(p.id).key !== key) remove(p.id);
      if (!entries.has(p.id)) {
        const body = p.look.kind === 'light' ? light(p.look.tint, p.light) : avatar(p.look);
        attach(body.root);
        entries.set(p.id, { key, body });
      }
      const { body } = entries.get(p.id);
      // The example rigs face +Z with hand joints at ±0.37 m. Other rigs
      // choose their own contact targets and clearance in the adapter.
      const alongside = p.slot >= 0 && snapshot.some(other => other.hand && other.id !== p.id);
      body.root.position.set(p.x, p.light && alongside ? -.56 : 0, p.z);
      body.update(seconds, { motion: motion && !alongside && !p.hand, hand: p.hand });
    }
  }
  return { render, dispose() { for (const id of entries.keys()) remove(id); } };
}
