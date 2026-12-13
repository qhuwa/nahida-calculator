// Suggested starting loadouts, separate from the numeric Nanoka catalog.
// Each tuple contains weapon, set (or 2+2), sands, goblet and circlet.
// Guide links describe viable roles and alternatives, not a universal ranking.
(() => {
  'use strict';
  const presets = {};
  const kqm = slug => 'https://keqingmains.com/q/' + slug + '-quickguide/';
  function entry(id, slug, lead, support, note) {
    presets[id] = { lead, support, source: slug && (slug.startsWith('https:') ? slug : kqm(slug)), note };
  }
  const atk = 'atkPct', hp = 'hpPct', def = 'defPct', em = 'em', er = 'er', cr = 'cr', cd = 'cd', heal = 'heal';
  const P = 'Pyro', H = 'Hydro', A = 'Anemo', E = 'Electro', C = 'Cryo', G = 'Geo', D = 'Dendro', phys = 'Physical';
  const ice = 14001, wind = 15002, troupe = 15003, thunder = 15005, witch = 15006, noble = 15007;
  const tenacity = 15017, pale = 15018, emblem = 15020, husk = 15021, clam = 15022, forest = 15025;
  const gilded = 15026, paradise = 15028, hunter = 15031, golden = 15032, bond = 15035, witchWind = 15044;

  entry(2, 'ayaka', [11509, ice, atk, C, cr], null, '以冲刺附魔后的冰伤和冻结队爆发为主。');
  entry(3, 'jean', [11505, wind, atk, A, cd], [11401, wind, er, atk, heal], '输出堆攻击与风伤，辅助用西风兼顾治疗、充能和扩散减抗。');
  entry(6, 'lisa', [14509, thunder, em, E, cr], [14302, noble, er, E, cr], '站场走激化，辅助用爆发减防并提供讨龙和宗室攻击加成。');
  entry(14, 'barbara', [14501, troupe, atk, H, cr], [14302, 14004, hp, hp, heal], '输出按蒸发重击，辅助侧重治疗与切人增攻。');
  entry(15, 'kaeya', [11509, ice, atk, C, cr], [11505, emblem, er, C, cd], '前台按冰附魔冻结，后台侧重爆发。');
  entry(16, 'diluc', [12510, witch, atk, P, cr], null, '多段战技叠魔女，适合蒸发或融化输出。');
  entry(20, 'razor', [12515, witchWind, atk, phys, cr], null, '按开启课业的站场普攻配置，物理与雷伤可随所选招式调整。');
  entry(21, 'amber', [15512, troupe, atk, P, cr], [15503, noble, er, P, cr], '瞄准重击和后台爆发辅助分开配置。');
  entry(22, 'venti', [15515, witchWind, atk, A, cd], [15503, wind, em, em, em], '课业强化输出与风套扩散减抗分开配置。');
  entry(23, 'xiangling', [13511, emblem, em, P, cd], [13509, emblem, er, P, cr], '输出偏向蒸发旋火轮，后台优先充能和爆发。');
  entry(24, 'beidou', [12511, thunder, atk, E, cd], [12502, emblem, er, E, cr], '前台偏激化和弹反，后台以斫雷伤害为主。');
  entry(25, 'xingqiu', [11505, emblem, atk, H, cd], [11403, emblem, er, H, cr], '输出偏雨帘剑伤害，辅助用祭礼剑补能。');
  entry(26, 'xiao', [13505, 15023, atk, A, cd], null, '爆发期间持续损失生命，适配辰砂与下落攻击。');
  entry(27, 'ningguang', [14502, [15014, 15001], atk, G, cd], [14302, noble, er, G, cr], '前台兼顾重击与爆发，辅助按速切爆发增攻。');
  entry(29, 'klee', [14521, witchWind, atk, P, cr], null, '按课业强化后的火元素站场配置。');
  entry(30, 'zhongli', [13501, [15014, noble], hp, G, cr], [13303, tenacity, hp, hp, hp], '输出侧重天星，辅助优先护盾量与千岩增攻。');
  entry(31, 'fischl', [15509, [15001, thunder], atk, E, cr], [15515, golden, atk, E, cr], '前台兼顾普通攻击和奥兹，后台以奥兹战技为主。');
  entry(32, 'bennett', [11509, witch, atk, P, cr], [11501, noble, er, hp, heal], '输出按火伤，辅助利用高基础攻击力和宗室提升队伍攻击。');
  entry(33, 'tartaglia', [15507, 15029, atk, H, cd], null, '近战普攻、重击、断流和爆发可共同利用水仙套。');
  entry(34, 'noelle', [12510, husk, def, G, cr], [12407, husk, def, def, heal], '华馆提供防御，前台用于大扫除，辅助用于护盾和治疗。');
  entry(35, 'qiqi', [11501, clam, atk, phys, cr], [11401, tenacity, atk, atk, heal], '前台按物理普攻与治疗，后台侧重战技治疗和辅助。海染泡沫需另算。');
  entry(36, 'chongyun', [12510, ice, atk, C, cr], [12502, noble, er, C, cr], '输出使用冰附魔，辅助以附魔领域和速切爆发为主。');
  entry(37, 'ganyu', [15511, troupe, em, C, cd], [15503, noble, er, C, cr], '前台按融化蓄力箭，后台以爆发挂冰与队伍增益为主。');
  entry(38, 'albedo', [11514, golden, def, G, cr], [11516, husk, def, G, cr], '阳华按防御力结算，辅助用岩峰巡歌提供团队增伤。');
  entry(39, 'diona', null, [15403, noble, hp, hp, hp], '以护盾、治疗、冰元素补能和宗室增攻为主。');
  entry(41, 'mona', [14501, emblem, atk, H, cr], [14302, noble, er, H, cr], '输出按蒸发爆发，辅助侧重星异、增攻与充能。');
  entry(42, 'keqing', [11509, thunder, atk, E, cr], null, '以雷附魔和超激化输出为主。');
  entry(43, 'sucrose', [14403, wind, em, em, em], [14511, wind, em, em, em], '前台以扩散驱动，辅助堆精通并为队伍分享精通。');
  entry(44, 'https://keqingmains.com/xinyan/', [12510, [15008, pale], atk, phys, cr], [12407, tenacity, def, def, def], '物理输出与高防御护盾分开配置。');
  entry(45, 'rosaria', [13501, emblem, atk, C, cr], [13407, noble, er, C, cr], '输出侧重冰伤爆发，辅助侧重暴击率分享和补能。');
  entry(46, 'hu-tao', [13501, witch, hp, P, cr], null, '按低生命值下的火附魔蒸发重击配置。');
  entry(47, 'kazuha', [11509, wind, atk, A, cr], [11503, wind, em, em, em], '输出偏战技与下落攻击，辅助以扩散减抗和精通转增伤为主。');
  entry(48, 'yanfei', [14501, witch, atk, P, cr], [14406, noble, er, hp, hp], '前台按火伤重击，护盾辅助需要四命，低命仍能提供试作金珀和宗室效果。');
  entry(49, 'yoimiya', [15509, 15019, atk, P, cr], null, '战技附魔后持续普通攻击，追忆需有足够元素能量。');
  entry(50, 'thoma', [13401, paradise, em, em, em], [13407, noble, er, hp, hp], '输出按烈绽放触发者，辅助以护盾与爆发循环为主。');
  entry(51, 'eula', [12503, pale, atk, phys, cr], null, '兼顾物理普攻和光降之剑。');
  entry(52, 'raiden', [13509, emblem, er, E, cr], [13401, paradise, em, em, em], '前台使用爆发输出，后台按战技触发超绽放配置。');
  entry(53, 'sayu', [12502, wind, em, em, em], [12401, wind, er, atk, heal], '前台以长按战技扩散，辅助侧重治疗和补能。');
  entry(54, 'kokomi', [14506, clam, hp, H, heal], [14302, tenacity, hp, hp, heal], '站场用爆发强化普攻，辅助用水母维持千岩增攻。海染泡沫需另算。');
  entry(55, 'gorou', null, [15401, noble, er, def, cr], '辅助按岩队防御增益和补能配置，队伍已有宗室时可换流放者。');
  entry(56, 'sara', [15501, emblem, atk, E, cd], [15503, noble, er, E, cr], '输出侧重雷伤爆发，辅助兼顾基础攻击力和队伍增益。');
  entry(57, 'itto', [12510, husk, def, G, cr], null, '防御转攻击与荒泷逆袈裟适配赤角和华馆。');
  entry(58, 'yae', [14509, gilded, em, E, cr], [14509, golden, atk, E, cr], '输出按激化与爆发混合，后台以杀生樱为主。');
  entry(59, 'heizou', [14501, wind, atk, A, cr], [14302, wind, em, em, em], '输出侧重勠心拳，辅助以扩散减抗与讨龙增攻为主。');
  entry(60, 'yelan', [15508, emblem, hp, H, cr], [15503, emblem, er, H, cr], '直伤采用若水，辅助用终末提供队伍增益。');
  entry(61, 'kirara', null, [11511, [tenacity, 15030], hp, hp, hp], '生命值同时提升护盾和圣显之钥的精通转化。');
  entry(62, 'aloy', [15509, ice, atk, C, cr], [15503, noble, er, C, cr], '冰驰站场与后台爆发辅助分别配置。');
  entry(63, 'shenhe', null, [13507, noble, atk, atk, atk], '高攻击力提升冰翎附加值，宗室提供队伍攻击。');
  entry(64, 'yunjin', null, [13407, husk, def, def, def], '高防御力提升飞云旗阵附加值。');
  entry(65, 'shinobu', [11503, paradise, em, em, em], [11511, tenacity, hp, hp, heal], '按超绽放触发者或治疗增益辅助选择。');
  entry(66, 'ayato', [11510, 15016, atk, H, cd], [11401, noble, er, H, cr], '输出按瞬水剑普攻，辅助用爆发挂水、增攻和补能。');
  entry(67, 'collei', null, [15503, forest, er, D, cr], '战技与爆发施加草元素，深林降低草抗。');
  entry(68, 'dori', [12502, thunder, em, E, cr], [12401, noble, er, hp, heal], '前台激化附魔需六命，辅助以爆发治疗和补能为主。');
  entry(69, 'tighnari', [15511, troupe, em, D, cd], null, '速切蔓激化重击，通常由队友携带深林。');
  entry(70, 'nilou', [11511, [15016, 15029], hp, H, cr], [11511, [tenacity, 15030], hp, hp, hp], '输出按水伤剑舞，辅助以水草丰穰之核的生命值增伤为主。');
  entry(71, 'cyno', [13511, thunder, em, E, cd], null, '元素精通兼顾激化与赤沙攻击转化。');
  entry(72, 'candace', [13501, emblem, hp, H, cr], [13407, noble, er, hp, hp], '输出侧重战技和爆发，辅助以生命值提升元素普攻增伤。');
  entry(73, 'https://keqingmains.com/nahida/', [14511, forest, em, D, cr], [14511, forest, em, em, em], '单人持有深林时优先降低草抗。若队友已有深林，输出可改饰金。');
  entry(74, 'layla', null, [11511, tenacity, hp, hp, hp], '堆生命提高护盾量，飞星命中维持千岩增攻。');
  entry(75, 'wanderer', [14512, 15027, atk, A, cr], null, '按空居状态下的风伤普攻配置。');
  entry(76, 'faruzan', [15507, [wind, 15027], atk, A, cd], [15401, noble, er, A, cr], '输出侧重战技与重击，辅助优先爆发循环，六命可改千岩。');
  entry(77, 'yaoyao', null, [13407, forest, hp, hp, heal], '以月桂持续治疗和深林减抗为主。');
  entry(78, 'alhaitham', [11512, gilded, em, D, cr], null, '蔓激化与光幕都能利用精通，通常由队友携带深林。');
  entry(79, 'dehya', [12511, emblem, er, P, cd], [12401, tenacity, hp, hp, hp], '输出侧重爆发，辅助以领域承伤和千岩增攻为主。');
  entry(80, 'mika', null, [13407, noble, er, hp, heal], '辅助以治疗、攻速与物理增伤为主。');
  entry(81, 'kaveh', [12401, forest, er, em, em], null, '按站场绽放驱动配置，队友已携带深林时可更换精通套。');
  entry(82, 'baizhu', null, [14505, forest, hp, hp, hp], '生命值提高治疗与草反应增益，深林提供草抗降低。');
  entry(83, 'lynette', [11509, wind, atk, A, cr], [11403, wind, er, A, cr], '输出偏战技与爆发，辅助优先风套减抗和补能。');
  entry(84, 'lyney', [15512, hunter, atk, P, cr], null, '利用生命增减强化蓄力重击，适合多火队。');
  entry(85, 'freminet', [12515, pale, atk, phys, cr], null, '默认物理高压粉碎，低压冰伤可改冰套。');
  entry(86, 'wriothesley', [14513, hunter, atk, C, cd], null, '生命值变动配合普攻、重击强化。');
  entry(87, 'neuvillette', [14514, hunter, hp, H, cr], null, '蓄力重击消耗生命，适配万世和逐影。');
  entry(88, 'charlotte', null, [14406, noble, er, atk, heal], '爆发全队治疗并以金珀补能。');
  entry(89, 'furina', [11513, golden, hp, H, cr], [11511, golden, hp, hp, cr], '前者侧重沙龙成员输出，辅助用圣显之钥提供生命与队伍精通。');
  entry(90, 'chevreuse', null, [13407, noble, hp, hp, hp], '雷火队按生命值提升队伍攻击，宗室补充增攻。');
  entry(91, 'navia', [12512, 15034, atk, G, cd], null, '按结晶护盾覆盖下的晶火射击配置。');
  entry(92, 'gaming', [12515, witch, em, P, cr], null, '按蒸发下落攻击配置。');
  entry(93, 'xianyun', [14515, 15039, atk, A, cr], [14515, wind, atk, atk, atk], '站场强化下落攻击，辅助以攻击力提高队友下落附加值。');
  entry(94, 'chiori', [11514, husk, def, G, cr], [11514, golden, def, G, cr], '站场兼顾普攻和爆发，后台侧重袖的战技伤害。');
  entry(95, 'sigewinne', null, [15513, [tenacity, 15030], hp, hp, hp], '生命值兼顾治疗和后台战技附加值。');
  entry(96, 'arlecchino', [13512, bond, atk, P, cd], null, '按生命之契强化火附魔普攻配置。');
  entry(97, 'sethos', [15511, troupe, em, E, cd], null, '按激化重击配置，精通同时作用于多项倍率。');
  entry(98, 'clorinde', [11515, bond, atk, E, cr], null, '生命之契变动强化夜巡状态输出。');
  entry(99, 'emilie', [13513, 15036, atk, D, cd], null, '以燃烧队柔灯之匣为主要伤害来源。');

  entry('travelerPyro', 'pyro-traveler', [11509, 15038, atk, P, cr], [11503, 15037, er, P, cr], '火主前台使用黑曜，辅助利用夜魂反应触发烬城。');
  entry('travelerHydro', 'hydro-traveler', [11513, golden, hp, H, cr], [11401, noble, er, H, cr], '水主输出偏战技，后台以宗室增攻和补能为主。');
  entry('travelerAnemo', 'https://keqingmains.com/anemo-traveler/', [11505, wind, atk, A, cd], [11503, wind, em, em, em], '风主可选风伤或精通扩散，二者均可使用翠绿之影。');
  entry('travelerCryo', 'https://keqingmains.com/i/cryo-traveler-stellar-conduct/', [11521, 15046, atk, C, cr], null, '冰主按星超导输出配置，需满足对应反应条件。');
  entry('travelerGeo', 'https://keqingmains.com/geo-traveler/', [11505, 15034, atk, G, cd], [11401, noble, er, G, cr], '岩主输出按战技和结晶护盾，辅助侧重爆发与补能。');
  entry('travelerElectro', 'https://keqingmains.com/electro-traveler/', null, [11401, noble, er, E, cr], '雷主辅助以勾玉回能和爆发增攻为主。');
  entry('travelerDendro', 'dendro-traveler', [11505, forest, em, D, cd], [11401, forest, er, D, cr], '草主以草灯莲持续挂草和深林减抗为主。');
  // Both mannequins share the same kit. Their elements have different
  // numeric suffixes from the Travelers, so match on element instead.
  for (const element of [P, H, E, C, A, G, D]) {
    entry('mannequin' + element, null, [11505, [15001, 15019], atk, element, cd], null,
      '按奇偶的攻击力倍率选用通用双攻击套，杯位匹配当前元素。');
  }
  globalThis.NahidaPresets = presets;
})();
