/* FiberNMS sample network: a fictional Peninsular Malaysia backbone used for demonstration.
   Built through the engine so every strand, channel and path is allocated consistently. */
(function (g) {
  'use strict';
  function build() {
    var N = g.NMS;
    var S = { version: 1, sites: [], cables: [], wdm: [], services: [], marks: {}, log: [], seq: {}, settings: {} };
    [
      ['KUL', 'Kuala Lumpur Core POP', 'Core POP', 3.139, 101.687],
      ['CYB', 'Cyberjaya Data Centre', 'Data centre', 2.922, 101.655],
      ['KLG', 'Klang POP', 'Metro POP', 3.044, 101.445],
      ['SRB', 'Seremban POP', 'Regional POP', 2.726, 101.938],
      ['MKA', 'Melaka POP', 'Regional POP', 2.189, 102.250],
      ['JHB', 'Johor Bahru Core POP', 'Core POP', 1.492, 103.741],
      ['TMH', 'Temerloh ILA hut', 'ILA / hut', 3.450, 102.420],
      ['KTN', 'Kuantan POP', 'Regional POP', 3.808, 103.326],
      ['IPH', 'Ipoh POP', 'Regional POP', 4.597, 101.090],
      ['PNG', 'Penang Core POP', 'Core POP', 5.399, 100.363],
      ['AOR', 'Alor Setar POP', 'Regional POP', 6.121, 100.367],
      ['KBR', 'Kota Bharu POP', 'Regional POP', 6.125, 102.238]
    ].forEach(function (r) { S.sites.push({ id: r[0], code: r[0], name: r[1], type: r[2], lat: r[3], lon: r[4], address: '', notes: '' }); });

    // code, a, b, km, fibres, type, install, srlg
    [
      ['FC-KUL-CYB-01', 'KUL', 'CYB', 32, 144, 'G.652.D', 'Underground', ''],
      ['FC-KUL-KLG-01', 'KUL', 'KLG', 35, 96, 'G.652.D', 'Underground', ''],
      ['FC-KLG-CYB-01', 'KLG', 'CYB', 40, 96, 'G.652.D', 'Underground', ''],
      ['FC-CYB-SRB-01', 'CYB', 'SRB', 45, 96, 'G.652.D', 'Underground', 'DUCT-N1-SRB'],
      ['FC-KUL-SRB-01', 'KUL', 'SRB', 68, 48, 'G.652.D', 'Underground', 'DUCT-N1-SRB'],
      ['FC-SRB-MKA-01', 'SRB', 'MKA', 85, 96, 'G.652.D', 'Underground', ''],
      ['FC-MKA-JHB-01', 'MKA', 'JHB', 220, 48, 'G.655', 'Underground', ''],
      ['FC-KUL-TMH-01', 'KUL', 'TMH', 130, 48, 'G.652.D', 'Aerial', ''],
      ['FC-TMH-KTN-01', 'TMH', 'KTN', 130, 48, 'G.652.D', 'Aerial', ''],
      ['FC-KTN-JHB-01', 'KTN', 'JHB', 330, 48, 'G.654.E', 'Underground', ''],
      ['FC-KUL-IPH-01', 'KUL', 'IPH', 205, 96, 'G.652.D', 'Underground', 'ROW-NSE'],
      ['FC-KLG-PNG-01', 'KLG', 'PNG', 300, 48, 'G.652.D', 'Underground', ''],
      ['FC-IPH-PNG-01', 'IPH', 'PNG', 160, 96, 'G.652.D', 'Underground', 'ROW-NSE'],
      ['FC-PNG-AOR-01', 'PNG', 'AOR', 95, 48, 'G.652.D', 'Underground', ''],
      ['FC-IPH-KBR-01', 'IPH', 'KBR', 340, 24, 'G.652.D', 'Aerial', ''],
      ['FC-KTN-KBR-01', 'KTN', 'KBR', 360, 24, 'G.654.E', 'Underground', ''],
      ['FC-AOR-KBR-01', 'AOR', 'KBR', 290, 24, 'G.652.D', 'Aerial', '']
    ].forEach(function (r) {
      S.cables.push({ id: N.nextId(S, 'FC'), code: r[0], a: r[1], b: r[2], lengthKm: r[3], fibers: r[4], fiberType: r[5], install: r[6], srlg: r[7], att: '', splices: '', status: 'up', owner: 'Own build', notes: '' });
    });

    function sys(name, grid, a, b, via, amp, il, dcm) {
      var r = N.createSystem(S, { name: name, tech: N.GRIDS[grid].tech, grid: grid, a: a, b: b, via: via, ampGain: amp, muxIL: il, dcm: dcm || 0, vendor: grid.indexOf('DWDM') === 0 ? 'ROADM line system' : 'Passive CWDM mux' });
      if (!r.ok) throw new Error(name + ': ' + r.error);
      return r.sys;
    }
    // IPH-KBR is left without dispersion compensation on purpose: 10G NRZ lambdas on it exceed their CD tolerance.
    // Amplified DWDM: 'auto' sizes total booster + ILA + pre-amp gain to leave 12 dB at the receiver.
    sys('DW KUL-IPH', 'DWDM-96', 'KUL', 'IPH', [], 'auto', 8, 'auto');
    sys('DW IPH-PNG', 'DWDM-96', 'IPH', 'PNG', [], 'auto', 8);
    sys('DW PNG-AOR', 'DWDM-40', 'PNG', 'AOR', [], 'auto', 6, 'auto');
    sys('DW KUL-PNG West', 'DWDM-96', 'KUL', 'PNG', ['KLG'], 'auto', 8, 'auto');
    sys('DW KUL-JHB South', 'DWDM-96', 'KUL', 'JHB', ['SRB', 'MKA'], 'auto', 8, 'auto');
    sys('DW KUL-KTN East', 'DWDM-48', 'KUL', 'KTN', ['TMH'], 'auto', 8);
    sys('DW KTN-JHB', 'DWDM-48', 'KTN', 'JHB', [], 'auto', 8);
    sys('DW IPH-KBR', 'DWDM-40', 'IPH', 'KBR', [], 'auto', 6);
    sys('DW KTN-KBR', 'DWDM-40', 'KTN', 'KBR', [], 'auto', 6);
    sys('DW AOR-KBR', 'DWDM-40', 'AOR', 'KBR', [], 'auto', 6);
    sys('CW KUL-CYB', 'CWDM-18', 'KUL', 'CYB', [], 0, 3);
    sys('CW KUL-KLG', 'CWDM-18', 'KUL', 'KLG', [], 0, 3);
    sys('CW KLG-CYB', 'CWDM-18', 'KLG', 'CYB', [], 0, 3);
    sys('CW CYB-SRB', 'CWDM-8', 'CYB', 'SRB', [], 0, 3);

    var day = 86400000, t0 = Date.parse('2026-06-01T08:00:00Z');
    [
      ['Core IP KUL-PNG 100G #1', 'Core IP backbone', 'KUL', 'PNG', 'DWDM', '100G', '100G-COH', '1+1'],
      ['Core IP KUL-PNG 100G #2', 'Core IP backbone', 'KUL', 'PNG', 'DWDM', '100G', '100G-COH', '1+1'],
      ['Core IP KUL-JHB 400G', 'Core IP backbone', 'KUL', 'JHB', 'DWDM', '400G', '400G-ZRP', '1+1'],
      ['Core IP KUL-KTN 100G', 'Core IP backbone', 'KUL', 'KTN', 'DWDM', '100G', '100G-COH', '1+1'],
      ['Wholesale JHB-PNG 100G', 'Carrier customer A', 'JHB', 'PNG', 'DWDM', '100G', '100G-COH', '1+1'],
      ['Mobile backhaul IPH-KBR 10G', 'Mobile operator B', 'IPH', 'KBR', 'DWDM', '10G', '10G-DWDM', 'none'],
      ['Mobile backhaul KUL-AOR 10G', 'Mobile operator B', 'KUL', 'AOR', 'DWDM', '10G', '10G-DWDM', '1+1'],
      ['Enterprise JHB-KUL 10G', 'Enterprise C', 'JHB', 'KUL', 'DWDM', '10G', '10G-DWDM', 'none'],
      ['DC interconnect KUL-CYB 10G #1', 'Cloud customer D', 'KUL', 'CYB', 'CWDM', '10G', '10G-CWDM', '1+1'],
      ['DC interconnect KUL-CYB 10G #2', 'Cloud customer D', 'KUL', 'CYB', 'CWDM', '10G', '10G-CWDM', '1+1'],
      ['Metro KLG-CYB 10G', 'Enterprise E', 'KLG', 'CYB', 'CWDM', '10G', '10G-CWDM', 'none'],
      ['Metro CYB-SRB 1G', 'Government agency F', 'CYB', 'SRB', 'CWDM', '1G', '1G-CWDM', 'none'],
      ['Dark fibre KUL-CYB', 'Cloud customer D', 'KUL', 'CYB', 'DARK', '100G', '10G-ER', '1+1'],
      ['Dark fibre KUL-KLG', 'Enterprise E', 'KUL', 'KLG', 'DARK', '10G', '10G-ZR', 'none'],
      ['Dark fibre CYB-SRB (planned)', 'Enterprise G', 'CYB', 'SRB', 'DARK', '10G', '10G-ZR', 'none', 'planned']
    ].forEach(function (r, i) {
      var res = N.createService(S, { name: r[0], customer: r[1], a: r[2], b: r[3], layer: r[4], rate: r[5], optic: r[6], protection: r[7], admin: r[8] || 'active', created: new Date(t0 + i * 6 * day).toISOString() });
      if (!res.ok) throw new Error(r[0] + ': ' + res.error);
    });
    S.marks[S.cables[0].id] = { 47: 'faulty', 143: 'reserved', 144: 'reserved' };
    S.log.push({ t: new Date().toISOString(), sev: 'info', msg: 'Sample network loaded: ' + S.sites.length + ' sites, ' + S.cables.length + ' cables, ' + S.wdm.length + ' WDM systems, ' + S.services.length + ' services.' });
    return S;
  }
  g.NMS_SEED = build;
})(typeof window !== 'undefined' ? window : globalThis);
