"""Extract per-hit talent multipliers from Nanoka's Chinese character records.

The skill supplying a level (group) can differ from the damage bonus that
applies (kind). Preserve full parameter precision rather than the rounded
values shown by the game's F1P etc. formatting directives.
"""

import re


_STATS = {"攻击力": "atk", "元素精通": "em", "防御力": "def", "生命值上限": "hp"}
_TERM = re.compile(r"\{param(\d+):(?:F\d+)?P\}(攻击力|元素精通|防御力|生命值上限|冰元素|物理)?(?:\*(\d+))?")
_EXCLUDE = re.compile("提升|提高|增加|减免|间隔|加成|每层能量伤害")
_CHARGED = re.compile(
    "重击|瞄准射击|霜华矢|焰硝矢|花筥箭|藏蕴花矢|破局矢|贯影箭|礼花术弹|隐具魔术箭|"
    "小小关心气泡|星璇|荒泷逆袈裟|左一文字斩|雷霆飞缒|唤灵之祷|月露涤荡|递变聚爆|"
    "功率过载|抵近轰击|幻戏|追影弹|苍噬"
)
_PLUNGE = re.compile("下坠期间|坠地冲击|下落攻击|闲云冲击波|大火山崩落")
_CONVERTED = re.compile(
    "附加元素|附带元素|聚风真眼|彩练术弹|焕光追影弹|溢光索魂弹|镇静标记|"
    "猫猫球|猫型家用互助协调器|咚锵锵·裁魔之惩"
)
_ATTACK_IN_SKILL = re.compile(
    "瞬水剑|踏云献瑞|闲云冲击波|驰猎|贯夜|鲨鲨撕咬|多重瞄准点按|追影弹|"
    "驰轮车(?:普通攻击|重击|坠地)|秘药弹|幻戏|月转时隙|狂飙突进|苍噬|准雷定锚普通攻击"
)
_REACTIONS = {
    "月感电": "lunarCharged", "月绽放": "lunarBloom", "月结晶": "lunarCrystallize",
    "星超导": "stellarConduct", "星扩散": "stellarSwirl",
}
# Fixed volleys described in skill prose rather than in the multiplier.
# Leave repeated pulses, conditional volleys and "each" rows at one hit.
_VOLLEYS = {
    ("重云", "Q", "技能伤害"): 3,
    ("多莉", "E", "售后服务弹伤害"): 2,
    ("提纳里", "A", "藏蕴花矢伤害"): 4,
    ("提纳里", "Q", "缠藤箭伤害"): 6,
    ("提纳里", "Q", "次级缠藤箭伤害"): 6,
    ("莱依拉", "E", "飞星伤害"): 4,
    ("那维莱特", "Q", "水瀑伤害"): 2,
    ("希诺宁", "Q", "追加节拍伤害"): 2,
    ("菲林斯", "Q", "中间段月感电伤害"): 2,
    ("桑多涅", "E", "棱晶弹伤害"): 2,
    ("达妮卡", "Q", "二段/三段/四段雷元素伤害"): 3,
}

# Independent, fixed-ratio hits written only in passive / constellation prose.
# Never add these to the parent attack automatically. P is a display group,
# while the actual damage type remains normal/charged/skill/burst/other.
# source, label, damage type, rate in percentage points, hit count, reaction,
# optional restrictions or element overrides for hits that differ from the caster
_ABSORBED = {"element": "Pyro", "note": "转化元素暂按火计，请按实际吸收或转化的元素修改。"}
_ADDITIONAL = {
    "雷泽": [
        ("C6", "天狼·落雷", "other", {"atk": 100}, 1, None),
        ("U", "雷之印溢出·落雷", "other", {"atk": 150}, 1, None, {"hexerei": True}),
    ],
    "香菱": [("C2", "内爆", "other", {"atk": 75}, 1, None)],
    "北斗": [("C4", "牵星觅乡岸·附带雷伤", "other", {"atk": 20}, 1, None)],
    "纳西妲": [("C6", "灭净三业·业障除", "skill", {"atk": 200, "em": 400}, 1, None)],
    "菲谢尔": [
        ("A4", "断罪雷影·圣裁之雷", "skill", {"atk": 80}, 1, None),
        ("C4", "至夜幻现·额外雷伤", "burst", {"atk": 222}, 1, None),
        ("C6", "奥兹·协同攻击", "skill", {"atk": 30}, 1, None),
        ("C1", "幽邃鸦眼·协同攻击", "normal", {"atk": 22}, 1, None, {"element": "Physical"}),
    ],
    "诺艾尔": [("C4", "护心铠·破碎", "skill", {"atk": 400}, 1, None)],
    "重云": [("C1", "释凌咏冰·冰之刃", "other", {"atk": 50}, 3, None)],
    "刻晴": [("C1", "雷厉·单处雷伤", "other", {"atk": 50}, 1, None,
             {"note": "消失与出现位置各有一次伤害，同一目标两次都命中时填 2 段。"})],
    "枫原万叶": [("A1", "乱岚拨止·转化元素", "plunge", {"atk": 200}, 1, None, _ABSORBED)],
    "珊瑚宫心海": [("C1", "决水于溪·游鱼", "other", {"hp": 30}, 1, None)],
    "神里绫人": [("C6", "额外瞬水剑", "normal", {"atk": 450}, 2, None,
               {"note": "两次额外瞬水剑不附加浪闪伤害。"})],
    "流浪者": [("A4", "倾落·风矢", "other", {"atk": 35}, 4, None)],
    "烟绯": [("A4", "重击暴击·追加伤害", "charged", {"atk": 80}, 1, None)],
    "夜兰": [("C2", "玄掷玲珑·额外水箭", "burst", {"hp": 14}, 1, None)],
    "绮良良": [("C4", "猫草小豆蔻·协同攻击", "burst", {"atk": 200}, 1, None)],
    "久岐忍": [("C4", "雷草标", "skill", {"hp": 9.7}, 1, None)],
    "柯莱": [
        ("A1", "新叶·单次伤害", "skill", {"atk": 40}, 1, None),
        ("C6", "迷你柯里安巴", "other", {"atk": 200}, 1, None),
    ],
    "提纳里": [("C6", "额外藏蕴花矢", "charged", {"atk": 150}, 1, None)],
    "赛诺": [
        ("A1", "渡荒之雷", "skill", {"atk": 100}, 3, None),
        ("A1+", "渡荒之雷·星偕", "other", {"atk": 200}, 3, "stellarConduct"),
    ],
    "可莉": [("C4", "一触即发·爆炸", "other", {"atk": 555}, 1, None)],
    "八重神子": [
        ("U", "杀生樱·额外落雷", "other", {"atk": 200}, 1, "stellarConduct"),
        ("A1+", "三株杀生樱·额外雷击", "other", {"atk": 40}, 1, None,
         {"id": "yae-a1", "note": "附近已有至少三株杀生樱时施放战技，按实际触发一次计算。"}),
        ("A1+", "三株杀生樱·额外雷击（辉映）", "other", {"atk": 50}, 1, "stellarConduct",
         {"id": "yae-a1-stellar", "note": "辉映·星超导时取代普通额外雷击，同一次施放只计一种。"}),
    ],
    "梦见月瑞希": [
        ("U", "梦浮·星扩散", "other", {"em": 1000}, 1, "stellarSwirl"),
        ("C1+", "二十三夜待·追加风伤", "other", {"em": 1000}, 1, None),
        ("C1+", "二十三夜待·星扩散", "other", {"em": 400}, 1, "stellarSwirl"),
    ],
    "坎蒂丝": [("C6", "衍潮冲击", "burst", {"hp": 15}, 1, None)],
    "白术": [("C2", "游丝徵灵·切", "skill", {"atk": 250}, 1, None)],
    "那维莱特": [("C6", "衡平推裁·洪流", "charged", {"hp": 10}, 2, None)],
    "夏洛蒂": [("C6", "温亨廷先生·协同攻击", "burst", {"atk": 180}, 1, None)],
    "夏沃蕾": [("C2", "连锁殉爆", "skill", {"atk": 120}, 2, None)],
    "阿蕾奇诺": [("C2", "厄月血火", "other", {"atk": 900}, 1, None, {"minAsc": 1})],
    "克洛琳德": [
        ("C1", "夜巡之影·协同攻击", "normal", {"atk": 30}, 2, None),
        ("C6", "明烛之影·追击", "normal", {"atk": 200}, 1, None),
    ],
    "艾梅莉埃": [("A1", "清露香氛", "other", {"atk": 600}, 1, None)],
    "卡齐娜": [("C6", "护盾替换或摧毁·额外岩伤", "other", {"def": 200}, 1, None)],
    "欧洛伦": [("A1", "显象超感", "other", {"atk": 160}, 1, None)],
    "恰斯卡": [
        ("C2", "多重瞄准·转化追击", "charged", {"atk": 400}, 1, None, _ABSORBED),
        ("C4", "索魂命袭·转化追击", "charged", {"atk": 400}, 1, None, _ABSORBED),
    ],
    "茜特菈莉": [("C4", "宿灵之髑·黑星", "other", {"em": 1800}, 1, None)],
    "爱可菲": [("C6", "特级冻霜芭菲", "skill", {"atk": 500}, 1, None)],
    "伊法": [("C6", "援护射击·额外秘药弹", "normal", {"atk": 120}, 1, None)],
    "丝柯克": [
        ("C1", "汲取虚境裂隙·晶刃", "charged", {"atk": 500}, 1, None, {"minAsc": 1}),
        ("C6", "极恶技·斩·爆发协同（每层）", "burst", {"atk": 750}, 1, None, {"minAsc": 1}),
        ("C6", "极恶技·斩·普攻协同", "normal", {"atk": 180}, 3, None, {"minAsc": 1}),
        ("C6", "极恶技·斩·受击反击", "charged", {"atk": 180}, 3, None, {"minAsc": 1}),
    ],
    "伊涅芙": [
        ("A1", "薇尔琪塔·雷暴云额外攻击", "other", {"atk": 65}, 1, "lunarCharged"),
        ("C2", "惩戒敕谕", "other", {"atk": 300}, 1, "lunarCharged"),
        ("C6", "载流复合·雷击追加", "other", {"atk": 135}, 1, "lunarCharged"),
    ],
    "菈乌玛": [
        ("C6", "霜林圣域·额外攻击", "other", {"em": 185}, 1, "lunarBloom"),
        ("C6", "苍色祷歌·强化普通攻击", "other", {"em": 150}, 1, "lunarBloom"),
    ],
    "菲林斯": [("C2", "北国枪阵·普攻追加", "other", {"atk": 50}, 1, "lunarCharged")],
    "爱诺": [("C2", "冷静一下鸭·额外水弹", "burst", {"atk": 25, "em": 100}, 1, None)],
    "奈芙尔": [
        ("C6", "幻戏自身二段·月绽放", "other", {"em": 85}, 1, "lunarBloom",
         {"note": "六命后替代幻戏自身二段，勿与原二段重复计算。"}),
        ("C6", "幻戏结束·月绽放", "other", {"em": 120}, 1, "lunarBloom"),
    ],
    "法尔伽": [("C2", "天光破晓·额外风伤", "other", {"atk": 800}, 1, None)],
    "洛恩": [("C2", "破邪之刃·追加攻击", "other", {"atk": 500}, 1, None)],
    "布伦妮": [("A1", "狩灾誓锤·转化元素", "burst", {"atk": 150}, 1, None, _ABSORBED)],
    "叶洛亚": [("C2", "阿咚·额外攻击", "burst", {"def": 200, "em": 400}, 1, None)],
    "桑多涅": [
        ("C4", "棱晶谐振炮·星超导", "other", {"atk": 125}, 1, "stellarConduct"),
        ("C4", "棱晶谐振炮·星扩散", "other", {"atk": 187.5}, 1, "stellarSwirl"),
        ("C6", "集束型冷凝射线·追加冰伤", "charged", {"atk": 100}, 4, None),
        ("C6", "集束型冷凝射线·追加星超导", "other", {"atk": 80}, 4, "stellarConduct"),
        ("C6", "集束型冷凝射线·追加星扩散", "other", {"atk": 120}, 4, "stellarSwirl"),
    ],
    "米提亚": [("C4", "侦测炉心·额外伤害", "other", {"em": 300}, 1, "stellarConduct")],
    "奥黛塔": [
        ("C1", "共舞结束·星超导", "other", {"atk": 300}, 1, "stellarConduct"),
        ("C1", "共舞结束·星扩散", "other", {"atk": 450}, 1, "stellarSwirl"),
        ("C4", "雪鹄之梦·协同星超导", "other", {"atk": 66}, 1, "stellarConduct"),
        ("C4", "雪鹄之梦·协同星扩散", "other", {"atk": 99}, 1, "stellarSwirl"),
    ],
    "奇偶": [("A1", "禁限区域·离场爆炸", "other", {"atk": 200}, 1, None)],
    "旅行者-Anemo": [
        ("A1", "裂空之风·风刃", "other", {"atk": 60}, 1, None),
        ("U", "风旋·追加剑风（每种元素）", "charged", {"atk": 50}, 1, None, _ABSORBED),
    ],
    "旅行者-Electro": [("U", "雷岚·额外落雷", "charged", {"atk": 200}, 1, None)],
    "旅行者-Dendro": [("U", "草惠·蔓草莲台", "charged", {"atk": 120}, 2, None)],
    "旅行者-Geo": [("A4", "狂乱的崩岩·崩毁", "other", {"atk": 60}, 1, None)],
}


# Each entry reuses the level progression of an existing attack. The new ID
# distinguishes the extra hit from its parent when building a custom rotation.
# source, level group, source label, new label, percentage of original, hits
_LINKED = {
    "神里绫华": [
        ("C2", "Q", "切割伤害", "小型霜见雪关扉·切割", 20, 2),
        ("C2", "Q", "绽放伤害", "小型霜见雪关扉·绽放", 20, 2),
    ],
    "安柏": [
        ("C1", "A", "瞄准射击", "第二支箭·瞄准射击", 20, 1),
        ("C1", "A", "满蓄力瞄准射击", "第二支箭·满蓄力瞄准射击", 20, 1),
    ],
    "温迪": [
        ("C1", "A", "瞄准射击", "分裂箭·瞄准射击", 33, 2),
        ("C1", "A", "满蓄力瞄准射击", "分裂箭·满蓄力瞄准射击", 33, 2),
        *(("C1", "A", f"飓风箭·{i}段伤害", f"飓风箭·{i}段追踪箭", 20, 2) for i in "一二三四五六"),
    ],
    "可莉": [("C1", "Q", "轰轰火花伤害", "连环轰隆·火花", 120, 1)],
    "重云": [("A4", "E", "技能伤害", "追冰剑诀·灵刃", 100, 1)],
    "莫娜": [("A1", "E", "爆裂伤害", "冲刺虚影·破裂", 50, 1)],
    "优菈": [("A1", "Q", "光降之剑基础伤害", "残缺光降之剑", 50, 1)],
    "宵宫": [("C6", "A", f"炽焰箭·{i}段伤害", f"额外炽焰箭·{i}段", 60, 1) for i in "一二三四五"],
    "流浪者": [("C6", "A", f"空居·不生断·{i}段伤害", f"额外空居·不生断·{i}段", 40, 1) for i in "一二三"],
    "九条裟罗": [("C2", "E", "天狗咒雷·伏伤害", "乌羽·较弱的天狗咒雷·伏", 30, 1)],
    "千织": [
        ("A1", "E", "上挑攻击伤害", "织锦·协同攻击", 100, 1),
        ("C2", "E", "袖伤害", "绢·单次攻击", 170, 1),
    ],
}


def _source(raw, source):
    if source == "U":
        return raw["passives"][-1]
    if source.startswith("C"):
        return raw["constellations"][int(source[1]) - 1]
    return raw["passives"][{"A1": 0, "A4": 1}[source]]


def _verify(raw, talent, values, upgraded=False):
    text = re.sub(r"<[^>]+>", "", talent["special_desc" if upgraded else "desc"])
    available = {float(x) for x in re.findall(r"(\d+(?:\.\d+)?)%", text)}
    if not available.issuperset(values):
        raise ValueError(f"{raw['name']} {talent['name']} multiplier changed")


def linked(raw, attacks):
    hits = []
    for source, group, original, label, percent, count in _LINKED.get(raw["name"], []):
        talent = _source(raw, source)
        parent, = [h for h in attacks if h["group"] == group and h["label"] == original]
        _verify(raw, talent, [percent], parent.get("upgrade", False))
        rates = {k: [round(v * percent / 100, 8) for v in values] for k, values in parent["rates"].items()}
        note = f"{talent['name']}按「{original}」每段倍率的 {percent}% 计算，等级跟随 {group} 天赋。"
        if raw["name"] in ("宵宫", "温迪", "流浪者"):
            note += "按实际触发一次计算，未乘以触发概率。"
        hits.append({
            **parent, "id": f"{parent['id']}-{source}", "label": label, "requires": source,
            "hits": count, "rates": rates, "note": note,
        })
    return hits


def additional(raw):
    hits = []
    key = raw["name"].split("·")[0]
    if key == "旅行者":
        key += "-" + raw["element"]
    for n, (source, label, kind, rates, count, reaction, *extras) in enumerate(_ADDITIONAL.get(key, [])):
        upgraded = source.endswith("+")
        source = source.removesuffix("+")
        talent = _source(raw, source)
        _verify(raw, talent, rates.values(), upgraded)
        hit = {
            "id": f"passive-{source}-{n}", "group": "P", "requires": source,
            "talent": talent["name"], "label": label, "kind": kind, "element": raw["element"],
            "rates": {stat: [value] for stat, value in rates.items()}, "hits": count,
        }
        if reaction:
            hit["reaction"] = reaction
        if upgraded or source == "U":
            hit["upgrade"] = True
        if extras:
            hit.update(extras[0])
        hits.append(hit)
    return hits


def _variants(label, formula):
    """Split mutually exclusive variants before interpreting hit counts."""
    if "/每枚递变信标" in formula:
        formula = formula.removesuffix("/每枚递变信标")
        label += "（每枚递变信标）"
    parts = formula.split("/")
    if len(parts) == 1:
        return [(label, formula)]
    if "低空/高空" in label:
        labels = [label.replace("低空/高空", height) for height in ("低空", "高空")]
    elif "星超导/星扩散" in label:
        labels = [label.replace("星超导/星扩散", reaction) for reaction in ("星超导", "星扩散")]
    elif "雷元素伤害/星超导伤害" in label:
        labels = [label.replace("雷元素伤害/星超导伤害", element + "伤害") for element in ("雷元素", "星超导")]
    elif "剑舞步/旋舞步" in label:
        labels = [label.replace("剑舞步/旋舞步", dance) for dance in ("剑舞步", "旋舞步")]
    elif label == "水月/水轮伤害":
        labels = ["水月伤害", "水轮伤害"]
    elif label == "岩脊伤害/共鸣伤害":
        labels = label.split("/")
    else:
        suffixes = {
            "重击伤害": [f"{n}枚丹火印" for n in range(5)],
            "闲云冲击波伤害": [f"{n}次步天梯" for n in (1, 2, 3)],
            "驰猎伤害": ["生命之契≥100%", "生命之契＜100%"],
            "贯夜伤害": ["无生命之契", "生命之契不足100%", "贯夜·契令"],
            "总伤害": ["生命值＞50%", "生命值≤50%"],
        }[label]
        labels = [f"{label}（{s}）" for s in suffixes]
    # E.g. Nilou writes the shared basis only after the last alternative.
    if formula.endswith("生命值上限"):
        parts = [part.removesuffix("生命值上限") + "生命值上限" for part in parts]
    return zip(labels, parts, strict=True)


def _rates(levels, index):
    return [round(level["param"][int(index) - 1] * 100, 8) for level in levels]


def _components(levels, formula):
    """Return (rates, repetitions, element override) for each distinct hit."""
    formula = re.sub(r"^每(?:个|朵|枚草露)", "", formula).replace("对应角色", "")
    outer = re.fullmatch(r"\((.+)\)\*(\d+)", formula)
    repeat = 1
    if outer:
        formula, count = outer.groups()
        repeat = int(count)
    hits = []
    for term in formula.split("+"):
        match = _TERM.fullmatch(term)
        if not match:
            raise ValueError(f"无法识别的伤害倍率 {formula}")
        index, basis, times = match.groups()
        override = {"冰元素": "Cryo", "物理": "Physical"}.get(basis)
        # Zibai's two hits share the DEF suffix. Separate stat suffixes
        # (e.g. ATK + EM) describe one hit with two additive contributions.
        stat = _STATS.get(basis, "def" if formula.endswith("防御力") else "atk")
        hits.append(({stat: _rates(levels, index)}, repeat * int(times or 1), override))
    if len(hits) == 1:
        return hits
    merged = {k: v for rates, _, _ in hits for k, v in rates.items()}
    if len(merged) == len(hits):
        return [(merged, repeat, None)]
    if all(hit == hits[0] for hit in hits):
        return [(hits[0][0], hits[0][1] * len(hits), hits[0][2])]
    return hits


def _kind(name, group, label):
    if group == "A" and ("灵息之刺" in label or "流涌之刃" in label):
        return "other"
    if group == "Q" and name != "赛诺":
        if name == "安娜丝塔夏" and label.startswith(("凯旋", "裁灭", "苍星圣冕")):
            return "skill"
        return "plunge" if "大火山崩落" in label else "burst"
    if group == "E":
        stance = name in ("达达利亚", "丝柯克", "洛恩", "菲林斯", "安娜丝塔夏")
        stance_attack = stance and re.match("[一二三四五六]段|重击|下坠|低空|高空", label)
        if not (stance_attack or _ATTACK_IN_SKILL.search(label)):
            return "skill"
    if _PLUNGE.search(label):
        return "plunge"
    return "charged" if _CHARGED.search(label) else "normal"


def _reaction(name, group, label):
    for keyword, code in _REACTIONS.items():
        if keyword in label:
            return code
    if label.startswith("雷霆交响"):
        return "lunarCharged"
    if label.startswith(("月露涤荡", "幻戏虚影")) or (name == "菈乌玛" and label == "长按二段伤害"):
        return "lunarBloom"
    if label.startswith(("露米加力重锤", "露米百万吨重锤", "灵驹飞踏第二段", "月转时隙第四段额外")):
        return "lunarCrystallize"
    if name == "兹白" and group == "Q" and label == "技能第二段伤害":
        return "lunarCrystallize"
    return None


def _element(raw, group, label, kind, reaction):
    if reaction in ("lunarBloom", "lunarCharged", "lunarCrystallize"):
        return {"lunarBloom": "Dendro", "lunarCharged": "Electro", "lunarCrystallize": "Geo"}[reaction]
    if raw["name"] == "辛焱" and group == "Q" and label == "技能伤害":
        return "Physical"
    if label.startswith(("光降之剑基础", "四阶高压粉碎")):
        return "Physical"
    if group == "A" and raw["weapon"] != "WEAPON_CATALYST":
        if raw["weapon"] == "WEAPON_BOW" and kind == "charged" and label != "瞄准射击":
            return raw["element"]
        if not re.search("断流|灵息之刺|刃轮巡猎|雷霆飞缒|重击扫射|冷凝射线|功率过载|抵近轰击", label):
            return "Physical"
    return raw["element"]


def _special(hit, name, label, previous):
    """Explicit exceptions where the row alone omits the damage context."""
    volley = _VOLLEYS.get((name, hit["group"], label))
    if volley:
        hit["hits"] = volley
        hit["note"] = "按这一轮全部命中同一目标计算，可调整命中次数。"
    if _CONVERTED.search(label):
        hit.update(_ABSORBED)
    if name == "七七" and label in ("星超导伤害", "寒病鬼差协同攻击伤害"):
        hit.update(requires="U", upgrade=True)
    if name == "八重神子" and label == "杀生樱伤害·肆阶":
        hit["requires"] = "C2"
    if name == "烟绯" and label == "重击伤害（4枚丹火印）":
        hit["requires"] = "C6"
    if name == "法尔伽" and (label.startswith(("狂飙突进", "四风将起", "苍噬")) or label == "技能第一段伤害"):
        hit["note"] = "双剑按队伍元素转化，请按实际命中元素修改。"
    if label == "奥迹造影伤害":
        hit["note"] = "按尼可本人触发计算，其他触发者需使用对应角色的攻击力和元素。"
    if label == "中间段月感电伤害":
        hit["note"] = "满辉且附近存在雷暴云时为4击。"
    if label == "猫爪伤害":
        hit["note"] = "按单枚猫爪计算，点按发射2枚，长按发射5枚。"
    if label == "棱晶弹伤害":
        hit["note"] = "辉映时第二枚改为星烁反应伤害，计算普通部分请改为1击。"
    if name == "安娜丝塔夏" and hit["group"] == "E" and "冰元素伤害" in label:
        hit["note"] = "辉映时本段最后一击改为星烁反应伤害，请从普通部分扣除1击。"
    if label == "长按二段伤害" and name == "菈乌玛":
        hit["label"] += "（每枚草露）"
    if label == "技能伤害" and hit["group"] == "Q" and name == "玛薇卡":
        hit["label"] = "坠日斩技能伤害"
    if "总伤害" in label:
        # Amber and Shinobu give both a per-hit and a total figure. Use
        # the former so flat bonuses and single-hit reactions remain valid.
        single = next(h for h in previous if h["label"] == label.split("（")[0].replace("总", "单次"))
        stat, total = next(iter(hit["rates"].items()))
        counts = {round(t / s) for t, s in zip(total, single["rates"][stat], strict=True)}
        if len(counts) != 1:
            raise ValueError(f"{name} {label} 的命中次数随等级变化")
        hit["hits"] = counts.pop()
        hit["rates"] = single["rates"]


def _modified_attacks(attacks, entry, formula):
    kind = "charged" if formula.endswith("重击伤害") else "normal"
    conditions = {"requires": "U", "upgrade": True, "hexerei": True} if entry["label"] == "飓风箭伤害" else {}
    for attack in attacks:
        if attack["group"] != "A" or attack["kind"] != kind or "factor" in attack:
            continue
        yield {
            **attack, **conditions,
            "id": f"{entry['id']}-{attack['id']}",
            "label": entry["label"].removesuffix("伤害") + "·" + attack["label"],
            "kind": "burst" if entry["label"] == "狼魂伤害" else kind,
            "element": entry["element"],
            "factor": {"group": entry["group"], "values": entry["rates"]["atk"]},
        }


def extract(key, raw):
    """Return selectable hits. Empty skill lists remain empty."""
    entries = []
    for i, skill in enumerate(raw["skills"]):
        group = "A" if i == 0 else "E" if i == 1 else "Q"
        levels = sorted(skill["promote"].values(), key=lambda level: level["level"])
        if not levels:
            continue
        if [level["level"] for level in levels] != list(range(1, len(levels) + 1)):
            raise ValueError(f"{key} {skill['name']} 的天赋等级不连续")
        for row, template in enumerate(levels[0]["desc"]):
            label, _, formula = template.replace(" ", "").partition("|")
            if not re.search("伤害|瞄准射击|幻戏虚影", label) or _EXCLUDE.search(label):
                continue
            modifier = re.search("(普通攻击|重击)伤害$", formula)
            for variant, (title, expression) in enumerate(_variants(label, formula)):
                if modifier:
                    expression = expression[:modifier.start()]
                parts = _components(levels, expression)
                kind = _kind(raw["name"], group, title)
                reaction = _reaction(raw["name"], group, title)
                element = _element(raw, group, title, kind, reaction)
                for n, (rates, hits, override) in enumerate(parts):
                    hit = {
                        "id": f"{skill['id']}-{row}-{variant}-{n}",
                        "group": group, "talent": skill["name"], "label": title,
                        "kind": kind, "element": override or element, "rates": rates, "hits": hits,
                    }
                    if modifier:
                        hit["element"] = raw["element"]
                        entries.extend(list(_modified_attacks(entries, hit, formula)))
                        continue
                    if reaction:
                        hit["reaction"] = reaction
                    if len(parts) > 1:
                        hit["label"] += {"Cryo": "·冰", "Physical": "·物理"}.get(override, f"·第{n+1}击")
                    _special(hit, raw["name"], title, entries)
                    entries.append(hit)
    if raw["name"] == "莱欧斯利":
        enhanced = {"强化斥逐拳·三段伤害", "强化斥逐拳·五段伤害", "重击伤害"}
        for entry in list(entries):
            if entry["label"] in enhanced:
                label = "天辉·凌跃拳" if entry["kind"] == "charged" else entry["label"] + "·星超导"
                stellar = {**entry, "id": entry["id"] + "-stellar", "label": label,
                           "reaction": "stellarConduct", "requires": "A1", "upgrade": True}
                entries.append(stellar)
                if "三段" not in label:
                    entries.append({**stellar, "id": stellar["id"] + "-ice", "requires": "C6",
                                    "label": label + "·额外冰锥", "minAsc": 1})
                if entry["kind"] == "charged":
                    entries.append({**entry, "id": entry["id"] + "-ice", "requires": "C6",
                                    "label": "惩戒·凌跃拳·额外冰锥", "minAsc": 1})
    return entries
