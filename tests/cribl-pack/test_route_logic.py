"""Unit tests for the route cross-reference helpers; they need no pack."""

from routing import unrouted_inputs, unsourced_route_datatypes


def _inp(datatype=None):
    inp = {"type": "file"}
    if datatype:
        inp["metadata"] = [{"name": "datatype", "value": f"'{datatype}'"}]
    return inp


INPUTS = {"inputs": {"in_a": _inp("macos_a"), "in_b": _inp("macos_b")}}
BOTH = [
    {"id": "macos_a", "filter": "datatype=='macos_a'"},
    {"id": "macos_b", "filter": "datatype=='macos_b'"},
]


def test_datatype_routes_cover_inputs():
    routes = {"routes": BOTH}
    assert unrouted_inputs(routes, INPUTS) == []
    assert unsourced_route_datatypes(routes, INPUTS) == []


def test_input_without_route_is_orphan():
    assert unrouted_inputs({"routes": BOTH[:1]}, INPUTS) == ["in_b"]


def test_disabled_route_does_not_count():
    routes = {"routes": [BOTH[0], {**BOTH[1], "disabled": True}]}
    assert unrouted_inputs(routes, INPUTS) == ["in_b"]


def test_route_datatype_without_source_fails():
    routes = {"routes": BOTH + [{"id": "ghost", "filter": "datatype=='ghost'"}]}
    assert unsourced_route_datatypes(routes, INPUTS) == ["ghost:ghost"]


def test_legacy_input_id_route_still_counts():
    inputs = {"inputs": {"in_x": {"type": "file"}}}
    routes = {"routes": [{"id": "x", "filter": "__inputId=='file:my-pack.in_x'"}]}
    assert unrouted_inputs(routes, inputs) == []


def test_pack_without_inputs_skips_reverse_check():
    routes = {"routes": [{"id": "demo", "filter": "datatype=='cribl-demo'"}]}
    assert unsourced_route_datatypes(routes, {"inputs": {}}) == []


def test_filter_with_several_datatypes_routes_each():
    routes = {"routes": [{"id": "both", "filter": "datatype=='macos_a' || datatype=='macos_b'"}]}
    assert unrouted_inputs(routes, INPUTS) == []


def test_every_datatype_in_a_filter_needs_a_source():
    routes = {"routes": BOTH + [{"id": "mixed", "filter": "datatype=='macos_a' || datatype=='ghost'"}]}
    assert unsourced_route_datatypes(routes, INPUTS) == ["mixed:ghost"]


def test_strict_equality_filters_count():
    routes = {"routes": [
        {"id": "macos_a", "filter": "datatype === 'macos_a'"},
        {"id": "macos_b", "filter": "datatype==='macos_b'"},
    ]}
    assert unrouted_inputs(routes, INPUTS) == []
    inputs = {"inputs": {"in_x": {"type": "file"}}}
    legacy = {"routes": [{"id": "x", "filter": "__inputId === 'file:my-pack.in_x'"}]}
    assert unrouted_inputs(legacy, inputs) == []


def test_nested_datatype_field_is_not_the_source_datatype():
    routes = {"routes": BOTH + [{"id": "nested", "filter": "event.datatype=='ghost'"}]}
    assert unsourced_route_datatypes(routes, INPUTS) == []
    only_nested = {"routes": [{"id": "nested", "filter": "event.datatype=='macos_a'"}]}
    assert unrouted_inputs(only_nested, INPUTS) == ["in_a", "in_b"]


def test_datatype_from_a_pack_variable_matches_the_same_variable():
    source = {"type": "file", "metadata": [{"name": "datatype", "value": "C.vars.dt"}]}
    routes = {"routes": [{"id": "a", "filter": "datatype==C.vars.dt"}]}
    assert unrouted_inputs(routes, {"inputs": {"in_a": source}}) == []
    assert unsourced_route_datatypes(routes, {"inputs": {"in_a": _inp("a")}}) == ["a:C.vars.dt"]
