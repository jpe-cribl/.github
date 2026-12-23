"""Route cross-reference helpers shared by the pack tests."""

import re

INPUT_ID_RE = re.compile(r"__inputId\s*={2,3}\s*['\"](?:\w+):[\w-]+\.([\w-]+)['\"]")
# A datatype is a quoted name or a pack variable, such as C.vars.my_datatype.
DATATYPE_RE = re.compile(r"(?<![\w.$])datatype\s*={2,3}\s*(?:['\"]|(?=C\.vars\.))([\w.:-]+)")


def input_datatype(inp):
    """Return the Source's metadata datatype value without quotes, or None."""
    for meta in (inp or {}).get("metadata") or []:
        if meta.get("name") == "datatype":
            return str(meta.get("value", "")).strip().strip("'\"") or None
    return None


def _enabled_routes(route_yml):
    return [r for r in (route_yml or {}).get("routes", []) if not r.get("disabled", False)]


def unrouted_inputs(route_yml, inputs_yml):
    """Input ids that no enabled route reaches by __inputId or by datatype."""
    routes = _enabled_routes(route_yml)
    by_id = {value for r in routes for value in INPUT_ID_RE.findall(r.get("filter", ""))}
    by_dt = {value for r in routes for value in DATATYPE_RE.findall(r.get("filter", ""))}
    orphans = []
    for input_id, inp in ((inputs_yml or {}).get("inputs") or {}).items():
        dt = input_datatype(inp)
        if input_id in by_id or (dt and dt in by_dt):
            continue
        orphans.append(input_id)
    return sorted(orphans)


def unsourced_route_datatypes(route_yml, inputs_yml):
    """'<route id>:<datatype>' for enabled routes whose datatype no Source declares."""
    # Pipeline-only packs take events from outside the pack.
    if not (inputs_yml or {}).get("inputs"):
        return []
    declared = {
        dt for inp in ((inputs_yml or {}).get("inputs") or {}).values() if (dt := input_datatype(inp))
    }
    missing = []
    for r in _enabled_routes(route_yml):
        for datatype in DATATYPE_RE.findall(r.get("filter", "")):
            if datatype not in declared:
                missing.append(f"{r.get('id')}:{datatype}")
    return sorted(missing)
