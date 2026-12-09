// FX RACK menu in the EFFECTS header (Geo): save the whole effects rack (all 18 units' settings + their order)
// under a name and load it onto any other sound. Only the effects change on load; the rest of the sound stays.
// Drawn inside <tf-fxm> (own shadow DOM, the page renderer leaves custom tags alone). Stored in localStorage.
(function () {
  'use strict';
  const KEY = 'tofalosFxRacks';
  const list = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const store = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* storage blocked */ } };
  const fxIds = () => DEFS.filter((d) => d[2] === 'fx').map((d) => d[0]);
  const toast = (c, t) => { c.setState({ toast: t }); clearTimeout(c.tt); c.tt = setTimeout(() => c.setState({ toast: '' }), 1600); };
  const CSS = ':host{position:relative;display:inline-flex;font-family:"Barlow Condensed",sans-serif}*{box-sizing:border-box}'
    + 'button{font-family:inherit;font-weight:800;letter-spacing:.08em;cursor:pointer;border:2px solid #000;border-radius:3px;background:#1C1B19;color:#F2B200}'
    + '.mb{height:22px;padding:0 8px;font-size:12px;margin:-4px 0}.mb.on{background:#FFB43A;color:#1C1B19;box-shadow:0 0 6px #FFB43A99}'
    + '.pop{position:absolute;right:0;top:24px;z-index:60;width:300px;background:#1C1B19;border:3px solid #000;border-radius:4px;padding:8px;display:flex;flex-direction:column;gap:6px;box-shadow:0 6px 18px rgba(0,0,0,.6)}'
    + '.t{font-size:11px;font-weight:800;letter-spacing:.1em;color:#C9C2AE}.row{display:flex;gap:4px;align-items:center}'
    + 'input{flex:1;min-width:0;height:26px;font-family:inherit;font-size:14px;font-weight:700;background:#0B140B;color:#7CFF6B;border:2px solid #000;border-radius:3px;padding:0 6px}'
    + '.b{height:26px;padding:0 8px;font-size:12px}.it{display:flex;gap:4px;align-items:center;padding:2px 0;border-top:1px solid #2E2A20}'
    + '.nm{flex:1;min-width:0;color:#F2EBD3;font-size:14px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.x{color:#C9C2AE;width:26px;padding:0}'
    + '.none{color:#7A7464;font-size:12px;font-weight:700}.lst{max-height:220px;overflow-y:auto;display:flex;flex-direction:column}';
  function build(host) {
    const sh = host.shadowRoot || host.attachShadow({ mode: 'open' }); let open = false;
    const draw = () => {
      sh.innerHTML = '<style>' + CSS + '</style><button class="mb' + (open ? ' on' : '') + '" title="Save this effects rack, or load a saved one onto this sound">FX RACK ' + (open ? '▴' : '▾') + '</button>';
      sh.firstChild.nextSibling.onclick = (e) => { e.stopPropagation(); open = !open; draw(); };
      if (!open) return;
      const c = window.__dc, pop = document.createElement('div'); pop.className = 'pop'; sh.appendChild(pop);
      pop.addEventListener('pointerdown', (e) => e.stopPropagation());
      pop.innerHTML = '<span class="t">SAVE THIS EFFECTS RACK (18 UNITS + ORDER)</span><div class="row"><input maxlength="40" placeholder="name"><button class="b">SAVE</button></div><span class="t">LOAD ONTO THIS SOUND</span><div class="lst"></div>';
      const inp = pop.querySelector('input'), lst = pop.querySelector('.lst');
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') sv(); });
      const sv = () => { const name = inp.value.trim() || 'FX RACK ' + (list().length + 1), v = {};
        for (const id of fxIds()) v[id] = c.state.v[id];
        const l = list().filter((r) => r.name !== name); l.unshift({ name, v, order: (c.state.fxOrder || []).slice() }); store(l); toast(c, 'FX RACK SAVED · ' + name.toUpperCase()); draw(); };
      pop.querySelector('.b').onclick = sv;
      const l = list(); if (!l.length) lst.innerHTML = '<span class="none">Nothing saved yet.</span>';
      l.forEach((r, i) => { const it = document.createElement('div'); it.className = 'it';
        const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.name; it.appendChild(nm);
        const ld = document.createElement('button'); ld.className = 'b'; ld.textContent = 'LOAD'; it.appendChild(ld);
        const x = document.createElement('button'); x.className = 'b x'; x.textContent = '✕'; x.title = 'Delete ' + r.name; it.appendChild(x);
        ld.onclick = () => { const ids = fxIds(), v = { ...c.state.v }; for (const id of ids) if (r.v && r.v[id] !== undefined) v[id] = r.v[id];
          const ord = Array.isArray(r.order) && r.order.length === (c.state.fxOrder || []).length ? r.order.slice() : c.state.fxOrder;
          c.setState({ v, fxOrder: ord }); toast(c, 'FX RACK LOADED · ' + r.name.toUpperCase()); open = false; draw(); };
        x.onclick = () => { store(list().filter((_, j) => j !== i)); draw(); };
        lst.appendChild(it); });
      setTimeout(() => inp.focus(), 0);
    };
    host.__close = () => { if (open) { open = false; draw(); } };
    draw();
  }
  document.addEventListener('pointerdown', () => { for (const h of document.querySelectorAll('tf-fxm')) if (h.__close) h.__close(); });
  setInterval(() => { for (const h of document.querySelectorAll('tf-fxm')) if (!h.__built) { h.__built = true; build(h); } }, 250);
})();
