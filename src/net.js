// Online 2-4 player PeerJS networking (host-authoritative 60 Hz, 20 Hz snapshots).
(function () {
  const BB = window.BB = window.BB || {};
  const N = BB.net = {
    status: '', // '', opening, wait, ready, lost, error
    code: '', slot: 0, count: 0, started: false,
    onInput: null,
    onLeave: null,
    onState: null,
    onBye: null
  };
  const PREFIX = 'bountyblast-room-';
  const MAX_GUESTS = 3;
  let peer = null, conn = null;
  let guests = [];

  function newCode() {
    const abc = 'ABCDEFGHJKLMNPRSTUVWXYZ';
    let s = '';
    for (let i = 0; i < 4; i++) s += abc[(Math.random() * abc.length) | 0];
    return s;
  }
  function tell(c, obj) { try { if (c && c.open) c.send(obj); } catch (e) {} }
  function lobby() { N.count = guests.length; for (const g of guests) tell(g.c, { k: 'lobby', n: N.count }); }

  N.host = function (code) {
    N.close();
    if (typeof Peer === 'undefined') { N.status = 'error'; return; }
    N.code = code || newCode();
    N.status = 'opening';
    peer = new Peer(PREFIX + N.code);
    peer.on('open', () => { N.status = guests.length ? 'ready' : 'wait'; });
    peer.on('connection', c => {
      c.on('open', () => {
        if (N.started || guests.length >= MAX_GUESTS) { c.close(); return; }
        const g = { c, slot: guests.length + 1 };
        guests.push(g);
        tell(c, { k: 'hello', slot: g.slot });
        N.status = 'ready';
        lobby();
      });
      c.on('data', d => {
        const g = guests.find(o => o.c === c);
        if (g && d && d.k === 'i' && N.onInput) N.onInput(g.slot, d);
      });
      const gone = () => {
        const i = guests.findIndex(o => o.c === c);
        if (i < 0) return;
        const g = guests.splice(i, 1)[0];
        if (N.started) { if (N.onLeave) N.onLeave(g.slot); return; }
        guests.forEach((o, k) => { o.slot = k + 1; tell(o.c, { k: 'hello', slot: o.slot }); });
        if (!guests.length && N.status === 'ready') N.status = 'wait';
        lobby();
      };
      c.on('close', gone);
      c.on('error', gone);
    });
    peer.on('error', e => {
      if (e && e.type === 'unavailable-id' && !code) N.host();
      else if (N.status !== 'ready' && N.status !== 'wait') N.status = 'error';
    });
  };

  N.begin = function () { N.started = true; };

  N.join = function (code) {
    N.close();
    if (typeof Peer === 'undefined') { N.status = 'error'; return; }
    N.code = code;
    N.status = 'opening';
    peer = new Peer();
    peer.on('open', () => {
      conn = peer.connect(PREFIX + code, { serialization: 'json', reliable: true });
      conn.on('open', () => { N.status = 'ready'; });
      conn.on('data', d => {
        if (!d) return;
        if (d.k === 'hello') N.slot = d.slot;
        else if (d.k === 'lobby') N.count = d.n;
        else if (d.k === 's') { if (N.onState) N.onState(d.c); }
        else if (d.k === 'bye') { if (N.onBye) N.onBye(); }
      });
      conn.on('close', () => { if (N.status !== '') N.status = 'lost'; });
      conn.on('error', () => { N.status = 'lost'; });
    });
    peer.on('error', () => { if (N.status !== 'ready') N.status = 'error'; });
  };

  N.send = function (obj) {
    if (conn) tell(conn, obj);
    else for (const g of guests) tell(g.c, obj);
  };

  N.close = function () {
    N.status = ''; N.slot = 0; N.count = 0; N.started = false;
    try { if (conn) conn.close(); } catch (e) {}
    for (const g of guests) { try { g.c.close(); } catch (e) {} }
    try { if (peer) peer.destroy(); } catch (e) {}
    conn = null; peer = null; guests = [];
  };
})();
