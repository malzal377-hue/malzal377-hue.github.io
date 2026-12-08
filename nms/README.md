# FiberNMS: Fibre, DWDM and CWDM Network Management

A network management system for the **physical fibre plant, DWDM/CWDM optical layer and service routes**, served from `/nms/`.
It is an installable web app (PWA) with no external dependencies. All data is kept in the browser (localStorage); use *Data & settings* to export or import a JSON backup.

It is the inventory and provisioning side of the toolset. Live traffic and optical readings stay in [NOC Transport Monitor](../noc/), and green-field design stays in [NetcomX Designer](../netcomx/).

## What it manages
| Layer | Objects | What you can do |
|---|---|---|
| Physical | **Sites** (POP, data centre, exchange, ILA hut, customer) and **fibre cables** (length, strand count, ITU-T fibre type, installation, SRLG / shared duct) | Add, edit and delete them, view a per-strand map by buffer tube (TIA-598 colours), reserve or mark strands faulty, and see span loss at 1310/1550 nm and chromatic dispersion |
| Optical | **DWDM and CWDM line systems** on a strand pair over one or more cables. Grids: CWDM 18/8 ch, DWDM 40/48 ch at 100 GHz, DWDM 96 ch at 50 GHz | Route them automatically or *via* named sites, then set the mux/demux loss, amplifier gain (or `auto`) and dispersion compensation (or `auto`). Each system has a channel plan where you can reserve channels. The *Wavelength plan* page shows a matrix across all systems |
| Services | **Dark fibre** (strand pair end to end), **CWDM λ** and **DWDM λ** | The route planner finds the shortest path, allocates strands or a continuous wavelength (first fit), and adds 1+1 protection that is cable- and SRLG-diverse. You also get a link budget per optical section, a re-route action, and planned vs. active states |
| Faults | Fibre cuts, maintenance, alarms | *Impact analysis* shows what a cut would take down before you report it. Reporting a cut switches protected services to protection, takes the rest down and raises alarms. Restoring reverts them. Everything goes to the event log |

## Routing rules
- **Dark fibre**: shortest path by km over cables that are in service and have a free strand pair. Where it can, the same pair numbers are used end to end.
- **Wavelengths**: the shortest path over line systems of the same technology. The wavelength must be free on every system along the path (wavelength continuity, no conversion). Ties go to the lowest channel (first fit). A lambda can add or drop only at a system's terminals, so a site a system passes through (e.g. an ILA hut) is express.
- **Protection (1+1)**: the protection path shares no cable and no SRLG with the working path. If no diverse path exists, the planner says so, and the service can be created unprotected.

## Link budget model
Each optical section is checked: the whole route for dark fibre, or each WDM line system for a wavelength:

`loss = fibre attenuation × km + splices × splice loss + 2 connectors per cable + mux/demux IL + ageing margin − amplifier gain`

`margin = optic Tx(min) − Rx sensitivity − loss`. A section passes when the margin is at least the required margin (3 dB by default) and the residual chromatic dispersion is within the optic's tolerance. Splice loss, connector loss, ageing margin, required margin and the fill warning threshold can be changed under *Data & settings*.
The optics catalogue holds typical worst-case planning values. Check them against your module datasheets. This is a planning estimate, not an OSNR or non-linear simulation.

## Sample network
On first load the app opens a **fictional** Peninsular Malaysia backbone: 12 sites, 17 cables, 10 DWDM and 4 CWDM systems, and 15 services. Two of them are deliberate examples: 10G NRZ on the uncompensated IPH–KBR system fails its dispersion check, and a 10G ER dark fibre has a marginal budget. Use *Data & settings → Start an empty network* to begin with your own data.
This site is public, so the app never sends data anywhere. Keep real circuit IDs and customer details in your exported JSON, not in this repository.

## Files
- `engine.js`: grids, path computation (Dijkstra), strand and channel allocation, protection, budgets, impact analysis and alarms. It has no DOM code, so it also runs under Node.
- `seed.js`: the sample network, built through the engine.
- `app.js`, `app.css`, `index.html`: the user interface. `sw.js` and `manifest.webmanifest` make it work offline and installable.
