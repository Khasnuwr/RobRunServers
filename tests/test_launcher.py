"""Test the local updater without opening a browser, port or network connection."""
import importlib.util
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

spec = importlib.util.spec_from_file_location('launcher', Path(__file__).resolve().parents[1]/'Start-Tracker.py')
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


class LauncherTests(unittest.TestCase):
    def test_fresh_copy_waits_and_stale_or_missing_copy_fetches_now(self):
        with patch.object(launcher, 'OUTPUT') as out, patch.object(launcher.time, 'time', return_value=10000):
            out.read_text.return_value = '{"fetched": 9900}'
            self.assertEqual(launcher.first_delay(), 500)
            for data in ['{"fetched": 100}', '{}', 'bad file', '{"fetched": 11000}']:
                out.read_text.return_value = data
                self.assertEqual(launcher.first_delay(), 0)
            out.read_text.side_effect = FileNotFoundError()
            self.assertEqual(launcher.first_delay(), 0)

    def test_retries_after_failure_and_accounts_for_fetch_duration(self):
        stopped = Mock()
        stopped.wait.side_effect = [False,False,True]
        with patch.object(launcher, 'first_delay', return_value=0), \
             patch.object(launcher, 'refresh', side_effect=[RuntimeError("test"),None]) as refresh, \
             patch.object(launcher.time, 'monotonic', side_effect=[10,20,610,710]):
            launcher.run_updates(stopped)
        self.assertEqual(refresh.call_count, 2)
        self.assertEqual([c.args[0] for c in stopped.wait.call_args_list], [0,590,500])
