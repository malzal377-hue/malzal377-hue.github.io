/* NetcomX catalogue: device types, optics and link kinds.
   Optical figures are typical values for planning only. Always check the vendor datasheet
   for the exact module you deploy; every value can be overridden per link in the app. */
(function () {
  'use strict';

  /* Icons are 24x24 stroke paths, drawn centred on the node. */
  var ICON = {
    router: 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20Z M6 10h9 M12 7l3 3-3 3 M18 14H9 M12 11l-3 3 3 3',
    l3sw: 'M2 7h20v10H2Z M6 10.5h9 M13 8.5l2 2-2 2 M18 13.5H9 M11 11.5l-2 2 2 2',
    l2sw: 'M2 7h20v10H2Z M6 12h12 M8 10l-2 2 2 2 M16 10l2 2-2 2',
    fw: 'M3 5h18v14H3Z M3 9.7h18 M3 14.3h18 M9 5v4.7 M15 5v4.7 M6 9.7v4.6 M12 9.7v4.6 M18 9.7v4.6 M9 14.3V19 M15 14.3V19',
    roadm: 'M11 3 3 19h16Z M1 11h5.5 M14.5 9 23 6 M15.5 12H23 M14.5 15l8.5 3',
    ila: 'M5 4v16l15-8Z M1 12h4 M20 12h3 M9 9v6 M7 12h4',
    cwdm: 'M8 4h5l4 4v8l-4 4H8Z M17 12h6 M1 6.5h7 M1 10h7 M1 14h7 M1 17.5h7',
    enc: 'M5 11h14v10H5Z M8 11V7.5a4 4 0 0 1 8 0V11 M12 15v2.5',
    mw: 'M4 5a12 12 0 0 0 15 15Z M11.5 12.5 17 7 M15 6.5h2.5V9 M8 18l-2 4h9l-2-3',
    srv: 'M5 3h14v6H5Z M5 9h14v6H5Z M5 15h14v6H5Z M8 6h.01 M8 12h.01 M8 18h.01',
    cloud: 'M7 19h10a4.5 4.5 0 0 0 .6-8.96A6.5 6.5 0 0 0 5.2 10 4.5 4.5 0 0 0 7 19Z',
    cls: 'M12 3v13 M8.5 6.5h7 M5.5 11.5a6.5 6.5 0 0 0 13 0 M2 20.5c2.2 0 2.2-1.5 4.4-1.5s2.2 1.5 4.4 1.5 2.2-1.5 4.4-1.5 2.2 1.5 4.4 1.5',
    ap: 'M12 13v8 M8 21h8 M8.5 9.5a5 5 0 0 1 7 0 M5.5 6.5a9.2 9.2 0 0 1 13 0 M12 13h.01'
  };

  /* l3: routed node that takes a loopback and /31 point-to-point addresses.
     passive: no power or management; adds insertion loss to optical links that terminate on it. */
  var TYPES = {
    core:  { label: 'Core router',      group: 'IP / MPLS',  icon: 'router', color: 's1', ports: 32, l3: true,  prefix: 'CR' },
    edge:  { label: 'Edge router',      group: 'IP / MPLS',  icon: 'router', color: 's3', ports: 8,  l3: true,  prefix: 'ER' },
    l3sw:  { label: 'L3 switch',        group: 'IP / MPLS',  icon: 'l3sw',   color: 's7', ports: 48, l3: true,  prefix: 'DS' },
    l2sw:  { label: 'L2 switch',        group: 'IP / MPLS',  icon: 'l2sw',   color: 'neutral', ports: 48, l3: false, prefix: 'AS' },
    fw:    { label: 'Firewall',         group: 'IP / MPLS',  icon: 'fw',     color: 's5', ports: 8,  l3: true,  prefix: 'FW' },
    roadm: { label: 'DWDM ROADM',       group: 'Transport',  icon: 'roadm',  color: 's2', ports: 40, l3: false, prefix: 'ROADM' },
    ila:   { label: 'DWDM amplifier (ILA)', group: 'Transport', icon: 'ila', color: 's4', ports: 2,  l3: false, prefix: 'ILA' },
    cwdm:  { label: 'CWDM mux (passive)', group: 'Transport', icon: 'cwdm',  color: 's4', ports: 18, l3: false, prefix: 'CWDM', passive: true },
    cls:   { label: 'Cable landing station', group: 'Transport', icon: 'cls', color: 's1', ports: 16, l3: false, prefix: 'CLS' },
    enc:   { label: 'Link encryptor',   group: 'Transport',  icon: 'enc',    color: 's7', ports: 2,  l3: false, prefix: 'ENC' },
    mw:    { label: 'Microwave radio',  group: 'Transport',  icon: 'mw',     color: 's5', ports: 2,  l3: false, prefix: 'MW' },
    srv:   { label: 'Server / host',    group: 'Endpoints',  icon: 'srv',    color: 'neutral', ports: 2, l3: false, prefix: 'SRV' },
    ap:    { label: 'Wireless AP',      group: 'Endpoints',  icon: 'ap',     color: 's3', ports: 1,  l3: false, prefix: 'AP' },
    cloud: { label: 'ISP / cloud',      group: 'Endpoints',  icon: 'cloud',  color: 's1', ports: 99, l3: false, prefix: 'ISP' }
  };

  /* kind:
       fiber  optical module with a power budget (tx, sens, overload in dBm; reach in km)
       oms    amplified DWDM span: checked against the maximum span loss setting
       patch  passive fibre (patch cord or a span between CWDM muxes), loss only; CWDM channels
              crossing it are budgeted end to end on the client links
       cu     copper, reach only
       radio  microwave, rate editable
       circuit carrier / leased capacity (or imported link without optic data): physical path, no optical budget
       svc    logical service riding over transport: no physical fibre, rate editable
     band: 850 | 1310 | 1550 | cwdm | dwdm (sets attenuation per km) */
  var OPTICS = {
    'svc':      { label: 'Logical service (over transport)', group: 'Logical',  kind: 'svc',   rate: 10, medium: 'Logical' },
    'patch':    { label: 'Fibre patch cord',                 group: 'Passive',  kind: 'patch', rate: 0,  medium: 'SMF', band: '1310' },
    'span':     { label: 'Passive fibre span (CWDM / dark fibre)', group: 'Passive', kind: 'patch', rate: 0, medium: 'SMF', band: '1550' },
    'cu1g':     { label: '1000BASE-T copper',                group: 'Copper',   kind: 'cu',    rate: 1,  medium: 'Copper', reach: 0.1 },
    'cu10g':    { label: '10GBASE-T copper',                 group: 'Copper',   kind: 'cu',    rate: 10, medium: 'Copper', reach: 0.1 },
    '1g-sx':    { label: '1000BASE-SX (850 nm MMF)',         group: '1G',       kind: 'fiber', rate: 1,  medium: 'MMF', band: '850',  tx: -5,  sens: -17,   ovl: 0,    reach: 0.55 },
    '1g-lx':    { label: '1000BASE-LX (1310 nm, 10 km)',     group: '1G',       kind: 'fiber', rate: 1,  medium: 'SMF', band: '1310', tx: -5,  sens: -20,   ovl: -3,   reach: 10 },
    '1g-zx':    { label: '1000BASE-ZX (1550 nm, 80 km)',     group: '1G',       kind: 'fiber', rate: 1,  medium: 'SMF', band: '1550', tx: 2,   sens: -23,   ovl: -3,   reach: 80 },
    '1g-cwdm':  { label: '1G CWDM (80 km)',                  group: '1G',       kind: 'fiber', rate: 1,  medium: 'SMF', band: 'cwdm', tx: 2,   sens: -28,   ovl: -9,   reach: 80 },
    '10g-sr':   { label: '10GBASE-SR (850 nm MMF)',          group: '10G',      kind: 'fiber', rate: 10, medium: 'MMF', band: '850',  tx: -2,  sens: -11.1, ovl: -1,   reach: 0.3 },
    '10g-lr':   { label: '10GBASE-LR (1310 nm, 10 km)',      group: '10G',      kind: 'fiber', rate: 10, medium: 'SMF', band: '1310', tx: -1,  sens: -14.4, ovl: 0.5,  reach: 10 },
    '10g-er':   { label: '10GBASE-ER (1550 nm, 40 km)',      group: '10G',      kind: 'fiber', rate: 10, medium: 'SMF', band: '1550', tx: 1,   sens: -15.8, ovl: -1,   reach: 40 },
    '10g-zr':   { label: '10GBASE-ZR (1550 nm, 80 km)',      group: '10G',      kind: 'fiber', rate: 10, medium: 'SMF', band: '1550', tx: 2,   sens: -24,   ovl: -7,   reach: 80 },
    '10g-cwdm': { label: '10G CWDM (APD, 70 km)',            group: '10G',      kind: 'fiber', rate: 10, medium: 'SMF', band: 'cwdm', tx: 1,   sens: -23,   ovl: -7,   reach: 70 },
    '10g-dwdm': { label: '10G DWDM (APD, 80 km)',            group: '10G',      kind: 'fiber', rate: 10, medium: 'SMF', band: 'dwdm', tx: 1,   sens: -24,   ovl: -7,   reach: 80 },
    '100g-lr4': { label: '100GBASE-LR4 (10 km)',             group: '100G+',    kind: 'fiber', rate: 100, medium: 'SMF', band: '1310', tx: 1,  sens: -10.6, ovl: 4.5,  reach: 10 },
    '100g-er4': { label: '100GBASE-ER4 (40 km)',             group: '100G+',    kind: 'fiber', rate: 100, medium: 'SMF', band: '1310', tx: 2,  sens: -20.9, ovl: -2.9, reach: 40 },
    '100g-zr':  { label: '100G ZR coherent (DWDM)',          group: '100G+',    kind: 'fiber', rate: 100, medium: 'SMF', band: 'dwdm', tx: -2, sens: -28,   ovl: 0,    reach: 120, coherent: true },
    '400g-zr':  { label: '400ZR coherent (DWDM)',            group: '100G+',    kind: 'fiber', rate: 400, medium: 'SMF', band: 'dwdm', tx: -10, sens: -20,  ovl: 0,    reach: 120, coherent: true },
    'oms':      { label: 'DWDM line span (amplified)',       group: 'DWDM line', kind: 'oms',  rate: 0,  medium: 'SMF', band: '1550', channels: 40, chRate: 100 },
    'circuit':  { label: 'Carrier / leased circuit',         group: 'Circuits', kind: 'circuit', rate: 1, medium: 'Circuit' },
    'subsea':   { label: 'Submarine cable capacity',         group: 'Circuits', kind: 'circuit', rate: 10, medium: 'Submarine' },
    'mw':       { label: 'Microwave hop',                    group: 'Radio',    kind: 'radio', rate: 1,  medium: 'Radio', reach: 50 }
  };

  var CWDM_GRID = [1270, 1290, 1310, 1330, 1350, 1370, 1390, 1410, 1430, 1450, 1470, 1490, 1510, 1530, 1550, 1570, 1590, 1610];

  /* ITU-T G.694.1 100 GHz channels C21..C60 */
  var DWDM_GRID = [];
  for (var c = 21; c <= 60; c++) DWDM_GRID.push({ ch: 'C' + c, thz: (190 + c / 10).toFixed(1), nm: (299792.458 / (190 + c / 10)).toFixed(2) });

  var DEFAULT_SETTINGS = {
    attn850: 3.0,     // dB/km MMF
    attn1310: 0.35,   // dB/km SMF
    attn1550: 0.25,   // dB/km SMF
    connLoss: 0.5,    // dB per mated connector pair
    spliceLoss: 0.1,  // dB per fusion splice
    spliceEveryKm: 4, // cable reel length used when splices are left on auto
    muxLoss: 2.5,     // dB per passive CWDM mux/demux the link terminates on
    margin: 3,        // dB repair/ageing margin required
    maxSpanLoss: 25,  // dB, amplified DWDM span
    p2pPool: '10.255.0.0/24',
    loopPool: '10.0.0.0/24',
    linkColor: 'status',
    nodeColor: 'type',      // device colour on the canvas: type, or system (MINDEFNet / NWC / other groups)
    linkStyle: 'straight',
    iconSize: 'm',          // device icon size on the canvas: s, m or l
    basemap: '',
    showLocations: false,   // real-location dots and leader lines on the map (Locations checkbox)
    mapK: 0,
    mapLng0: 0,
    mapLat0: 0,
    mapX0: 0,
    mapY0: 0,
    snap: true
  };

  window.NX_CATALOG = { TYPES: TYPES, OPTICS: OPTICS, ICON: ICON, CWDM_GRID: CWDM_GRID, DWDM_GRID: DWDM_GRID, DEFAULT_SETTINGS: DEFAULT_SETTINGS };
})();
