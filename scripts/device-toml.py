"""Transfer FieldSky TOML documents to and from a debuggable Android install."""
import json
import math
from pathlib import Path
import subprocess
import sys
import tomllib
import uuid

if len(sys.argv) != 3:
    sys.exit("usage: ./dev {config|state} {get|put}")
kind, action = sys.argv[1:]
package = "org.xunxing.app"
path = f"files/fieldsky.{kind}.toml"
if kind not in {"config", "state"} or action not in {"get", "put"}:
    sys.exit("usage: ./dev {config|state} {get|put}")
def read_remote(name):
    return subprocess.check_output(["adb", "shell", "-T", "run-as", package, "cat", name])

def translate(config, **kwargs):
    script = Path(__file__).with_name("state-config.mjs")
    return subprocess.check_output(["node", str(script)], input=json.dumps({"config": config.decode(), **kwargs}).encode())

config_path = "files/fieldsky.config.toml"
current = read_remote(config_path) if kind == "state" else None
unified = current is not None and tomllib.loads(current.decode()).get("version") == 2
if action == "get":
    sys.stdout.buffer.write(translate(current) if unified else read_remote(path))
else:
    data = sys.stdin.buffer.read()
    doc = tomllib.loads(data.decode())
    if doc.get("version") not in ((1, 2) if kind == "config" else (1,)):
        sys.exit("unsupported TOML version")
    if kind == "config":
        defaults = tomllib.loads(Path("web/assets/fieldsky.config.toml").read_text())
        def check(value, sample, name):
            if isinstance(sample, dict) and isinstance(value, dict):
                if name in {"guide", "features", "presets", "theme.entries"}:
                    return
                for key in sample:
                    if name == "native" and key == "debugAiIp" and key not in value:
                        continue  # Older installs use the app's build-specific default.
                    if (name == "magnitude" and key == "contrast") or (name == "view" and key == "projection") or key in {"guide", "state", "interface"} or (name == "layout" and key in {"icons", "floating", "edgeInsetPx", "toolsXPercent", "toolsYPercent"}):
                        continue
                    if key not in value:
                        sys.exit(f"missing {name}.{key}")
                    check(value[key], sample[key], f"{name}.{key}".strip("."))
            elif type(sample) in (int, float):
                if type(value) not in (int, float) or not math.isfinite(value):
                    sys.exit(f"expected finite number: {name}")
            elif type(value) is not type(sample):
                sys.exit(f"invalid type: {name}")
        check(doc, defaults, "")
        icons = doc["layout"].get("icons", {})
        if not isinstance(icons, dict):
            sys.exit("expected layout.icons table")
        for name, icon in icons.items():
            if not isinstance(icon, dict) or type(icon.get("visible", True)) is not bool:
                sys.exit(f"invalid layout.icons.{name}")
            if ("xPercent" in icon) != ("yPercent" in icon):
                sys.exit(f"layout.icons.{name}: specify both xPercent and yPercent")
            for axis in ("xPercent", "yPercent", "bottomOffsetPx"):
                if axis not in icon:
                    continue
                value = icon[axis]
                if type(value) not in (int, float) or not math.isfinite(value) or value < 0 or (axis != "bottomOffsetPx" and value > 100):
                    sys.exit(f"invalid layout.icons.{name}.{axis}")
        if doc["theme"]["active"] not in doc["theme"]["entries"]:
            sys.exit("unknown theme.active")
        if doc["engine"] not in ("preview", "stellarium"):
            sys.exit("unknown engine")
        for key in ("brightness", "magnitude"):
            r = doc[key]
            if not (r["min"] < r["max"] and r["min"] <= r["value"] <= r["max"] and r["step"] > 0):
                sys.exit(f"invalid range: {key}")
        view = doc["view"]
        if not 0 < view["minFov"] <= view["fov"] <= view["maxFov"] < 180:
            sys.exit("invalid view.fov")
    if "observer" in doc:
        site = doc["observer"]
        if not isinstance(site, dict) or not all(type(site.get(k)) in (int, float)
                and abs(site[k]) <= maximum for k, maximum in (("lat", 90), ("lon", 180))):
            sys.exit("invalid observer")
    if unified:
        path = config_path
        data = translate(current, update=data.decode())
    temporary = path + "." + uuid.uuid4().hex
    subprocess.run(["adb", "shell", "-T", "run-as", package, "tee", temporary],
                   input=data, stdout=subprocess.DEVNULL, check=True)
    subprocess.run(["adb", "shell", "am", "force-stop", package], check=True)
    subprocess.run(["adb", "shell", "run-as", package, "mv", temporary, path], check=True)
    subprocess.run(["adb", "shell", "am", "start", "-W", "-n", package + "/.MainActivity"], check=True)
