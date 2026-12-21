"""Build a compact, file://-compatible snapshot and local icon sheets."""
import argparse
import json
import re
from pathlib import Path

from PIL import Image

from download import BASE, ELEMENTS, LIVE, PREVIEW, catalog
from talents import additional, extract, linked

ROOT = Path(__file__).resolve().parents[1]
TYPES = {
    "WEAPON_SWORD_ONE_HAND": "Sword", "WEAPON_CLAYMORE": "Claymore",
    "WEAPON_POLE": "Polearm", "WEAPON_CATALYST": "Catalyst", "WEAPON_BOW": "Bow",
}
PROPS = {
    "base_attack": "baseAtk", "base_defense": "baseDef", "base_hp": "baseHp",
    "attack_percent": "atkPct", "defense_percent": "defPct", "hp_percent": "hpPct",
    "critical": "cr", "critical_hurt": "cd", "charge_efficiency": "er",
    "element_mastery": "em", "heal_add": "heal", "fire_add_hurt": "Pyro",
    "water_add_hurt": "Hydro", "wind_add_hurt": "Anemo", "rock_add_hurt": "Geo",
    "grass_add_hurt": "Dendro", "elec_add_hurt": "Electro", "ice_add_hurt": "Cryo",
    "physical_add_hurt": "Physical",
}


def clean(text):
    return re.sub(r"<[^>]+>|\{/?LINK[^}]*\}|[#]", "", text).replace(r"\n", "\n").strip()


def descriptions(items):
    rows = []
    for item in items:
        if item["name"] == "异界之星":
            continue
        row = [item["name"], clean(item["desc"])]
        if item.get("special_desc"):
            row.append(clean(item["special_desc"]))
        rows.append(row)
    return rows


def props(raw):
    result = {}
    for key, value in raw.items():
        name = PROPS[key.removeprefix("fight_prop_")]
        if value:
            result[name] = round(value * (1 if name.startswith("base") or name == "em" else 100), 8)
    return result


def trim(values):
    values = list(values)
    while values and values[-1] == 0:
        values.pop()
    return values


def boost_groups(constellations, skills):
    boosts = {}
    for n, item in enumerate(constellations, 1):
        desc = clean(item["desc"])
        if not re.search(r"等级提[高升]3级", desc):
            continue
        matches = [group for group, skill in skills.items() if skill["name"] in desc]
        if len(matches) != 1:
            raise ValueError(f"Cannot match constellation {desc} to {matches}")
        boosts[n] = matches[0]
    return boosts


class Sheet:
    def __init__(self, cache, name, size, columns):
        self.directory = cache / "assets/gi"
        self.name, self.size, self.columns = name, size, columns
        self.icons = {}

    def include(self, name, optional=False):
        if optional and not (self.directory / (name + ".webp")).is_file():
            return None
        return self.icons.setdefault(name, len(self.icons))

    def save(self):
        rows = (len(self.icons) + self.columns - 1) // self.columns
        sheet = Image.new("RGBA", (self.size * self.columns, self.size * rows))
        for name, pos in self.icons.items():
            with Image.open(self.directory / (name + ".webp")) as image:
                icon = image.convert("RGBA")
                icon.thumbnail((self.size - 2, self.size - 2), Image.Resampling.LANCZOS)
                y, x = divmod(pos, self.columns)
                sheet.paste(icon, (x * self.size + (self.size - icon.width) // 2,
                                   y * self.size + (self.size - icon.height) // 2))
        sheet.save(ROOT / "assets" / f"{self.name}.webp", quality=91, method=5)
        return [self.columns, rows]


class Snapshot:
    def __init__(self, cache):
        self.cache = cache
        self.curves = []
        self.avatars = Sheet(cache, "avatars", 224, 12)
        self.items = Sheet(cache, "items", 112, 20)
        self.icons = Sheet(cache, "icons", 88, 20)

    def curve(self, values):
        levels = [0] + [values[str(level)] for level in range(1, len(values) + 1)]
        if levels not in self.curves:
            self.curves.append(levels)
        return self.curves.index(levels)

    def character(self, key, raw):
        stats = raw["stats_modifier"]
        skills = dict(zip("AEQ", [raw["skills"][idx] for idx in [0, 1, -1]]))
        talents = {}
        energy = 0
        for group, skill in skills.items():
            levels = sorted(skill["promote"].values(), key=lambda row: row["level"])
            talents[group] = {
                "name": skill["name"], "icon": self.icons.include(levels[0]["icon"], True),
                "params": [trim(x["param"]) for x in levels],
            }
            if group == "Q":
                for row in levels[0]["desc"]:
                    match = re.match(r"元素能量\|\{param(\d+):", row)
                    if match:
                        energy = levels[0]["param"][int(match.group(1)) - 1]
        display = raw["name"]
        if display == "旅行者":
            display = "空" if key.startswith("10000005-") else "荧"
        if "-" in key:
            display += " · " + ELEMENTS[raw["element"]]
        attacks = extract(key, raw)
        return {
            "name": raw["name"], "display": display, "type": TYPES[raw["weapon"]],
            "rank": 4 if raw["rarity"] == "QUALITY_PURPLE" else 5,
            "region": raw["chara_info"]["region"], "element": raw["element"],
            "icon": self.avatars.include(raw["icon"]), "energy": energy,
            "moonsign": any("月兆祝赐" in s["name"] for s in raw["passives"]),
            "hexerei": any("魔女的前夜礼" in s["name"] for s in raw["passives"]),
            "base": {k: raw["base_" + k] for k in ["hp", "atk", "def"]},
            "curve": {k: self.curve(stats[k]) for k in ["hp", "atk", "def"]},
            "innate": {"cr": raw["crit_rate"] * 100, "cd": raw["crit_dmg"] * 100,
                       "em": raw["elemental_mastery"], "er": 100},
            "ascension": [{}] + [props(x) for x in stats["ascension"]],
            "talents": talents, "boosts": boost_groups(raw["constellations"], skills),
            "hits": attacks + linked(raw, attacks) + additional(raw),
            "passives": descriptions(raw["passives"]),
            "constellations": descriptions(raw["constellations"]),
        }

    def weapon(self, key, raw):
        stats = raw["stats_modifier"]
        atk = stats["atk"]
        secondary = next((k for k in stats if k != "atk"), None)
        sub = {}
        if secondary:
            sub = {"base": props({secondary: stats[secondary]["base"]}),
                   "curve": self.curve(stats[secondary]["levels"])}
        refine = [
            {"name": item["name"], "desc": clean(item["desc"]), "params": item["param_list"]}
            for item in raw["refinement"].values()
        ]
        return {
            "name": raw["name"], "type": TYPES[raw["weapon_type"]], "rank": raw["rarity"],
            "icon": self.items.include(raw["icon"]), "base": atk["base"],
            "curve": self.curve(atk["levels"]), "sub": sub,
            "ascension": [0] + [x["fight_prop_base_attack"] for x in raw["ascension"].values()],
            "refinements": refine,
        }

    def artifact(self, key, raw):
        effects = list(raw["set"].values())
        record = {"name": effects[0]["name"]["zh"], "icon": self.items.include(raw["icon"]),
                  "effects": [clean(item["desc"]["zh"]) for item in effects]}
        if key == "15050":
            preview = json.loads((self.cache / f"gi/{PREVIEW}/artifact.json").read_bytes())
            record["liyueEffects"] = [clean(item["desc"]["zh"]) for item in preview[key]["set"].values()]
        return record

    def entries(self, kind):
        result = {}
        for key, (version, entry) in catalog(self.cache, kind).items():
            if kind == "artifact":
                raw = entry
            else:
                path = self.cache / f"gi/{version}/zh/{kind}/{key}.json"
                raw = json.loads(path.read_bytes())
            record = getattr(self, kind)(key, raw)
            record["id"] = key
            if entry.get("en"):
                record["en"] = entry["en"]
            if version == PREVIEW:
                record["preview"] = True
            result[key] = record
        return result

    def build(self, skip_images):
        (ROOT / "data").mkdir(exist_ok=True)
        (ROOT / "assets").mkdir(exist_ok=True)
        result = {
            "base": BASE, "live": LIVE, "preview": PREVIEW,
            "elements": {key: self.icons.include(key) for key in ELEMENTS},
            "characters": self.entries("character"), "weapons": self.entries("weapon"),
            "artifacts": self.entries("artifact"), "curves": self.curves,
        }
        characters = list(result["characters"].values())
        for group in ["characters", "weapons", "artifacts"]:
            records = result[group]
            print(group, len(records), "preview", sum(bool(d.get("preview")) for d in records.values()))
        print("hits", sum(len(c["hits"]) for c in characters), flush=True)
        assert all(c["hits"] for c in characters)
        sheets = [self.avatars, self.items, self.icons]
        if skip_images:
            for sheet in sheets:
                image = ROOT / "assets" / f"{sheet.name}.webp"
                with Image.open(image) as im:
                    assert im.size == (sheet.columns * sheet.size,
                                       (len(sheet.icons) + sheet.columns - 1) // sheet.columns * sheet.size)
            result["sheets"] = {s.name: [s.columns, (len(s.icons) + s.columns - 1) // s.columns] for s in sheets}
        else:
            result["sheets"] = {s.name: s.save() for s in sheets}
        payload = json.dumps(result, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        (ROOT / "data/catalog.js").write_text(
            "// Generated by scripts/build.py from gi.nanoka.cc\n"
            f"globalThis.NahidaData = {payload};\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--skip-images", action="store_true", help="For talent-only edits")
    args = parser.parse_args()
    Snapshot(args.cache).build(args.skip_images)
