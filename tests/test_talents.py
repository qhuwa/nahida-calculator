"""Small, offline fixtures matching the Nanoka zh talent schema."""

import unittest

from scripts.talents import additional, extract, linked


def skill(number, lines=(), *params):
    # Reverse insertion order so that the parser must use the actual level.
    return {
        "id": number,
        "name": f"技能{number}",
        "promote": {
            str(i): {"level": i + 1, "desc": lines, "param": params[i]}
            for i in reversed(range(len(params)))
        },
    }


def character(*skills, name="纳西妲", weapon="WEAPON_CATALYST", element="Dendro"):
    raw = {"name": name, "weapon": weapon, "element": element, "skills": skills}
    return extract("10000073", raw)


class TalentTests(unittest.TestCase):
    def test_linked_hit_reuses_all_basis_stats_and_levels_without_editing_parent(self):
        raw = {"name": "千织", "passives": [{"name": "量体裁衣", "desc": "100%"}],
               "constellations": [{}, {"name": "落染五色", "desc": "170%"}]}
        attacks = character(skill(1), skill(2, [
            "上挑攻击伤害|{param1:P}攻击力+{param2:P}防御力", "袖伤害|{param3:P}攻击力+{param4:P}防御力",
        ], [1, 2, 0.38, 0.82], [2, 3, 0.6, 1.2]), name="千织", element="Geo")
        coordinated, silk = linked(raw, attacks)
        self.assertEqual(coordinated["requires"], "A1")
        self.assertEqual(coordinated["rates"], attacks[0]["rates"])
        self.assertNotEqual(coordinated["id"], attacks[0]["id"])
        self.assertEqual(silk["requires"], "C2")
        self.assertEqual(silk["group"], "E")
        self.assertEqual(silk["rates"], {"atk": [64.6, 102], "def": [139.4, 204]})
        self.assertEqual(attacks[1]["rates"], {"atk": [38, 60], "def": [82, 120]})

    def test_standalone_passive_hits_require_confirmed_normal_and_enhanced_rates(self):
        talent = {"name": "落羽的裁择", "desc": "攻击力的100%", "special_desc": "攻击力的<color>200%</color>"}
        raw = {"name": "赛诺", "element": "Electro", "passives": [talent]}
        regular, enhanced = additional(raw)
        self.assertNotIn("upgrade", regular)
        self.assertEqual(regular["rates"], {"atk": [100]})
        self.assertEqual(regular["hits"], 3)
        self.assertEqual(enhanced["rates"], {"atk": [200]})
        self.assertTrue(enhanced["upgrade"])
        self.assertEqual(enhanced["reaction"], "stellarConduct")
        talent["special_desc"] = "攻击力的150%"
        with self.assertRaisesRegex(ValueError, "multiplier changed"):
            additional(raw)

    def test_wriothesley_ice_hits_retain_the_source_talent_and_unlock_conditions(self):
        rows = character(skill(1, [
            "一段伤害|{param1:P}", "三段伤害|{param2:P}", "五段伤害|{param3:P}", "重击伤害|{param4:P}"
        ], [0.5, 0.6, 0.7, 1.1], [0.6, 0.7, 0.8, 1.2]),
            skill(2, ["强化斥逐拳伤害|{param1:P}普通攻击伤害"], [1.45], [1.52]),
            name="莱欧斯利", element="Cryo")
        self.assertEqual(len({hit["id"] for hit in rows}), len(rows))
        self.assertEqual(sum("requires" in hit for hit in rows), 6)
        base, stellar, extra, regular_extra = [hit for hit in rows if hit["kind"] == "charged"]
        self.assertEqual(stellar["rates"], base["rates"])
        self.assertEqual((extra["requires"], extra["minAsc"], extra["upgrade"]), ("C6", 1, True))
        self.assertEqual(regular_extra["requires"], "C6")
        self.assertNotIn("reaction", regular_extra)
        last = next(h for h in rows if "五段" in h["label"] and "冰锥" in h["label"])
        self.assertEqual(last["rates"], {"atk": [70, 80]})
        self.assertEqual(last["factor"], {"group": "E", "values": [145, 152]})
        self.assertEqual(last["reaction"], "stellarConduct")

    def test_mixed_damage_uses_actual_level_and_ignores_non_hits(self):
        rows = character(
            skill(1),
            skill(2, [
                "灭净三业伤害|{param3:F1P}攻击力+{param4:F1P}元素精通",
                "护盾吸收量|{param1:P}生命值上限+{param2:I}",
                "持续治疗量|{param1:P}攻击力+{param2:I}",
                "灵息之刺伤害间隔|{param1:F1}秒",
                "伤害值提高|{param3:F1P}",
            ], [1, 2, 1.032, 2.064], [1, 2, 1.1094, 2.2188]),
            skill(3, ["火：伤害提升|1名角色{param1:F1P}"], [0.3]),
        )
        self.assertEqual(len(rows), 1)
        hit = rows[0]
        self.assertEqual(hit["rates"], {"atk": [103.2, 110.94], "em": [206.4, 221.88]})
        self.assertEqual((hit["group"], hit["kind"], hit["hits"]), ("E", "skill", 1))

    def test_repeat_applies_to_the_entire_expression(self):
        hit, = character(skill(1), skill(2, [
            "3枚光幕攻击伤害|({param1:F1P}攻击力+{param2:F1P}元素精通)*3"
        ], [0.672, 1.344]))
        self.assertEqual(hit["hits"], 3)
        self.assertEqual(hit["rates"], {"atk": [67.2], "em": [134.4]})

    def test_shared_defense_suffix_and_distinct_element_hits(self):
        rows = character(skill(1), skill(2, [
            "月转时隙三段伤害|{param1:F1P}+{param2:F1P}防御力",
            "袖伤害|{param1:P}攻击力+{param2:P}防御力",
            "二阶高压粉碎伤害|{param3:P}冰元素+{param4:P}物理",
        ], [0.345694, 0.345694, 0.7, 1.4]), element="Geo")
        self.assertEqual(rows[0]["rates"], {"def": [34.5694]})
        self.assertEqual(rows[0]["hits"], 2)
        self.assertEqual(rows[1]["rates"], {"atk": [34.5694], "def": [34.5694]})
        self.assertEqual([r["element"] for r in rows[2:]], ["Cryo", "Physical"])

    def test_unequal_hits_split_but_equal_hits_fold(self):
        rows = character(skill(1, [
            "一段伤害|{param1:F1P}+{param1:F1P}",
            "重击伤害|{param1:F1P}+{param2:F1P}",
        ], [1, 1], [2, 3]), name="旅行者", weapon="WEAPON_SWORD_ONE_HAND")
        self.assertEqual([r["hits"] for r in rows], [2, 1, 1])
        self.assertEqual([r["rates"]["atk"][1] for r in rows], [200, 200, 300])
        self.assertEqual(len({r["id"] for r in rows}), 3)
        self.assertTrue(all(r["element"] == "Physical" for r in rows))

    def test_alternatives_inherit_units_and_have_distinct_names(self):
        rows = character(skill(1), skill(2, [
            "剑舞步/旋舞步一段伤害|{param1:F1P}/{param2:F1P}生命值上限",
            "贯夜伤害|{param1:F1P}/{param2:F1P}/{param3:F1P}*3",
        ], [0.04, 0.05, 0.06]))
        self.assertEqual([r["rates"] for r in rows[:2]], [{"hp": [4]}, {"hp": [5]}])
        self.assertEqual([r["hits"] for r in rows[2:]], [1, 1, 3])
        self.assertEqual(len({r["label"] for r in rows}), len(rows))

    def test_totals_use_original_hit_multipliers(self):
        rows = character(skill(1), skill(2), skill(3, [
            "单次伤害|{param1:F1P}生命值上限",
            "总伤害|{param2:F1P}/{param3:F1P}生命值上限",
        ], [0.036048, 0.252336, 0.432576], [0.038752, 0.271261, 0.465019]), name="久岐忍")
        self.assertEqual([r["hits"] for r in rows], [1, 7, 12])
        self.assertTrue(all(r["rates"]["hp"] == [3.6048, 3.8752] for r in rows))

    def test_damage_kind_is_independent_of_talent_level_source(self):
        rows = character(skill(1), skill(2), skill(3, [
            "低空/高空坠地冲击伤害|{param1:P}/{param2:P}",
        ], [1.1, 1.4]), name="雷电将军", element="Electro")
        self.assertEqual([r["label"] for r in rows], ["低空坠地冲击伤害", "高空坠地冲击伤害"])
        self.assertTrue(all(r["kind"] == "burst" and r["group"] == "Q" for r in rows))
        hit, = character(skill(1), skill(2, ["一段瞬水剑伤害|{param1:P}"], [0.6]))
        self.assertEqual((hit["group"], hit["kind"]), ("E", "normal"))

    def test_enhanced_normals_keep_both_level_sources(self):
        rows = character(
            skill(1, ["一段伤害|{param1:F1P}*2", "瞄准射击|{param2:F1P}", "满蓄力瞄准射击|{param3:P}"],
                  [0.3564, 0.4386, 1.24]),
            skill(2, ["炽焰箭伤害|{param1:F1P}普通攻击伤害"], [1.37909]),
            name="宵宫", weapon="WEAPON_BOW", element="Pyro",
        )
        self.assertEqual([r["element"] for r in rows], ["Physical", "Physical", "Pyro", "Pyro"])
        self.assertEqual(rows[-1]["group"], "A")
        self.assertEqual(rows[-1]["rates"], {"atk": [35.64]})
        self.assertEqual(rows[-1]["hits"], 2)
        self.assertEqual(rows[-1]["factor"], {"group": "E", "values": [137.909]})

    def test_reaction_damage_and_elements(self):
        rows = character(skill(1, ["月露涤荡伤害|{param1:F1P}生命值上限*3"], [0.01]),
                         skill(2, ["引力干涉·月感电伤害|{param1:F1P}生命值上限",
                                   "引力干涉·月结晶伤害|{param2:F1P}生命值上限"], [0.02, 0.03]),
                         name="哥伦比娅", element="Hydro")
        self.assertEqual([r["reaction"] for r in rows], ["lunarBloom", "lunarCharged", "lunarCrystallize"])
        self.assertEqual([r["element"] for r in rows], ["Dendro", "Electro", "Geo"])
        rows = character(skill(1), skill(2, [
            "苍星圣冕星超导/星扩散伤害|{param1:P}/{param2:P}",
        ], [0.4, 0.6]), element="Cryo")
        self.assertEqual([r["reaction"] for r in rows], ["stellarConduct", "stellarSwirl"])
        self.assertTrue(all(r["element"] == "Cryo" for r in rows))

    def test_empty_and_alternate_sprint(self):
        self.assertEqual(character(), [])
        rows = character(skill(1), skill(2), skill(3, ["持续时间|{param1:I}秒"], [5]),
                         skill(4, ["切割伤害|{param1:P}"], [1.2]))
        self.assertEqual([r["group"] for r in rows], ["Q"])

    def test_fixed_volleys_are_distinct_from_per_projectile_rows(self):
        hit, = character(skill(1, ["藏蕴花矢伤害|{param1:P}"], [0.68]),
                         name="提纳里", weapon="WEAPON_BOW")
        self.assertEqual((hit["hits"], hit["kind"], hit["element"]), (4, "charged", "Dendro"))
        hit, = character(skill(1), skill(2, ["猫爪伤害|每个{param1:F1P}"], [0.42]),
                         name="迪奥娜", weapon="WEAPON_BOW", element="Cryo")
        self.assertEqual(hit["hits"], 1)
        self.assertIn("长按发射5枚", hit["note"])
