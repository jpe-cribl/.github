#!/usr/bin/env python3
import json
import os
import subprocess
import sys
import time
import uuid
from pathlib import Path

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


def source_has_events(status_items, pack_id, source_type, source_id):
    source_ids = {
        f"{source_type}:{pack_id}.{source_id}",
        f"{source_type}:{source_id}",
        source_id,
    }
    for item in status_items:
        source = as_dict(item)
        if source.get("id") not in source_ids:
            continue
        status = source.get("status") or {}
        metrics = status.get("metrics") or {}
        if not isinstance(metrics, dict):
            return False
        for key in (
            "in_events",
            "inEvents",
            "total.in_events",
            "source.in_events",
            "events",
        ):
            count = metrics.get(key)
            if (
                isinstance(count, (int, float))
                and not isinstance(count, bool)
                and count > 0
            ):
                return True
        return any(
            isinstance(key, str)
            and key.endswith("in_events")
            and isinstance(count, (int, float))
            and not isinstance(count, bool)
            and count > 0
            for key, count in metrics.items()
        )
    return False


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

credentials = {
    "username": os.environ["CRIBL_USERNAME"],
    "password": os.environ["CRIBL_PASSWORD"],
}

def login_token(timeout_seconds=120):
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

token = login_token()
if not token:
    fail("Cribl Edge login did not become ready within 120 seconds.")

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

    source_configs = [as_dict(source) for source in pack_sources]
    sources_by_id = {source.get("id"): source for source in source_configs}
    for source in source_configs:
        source_id = source.get("id", "<missing id>")
        if source.get("disabled") is not True:
            fail(f"Source {source_id} did not load with disabled: true.")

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
    seed_line = json.dumps(
        {"edge_gate": str(uuid.uuid4()), "timestamp": time.time()},
        separators=(",", ":"),
    ) + "\n"
    mkdir_result = subprocess.run(
        ["sudo", "mkdir", "-p", str(Path(seed_path).parent)], check=False
    )
    if mkdir_result.returncode != 0:
        fail("Could not create the parent directory of file_seed_path with sudo.")
    seed_result = subprocess.run(
        ["sudo", "tee", "-a", seed_path],
        input=seed_line,
        text=True,
        stdout=subprocess.DEVNULL,
        check=False,
    )
    if seed_result.returncode != 0:
        fail("Could not append a seed event to file_seed_path with sudo.")

    seen = set()
    status_items = []
    appeared = set()
    restarted = False
    event_started = time.monotonic()
    event_deadline = event_started + 240
    replacement_client_context = None
    replacement_client_open = False
    try:
        while time.monotonic() < event_deadline and len(seen) < 3:
            try:
                status_items = response_items(
                    client.packs.sources.statuses.list(
                        pack=pack_id,
                        metrics=True,
                        type_=True,
                        retries=None,
                        timeout_ms=5000,
                    )
                )
            except Exception:
                print_source_diagnostics(
                    client, status_items, pack_id, named_sources
                )
                fail("The SDK Source statuses request failed.")
            for source_type, source_id in named_sources:
                source_ids = {
                    f"{source_type}:{pack_id}.{source_id}",
                    f"{source_type}:{source_id}",
                    source_id,
                }
                if any(
                    as_dict(item).get("id") in source_ids
                    for item in status_items
                ):
                    appeared.add(source_id)
                if source_has_events(
                    status_items, pack_id, source_type, source_id
                ):
                    seen.add(source_id)

            if (
                not restarted
                and not appeared
                and time.monotonic() - event_started >= 30
            ):
                restarted = True
                print(
                    "Pack Sources absent from status after 30s; restarting Cribl Edge once.",
                    flush=True,
                )
                try:
                    client.system.settings.restart(
                        retries=None, timeout_ms=30000
                    )
                except Exception:
                    pass

                remaining = max(0, event_deadline - time.monotonic())
                token = login_token(timeout_seconds=min(120, remaining))
                if not token:
                    break
                replacement_client_context = CriblControlPlane(
                    api_url,
                    security=models.Security(bearer_auth=token),
                    timeout_ms=5000,
                )
                try:
                    replacement_client = replacement_client_context.__enter__()
                    replacement_client_open = True
                except Exception:
                    replacement_client_context = None
                    break
                client = replacement_client
                remaining = max(0, event_deadline - time.monotonic())
                if not wait_for_system_inputs(
                    client, timeout_seconds=min(120, remaining)
                ):
                    break

            if len(seen) < 3:
                time.sleep(2)

        missing = [
            source_id
            for _, source_id in named_sources
            if source_id not in seen
        ]
        if missing:
            print_source_diagnostics(client, status_items, pack_id, named_sources)
            fail(
                "No events were observed within 240 seconds for Sources: "
                + ", ".join(missing)
            )
    finally:
        if replacement_client_open:
            replacement_client_context.__exit__(*sys.exc_info())

print("edge-gate PASS")
