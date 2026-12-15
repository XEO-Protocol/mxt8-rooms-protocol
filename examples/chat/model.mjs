// One isolated, in-memory instance. The test owns the host and all handles.
// No listener, identity check, persistence or real moderation service.
const valid = text => typeof text === 'string' && text.isWellFormed() &&
  text.trim().length > 0 && text.length <= 560 && [...text].length <= 280;

export function createChat({ profile, now = Date.now, processText }) {
  if (!['space', 'personal'].includes(profile)) throw Error('Unknown chat profile');
  const members = new Map(), blocks = new Map(), inbox = [];
  let next = 0, grant, owner, mailbox;

  function remove(id) {
    for (const member of members.values()) member.rows = member.rows.filter(row => row.id !== id);
  }

  // Host-only configuration. Replacing a grant also invalidates pending replies.
  function assistant(answer) {
    if (profile === 'personal' && !owner && answer) throw Error('Bind the owner first');
    grant = typeof answer === 'function' ? { answer } : undefined;
  }

  function address(principal, { letters = false } = {}) {
    if (profile !== 'personal') throw Error('No personal mailbox');
    if (principal !== owner) grant = undefined;
    owner = principal;
    mailbox = owner && letters ? { owner } : undefined;
  }

  function admit(speaker) {
    if (!valid(speaker) || blocks.has(speaker)) throw Error('Use a fresh speaker reference');
    const self = { rows: [], hidden: new Set(), seq: 0, muted: new Set(), blocked: new Set() };
    blocks.set(speaker, self.blocked);
    members.set(speaker, self);
    const active = () => members.get(speaker) === self;
    const canContactOwner = () => active() && !self.blocked.has(owner) && !blocks.get(owner)?.has(speaker);
    const sent = new Map();

    function send(input) {
      if (!active() || !input || Object.keys(input).sort().join(',') !== 'key,text' ||
          typeof input.key !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(input.key) ||
          !valid(input.text)) return 'denied';
      const { key, text } = input;
      const previous = sent.get(key);
      if (previous) return previous.text === text ? previous.result : 'conflict';
      if (sent.size >= 512) return 'denied'; // Bounded fixture session.
      const receipt = { text, result: 'denied' };
      sent.set(key, receipt);

      // Resolve every eligible view before committing. A failed check is closed.
      const deliveries = new Map();
      try {
        for (const [to, peer] of members) {
          if (self.blocked.has(to) || peer.blocked.has(speaker) || peer.muted.has(speaker)) continue;
          const approved = processText({ from: speaker, to, text });
          if (valid(approved)) deliveries.set(peer, approved);
        }
      } catch { return 'denied'; }
      if (!active() || !deliveries.has(self)) return 'denied';
      const id = 'm' + ++next, at = now();
      for (const [peer, approved] of deliveries) {
        peer.rows.push(Object.freeze({ id, seq: ++peer.seq, speaker, text: approved, at }));
        if (peer.rows.length > 50) peer.hidden.delete(peer.rows.shift().id);
        // Retiring a bubble is final even if a newer message is later removed.
        const oldest = peer.rows.filter(row => row.speaker === speaker).at(-3);
        if (oldest) peer.hidden.add(oldest.id);
      }
      receipt.result = id;
      return id;
    }

    function view() {
      const rows = self.rows.slice(), time = now();
      const bubbles = rows.filter(row => members.has(row.speaker) && time - row.at < 8000 && !self.hidden.has(row.id));
      return { rows, bubbles };
    }

    function mute(other) {
      if (!active() || speaker === other || (!blocks.has(other) && other !== owner)) return false;
      self.muted.add(other);
      self.rows = self.rows.filter(row => row.speaker !== other);
      return true;
    }

    function block(other) {
      if (!mute(other)) return false;
      self.blocked.add(other);
      const peer = members.get(other);
      if (peer) peer.rows = peer.rows.filter(row => row.speaker !== speaker);
      return true;
    }

    async function ask(text) {
      const current = grant;
      if (!canContactOwner() || !current || !valid(text)) return;
      let reply;
      try { reply = await current.answer(text); } catch { return; }
      if (!canContactOwner() || current !== grant || !valid(reply)) return;
      return { role: profile === 'personal' ? 'roommate' : 'guide', text: reply };
    }

    function previewLetter(text) {
      const destination = mailbox;
      if (!canContactOwner() || !destination || !valid(text)) return;
      const expires = now() + 60000;
      let receipt;
      return Object.freeze({
        to: destination.owner, text,
        confirm() {
          if (!active()) return 'denied';
          if (receipt) return receipt;
          if (!canContactOwner() || mailbox !== destination || now() >= expires) return 'denied';
          receipt = 'letter-' + (inbox.length + 1);
          inbox.push(Object.freeze({ id: receipt, from: speaker, to: destination.owner, text }));
          return receipt;
        }
      });
    }

    function leave() {
      members.delete(speaker);
      self.rows = [];
      self.hidden.clear();
      sent.clear();
    }

    return { send, view, mute, block, ask, previewLetter, leave };
  }

  // The fixture host can inspect its synthetic inbox. Never hand this to a visitor.
  return { admit, assistant, address, remove, letters: () => inbox.slice() };
}
