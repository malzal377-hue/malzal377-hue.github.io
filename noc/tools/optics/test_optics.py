"""Tests for the DWDM optics parsers: python3 -m unittest test_optics (run from this folder)."""
import json, os, subprocess, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import optics_common as oc
import huawei_dwdm_optics as hw
import nokia_dwdm_optics as nk

HERE = os.path.dirname(os.path.abspath(__file__))
S = lambda n: os.path.join(HERE, 'samples', n)


class Helpers(unittest.TestCase):
    def test_channel_names(self):
        self.assertEqual(oc.channel_name(193.4), 'C34')
        self.assertEqual(oc.channel_name(193.45), 'C34.5')
        self.assertEqual(oc.channel_name(193.4125), '193.4125 THz')

    def test_frequency_units(self):
        for v in ('193400000', '193400', '193.4', '1550.12'):
            self.assertAlmostEqual(oc.freq_thz(v), 193.4, places=3, msg=v)
        self.assertIsNone(oc.freq_thz('42'))

    def test_port_map(self):
        self.assertEqual(oc.map_port('1-3-L1', {'1-3-L1': 'LINE-IPH'}), 'LINE-IPH')
        self.assertEqual(oc.map_port('1-9-L1', {r'^1-(\d+)-L1$': r'LINE-\1'}), 'LINE-9')
        self.assertEqual(oc.map_port('x', {}), 'x')

    def test_vendor_port_normalization(self):
        self.assertEqual(hw.normalize('1-11-1(IN/OUT)'), '1-11-1')
        self.assertEqual(nk.normalize('OCH-1-3-L1-9340'), '1/3/L1')
        self.assertEqual(nk.normalize('1/3/L1'), '1/3/L1')


class OpenConfig(unittest.TestCase):
    def setUp(self):
        self.ch = oc.parse_openconfig([open(S('openconfig-transponder.xml'), 'rb').read(), open(S('openconfig-roadm-ocm.xml'), 'rb').read()])

    def test_transponder_channels_with_fec(self):
        t = [c for c in self.ch if c['source'] == 'terminal-device']
        self.assertEqual(len(t), 2)  # the FAN component has no optical-channel and is skipped
        c34 = t[0]
        self.assertEqual((c34['channel'], c34['port'], c34['tx_dbm'], c34['rx_dbm']), ('C34', '1-3-L1', 0.92, -10.41))
        self.assertEqual(c34['pre_fec_ber'], 2.1e-06)
        self.assertEqual(c34['q_db'], 10.2)

    def test_ocm_channels_and_los(self):
        m = [c for c in self.ch if c['source'] == 'channel-monitor']
        self.assertEqual([c['channel'] for c in m], ['C34', 'C35'])
        self.assertEqual(m[0]['port'], '1-8-LINE-IN')
        self.assertEqual(m[1]['oper'], 'down')  # -40 dBm is loss of signal


class NmsExports(unittest.TestCase):
    def test_huawei_long_export_takes_latest_value(self):
        ch = oc.parse_nms_csv(open(S('nce-pm-long.csv')).read(), ne='ROADM-KUL-01', normalize=hw.normalize)
        self.assertEqual(len(ch), 2)
        c34 = [c for c in ch if c['channel'] == 'C34'][0]
        self.assertEqual((c34['port'], c34['rx_dbm'], c34['tx_dbm'], c34['osnr_db'], c34['pre_fec_ber']), ('1-11-1', -10.6, 0.9, 21.8, 2e-06))

    def test_nokia_wide_export(self):
        ch = oc.parse_nms_csv(open(S('wavesuite-pm-wide.csv')).read(), ne='ROADM-PEN-01', normalize=nk.normalize)
        self.assertEqual([c['channel'] for c in ch], ['C34', 'C35', 'C50'])
        self.assertEqual(ch[2]['oper'], 'down')
        self.assertNotIn('osnr_db', ch[2])

    def test_missing_port_column(self):
        with self.assertRaises(ValueError):
            oc.parse_nms_csv('a,b,c\n1,2,3\n')


class Cli(unittest.TestCase):
    def test_script_prints_feed_json(self):
        out = subprocess.run([sys.executable, os.path.join(HERE, 'nokia_dwdm_optics.py'), '--from-csv', S('wavesuite-pm-wide.csv'), '--port-filter', '^1/3/'],
                             capture_output=True, text=True, check=True)
        ch = json.loads(out.stdout)
        self.assertEqual(len(ch), 3)  # both nodes' 1/3/L1 channels
        self.assertTrue(all(c['port'] == '1/3/L1' for c in ch))

    def test_netconf_mode_needs_user(self):
        env = {k: v for k, v in os.environ.items() if k != 'NOC_NETCONF_USER'}
        out = subprocess.run([sys.executable, os.path.join(HERE, 'huawei_dwdm_optics.py'), '192.0.2.1'], capture_output=True, text=True, env=env)
        self.assertNotEqual(out.returncode, 0)


if __name__ == '__main__':
    unittest.main()
