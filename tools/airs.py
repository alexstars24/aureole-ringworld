"""Extract the recorded mono stops for the airs. No codec or resampling step.
Usage: python3 tools/airs.py "/path/to/MS Basic.sf3"
"""
from pathlib import Path
import json
import struct
import sys

source = Path(sys.argv[1])
data = source.read_bytes()
out = Path(__file__).resolve().parents[1] / "src/assets/score"
out.mkdir(exist_ok=True)
notice = source.with_name("MS Basic_License.md").read_text()
assert "FluidR3Mono" in notice and "MIT license" in notice


def chunk(key):
    start = data.index(key) if key == b"smpl" else data.rindex(key)
    size, = struct.unpack_from("<I", data, start + 4)
    return data[start + 8:start + 8 + size]


# Sample IDs of MS Basic's orchestral harp, soft cello, violin, flute and clarinet.
stops = {
    "Harp": [826, 752, 751, 584, 580, 222, 225, 228, 232, 236, 240],
    "Cello": list(range(82, 75, -1)),
    "Violin": [482, 481, 479, 477, 475, 474, 472, 985, 111],
    "Flute": [405, 404, 403, 402, 401, 400, 399, 397],
    "Clarinet": list(range(168, 159, -1)),
}
headers, audio = chunk(b"shdr"), chunk(b"smpl")
index, payload = [], bytearray()
for stop, ids in stops.items():
    for i in ids:
        name, start, end, a, b, rate, key, cents = struct.unpack_from("<20sIIIIIBb", headers, 46*i)
        clip = audio[start:end]
        if not name.startswith(stop.encode()) or not clip.startswith(b"OggS") or not 0 < a < b:
            raise ValueError("Expected MS Basic mono sample: " + stop)
        index.append(dict(stop=stop, key=key, cents=cents, a=a/rate, b=b/rate, size=len(clip)))
        payload.extend(clip)

header = json.dumps(index, separators=(",", ":")).encode()
(out / "airs.bin").write_bytes(struct.pack("<I", len(header)) + header + payload)
(out / "LICENSE.md").write_text("\n".join(line.rstrip() for line in notice.splitlines()).rstrip() + "\n")
print(len(index), "samples,", len(payload), "audio bytes")
