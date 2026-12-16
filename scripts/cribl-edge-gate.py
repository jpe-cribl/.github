#!/usr/bin/env python3
import json
import os
import secrets
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path

import yaml
from cribl_control_plane import CriblControlPlane, models


def fail(message):
    print(f"::error::{message}", file=sys.stderr, flush=True)
    raise SystemExit(1)


def response_items(response):
    items = []
    while response is not None:
        result = getattr(response, "result", None)
        items.extend(getattr(result, "items", None) or [])
        next_page = getattr(response, "next", None)
        response = next_page() if callable(next_page) else None
    return items


def as_dict(value):
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json", by_alias=True, exclude_unset=True)
    return value if isinstance(value, dict) else {}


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
        if source.get("disabled") is not True or expected[source_id].get("disabled") is not True:
            fail(f"Source {source_id} must be disabled in the pack and after install.")
        sources[source_id] = source
    missing = expected.keys() - sources.keys()
    if missing:
        fail(f"Missing installed Sources: {sorted(missing)}.")
    return sources


def capture_one_event(client, pack_id, source_type, source_id, seconds):
    """Return the __inputId of the first event Live Data captures from the Source, or None."""
    expected_id = f"{source_type}:{pack_id}.{source_id}"
    stream = client.system.captures.create(
        duration=seconds,
        filter_=f"__inputId === {json.dumps(expected_id)}",
        level=models.CaptureLevel.BEFORE_PRE_PROCESSING_PIPELINE,
        max_events=1,
        retries=None,
        timeout_ms=(seconds + 30) * 1000,
    )
    for event in stream:
        input_id = event.get("__inputId") if isinstance(event, dict) else None
        if input_id == expected_id:
            return input_id
    return None


def print_source_diagnostics(client, status_items, pack_id, named_sources):
    if status_items:
        for item in status_items[:10]:
            print(
                json.dumps(
                    as_dict(item),
                    separators=(",", ":"),
                    sort_keys=True,
                )[:1500],
                flush=True,
            )
    else:
        print("Pack status returned 0 items", flush=True)
    for _, source_id in named_sources:
        try:
            source_response = client.packs.sources.get(
                pack=pack_id,
                id=source_id,
                retries=None,
                timeout_ms=10000,
            )
            source = as_dict(getattr(source_response, "result", None))
            print(
                json.dumps(
                    {
                        "id": source.get("id"),
                        "type": source.get("type"),
                        "disabled": source.get("disabled"),
                    },
                    separators=(",", ":"),
                ),
                flush=True,
            )
        except Exception as error:
            print(
                f"Pack Source {source_id} lookup failed: {type(error).__name__}",
                flush=True,
            )


ADMIN_USER = "admin"  # Cribl's built-in account name; its password is replaced below.


def replace_admin_password(lines, password):
    """Swap the admin user's stored hash for a plaintext password, which Cribl hashes on reload."""
    users = [json.loads(line) for line in lines if line.strip()]
    admins = [user for user in users if user.get("username") == ADMIN_USER]
    if not admins:
        fail(f"The users file has no {ADMIN_USER} user.")
    for user in admins:
        user.pop("passwd", None)
        user["password"] = password
    return "".join(json.dumps(user, separators=(",", ":")) + "\n" for user in users)


def set_random_admin_password(timeout_seconds=120):
    users_file = os.environ["CRIBL_USERS_FILE"]
    password = secrets.token_urlsafe(30)
    print(f"::add-mask::{password}", flush=True)
    deadline = time.monotonic() + timeout_seconds
    while subprocess.run(["sudo", "test", "-s", users_file], check=False).returncode != 0:
        if time.monotonic() >= deadline:
            fail(f"Cribl Edge did not create {users_file} within {timeout_seconds} seconds.")
        time.sleep(2)
    current = subprocess.run(
        ["sudo", "cat", users_file], capture_output=True, text=True, check=False
    )
    if current.returncode != 0:
        fail(f"Could not read {users_file} with sudo.")
    try:
        updated = replace_admin_password(current.stdout.splitlines(), password)
    except json.JSONDecodeError:
        fail(f"{users_file} is not one JSON object per line.")
    # tee rewrites the file in place, so its owner and mode stay as Cribl set them.
    if subprocess.run(
        ["sudo", "tee", users_file],
        input=updated,
        text=True,
        stdout=subprocess.DEVNULL,
        check=False,
    ).returncode != 0:
        fail(f"Could not write {users_file} with sudo.")
    return password


def login_token(api_url, timeout_seconds=120):
    credentials = {"username": ADMIN_USER, "password": set_random_admin_password()}
    token = None
    login_deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < login_deadline:
        try:
            with CriblControlPlane(api_url, timeout_ms=5000) as auth_client:
                auth_response = auth_client.auth.tokens.get(
                    **credentials, retries=None, timeout_ms=5000
                )
            token = auth_response.result.token
            if token:
                break
        except Exception:
            time.sleep(2)
    return token

def wait_for_system_inputs(client, timeout_seconds=120):
    inputs_deadline = time.monotonic() + timeout_seconds
    while True:
        try:
            client.sources.list(retries=None, timeout_ms=5000)
            print("Cribl Edge system inputs list is ready.")
            return True
        except Exception:
            if time.monotonic() >= inputs_deadline:
                return False
            time.sleep(2)

def main():
    api_url = os.environ["CRIBL_API_URL"].rstrip("/")
    pack_path = Path(os.environ.get("OUT_LATEST", ""))
    if not pack_path.is_file():
        fail("The build step did not produce the caller's .crbl pack.")

    try:
        pack_id = json.loads(Path("package.json").read_text())["name"]
    except (OSError, json.JSONDecodeError, KeyError, TypeError):
        fail("The caller's package.json must contain the pack name.")
    if not isinstance(pack_id, str) or not pack_id:
        fail("The caller's package.json must contain a non-empty pack name.")

    expected = yaml.safe_load(Path("default/inputs.yml").read_text())["inputs"]
    # Cribl reloads users.json within 60 seconds. Only the new password is tried.
    token = login_token(api_url, timeout_seconds=150)
    if not token:
        fail("Cribl Edge login with the new password did not succeed within 150 seconds.")

    with CriblControlPlane(
        api_url,
        security=models.Security(bearer_auth=token),
        timeout_ms=5000,
    ) as client:
        if not wait_for_system_inputs(client):
            fail("Cribl Edge system inputs list did not succeed within 120 seconds.")

        try:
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
        except Exception:
            fail("The SDK could not upload or install the caller's pack.")

        try:
            pack_sources = response_items(
                client.packs.sources.list(
                    pack=pack_id, retries=None, timeout_ms=10000
                )
            )
        except Exception:
            fail("The SDK could not list Sources in the installed pack.")
        if not pack_sources:
            fail("The installed pack contains no Sources.")

        sources_by_id = check_inventory(expected, map(as_dict, pack_sources))

        named_sources = [
            ("apple_unified_logs", os.environ["UL_SOURCE"]),
            ("file", os.environ["FILE_SOURCE"]),
            ("exec", os.environ["EXEC_SOURCE"]),
        ]
        if len({source_id for _, source_id in named_sources}) != 3:
            fail("The caller must name three distinct Source IDs.")
        for expected_type, source_id in named_sources:
            source = sources_by_id.get(source_id)
            if source is None:
                fail(f"Caller-named Source {source_id} was not found in the installed pack.")
            if source.get("type") != expected_type:
                fail(f"Caller-named Source {source_id} must have type {expected_type}.")

        try:
            for _, source_id in named_sources:
                source = dict(sources_by_id[source_id])
                source.pop("criblSourceProvenance", None)
                source["disabled"] = False
                client.packs.sources.update(
                    pack=pack_id,
                    id=source_id,
                    input_=source,
                    retries=None,
                    timeout_ms=10000,
                )
        except Exception:
            fail("The SDK could not enable all three caller-named Sources.")

        seed_path = os.environ["FILE_SEED_PATH"]
        if not seed_path:
            fail("The caller must provide file_seed_path.")

        seed_ok = []

        def append_seed_line():
            seed_line = json.dumps(
                {"edge_gate": str(uuid.uuid4()), "timestamp": time.time()},
                separators=(",", ":"),
            ) + "\n"
            made_dir = subprocess.run(
                ["sudo", "mkdir", "-p", str(Path(seed_path).parent)], check=False
            )
            wrote = subprocess.run(
                ["sudo", "tee", "-a", seed_path],
                input=seed_line,
                text=True,
                stdout=subprocess.DEVNULL,
                check=False,
            )
            seed_ok.append(made_dir.returncode == 0 and wrote.returncode == 0)

        def capture_seconds(source_id):
            """Two of the Source's own polling intervals plus margin; 60 seconds for streaming Sources."""
            interval = sources_by_id[source_id].get("interval")
            return int(interval) * 2 + 30 if isinstance(interval, (int, float)) and interval > 0 else 60

        missing = []
        for source_type, source_id in named_sources:
            # The File Source only sees lines appended while the capture runs.
            seeder = threading.Timer(5, append_seed_line) if source_type == "file" else None
            if seeder:
                seeder.start()
            try:
                input_id = capture_one_event(
                    client, pack_id, source_type, source_id, capture_seconds(source_id)
                )
            except Exception as error:
                print(f"Live Data capture for {source_id} failed: {type(error).__name__}: {error}", flush=True)
                input_id = None
            if seeder:
                seeder.join()
                if seed_ok != [True]:
                    fail("Could not append a seed event to file_seed_path with sudo.")
            if input_id:
                print(f"Live Data event from {input_id}", flush=True)
            else:
                missing.append(source_id)

        if missing:
            try:
                status_items = response_items(
                    client.packs.sources.statuses.list(
                        pack=pack_id, metrics=True, type_=True, retries=None, timeout_ms=5000
                    )
                )
            except Exception:
                status_items = []
            print_source_diagnostics(client, status_items, pack_id, named_sources)
            fail("Live Data captured no events for Sources: " + ", ".join(missing))

    print("edge-gate PASS")


if __name__ == "__main__":
    main()
