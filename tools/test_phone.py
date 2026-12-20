"""Offline tests for live-capture discovery and SSH address selection."""
import unittest
from unittest.mock import MagicMock, patch

import phone


class DiscoveryTests(unittest.TestCase):
    def responses(self, *packets):
        self.enterContext(patch.object(phone, 'cached_phone', return_value=None))
        sock = MagicMock()
        sock.recvfrom.side_effect = [*packets, TimeoutError(), TimeoutError()]
        factory = MagicMock()
        factory.return_value.__enter__.return_value = sock
        self.enterContext(patch.object(phone.socket, 'socket', factory))
        self.enterContext(patch.object(phone, 'targets', return_value=['255.255.255.255']))
        return sock

    @patch('phone.CACHE')
    @patch('phone.neighbors', return_value={'10.1.2.8': 'other', '10.1.2.9': 'phone'})
    @patch('phone.healthy', side_effect=[False, True])
    def test_new_address(self, healthy, neighbors, cache):
        cache.read_text.return_value = '{"ip":"10.1.2.3","mac":"phone"}'
        self.assertEqual(phone.discover(), '10.1.2.9')
        self.assertEqual([c.args[0] for c in healthy.call_args_list], ['10.1.2.3', '10.1.2.9'])

    def test_source_address_and_duplicates(self):
        packet = (b'{"app":"live-capture","lan_ip":"192.168.1.3","port":8765}',
                  ('192.168.1.9', 8766))
        self.responses(packet, packet)
        self.assertEqual(phone.discover(), '192.168.1.9')

    def test_invalid_or_missing_replies(self):
        sock = self.responses((b'{', ('192.168.1.9', 8766)),
                              (b'{"app":"other"}', ('192.168.1.9', 8766)),
                              (b'{"app":"live-capture"}', ('127.0.0.1', 8766)),
                              (b'{"app":"live-capture"}', ('192.168.1.9', 8765)))
        with self.assertRaisesRegex(RuntimeError, '未发现'):
            phone.discover()
        self.assertEqual(sock.sendto.call_count, 2)

    def test_ambiguous_devices(self):
        self.responses(*[(b'{"app":"live-capture"}', (ip, 8766))
                         for ip in ('10.1.2.3', '10.1.2.4')])
        with self.assertRaisesRegex(RuntimeError, '多个'):
            phone.discover()

    @patch('phone.KNOWN')
    @patch('phone.PROFILE')
    @patch('phone.discover', side_effect=['10.1.2.3', '10.1.2.4'])
    def test_rediscover_and_pin(self, discover, profile, known):
        for target, ip in [('auto', '10.1.2.3'), ('v20', '10.1.2.4')]:
            cmd = phone.export_command(target)
            self.assertEqual(cmd[-1], ip)
            self.assertIn('StrictHostKeyChecking=yes', cmd)
            self.assertIn('HostKeyAlias=live-archive-phone', cmd)
            self.assertNotIn('v20', cmd)


if __name__ == '__main__':
    unittest.main()
