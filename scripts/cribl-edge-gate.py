#!/usr/bin/env python3
import json
import os
import secrets
import subprocess
import sys
import threading
import time
from pathlib import Path
from uuid import uuid4

import yaml
from cribl_control_plane import CriblControlPlane, models
from cribl_control_plane.errors import CriblControlPlaneError, NoResponseError
from httpx import RequestError

ADMIN_USER = "admin"
SDK_OPTIONS = {"retries": None, "timeout_ms": 10000}
SDK_ERRORS = (CriblControlPlaneError, NoResponseError, RequestError)


def fail(message):
    print(f"::error::{message}", file=sys.stderr, flush=True)
    raise SystemExit(1)


def check_inventory(expected, installed):
    if not isinstance(expected, dict) or not expected:
        fail("The caller must declare Sources in default/inputs.yml.")
    sources = {}
    for source in installed:
        source_id = source.get("id")
        if source_id not in expected or source_id in sources:
            fail(f"Unexpected or duplicate installed Source: {source_id}.")
        if source.get("type") != expected[source_id]["type"]:
            fail(f"Source {source_id} loaded with a different type.")
        if (
            source.get("disabled") is not True
            or expected[source_id].get("disabled") is not True
        ):
            fail(f"Source {source_id} must be disabled in the pack and after install.")
        sources[source_id] = source
    if missing := expected.keys() - sources.keys():
        fail(f"Missing installed Sources: {sorted(missing)}.")
    return sources


def installed_sources(client, pack_id):
    page = client.packs.sources.list(pack=pack_id, **SDK_OPTIONS)
    while page is not None:
        for source in page.result.items or []:
            yield source.model_dump(mode="json", by_alias=True, exclude_unset=True)
        page = page.next()


def capture_one_event(client, pack_id, source_type, source_id, seconds, marker=None):
    expected_id = f"{source_type}:{pack_id}.{source_id}"
    filter_ = f"__inputId === {json.dumps(expected_id)}"
    if marker:
        literal = json.dumps(marker)
        filter_ += f" && (edge_gate === {literal} || (typeof _raw === 'string' && _raw.includes({literal})))"
    stream = client.system.captures.create(
        duration=seconds,
        filter_=filter_,
        level=models.CaptureLevel.BEFORE_PRE_PROCESSING_PIPELINE,
        max_events=1,
        retries=None,
        timeout_ms=(seconds + 30) * 1000,
    )
    for event in stream:
        if not isinstance(event, dict) or event.get("__inputId") != expected_id:
            continue
        raw = event.get("_raw")
        if (
            not marker
            or event.get("edge_gate") == marker
            or (isinstance(raw, str) and marker in raw)
        ):
            return expected_id
    return None


def wait_for(operation, seconds, description):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            if result := operation():
                return result
        except SDK_ERRORS:
            # Edge's API can be unavailable or loading the updated users file.
            pass
        time.sleep(2)
    fail(f"{description} did not succeed within {seconds} seconds.")


def set_random_admin_password():
    users_file = os.environ["CRIBL_USERS_FILE"]
    wait_for(
        lambda: (
            subprocess.run(["sudo", "test", "-s", users_file], check=False).returncode
            == 0
        ),
        120,
        "Waiting for Cribl Edge to create its users file",
    )
    current = subprocess.run(
        ["sudo", "cat", users_file], capture_output=True, text=True, check=True
    )
    users = [json.loads(line) for line in current.stdout.splitlines() if line.strip()]
    password = secrets.token_urlsafe(30)
    admin = next((user for user in users if user.get("username") == ADMIN_USER), None)
    if admin is None:
        fail("The users file has no built-in admin account.")
    admin.pop("passwd", None)
    admin["password"] = password
    # tee keeps the existing file ownership and mode. Never echo passwords or hashes.
    subprocess.run(
        ["sudo", "tee", users_file],
        input="".join(json.dumps(user) + "\n" for user in users),
        text=True,
        stdout=subprocess.DEVNULL,
        check=True,
    )
    return password


def login_token(api_url):
    password = set_random_admin_password()
    with CriblControlPlane(api_url, timeout_ms=5000) as client:
        return wait_for(
            lambda: (
                client.auth.tokens.get(
                    username=ADMIN_USER,
                    password=password,
                    retries=None,
                    timeout_ms=5000,
                ).result.token
            ),
            150,
            "Cribl Edge login with the new password",
        )


def seed_file_until_capture(marker, stop, failures):
    delay = 5
    while not stop.wait(delay):
        try:
            subprocess.run(
                ["sudo", "-n", "tee", "-a", os.environ["FILE_SEED_PATH"]],
                input=json.dumps({"edge_gate": marker, "timestamp": time.time()})
                + "\n",
                text=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=True,
                timeout=10,
            )
        except (OSError, subprocess.SubprocessError) as error:
            failures.append(type(error).__name__)
            return
        # A tail-only Source may discover the file after the first append.
        delay = 10


def verify_captures(client, pack_id, selected):
    for source_type, source_id, source in selected:
        interval = source.get("interval")
        seconds = (
            int(interval) * 2 + 30
            if isinstance(interval, (int, float)) and interval > 0
            else 60
        )
        marker = str(uuid4()) if source_type == "file" else None
        seed_failures = []
        stop = threading.Event()
        seeder = None
        if marker:
            seeder = threading.Thread(
                target=seed_file_until_capture, args=(marker, stop, seed_failures)
            )
            seeder.start()
        try:
            input_id = capture_one_event(
                client, pack_id, source_type, source_id, seconds, marker
            )
        except SDK_ERRORS as error:
            fail(
                f"Live Data capture for Source {source_id} failed: {type(error).__name__}."
            )
        finally:
            if seeder:
                stop.set()
                seeder.join()
                if seed_failures:
                    fail(
                        f"Could not append the test event for Source {source_id}: "
                        f"{seed_failures[0]}."
                    )
        if input_id is None:
            fail(f"Live Data captured no matching event for Source {source_id}.")
        print(f"Live Data event from {input_id}", flush=True)


def main():
    pack_path = Path(os.environ.get("OUT_LATEST", ""))
    if not pack_path.is_file():
        fail("The build step did not produce the caller's .crbl pack.")
    pack_id = json.loads(Path("package.json").read_text()).get("name")
    if not isinstance(pack_id, str) or not pack_id:
        fail("The caller's package.json must contain a non-empty pack name.")
    expected = yaml.safe_load(Path("default/inputs.yml").read_text())["inputs"]
    api_url = os.environ["CRIBL_API_URL"].rstrip("/")
    token = login_token(api_url)

    with CriblControlPlane(
        api_url, security=models.Security(bearer_auth=token), timeout_ms=5000
    ) as client:
        wait_for(
            lambda: client.sources.list(retries=None, timeout_ms=5000),
            120,
            "Cribl Edge system inputs list",
        )
        print(f"Installing pack {pack_id} and checking its Sources.", flush=True)
        upload = client.packs.upload(
            filename=pack_path.name,
            request_body=pack_path.read_bytes(),
            retries=None,
            timeout_ms=30000,
        )
        client.packs.install(
            request={"id": pack_id, "source": upload.source},
            retries=None,
            timeout_ms=30000,
        )
        sources = check_inventory(expected, installed_sources(client, pack_id))
        print(f"Verified {len(sources)} disabled Sources.", flush=True)
        selected = []
        for source_type, name in (
            ("apple_unified_logs", "UL"),
            ("file", "FILE"),
            ("exec", "EXEC"),
        ):
            source_id = os.environ[f"{name}_SOURCE"]
            source = sources.get(source_id)
            if source is None or source.get("type") != source_type:
                fail(f"The caller must name a {source_type} Source: {source_id}.")
            selected.append((source_type, source_id, source))

        for _, source_id, source in selected:
            updated = {**source, "disabled": False}
            updated.pop("criblSourceProvenance", None)
            client.packs.sources.update(
                pack=pack_id, id=source_id, input_=updated, **SDK_OPTIONS
            )
        verify_captures(client, pack_id, selected)

    print("edge-gate PASS")


def report_unhandled(error_type, _error, _traceback):
    # SDK responses and subprocess arguments can carry credentials or event data.
    print(
        f"::error::Edge gate operation failed: {error_type.__name__}.",
        file=sys.stderr,
        flush=True,
    )


if __name__ == "__main__":
    sys.excepthook = report_unhandled
    main()
