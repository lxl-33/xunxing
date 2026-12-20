"""Exercise phone pairing without network, real credentials or a connected phone."""
import io
import os
from pathlib import Path
import runpy
import sys
import tempfile
import unittest
from unittest.mock import patch


class PairingTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.enterContext(patch.dict(os.environ, XDG_CONFIG_HOME=directory.name))
        self.enterContext(patch('sys.stdout', new_callable=io.StringIO))
        self.output = self.enterContext(patch('subprocess.check_output'))
        self.run = self.enterContext(patch('subprocess.run'))
        self.run.return_value.returncode = 1  # no existing SSH control socket
        self.https = self.enterContext(patch('http.client.HTTPSConnection'))
        self.http = self.enterContext(patch('http.client.HTTPConnection'))
        for transport in self.https, self.http:
            reply = transport.return_value.getresponse.return_value
            reply.status = 400
            reply.read.return_value = b'{"error":"invalid_body"}'
        self.token = 'ab' * 32
        self.output.side_effect = ['phone\n', self.token + '\n', 'UsbFfs tcp:48787 tcp:48787\n']

    def pair(self, host, mode='remote'):
        config = f'[features.aiChat]\nremoteHost = "{host}"'
        with patch.object(Path, 'read_text', return_value=config), patch.object(sys, 'argv', ['phone-ai.py', 'adb', mode]):
            runpy.run_path(str(Path(__file__).with_name('phone-ai.py')))

    def check_token(self, prefix):
        self.assertEqual(self.run.call_args.args[0][:4], ['adb', '-s', 'phone', 'shell'])
        self.assertEqual(self.run.call_args.kwargs['input'], (prefix + self.token).encode())

    def test_https(self):
        self.pair('xunxing.space')
        self.assertEqual(self.output.call_args.args[0][-2:], ['xunxing', 'cat /etc/fieldsky/client.token'])
        self.https.assert_called_once_with('xunxing.space', timeout=15)
        self.https.return_value.request.assert_called_once_with('POST', '/v1/sky', '{}', {
            'Authorization': 'Bearer ' + self.token, 'Content-Type': 'application/json'})
        self.check_token('xunxing:')

    def test_legacy_https(self):
        self.pair('i-love-ai-api.top')
        self.https.assert_called_once_with('i-love-ai-api.top', timeout=15)
        self.check_token('remote:')

    def test_new_tunnel_does_not_reuse_old_loopback_or_socket(self):
        self.pair('xunxing.space', 'tunnel')
        forward = self.run.call_args_list[1].args[0]
        self.assertEqual(forward[-2:], ['127.0.0.1:48788:127.0.0.1:8787', 'xunxing'])
        self.assertIn('sky-48788-', forward[forward.index('-S') + 1])
        self.http.assert_called_once_with('127.0.0.1', 48788, timeout=15)
        self.assertEqual(self.run.call_args_list[2].args[0][-2:], ['tcp:48788'] * 2)
        self.check_token('xunxing-tunnel:')

    def test_legacy_tunnel(self):
        self.pair('i-love-ai-api.top', 'tunnel')
        self.http.assert_called_once_with('127.0.0.1', 48787, timeout=15)
        self.check_token('tunnel:')

    def test_untrusted_host_is_rejected_before_ssh(self):
        with self.assertRaises(SystemExit):
            self.pair('xunxing.space.invalid')
        self.output.assert_not_called()
        self.run.assert_not_called()

    def test_failed_probe_preserves_pairing(self):
        self.https.return_value.getresponse.return_value.status = 401
        with self.assertRaises(SystemExit):
            self.pair('xunxing.space')
        self.run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
