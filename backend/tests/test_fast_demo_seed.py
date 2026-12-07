from app.services.fast_demo_seed import load_fast_demo_fixture


def test_fast_demo_fixture_contains_a_complete_workspace():
    fixture = load_fast_demo_fixture()

    # The manifest also lists three BoM documents used by the slow AI demo.
    # A fast seed includes only regulations whose complete relational fixture exists.
    assert len(fixture.regulations) == 10
    assert "nrd-csr-2026" not in fixture.regulations
    assert fixture.maps
    assert fixture.evidence_count > 0
