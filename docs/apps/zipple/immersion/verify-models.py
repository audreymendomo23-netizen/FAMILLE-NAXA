"""Offline geometry and integrity checks, run from the repository root."""
import gzip, hashlib, json, struct
from pathlib import Path

root = Path("apps/android/zipple/src/main/assets/dining")
index = json.loads((root / "models.json").read_text())
keys = set()
triangles = 0
for item in index["assets"]:
    key = item["key"]
    assert key not in keys
    keys.add(key)
    data = (root / (key + ".zmesh")).read_bytes()
    assert hashlib.sha256(data).hexdigest() == item["sha256"]
    raw = gzip.decompress(data)
    n, m = struct.unpack_from(">HH", raw)
    assert n > 3 and m == 3 * item["triangles"] <= 60000
    assert len(raw) == 4 + 9 * n + 2 * m
    points = list(struct.iter_unpack(">hhhBBB", raw[4:4 + 9*n]))
    indices = struct.unpack_from(f">{m}H", raw, 4 + 9*n)
    assert max(indices) < n
    for axis in range(3):
        assert len({p[axis] for p in points}) > 2
    triangles += m // 3
assert len({a["sha256"] for a in index["assets"]}) == len(keys), "Duplicate illustration"
assert set(index["catalog"].values()) == keys
assert keys.isdisjoint({"wine", "water", "champagne", "whisky", "beer", "soda", "juice"})
print(len(keys), "illustrations,", triangles, "triangles,", len(index["catalog"]), "aliases")
