"""Download a versioned, reusable cache of Nanoka's public Genshin data."""
import argparse
import concurrent.futures
import json
import threading
import time
from pathlib import Path

import requests

HOST = "https://static.nanoka.cc"
BASE = "7.2"
LIVE = "7.3"
PREVIEW = "7.3.50"
RELEASED = {
    "character": ("10000147", "10000149"),  # 达妮卡、安娜丝塔夏
    "weapon": ("12517", "15517"),  # 春潮、银昼
    "artifact": ("15049", "15050"),  # 肇史之遗、遥天奉翠华引
}
ELEMENTS = {"Pyro": "火", "Hydro": "水", "Cryo": "冰", "Electro": "雷",
            "Dendro": "草", "Geo": "岩", "Anemo": "风"}
local = threading.local()


def fetch(root, path):
    target = root / path
    if target.exists():
        return target
    if not hasattr(local, "http"):
        local.http = requests.Session()
    for attempt in range(4):
        try:
            response = local.http.get(f"{HOST}/{path}", timeout=30)
            response.raise_for_status()
            if path.endswith(".json"):
                response.json()
            target.parent.mkdir(exist_ok=True, parents=True)
            part = target.with_suffix(".part")
            part.write_bytes(response.content)
            part.replace(target)
            return target
        except (requests.RequestException, ValueError) as exc:
            if attempt == 3 or getattr(getattr(exc, "response", None), "status_code", 0) == 404:
                raise
            time.sleep(2 ** attempt)


def catalog(root, kind):
    result = {}
    for version in ([BASE] if kind == "artifact" else [BASE, PREVIEW]):
        entries = json.loads((root / f"gi/{version}/{kind}.json").read_bytes())
        for key, item in entries.items():
            if kind == "weapon" and (len(key) != 5 or item["type"] == "ITEM_TPS_WEAPON"):
                continue  # Cosmetic skins and minigame items have no weapon stats.
            if kind == "character" and item["weapon"] == "WEAPON_CROSSBOW":
                continue  # TPS-only Traveller has no combat talent records.
            if kind == "artifact" and (len(item["set"]) < 2 or key == "15004"):
                continue  # Single-piece circlets and the unreleased Glacier set.
            result.setdefault(key, (version, item))
    # Keep the existing slot order in the icon sheets while sourcing released
    # entries from the live index and live detail files.
    if kind in RELEASED:
        live = json.loads((root / f"gi/{LIVE}/{kind}.json").read_bytes())
        for key in RELEASED[kind]:
            result[key] = (LIVE, live[key])
    return result


def download(root, icons):
    for version in [BASE, LIVE, PREVIEW]:
        for kind in ["character", "weapon", "artifact"]:
            fetch(root, f"gi/{version}/{kind}.json")
    paths = {f"assets/gi/{name}.webp": name for name in ELEMENTS} if icons else {}
    for kind in ["character", "weapon", "artifact"]:
        for key, (version, entry) in catalog(root, kind).items():
            if kind != "artifact":
                paths[f"gi/{version}/zh/{kind}/{key}.json"] = entry["zh"]
            if icons and entry.get("icon"):
                paths[f"assets/gi/{entry['icon']}.webp"] = key
    retrieve(root, paths)
    if icons:
        talents = {}
        for key, (version, _) in catalog(root, "character").items():
            raw = json.loads((root / f"gi/{version}/zh/character/{key}.json").read_bytes())
            for skill in raw["skills"]:
                icon = skill["promote"]["0"]["icon"]
                talents[f"assets/gi/{icon}.webp"] = skill["name"]
        retrieve(root, talents, optional=True)


def retrieve(root, paths, optional=False):
    failed = []
    with concurrent.futures.ThreadPoolExecutor(5) as workers:
        tasks = {workers.submit(fetch, root, path): path for path in paths}
        for index, work in enumerate(concurrent.futures.as_completed(tasks), 1):
            try:
                work.result()
            except requests.RequestException as exc:
                path = tasks[work]
                failed.append(path)
                print(path, paths[path], exc, flush=True)
            if index % 50 == 0 or index == len(tasks):
                print(f"{index}/{len(tasks)}", flush=True)
    if failed and not optional:
        raise SystemExit(f"{len(failed)} entries unavailable")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--icons", action="store_true")
    args = parser.parse_args()
    download(args.cache, args.icons)
