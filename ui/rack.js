  // ---- RACK EDITION (Tofalos Rack): every window is a full-width rack device, folded to a 1U strip with its
  // green display in the centre (one column of displays), or unfolded to its full panel. Several can be open.
  // MONITOR panel on the left holds SCOPE, LEVELS and KEY · SCALE; when it is closed they become rack devices.
  rackUnits(units) {
    const st = this.state, open = st.rackOpen || { 'OSC A': true, 'FILTER': true, 'ENVELOPES': true }, monOpen = st.rackMon !== false, MON = ['SCOPE', 'LEVELS', 'KEY · SCALE'];
    const all = []; for (const u of units) for (const m of u.mods) { if (m.isMod) all.push(m); else if (m.isStack) all.push(...m.mods); }
    const PANELR = 'box-sizing: border-box; background: linear-gradient(160deg, #F7BE12 0%, #EBAA00 60%, #D99A00 100%); border: 3px solid #1C1B19; border-radius: 4px; box-shadow: inset 0 0 0 2px rgba(255,236,160,.35); min-width: 0; ';
    const foldBtn = (title, isOpen, open) => ({ hasFold: true, foldTxt: isOpen ? '▴ FOLD' : '▾ UNFOLD', foldName: (isOpen ? 'Fold ' : 'Unfold ') + title,
      foldStyle: 'background: #1C1B19; border: 2px solid #000; border-radius: 3px; height: 22px; padding: 0 8px; box-sizing: border-box; display: flex; align-items: center; flex: none; cursor: pointer; margin: -4px 0 -4px -4px; font-family: inherit; font-size: 12px; font-weight: 800; letter-spacing: .08em; color: ' + (isOpen ? '#FFB43A' : '#9A937F'),
      foldFlip: () => this.setState({ rackOpen: { ...open, [title]: !isOpen } }) });
    const SPECIAL = { isEnv: false, isMix: false, isXY: false, isGeq: false, isKeys: false, isOutFaders: false, isMeters: false, isScope: false, isArp: false, hasView: false, hasExp: false, hasG: false };
    const device = (m) => {
      const isOpen = open[m.title] !== undefined ? !!open[m.title] : MON.includes(m.title) && !monOpen;
      if (isOpen) return { ...m, ...foldBtn(m.title, true, open), style: PANELR + 'padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px' };
      const sb = (m.blocks || []).find((b) => b && b.hasScreen), off = !!(st.winOff || {})[m.title];
      const mini = { style: 'display: flex; flex-direction: column; width: 360px; flex: none', grid: 'display: none', ctls: [], hasScreen: true, pts: off || !sb ? '0,30 240,30' : sb.pts, screenLabel: m.title + ' display', hasSel: false, hasTitle: false };
      return { ...m, ...SPECIAL, ...foldBtn(m.title, false, open), sub: '', blocks: [mini], body: 'display: flex; justify-content: center',
        style: PANELR + 'padding: 4px 14px; display: grid; grid-template-columns: 1fr 360px 1fr; align-items: center; column-gap: 14px; height: 76px' };
    };
    const mon = all.filter((m) => MON.includes(m.title)), dev = all.filter((m) => !MON.includes(m.title) || !monOpen);
    const devList = dev.map(device), monList = mon.map((m) => ({ ...m, style: PANELR + 'padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px' }));
    const rail = 'box-sizing: border-box; border-left: 14px solid #8A8578; border-right: 14px solid #8A8578; background: #151412; padding: 8px 6px; gap: 6px; ';
    const mods = [];
    if (monOpen) mods.push({ isStack: true, mods: monList, sf: '0 0 auto; ' + 'gap: 10px' }, { isGap: true });
    mods.push({ isStack: true, mods: devList, sf: '1 1 auto; ' + rail });
    return [{ mods }];
  }
  rackBar() {
    const st = this.state, monOpen = st.rackMon !== false, titles = ['OSC A', 'A / B MIX', 'OSC B', 'NOISE', 'SUB', 'DRIVE', 'FILTER', 'ENVELOPES', 'ARPEGGIATOR', 'LFO', 'PITCH · GLIDE', 'EFFECTS', 'GRAPHIC EQ', 'FX X/Y PADS', 'OUTPUT', 'LEVELS', 'SCOPE', 'KEY · SCALE'];
    const B = (on) => 'background: ' + (on ? '#FFB43A' : '#2E2A20') + '; color: ' + (on ? '#1C1B19' : '#C9C2AE') + '; border: 2px solid #000; border-radius: 3px; height: 30px; padding: 0 12px; font-family: inherit; font-size: 14px; font-weight: 800; letter-spacing: .1em; cursor: pointer' + (on ? '; box-shadow: 0 0 6px #FFB43A99' : '');
    return { rackMonStyle: B(monOpen), rackMonTxt: monOpen ? '◂ MONITOR PANEL' : '▸ MONITOR PANEL', rackMonOn: monOpen, rackMonFlip: () => this.setState({ rackMon: !monOpen }),
      rackAllStyle: B(false), rackAll: () => this.setState({ rackOpen: Object.fromEntries(titles.map((t) => [t, true])) }),
      rackNoneStyle: B(false), rackNone: () => this.setState({ rackOpen: {} }) };
  }
