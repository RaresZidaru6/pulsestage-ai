from app.settings import load_or_create_secret


def test_secret_stable_between_restarts(tmp_path):
    p = tmp_path / "var" / "secret.key"
    a = load_or_create_secret(p)
    assert len(a) >= 32 and load_or_create_secret(p) == a
