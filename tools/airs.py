"""Rebuild the recorded instruments. See ASSETS.md for sources.
Usage: python3 tools/airs.py "/path/to/MS Basic.sf3" /path/to/whistle-notes
"""
from pathlib import Path
import json
import struct
import sys
import subprocess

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


# Sample IDs of MS Basic's orchestral harp, soft cello, violin and flute.
stops = {
    "Nylon": [947, 946, 945, 944, 943, 942],
    "Accordion": [453, 451, 450],
    "Celesta": [759, 754],
    "Bass": [58, 57, 56, 55, 54, 53],
    "Harp": [826, 752, 751, 584, 580, 222, 225, 228, 232, 236, 240],
    "Cello": list(range(82, 75, -1)),
    "Violin": [482, 481, 479, 477, 475, 474, 472, 985, 111],
    "Flute": [405, 404, 403, 402, 401, 400, 399, 397],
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

# cernoel, Waltons Irish ThinWhistle in D, CC0, Freesound pack 22189.
# Source ID, sounding key, matched loop markers at 44100 Hz, tuning
# correction and level trim. Only the first sustained take is needed.
whistle = [
    (394740, 74, 11098, 30613, -7.29, 11.688),
    (394738, 76, 11051, 30025, -8.26, 9.806),
    (394737, 78, 11033, 33584, 11.02, 4.725),
    (394741, 79, 11042, 31685, -4.79, 4.547),
    (394736, 81, 11049, 30487, 35.53, 3.578),
    (394735, 83, 11040, 30479, 1.60, 2.582),
    (394733, 84, 11064, 31779, -12.03, 2.578),
]
# With no source folder, keep the licensed whistle recordings byte for byte.
if len(sys.argv) == 2:
    old = (out / "airs.bin").read_bytes()
    pos = 4 + struct.unpack_from("<I", old)[0]
    for entry in json.loads(old[4:pos]):
        if entry["stop"] == "Tin":
            index.append(entry)
            payload.extend(old[pos:pos+entry["size"]])
        pos += entry["size"]
    assert sum(entry["stop"] == "Tin" for entry in index) == len(whistle)
    whistle = []
for number, key, a, b, cents, gain in whistle:
    recording = Path(sys.argv[2]) / f"{number}.ogg"
    clip = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(recording), "-t", "0.86",
        "-af", f"pan=mono|c0=c0,volume={gain}", "-ar", "48000", "-c:a", "libopus",
        "-b:a", "96k", "-fflags", "+bitexact", "-map_metadata", "-1", "-f", "ogg", "-"
    ])
    index.append(dict(stop="Tin", key=key, cents=cents, a=a/44100, b=b/44100, size=len(clip)))
    payload.extend(clip)
notice += "\n\nTin whistle: cernoel, Waltons Irish ThinWhistle in D, CC0 1.0.\nhttps://freesound.org/people/cernoel/packs/22189/\n"

header = json.dumps(index, separators=(",", ":")).encode()
(out / "airs.bin").write_bytes(struct.pack("<I", len(header)) + header + payload)
(out / "LICENSE.md").write_text("\n".join(line.rstrip() for line in notice.splitlines()).rstrip() + "\n")
print(len(index), "samples,", len(payload), "audio bytes")
