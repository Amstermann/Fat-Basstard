  // ---- RACK EDITION (Tofalos Rack)
  // Middle: the rack. Every window is a full-width device with 3 view states: FULL (whole panel), GRAPH (strip with its
  // green display in the centre, one column of displays) and MIN (thin 1U strip: number, name, switches).
  // Left side panel: info and visual feedback (scope, levels, keyboard, arpeggiator).
  // Right side panel: I/O jacks of every device, each row as tall as its device (visual only, no audio routing yet).
  // The SIDE PANELS switch turns both side panels on/off; when off, the left panel's devices go into the rack.
  rackUnits(units) {
    const st = this.state, sides = st.rackSides !== false, LEFT = ['SCOPE', 'LEVELS', 'KEY · SCALE', 'ARPEGGIATOR'];
    const views = st.rackView || { 'OSC A': 'full', 'FILTER': 'full', 'ENVELOPES': 'full' };
    const all = []; for (const u of units) for (const m of u.mods) { if (m.isMod) all.push(m); else if (m.isStack) all.push(...m.mods); }
    const PANELR = 'box-sizing: border-box; background: linear-gradient(160deg, #F7BE12 0%, #EBAA00 60%, #D99A00 100%); border: 3px solid #1C1B19; border-radius: 4px; box-shadow: inset 0 0 0 2px rgba(255,236,160,.35); min-width: 0; ';
    const SPECIAL = { isEnv: false, isMix: false, isXY: false, isGeq: false, isKeys: false, isOutFaders: false, isMeters: false, isScope: false, isArp: false, hasView: false, hasExp: false, hasG: false };
    const vBtn = (on) => 'background: ' + (on ? '#FFB43A' : '#2E2A20') + '; color: ' + (on ? '#1C1B19' : '#9A937F') + '; border: 0; border-radius: 2px; height: 100%; padding: 0 7px; font-family: inherit; font-size: 12px; font-weight: 800; letter-spacing: .08em; cursor: pointer' + (on ? '; box-shadow: 0 0 6px #FFB43A99' : '');
    const viewSw = (title, v) => ({ hasRv: true, rvBox: 'background: #1C1B19; border: 2px solid #000; border-radius: 3px; height: 22px; padding: 2px; box-sizing: border-box; display: flex; gap: 2px; flex: none; margin: -4px 0 -4px -4px',
      rvFullStyle: vBtn(v === 'full'), rvGraphStyle: vBtn(v === 'graph'), rvMinStyle: vBtn(v === 'min'), rvFullOn: v === 'full', rvGraphOn: v === 'graph', rvMinOn: v === 'min',
      rvFull: () => this.setRackView(title, 'full'), rvGraph: () => this.setRackView(title, 'graph'), rvMin: () => this.setRackView(title, 'min') });
    const device = (m) => {
      const v = views[m.title] || (LEFT.includes(m.title) && !sides ? 'full' : 'graph'), sw = viewSw(m.title, v), rk = { rk: m.title, rv: v };
      if (v === 'full') return { ...m, ...sw, ...rk, style: PANELR + 'padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px' };
      if (v === 'min') return { ...m, ...SPECIAL, ...sw, ...rk, sub: '', blocks: [], body: 'display: none', style: PANELR + 'padding: 7px 14px 4px; display: flex; flex-direction: column; height: 40px' };
      const sb = (m.blocks || []).find((b) => b && b.hasScreen), off = !!(st.winOff || {})[m.title];
      const mini = { style: 'display: flex; flex-direction: column; width: 360px; flex: none', grid: 'display: none', ctls: [], hasScreen: true, pts: off || !sb ? '0,30 240,30' : sb.pts, screenLabel: m.title + ' display', hasSel: false, hasTitle: false };
      return { ...m, ...SPECIAL, ...sw, ...rk, sub: '', blocks: [mini], body: 'display: flex; justify-content: center',
        style: PANELR + 'padding: 4px 14px; display: grid; grid-template-columns: 1fr 360px 1fr; align-items: center; column-gap: 14px; height: 76px' };
    };
    const left = sides ? all.filter((m) => LEFT.includes(m.title)) : [], dev = all.filter((m) => !sides || !LEFT.includes(m.title));
    const devList = dev.map(device), leftList = left.map((m) => ({ ...m, style: PANELR + 'padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px' }));
    const rail = 'box-sizing: border-box; border-left: 14px solid #8A8578; border-right: 14px solid #8A8578; background: #151412; padding: 8px 6px; gap: 6px; ';
    const side = 'box-sizing: border-box; background: #1C1B19; border: 3px solid #000; border-radius: 4px; padding: 8px 6px; gap: 6px; ';
    const mods = [];
    if (sides) mods.push({ isStack: true, mods: leftList, sf: '0 0 auto; ' + side }, { isGap: true });
    mods.push({ isStack: true, mods: devList, sf: '1 1 auto; ' + rail });
    if (sides) mods.push({ isGap: true }, { isStack: true, mods: devList.map((d) => this.ioRow(d)), sf: '0 0 300px; ' + side });
    if (!this.rackAlignTimer) this.rackAlignTimer = setInterval(() => this.rackAlign(), 150);
    return [{ mods }];
  }
  setRackView(title, v) { this.setState({ rackView: { ...(this.state.rackView || { 'OSC A': 'full', 'FILTER': 'full', 'ENVELOPES': 'full' }), [title]: v } }); }
  // right panel row for one device: its jacks (outputs on dark plates), same height as the device (rackAlign)
  ioRow(d) {
    const J = { 'OSC A': ['OUT', '>FM IN', '>PITCH'], 'A / B MIX': ['>A IN', '>B IN', 'OUT'], 'OSC B': ['OUT', 'FM OUT', '>PITCH'], 'NOISE': ['OUT'], 'SUB': ['OUT', '>PITCH'],
      'DRIVE': ['>IN', 'OUT', '>AMT'], 'FILTER': ['>IN', 'OUT', '>CUT CV', '>RES CV'], 'ENVELOPES': ['AMP', 'FILT', '>GATE'], 'LFO': ['OUT', '>RATE', '>RESET'], 'PITCH · GLIDE': ['PITCH', '>GLIDE'],
      'EFFECTS': ['>IN', 'OUT', '>MIX'], 'GRAPHIC EQ': ['>IN', 'OUT'], 'FX X/Y PADS': ['X', 'Y'], 'OUTPUT': ['>IN', 'L', 'R', 'SUB', 'MID'], 'ARPEGGIATOR': ['GATE', 'PITCH', '>CLOCK'],
      'SCOPE': ['>IN'], 'LEVELS': ['>IN'], 'KEY · SCALE': ['PITCH', '>IN'] }[d.title] || [];
    const jacks = J.map((j) => { const inp = j[0] === '>'; return { lbl: inp ? j.slice(1) : j, plate: 'display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 1px 4px; border-radius: 3px; min-width: 38px; background: ' + (inp ? 'transparent' : '#0B0B0A'),
      ring: inp ? '#C9C2AE' : '#F2B200' }; });
    const off = !!(this.state.winOff || {})[d.title];
    return { isMod: true, isIO: true, rk: 'io:' + d.title, num: d.num, title: d.title, sub: '', blocks: [], jacks, body: 'display: none',
      numStyle: (d.numStyle || '').replace(/color: #1C1B19/, 'color: #C9C2AE').replace('border: 2px solid #1C1B19', 'border: 2px solid #7A7464'), powFlip: d.powFlip, powOn: !off, powName: d.powName, hasLock: false, hasG: false, hasView: false, hasExp: false, hasRv: false,
      style: 'box-sizing: border-box; background: #23221F; border: 2px solid #34322C; border-radius: 4px; display: flex; gap: 4px 10px; overflow: hidden; color: #C9C2AE; ' + (d.rv === 'min' ? 'flex-direction: row; align-items: center; padding: 0 8px' : 'flex-direction: column; padding: 4px 8px') };
  }
  // keep every I/O row exactly as tall as its device
  rackAlign() {
    for (const io of document.querySelectorAll('[data-rk^="io:"]')) {
      const dev = document.querySelector('[data-rk="' + io.getAttribute('data-rk').slice(3).replace(/"/g, '\\"') + '"]'); if (!dev) continue;
      const z = 1, h = dev.offsetHeight / z + 'px'; if (io.style.height !== h) io.style.height = h;
    }
  }
  rackBar() {
    const st = this.state, sides = st.rackSides !== false, mode = st.ioMode || 0;
    const titles = ['OSC A', 'A / B MIX', 'OSC B', 'NOISE', 'SUB', 'DRIVE', 'FILTER', 'ENVELOPES', 'ARPEGGIATOR', 'LFO', 'PITCH · GLIDE', 'EFFECTS', 'GRAPHIC EQ', 'FX X/Y PADS', 'OUTPUT', 'LEVELS', 'SCOPE', 'KEY · SCALE'];
    const B = (on) => 'background: ' + (on ? '#FFB43A' : '#2E2A20') + '; color: ' + (on ? '#1C1B19' : '#C9C2AE') + '; border: 2px solid #000; border-radius: 3px; height: 30px; padding: 0 12px; font-family: inherit; font-size: 14px; font-weight: 800; letter-spacing: .1em; cursor: pointer' + (on ? '; box-shadow: 0 0 6px #FFB43A99' : '');
    const all = (v) => () => this.setState({ rackView: Object.fromEntries(titles.map((t) => [t, v])) });
    const MODES = ['MONO', 'STEREO', 'STEREO + FX', 'DRY + FX', 'SUB / MID', 'MULTI-OUT'];
    return { rackSidesStyle: B(sides) + '; min-width: 150px', rackSidesTxt: sides ? 'SIDE PANELS ON' : 'SIDE PANELS OFF', rackSidesOn: sides, rackSidesFlip: () => this.setState({ rackSides: !sides }),
      rackAllStyle: B(false), rackAllFull: all('full'), rackAllGraph: all('graph'), rackAllMin: all('min'), rackIoShow: sides,
      ioModes: MODES.map((m, i) => ({ lbl: m, style: B(i === mode) + '; height: 26px; font-size: 12px; padding: 0 8px', pick: () => this.setState({ ioMode: i }), on: i === mode })) };
  }
