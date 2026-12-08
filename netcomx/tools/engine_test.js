/* Engine checks for NetcomX. Run: node netcomx/tools/engine_test.js */
'use strict';
global.window = global;
require('../catalog.js');
require('../engine.js');
var assert = require('assert');
var E = window.NX_ENGINE, S = Object.assign({}, window.NX_CATALOG.DEFAULT_SETTINGS);
function n(id, type) { return { id: id, type: type, name: id.toUpperCase(), x: 0, y: 0 }; }
function L(id, a, b, optic, km, extra) { return Object.assign({ id: id, a: a, b: b, optic: optic, km: km, conn: 2, splices: '' }, extra || {}); }
var pass = 0;
function t(name, fn) { fn(); pass++; console.log('ok  ' + name); }

t('10GBASE-LR over 8 km passes with margin', function () {
  var p = { settings: S, nodes: [n('a', 'core'), n('b', 'core')], links: [L('l', 'a', 'b', '10g-lr', 8)] };
  var b = E.budget(p.links[0], p);
  // 8 × 0.35 + 2 × 0.5 + 1 splice × 0.1 = 3.9 dB
  assert.strictEqual(b.loss, 3.9); assert.strictEqual(b.rx, -4.9); assert.strictEqual(b.status, 'ok');
});
t('reach and low margin are flagged', function () {
  var p = { settings: S, nodes: [n('a', 'core'), n('b', 'core')], links: [L('l', 'a', 'b', '10g-lr', 30)] };
  var b = E.budget(p.links[0], p);
  assert.strictEqual(b.status, 'warn');
  assert.ok(b.notes.some(function (x) { return /reach/.test(x); }));
});
t('short ZR link warns about receiver overload', function () {
  var p = { settings: S, nodes: [n('a', 'core'), n('b', 'core')], links: [L('l', 'a', 'b', '10g-zr', 3)] };
  assert.ok(E.budget(p.links[0], p).notes.some(function (x) { return /attenuator/.test(x); }));
});
t('CWDM client ports are budgeted end to end through both muxes', function () {
  var p = { settings: S, nodes: [n('r1', 'core'), n('r2', 'core'), n('m1', 'cwdm'), n('m2', 'cwdm')],
    links: [L('c1', 'r1', 'm1', '10g-cwdm', 0.01, { lambda: '1550' }), L('s', 'm1', 'm2', 'span', 60), L('c2', 'm2', 'r2', '10g-cwdm', 0.01, { lambda: '1550' })] };
  var b = E.budget(p.links[0], p);
  assert.ok(b.channel && b.channel.complete);
  assert.deepStrictEqual(b.channel.links.map(function (l) { return l.id; }), ['c1', 's', 'c2']);
  assert.strictEqual(b.status, 'fail'); // 24.4 dB loss against a 24 dB budget
  assert.deepStrictEqual(E.spanChannels(p.links[1], p), [1550]);
  assert.strictEqual(E.budget(p.links[1], p).status, 'na');
});
t('open CWDM channel is reported', function () {
  var p = { settings: S, nodes: [n('r1', 'core'), n('m1', 'cwdm'), n('m2', 'cwdm')],
    links: [L('c1', 'r1', 'm1', '10g-cwdm', 0.01, { lambda: '1570' }), L('s', 'm1', 'm2', 'span', 10)] };
  var b = E.budget(p.links[0], p);
  assert.strictEqual(b.status, 'warn'); assert.ok(/does not reach/.test(b.notes.join()));
});
t('DWDM span over the amplifier budget fails', function () {
  var p = { settings: S, nodes: [n('a', 'roadm'), n('b', 'roadm')], links: [L('l', 'a', 'b', 'oms', 100)] };
  assert.strictEqual(E.budget(p.links[0], p).status, 'fail');
});
t('cut devices and bridges; parallel links are not bridges', function () {
  var p = { settings: S, nodes: [n('a', 'core'), n('b', 'core'), n('c', 'core'), n('d', 'edge')],
    links: [L('ab', 'a', 'b', '10g-lr', 1), L('bc', 'b', 'c', '10g-lr', 1), L('ca', 'c', 'a', '10g-lr', 1), L('cd', 'c', 'd', '10g-lr', 1), L('cd2', 'c', 'd', '10g-lr', 1)] };
  var r = E.cutsAndBridges(E.adjacency(p, { physical: true }).adj);
  assert.deepStrictEqual(Object.keys(r.cut), ['c']);
  assert.deepStrictEqual(Object.keys(r.bridges), []);
  p.links.pop();
  r = E.cutsAndBridges(E.adjacency(p, { physical: true }).adj);
  assert.deepStrictEqual(Object.keys(r.bridges), ['cd']);
});
t('diverse paths avoid primary links; failures isolate devices', function () {
  var p = { settings: S, nodes: [n('a', 'core'), n('b', 'core'), n('c', 'core'), n('d', 'edge')],
    links: [L('ab', 'a', 'b', '10g-lr', 1), L('bc', 'b', 'c', '10g-lr', 1), L('ca', 'c', 'a', '10g-lr', 5), L('cd', 'c', 'd', '10g-lr', 1)] };
  var r = E.diversePaths(p, 'a', 'c', 'km');
  assert.deepStrictEqual(r.primary.nodes, ['a', 'b', 'c']);
  assert.deepStrictEqual(r.backup.nodes, ['a', 'c']);
  p.links[3].failed = true;
  assert.deepStrictEqual(E.failureImpact(p).isolated, ['d']);
});
t('IP plan assigns /31s and /32s and skips used subnets', function () {
  var p = { settings: S, nodes: [n('a', 'core'), n('b', 'core'), n('c', 'l2sw')],
    links: [L('ab', 'a', 'b', '10g-lr', 1, { net: '10.255.0.0/31' }), L('ab2', 'a', 'b', '10g-lr', 1), L('ac', 'a', 'c', '10g-lr', 1)] };
  var r = E.assignIps(p, false);
  assert.strictEqual(p.links[1].net, '10.255.0.2/31');
  assert.ok(!p.links[2].net, 'no subnet towards an L2 switch');
  assert.strictEqual(p.nodes[0].loopback, '10.0.0.1/32');
  assert.strictEqual(r.assigned, 3);
  assert.deepStrictEqual(E.p2pAddrs(p.links[1]), ['10.255.0.2', '10.255.0.3', 31]);
});
t('validation catches duplicate IPs and wavelength clashes', function () {
  var p = { settings: S, nodes: [Object.assign(n('a', 'core'), { loopback: '10.0.0.1/32' }), Object.assign(n('b', 'core'), { loopback: '10.0.0.1/32' }), n('m', 'cwdm')],
    links: [L('am', 'a', 'm', '10g-cwdm', 0.01, { lambda: '1550' }), L('bm', 'b', 'm', '10g-cwdm', 0.01, { lambda: '1550' })] };
  var msgs = E.validate(p).map(function (i) { return i.sev + ' ' + i.msg; }).join('\n');
  assert.ok(/fail Duplicate IP 10\.0\.0\.1/.test(msgs));
  assert.ok(/1550 nm is used by two client ports/.test(msgs));
});
t('BOM counts one optic per active end', function () {
  var p = { settings: S, nodes: [n('r1', 'core'), n('r2', 'core'), n('m1', 'cwdm'), n('m2', 'cwdm')],
    links: [L('c1', 'r1', 'm1', '10g-cwdm', 0.01, { lambda: '1550' }), L('s', 'm1', 'm2', 'span', 20), L('c2', 'm2', 'r2', '10g-cwdm', 0.01, { lambda: '1550' }), L('x', 'r1', 'r2', '10g-lr', 2)] };
  var b = E.bom(p);
  assert.deepStrictEqual(b.optics.map(function (o) { return [o.label, o.qty]; }), [['10G CWDM (APD, 70 km) — 1550 nm', 2], ['10GBASE-LR (1310 nm, 10 km)', 2]]);
  assert.strictEqual(b.fiber.SMF, 22.02);
});
t('network-map JSON converts to a design', function () {
  var src = { title: 'Sample', diagramPages: [{ placements: [{ id: 'A', x: 100, y: 200 }] }],
    nodes: [{ id: 'A', type: 'Router', name: 'Site A', x: 1, y: 2, lat: 3.1, lng: 101.5, location: 'Region/Town', ip: '3.1, 101.5', group: 'G', provenance: 'demo', notes: '{"notes":"hello"}' },
      { id: 'B', type: 'CLS', name: 'Landing B', x: 5, y: 6, lat: 4, lng: 103, location: '', ip: '192.0.2.7', group: '', provenance: '', notes: '' },
      { id: 'C', type: 'Widget', name: 'C', x: 0, y: 0, lat: 0, lng: 0, location: '', ip: '', group: '', provenance: '', notes: '' }],
    links: [{ id: 'l1', from: 'A', to: 'B', name: 'Uplink', capacity: '300Mbps', medium: 'Fibre', notes: '{"distanceKm": 12.3456}' },
      { id: 'l2', from: 'B', to: 'C', name: '', capacity: '10Gbps', medium: 'Submarine Cable', notes: '' },
      { id: 'l3', from: 'A', to: 'C', name: '', capacity: '1Gbps', medium: 'Wireless', notes: '' }] };
  assert.ok(E.isNetworkMap(src));
  var d = E.fromNetworkMap(src);
  assert.deepStrictEqual([d.nodes[0].type, d.nodes[1].type, d.nodes[2].type], ['edge', 'cls', 'edge']);
  assert.deepStrictEqual([d.nodes[0].x, d.nodes[0].y, d.nodes[1].x], [100, 200, 5]);
  assert.strictEqual(d.nodes[0].mgmt, '', 'coordinates in the ip field are not an IP');
  assert.strictEqual(d.nodes[1].mgmt, '192.0.2.7');
  assert.deepStrictEqual([d.nodes[0].lat, d.nodes[0].lng, d.nodes[0].location, d.nodes[0].group], [3.1, 101.5, 'Region/Town', 'G'], 'details become editable fields');
  assert.ok(/hello/.test(d.nodes[0].notes) && !/Lat\/lng|Location:|Group:/.test(d.nodes[0].notes));
  assert.deepStrictEqual(d.links.map(function (l) { return [l.optic, l.rate, l.km]; }), [['circuit', '0.3', 12.35], ['subsea', '10', 0], ['mw', '1', 0]]);
  assert.strictEqual(d.report.unmapped, 1);
  var p = { settings: S, nodes: d.nodes, links: d.links };
  assert.strictEqual(E.budget(d.links[0], p).status, 'na');
  assert.strictEqual(E.linkRate(d.links[0]), 0.3);
  assert.deepStrictEqual(E.bom(p).circuits.map(function (c) { return c.label; }), ['Carrier / leased circuit 300M', 'Microwave hop 1G', 'Submarine cable capacity 10G']);
});
t('auto layout removes overlaps and keeps fixed devices still', function () {
  var nodes = [], links = [];
  for (var i = 0; i < 40; i++) nodes.push({ id: 'n' + i, name: 'Site number ' + i, x: (i % 3) * 5, y: 0, lat: 3 + (i % 7) * 0.01, lng: 101 + i * 0.002 });
  for (i = 1; i < 40; i++) links.push({ id: 'l' + i, a: 'n' + Math.floor((i - 1) / 3), b: 'n' + i });
  ['tidy', 'geo'].forEach(function (mode) {
    var pos = E.autoLayout(nodes, links, { mode: mode });
    assert.strictEqual(Object.keys(pos).length, 40);
    var pts = nodes.map(function (n) { return pos[n.id]; });
    for (var a = 0; a < pts.length; a++) for (var b = a + 1; b < pts.length; b++)
      assert.ok(Math.abs(pts[a].x - pts[b].x) >= 100 || Math.abs(pts[a].y - pts[b].y) >= 100, mode + ': devices ' + a + ' and ' + b + ' overlap');
  });
  var part = E.autoLayout(nodes, links, { mode: 'tidy', move: ['n5', 'n6'] });
  assert.deepStrictEqual(Object.keys(part).sort(), ['n5', 'n6']);
});

t('tree layout puts west branches left, east right and north on top', function () {
  var nodes = [{ id: 'c', name: 'Centre', x: 0, y: 0, lat: 3, lng: 102 }, { id: 'w', name: 'West', x: 0, y: 0, lat: 3, lng: 100 },
    { id: 'e1', name: 'East north', x: 0, y: 0, lat: 5, lng: 104 }, { id: 'e2', name: 'East south', x: 0, y: 0, lat: 1, lng: 104 },
    { id: 'w2', name: 'Far west', x: 0, y: 0, lat: 3, lng: 99 }];
  var links = [{ a: 'c', b: 'w' }, { a: 'c', b: 'e1' }, { a: 'c', b: 'e2' }, { a: 'w', b: 'w2' }];
  var pos = E.autoLayout(nodes, links, { mode: 'tree', root: 'c' });
  assert.ok(pos.w.x < pos.c.x && pos.w2.x < pos.w.x, 'west branch goes left, one column per level');
  assert.ok(pos.e1.x > pos.c.x && pos.e1.x === pos.e2.x, 'east branch goes right in one column');
  assert.ok(pos.e1.y < pos.e2.y, 'north above south');
  assert.strictEqual(pos.w.y, pos.w2.y);
});
t('map layout puts devices at their projected lat/lng and spreads devices in the same town', function () {
  var nodes = [{ id: 'kl', name: 'KL', x: 0, y: 0, lat: 3.14, lng: 101.69 }, { id: 'kl2', name: 'KL 2', x: 0, y: 0, lat: 3.14, lng: 101.69 },
    { id: 'jb', name: 'JB', x: 0, y: 0, lat: 1.49, lng: 103.74 }, { id: 'kk', name: 'KK', x: 0, y: 0, lat: 5.98, lng: 116.07 }];
  var proj = E.mapProjection(nodes, { origin: { x: 0, y: 0 } });
  var pos = E.autoLayout(nodes, [{ a: 'kl', b: 'jb' }, { a: 'kl', b: 'kk' }], { mode: 'map', proj: proj, snap: false });
  var q = E.project(proj, 1.49, 103.74);
  assert.ok(Math.abs(pos.jb.x - q.x) < 1 && Math.abs(pos.jb.y - q.y) < 1, 'a lone site stays on its coordinates');
  assert.ok(pos.kk.x > pos.jb.x && pos.kk.y < pos.jb.y, 'Kota Kinabalu is east and north of Johor Bahru');
  assert.ok(Math.abs(pos.kl.x - pos.kl2.x) >= 80 || Math.abs(pos.kl.y - pos.kl2.y) >= 100, 'two devices in one town do not overlap');
});
t('MINDEFNet and Network Convergence (NWC) are recognised however they are written', function () {
  ['MINDEFNet', 'MINDEF Net', 'mindefnet', 'MINDEF'].forEach(function (g) { assert.strictEqual(E.systemOf(g), 'MINDEFNet', g); });
  ['NWC', 'nwc', 'Network Convergence', 'Network Convergence (NWC)', 'NETWORK_CONVERGENCE'].forEach(function (g) { assert.strictEqual(E.systemOf(g), 'NWC', g); });
  assert.strictEqual(E.systemOf('  Army  '), 'Army');
  assert.strictEqual(E.systemOf(''), ''); assert.strictEqual(E.systemOf(null), '');
  assert.strictEqual(E.systemOf('ANWCX'), 'ANWCX', 'NWC only as a word');
});
t('network-map import keeps each device\'s system and counts them', function () {
  var r = E.fromNetworkMap({ title: 'T', nodes: [{ id: 'a', type: 'router', group: 'MINDEFNet' }, { id: 'b', type: 'router', system: 'Network Convergence' }, { id: 'c', type: 'router', group: 'NWC' }, { id: 'd', type: 'router' }],
    links: [{ id: 'l1', from: 'a', to: 'b' }] });
  assert.deepStrictEqual(r.nodes.map(function (x) { return x.group; }), ['MINDEFNet', 'Network Convergence', 'NWC', '']);
  assert.deepStrictEqual(r.report.systems, { MINDEFNet: 1, NWC: 2 });
});
console.log('\n' + pass + ' checks passed');
