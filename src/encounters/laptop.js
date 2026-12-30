// Indoors: "Would you watch my laptop for a minute?" Nobody has ever said how long a minute is.
export default {
  id: 'laptop', title: 'One minute, please', blurb: 'You guarded a laptop with your life. For half a minute.', mode: 'inside', short: true, weight: 1.4,
  /** One of those who sit in this room and type, near him (src/interiors-people.js). */
  spot(m, how, out) {
    let best = null, d0 = 7; for (const h of m.interiors?.houses?.values?.() ?? []) for (const p of h.inside?.places ?? []) { if (!p.on || !(p.slot >= 0) || !p.seat || !p.table || p.path) continue; const d = m.near(p.wx, p.wz); if (d < d0 && d > 1.4 && Math.abs(p.y0 - m.p.y) < 0.8) { d0 = d; best = p; } }
    if (!best) return false; out.x = best.wx; out.z = best.wz; out.y = best.y0; out.h = 0; m.sitter = best; return true;
  },
  begin(m) { m.a = { p: m.sitter }; m.go('asks'); }, people: () => [],
  act(m) { m.go('guards'); m.hint = ''; m.sound('voice-whisper'); return { who: 'Somebody at a table', line: 'I am going to close my eyes for one minute. Would you watch my laptop? It bites strangers, but slowly.', note: 'Stay close.' }; },
  step(m) {
    const p = m.a.p; if (!m.over && p.slot < 0 && m.phase === 'asks') return m.drop();
    if (m.phase === 'asks') { m.talk(m.x, m.z, 'What is it?', 2.4); if (!m.n[0] && m.d < 3.2) { m.n[0] = 1; m.sound('psst'); m.say('Somebody at a table', 'Psst. You look trustworthy. Or awake, at least.', '', 6); } if (m.pt > 45) m.drop(); }
    else if (m.phase === 'guards') {
      if (m.d > 8 || !m.away) { m.say('Somebody at a table', 'And there goes my security.', 'The laptop is fine. It has seen worse.', 40); m.drop(); m.go('end'); }
      else if (m.pt > 14 && !m.n[1]) { m.n[1] = 1; m.sound('snore-small'); m.say('', 'Nobody has taken it. Somebody looked at it. You looked back.', '', 9); }
      else if (m.pt > 28) { m.sound('yawn'); m.say('Somebody at a table', 'Is it May? No? Then it was one minute. Thank you. You may stand easy.', '', 9); m.finish(); m.go('end'); }
    }
  },
};
