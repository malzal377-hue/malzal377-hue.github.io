# NetcomX Network Designer

A browser-based designer for **IP/MPLS, DWDM, CWDM and microwave** networks, served from `/netcomx/`.
You draw the topology, and NetcomX checks it. It works out optical link budgets, plans IP addressing, finds single points of failure and diverse paths, and builds a bill of materials.

It is an installable web app (PWA) with no external dependencies, and it works offline. Designs are saved in your browser's local storage and are never uploaded. To back up a design or move it to another device, export it as JSON.

## Working with the canvas
- **Add devices**: drag one from the palette onto the canvas, or tap it to add it at the centre of the view.
  - IP/MPLS: core router, edge router, L3 switch, L2 switch, firewall.
  - Transport: DWDM ROADM, DWDM amplifier (ILA), passive CWDM mux, link encryptor, microwave radio.
  - Endpoints: server, wireless AP, ISP/cloud.
- **Connect devices**: drag from a device's **+** handle onto another device, or use the Link tool (`L`) and click two devices.
  NetcomX picks a sensible default for each link: CWDM optics on mux ports, a passive span between muxes, an amplified line between ROADMs, 100G between core routers.
- **Sites**: give devices the same *Site* and they are grouped in a labelled box.
- **Systems**: each device's *System / group* puts it in a system. Any name containing MINDEF counts as **MINDEFNet** and `NWC` or *Network Convergence* counts as **NWC**; other names are systems of their own. Set *Devices by* to *System* to colour devices by system (MINDEFNet blue, NWC orange, others in their own colours, none grey), and *Links by: System* to colour links inside one system. The legend counts the devices in each system; click one to show only that system and fade the rest.
- **Edit**: select a device or link to edit it in **Properties**. Shift+drag selects several items; you can then align, distribute, set a site or change the optic on all of them.
- **Arrange** (`A`): rearranges the devices so that nothing overlaps. Connected devices stay together, labels don't collide and links are routed off other devices. Select two or more devices first to arrange only those. Undo puts everything back.
- **Devices** (`D`): a table of every device where you can edit name, location, group, site, latitude/longitude and management IP in place, filter by text, or show only devices missing coordinates. Changes can be undone.
- **Coordinates**: in Properties, type latitude and longitude, or paste `lat, lng` as Google Maps copies it into either box. *Pick on map* sets them by clicking the Malaysia map (and moves the device there); *Open in Google Maps* checks the spot in your browser.
- **Locations** (shown with the map): each device's real latitude/longitude is a small gray dot, joined to the device by a dashed line when Arrange had to move it aside. They are off by default: tick *Locations* to show them. The selected device's location is always shown in blue. Map labels and dots stay the same size on screen at any zoom.
- **Map scale**: Geographic layout picks a scale from how close the sites are, so crowded towns (Kuala Lumpur, Penang) keep each icon within about a kilometre of its real location instead of spreading tens of km. Zoomed far out, devices show as coloured dots and links stay visible; zoom in to see icons and names.
- **Icons** (toolbar): Small, Medium (default) or Large device icons. Names stay full size and readable; the setting is saved with the design.
  - *Tree layout (map order)*: a compact mind-map. The centre device is in the middle with one column per level, and branches to the west go left and to the east go right, ordered north to south. Branches pack into each other's empty rows, and the two sides are balanced by height. Links are drawn as right-angle elbows. Select one device first to make it the centre.
  - *Tidy layout*: untangles the current drawing into a clear tree or mesh with straight links.
  - *Geographic layout (Malaysia map)*: puts devices at their real latitude/longitude on a map of Malaysia with state borders. Devices in the same town are spread just enough not to overlap, and a dot with a faint line marks each exact location. The **Map** checkbox shows or hides the map.
- **View**: drag empty canvas to pan. The mouse wheel or a trackpad pinch zooms at the pointer, Shift+wheel or a sideways swipe pans, and `F` fits the design. *Links by* colours links by budget status, medium, capacity or system. *Lines* switches between straight and elbow links.
- **Keyboard**: `Delete`, `Ctrl+D` duplicate, `Ctrl+Z` / `Ctrl+Shift+Z` undo and redo, arrow keys to nudge. Press `?` in the app for the full list.

## Link budgets
Every fibre link is budgeted as:

> Rx = Tx − (km × dB/km + connectors × 0.5 dB + splices × 0.1 dB + CWDM mux loss)

The margin is Rx minus the receiver sensitivity. Each link is marked **OK**, **Check** or **Fail**. It is checked for:
- margin below the repair/ageing allowance (3 dB by default);
- received power above the receiver's overload point (NetcomX suggests an attenuator);
- length beyond the optic's rated reach;
- multimode fibre runs that are too long.

When splices are left on *auto*, NetcomX adds one splice per cable reel (every 4 km by default).

**CWDM channels are budgeted end to end.** Take a client port such as router → mux on 1550 nm. NetcomX follows that channel through the passive span(s) and the far mux to the far-end port on the same wavelength. The budget then covers both mux insertion losses and all the fibre on the way. The span itself lists the wavelengths it carries. Wavelength clashes on a mux, open channels and non-CWDM optics on mux ports are all reported.

**DWDM line spans** (ROADM ↔ ILA ↔ ROADM) are checked against the maximum amplified span loss (25 dB by default) plus the margin.

Optic power levels in `catalog.js` are typical planning values. Check the datasheet for the exact module you deploy. You can override Tx and sensitivity on any link, and every loss assumption is a setting of the design (deselect everything to see them).

## Checks, resilience, IP plan and BOM
- **Checks**: budget failures, ports over capacity, unconnected devices, duplicate names, duplicate or invalid IPs, CWDM wavelength clashes, islands, single points of failure and the impact of simulated failures. Click an item to jump to it.
- **Resilience**:
  - Finds the best path between two devices by distance, hops or latency, and a diverse backup path that avoids the primary's links (and its transit devices where possible).
  - Lists every device and link whose loss would split the network.
  - Alt+click a link, or tick *Simulate failure* on a link or device, to take it down. Checks then shows which devices are cut off.
- **IP plan**: gives routed devices a /32 loopback and every routed link a /31, from pools you choose. Use a *Logical service* link to give two routers an IP adjacency across CWDM/DWDM transport.
- **BOM**: devices by type and model, optics (one per active link end; passive mux ports need none), single-mode and multimode fibre, copper, connector pairs and splices.

## Templates
Templates add a starting topology to the current design:
- core ring;
- hub and spoke;
- CWDM point-to-point;
- DWDM line with an in-line amplifier;
- campus/data centre.

## Import and export
- **Design file (JSON)**: the whole design. Import it on any device. Imported files are checked and cleaned, and never replace an existing design.
- **Diagram**: SVG for documents or Visio/draw.io, or a high-resolution PNG.
- **CSV**:
  - link schedule: ports, optic, wavelength, length, loss, expected Rx, margin, status and circuit ID;
  - bill of materials;
  - IP plan.

**Network-map JSON** (files with `nodes` holding `id/type/name/x/y/lat/lng` and `links` holding `from/to/capacity/medium`) can also be imported. NetcomX converts them:
- Device types: Router → edge router, Edge → L2 switch, DWDM → ROADM, CWDM → CWDM mux, CLS → cable landing station.
- Positions: taken from the saved diagram placements, otherwise from the map x/y.
- Links: each keeps its capacity and straight-line length (`distanceKm`) and becomes a carrier circuit (submarine cable or microwave where the medium says so). Carrier circuits have no optical budget until you set a real optic or span.
- Kept in each device's notes: coordinates, group, location and source notes.
- After the import, a report shows how each type was mapped.
- A device's system is read from `group` (or `system`/`network`). When the file has systems, *Devices by* switches to *System* and the report lists how many devices each system has.

This site is public, so keep sensitive details such as real management IPs and circuit references in exported files. Don't commit them to this repository.

## Desktop app
A Windows, macOS and Linux desktop edition is in [`netcomx-desktop/`](../netcomx-desktop/README.md). It runs fully offline and keeps designs on the computer, which suits sensitive network data.

## Files
| File | Purpose |
|---|---|
| `index.html`, `app.css`, `app.js` | User interface |
| `catalog.js` | Device types, optics and default loss assumptions |
| `engine.js` | Link budgets, graph analysis, IP plan, validation and BOM (no DOM; runs in Node) |
| `basemap-my.js` | Malaysia base map: country and state outlines from [Natural Earth](https://www.naturalearthdata.com/) 1:10m (public domain), clipped and simplified |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and installation |
| `tools/engine_test.js` | Engine checks: `node netcomx/tools/engine_test.js` |
