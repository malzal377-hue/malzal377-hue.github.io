/* Equipment shipped with the NOC: the starting register for every browser.
   Each device stays "Not reporting" until the collector (tools/noc_collector.py) reports the
   same name. Edit this file to change the equipment list for everyone; edits made in the app
   are kept per browser on top of it.
   This site is public: do not put management IPs, credentials or circuit details here.
   Add those in the collector's devices.json, which stays on your server. */
window.NOC_EQUIPMENT = {
  sites: {
    MDF: 'Mindef, Kuala Lumpur',
    PTLL: 'Pangkalan TLDM Lumut'
  },
  devices: [
    { name: 'CWDM-MDF-01', type: 'CWDM', site: 'MDF' },
    { name: 'CWDM-PTLL-01', type: 'CWDM', site: 'PTLL' }
  ]
};
