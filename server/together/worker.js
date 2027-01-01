// The door of the little server (docs/together.md): one address, GET /v1/join as a WebSocket, only from the game's own pages. Everybody goes to the one object that knows all groups (./campus.js):
// one that is awake costs the same for one group and for a hundred. No group, no name and no code stands in an address: the code is in the first message.
import { Campus } from './campus.js';

export { Campus };
const no = (status, text) => new Response(text, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/v1/join' || request.method !== 'GET' || url.search) return no(404, 'not here');
    if (String(env.OPEN) !== '1') return no(503, 'shut');
    if (!String(env.ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean).includes(request.headers.get('Origin') ?? '')) return no(403, 'not from there');
    if ((request.headers.get('Upgrade') ?? '').toLowerCase() !== 'websocket') return no(426, 'a WebSocket, please');
    const id = env.CAMPUS.idFromName('campus-1');
    return env.CAMPUS.get(id, { locationHint: 'enam' }).fetch(request); // (enam: the east of North America, where most who walk here are)
  },
};
