"""Offline checks for the reusable Edge gate."""

import io
import json
import runpy
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, call, patch

gate = runpy.run_path(
    str(Path(__file__).resolve().parents[2] / "scripts/cribl-edge-gate.py")
)


class GateTests(unittest.TestCase):
    @patch.dict("os.environ", {"CRIBL_USERS_FILE": "users.json"})
    @patch("subprocess.run")
    def test_password_setup_is_silent(self, run):
        run.return_value.returncode = 0
        run.return_value.stdout = '{"username":"admin"}'
        output = io.StringIO()
        with redirect_stdout(output), redirect_stderr(output):
            gate["set_random_admin_password"]()
        self.assertEqual(output.getvalue(), "")
        self.assertEqual(run.call_args.kwargs["stdout"], gate["subprocess"].DEVNULL)

    def test_capture_requires_exact_pack_and_source(self):
        client = Mock()
        capture = client.system.captures.create
        for other in (
            "file:other.logs",
            "file:logs",
            "exec:pack.logs",
            "file:pack.other",
        ):
            with self.subTest(other=other):
                capture.return_value = [{"__inputId": other}]
                self.assertIsNone(
                    gate["capture_one_event"](client, "pack", "file", "logs", 60)
                )
        capture.return_value = [{"__inputId": "file:pack.logs"}]
        self.assertEqual(
            gate["capture_one_event"](client, "pack", "file", "logs", 60),
            "file:pack.logs",
        )
        self.assertEqual(
            capture.call_args.kwargs["filter_"], '__inputId === "file:pack.logs"'
        )

    def test_file_capture_requires_the_seed_marker(self):
        client = Mock()
        capture = client.system.captures.create
        event = {"__inputId": "file:pack.logs"}
        for fields in ({}, {"edge_gate": "old"}, {"_raw": "other entry"}, {"_raw": {}}):
            with self.subTest(fields=fields):
                capture.return_value = [{**event, **fields}]
                self.assertIsNone(
                    gate["capture_one_event"](
                        client, "pack", "file", "logs", 60, "seed"
                    )
                )
        for fields in ({"edge_gate": "seed"}, {"_raw": '{"edge_gate":"seed"}'}):
            with self.subTest(fields=fields):
                capture.return_value = [{**event, **fields}]
                self.assertEqual(
                    gate["capture_one_event"](
                        client, "pack", "file", "logs", 60, "seed"
                    ),
                    "file:pack.logs",
                )
        self.assertIn('edge_gate === "seed"', capture.call_args.kwargs["filter_"])

    @patch.dict("os.environ", {"FILE_SEED_PATH": "/var/log/system.log"})
    @patch("subprocess.run")
    def test_file_seeds_repeat_with_one_marker_until_capture_stops(self, run):
        stop = Mock()
        stop.wait.side_effect = [False, False, True]
        failures = []
        gate["seed_file_until_capture"]("seed", stop, failures)
        self.assertEqual(stop.wait.call_args_list, [call(5), call(10), call(10)])
        self.assertEqual(run.call_count, 2)
        for invocation in run.call_args_list:
            self.assertEqual(
                invocation.args[0], ["sudo", "-n", "tee", "-a", "/var/log/system.log"]
            )
            self.assertEqual(
                json.loads(invocation.kwargs["input"])["edge_gate"], "seed"
            )
            self.assertEqual(invocation.kwargs["timeout"], 10)
            self.assertTrue(invocation.kwargs["check"])
        self.assertEqual(failures, [])

    @patch.dict("os.environ", {"FILE_SEED_PATH": "/var/log/system.log"})
    @patch("subprocess.run")
    def test_file_seed_timeout_returns_only_the_error_type(self, run):
        stop = Mock()
        stop.wait.return_value = False
        failures = []
        run.side_effect = gate["subprocess"].TimeoutExpired("private details", 10)
        gate["seed_file_until_capture"]("seed", stop, failures)
        self.assertEqual(failures, ["TimeoutExpired"])
        run.assert_called_once()

    @patch("threading.Thread")
    @patch("threading.Event")
    def test_file_capture_stops_and_joins_seeder_on_failure(self, event, thread):
        client = Mock()
        capture = client.system.captures.create
        capture.side_effect = gate["RequestError"]("private details")
        error = io.StringIO()
        with redirect_stderr(error), self.assertRaises(SystemExit):
            gate["verify_captures"](
                client, "pack", [("file", "system", {"interval": 60})]
            )
        self.assertEqual(capture.call_args.kwargs["duration"], 150)
        self.assertIn("RequestError", error.getvalue())
        self.assertNotIn("private details", error.getvalue())
        event.return_value.set.assert_called_once_with()
        thread.return_value.join.assert_called_once_with()

    def test_complete_disabled_inventory(self):
        expected = {
            "a": {"type": "file", "disabled": True},
            "b": {"type": "exec", "disabled": True},
        }
        a = dict(expected["a"], id="a")
        b = dict(expected["b"], id="b")
        self.assertEqual(gate["check_inventory"](expected, [b, a]), {"a": a, "b": b})
        for installed in (
            [a],
            [a, b, b],
            [a, b, dict(b, id="extra")],
            [a, dict(b, disabled=False)],
            [a, dict(b, type="file")],
        ):
            with (
                self.subTest(installed=installed),
                redirect_stderr(io.StringIO()),
                self.assertRaises(SystemExit),
            ):
                gate["check_inventory"](expected, installed)
        expected["a"]["disabled"] = False
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            gate["check_inventory"](expected, [a, b])
