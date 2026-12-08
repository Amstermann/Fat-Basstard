// dcmini: a small renderer for the Tofalos design board (.dc.html), so the designed UI runs on its own page
// inside the plugin's web view. It supports what the board uses: {{holes}}, <sc-for>, <sc-if>, on* event
// attributes, <helmet>, and a DCLogic base class with state / setState / lifecycle.
(function () {
  'use strict';
  let comp = null, pending = false, rootEl = null, tpl = null, mounted = false;
  const schedule = () => { if (!pending) { pending = true; queueMicrotask(render); } };

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(u, cb) {
      const p = typeof u === 'function' ? u(this.state, this.props) : u;
      if (p) this.state = Object.assign({}, this.state, p);
      schedule(); if (typeof cb === 'function') cb();
    }
    forceUpdate() { schedule(); }
  }
  window.DCLogic = DCLogic;

  // ---- holes
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g, WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  function look(path, scope) {
    if (path === 'true') return true; if (path === 'false') return false; if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    if (/^'.*'$|^".*"$/.test(path)) return path.slice(1, -1);
    let v = scope; for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; } return v;
  }
  const interp = (s, scope) => s.replace(HOLE, (_, p) => { const v = look(p, scope); return v == null ? '' : String(v); });

  // ---- template -> virtual nodes
  function build(node, scope, out) {
    for (let n = node.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) { const t = n.nodeValue; if (/^\s*$/.test(t) && t.indexOf('\n') >= 0) continue; out.push({ text: t.indexOf('{{') >= 0 ? interp(t, scope) : t }); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.localName;
      if (tag === 'helmet') continue;
      if (tag === 'sc-for') {
        const list = look((n.getAttribute('list').match(WHOLE) || [])[1] || '', scope) || [], as = n.getAttribute('as') || 'item';
        list.forEach((it, i) => { const s = Object.create(scope); s[as] = it; s.$index = i; build(n, s, out); });
        continue;
      }
      if (tag === 'sc-if') { const v = look((n.getAttribute('value').match(WHOLE) || [])[1] || '', scope); if (v) build(n, scope, out); continue; }
      const vn = { tag, ns: n.namespaceURI, attrs: {}, ev: {}, kids: [] };
      for (const a of n.attributes) {
        const name = a.name; if (name.startsWith('hint-')) continue;
        const m = a.value.match(WHOLE), val = m ? look(m[1], scope) : a.value.indexOf('{{') >= 0 ? interp(a.value, scope) : a.value;
        if (name.length > 2 && name.slice(0, 2).toLowerCase() === 'on' && (typeof val === 'function' || val == null)) { if (val) vn.ev[name.slice(2).toLowerCase()] = val; continue; }
        vn.attrs[name] = val;
      }
      build(n.content || n, scope, vn.kids);
      out.push(vn);
    }
    return out;
  }

  // ---- patch the real DOM
  function create(v) {
    if (v.text != null) return document.createTextNode(v.text);
    const el = v.ns && v.ns !== 'http://www.w3.org/1999/xhtml' ? document.createElementNS(v.ns, v.tag) : document.createElement(v.tag);
    el.__a = {}; el.__h = {}; el.__on = {}; update(el, v); return el;
  }
  function update(el, v) {
    const old = el.__a;
    for (const k in old) if (!(k in v.attrs)) el.removeAttribute(k);
    for (const k in v.attrs) { const x = v.attrs[k]; if (old[k] === x) continue;
      if (x == null) el.removeAttribute(k); else el.setAttribute(k, typeof x === 'boolean' ? String(x) : x); }
    el.__a = v.attrs;
    for (const e in v.ev) if (!el.__on[e]) { const name = e; el.__on[name] = 1; el.addEventListener(name, (ev) => { const f = el.__h[name]; if (f) f(ev); }, name === 'wheel' || name.startsWith('touch') ? { passive: false } : undefined); }
    el.__h = v.ev;
    patchKids(el, v.kids);
  }
  function same(n, v) { return v.text != null ? n.nodeType === 3 : n.nodeType === 1 && n.localName === v.tag && (n.namespaceURI || '') === (v.ns || n.namespaceURI); }
  function patchKids(el, kids) {
    const cur = el.childNodes;
    for (let i = 0; i < kids.length; i++) {
      const v = kids[i], n = cur[i];
      if (!n) { el.appendChild(create(v)); continue; }
      if (!same(n, v)) { el.replaceChild(create(v), n); continue; }
      if (v.text != null) { if (n.nodeValue !== v.text) n.nodeValue = v.text; } else update(n, v);
    }
    while (cur.length > kids.length) el.removeChild(el.lastChild);
  }

  function render() {
    pending = false; if (!comp) return;
    const vals = comp.renderVals();
    patchKids(rootEl, build(tpl, vals, []));
    if (!mounted) { mounted = true; if (comp.componentDidMount) comp.componentDidMount(); }
    if (window.__dcAfterRender) window.__dcAfterRender(comp);
  }

  window.dcMount = function (Component, props) {
    tpl = document.getElementById('dc-tpl').content.querySelector('x-dc') || document.getElementById('dc-tpl').content;
    const h = tpl.querySelector && tpl.querySelector('helmet');
    if (h) for (const c of Array.from(h.children)) document.head.appendChild(c.cloneNode(true));
    rootEl = document.getElementById('dc-root');
    comp = new Component(props || {}); window.__dc = comp; render();
    return comp;
  };
})();
