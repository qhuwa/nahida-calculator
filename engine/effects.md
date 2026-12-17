# 增益模块接口

普通浏览器脚本，IIFE 内在 `globalThis.Nahida` 上挂 `characterEffects(ctx)`、`weaponEffects(ctx)`、`artifactEffects(ctx)`。各函数处理一位装备者的一种来源，返回布尔值，已建模返回 true，未建模 false。即使条件未触发也要能区分是否已建模。局部支持可 `ctx.note('仅计入…')` 备注。脚本不操作 DOM。

## ctx

- `owner`、`lead`、`team` 分别为效果提供者、本次出招角色、所有出战成员。`team` 保持原有顺序并略去空位。`team[0]` 始终是主 C，`slot` 保留原始槽位。`isLead` 等于 `owner === lead`。成员字段 `id` 字符串如 10000073，`name` 中文，`element` 如 Dendro，`type` 为 Sword / Claymore / Polearm / Catalyst / Bow，`level` 数值，`asc` 突破阶数 0–6，`cons` 命座 0–6，`talents` 对象 A/E/Q 为已含等级命座的实际等级，`energy` 为爆发能量，`weapon` 武器对象，`refine` 精炼等级，`panel` 上一阶段最终属性对象。`lead.onField` 由本招的前后台决定。
- `hit` 为本次招式，含 `id, group, talent, label, kind, element, reaction`。group 为 A/E/Q 等，talent 为天赋名，label 为招式名，kind 是 normal/charged/plunge/skill/burst/other。element 是 Pyro/Hydro/Cryo/Electro/Dendro/Anemo/Geo/Physical。reaction 是 none/vaporize/melt/aggravate/spread/overload/superconduct/electroCharged/swirl/bloom/hyperbloom/burgeon/burning/shatter/lunarCharged/lunarBloom/lunarCrystallize/stellarConduct/stellarSwirl。剧变单独出数，与直伤相加，`hit.reactionElement` 为实际反应伤害对应抗性属性。月星只算天赋直伤。
- `param(group, n)` 取提供者 A/E/Q 天赋相应等级第 n 个原始参数（1 起，百分比需乘 100）。
- `group` 另有 P 和 X。P 表示固定倍率的独立攻击，X 表示用户自定义条目。这两类不叠加天赋等级。`requires` 记录突破、命座或强化的解锁条件。`locked` 为真时，配置保留，直伤和剧变均归零。招式的手动属性优先于自动附魔，实际增伤类型取 `kind`。
- `moonsign` 为 0、1、2 中的一项。`unlocked` 表示当前角色已开启课业或特殊强化。成员的 `hexerei` 在其完成课业后才为真。调用角色模块时，`ctx.hexerei` 要求当前提供者已完成课业且全队至少有两名已完成课业的角色。
- `weapon` 含 id 字符串、name 中文名、type、rank 星级。`refinement` 为当前精炼的 `{name, desc, params}`，params 为原 param_list。`set` 为圣遗物套装 `{id, name}`，`pieces` 为 2 或 4，4 时也计入 2 件套效果。两个 2 件套会各调用一次。
- 引擎对每一位成员的每一类来源依次执行 **base → convert → final** 三阶段，各阶段完成后才统一更新所有成员的 panel。base 处理固定增益和百分比属性。convert 按上一阶段面板进行属性转换，如班尼特、砂糖、胡桃。final 处理最终面板相关的伤害乘区或附加，如绝缘、纳西妲 A4。用 `phase` 字符串判断或给 add 传 phase 选项，默认 base。panel 含 `baseAtk, baseDef, baseHp, atk, def, hp, em, er, cr, cd`，后三项以百分点为单位。
- `opt(key, label, initial, max = 1, min = 0, step = 1)` 登记并读取一个控件。initial 为布尔时显示勾选框，数字为可调数值。可用 `pick(key, label, initial, {value: '显示名', ...})` 做单选，返回字符串。键仅需在当前来源内唯一，按各自角色、装备保存。控件随模块多次调用时自动去重。满足条件时默认触发，可提前准备的层数默认取上限。手动值优先，清除设置恢复自动。
- `owner.a1`、`owner.a4` 包含突破阶段和手动开关。`conditions` 提供队伍和当前招式之前已知的动作、反应、护盾等状态。装备模块可用 `N.equipmentConditions(ctx)` 区分预先施放与造成伤害。角色或队伍的硬性要求应在应用增益时复查。
- `average(max, secondsToFull, start = 0)` 以 `combat.duration` 为总时长，默认 18 秒，计算从起始值线性累积至满值、随后维持满值的加权平均。开启 `combat.fullBuffs` 时直接返回满值。将其返回值作为数字控件的默认值，并设置小数步长以保留小数层，手动输入仍然优先。
- `add(label, stats, {target = 'self', phase = 'base', unique = ''} = {})` 添加一条效果。target 可取 self（提供者本人）、lead（本次出招角色）、others（除提供者外所有成员）、team（全队），也可传入 team 中的具体成员对象。同一成员同名 unique 同一属性仅取最高值。label 说明来源，界面会自动前缀提供者与装备名。
- `owner.settings` 是本次命中实际使用的选项。默认读 `config.options`。当一项启用 `independent` 时，按该项的 `localOptions[角色编号]` 分开读取。设置的写入由界面和 `optionStore` 负责，计算过程中避免更改保存的配置。

## 全队结算

`N.calculate(state)` 按每位出招角色建立独立的动作记录。在 `members` 中按 `slot` 取对应的 `rows`、`total` 和 `dps`。顶层 `rows` 和 `count` 对应主 C，`main` 为主 C 期望，`support` 为所有队友期望之和，`total` 为两者之和。全队共用 `duration`。全员单招时 `duration` 和 `dps` 为 `null`。

角色的 `config.buffs` 加给本人。队友的 `config.mainBuffs` 只加给主 C。`state.tweaks` 作用于每次出招。`damageEnabled` 仅控制队友自己的伤害计数，不移除其提供的效果。`mapActions` 只在同一人同次计算中复用出招历史和技能配置相同的结果。各行的结果视为只读，修改招式时应操作 `N.editableRows(build)`。

## 自动词条搜索

`projection.js` 复用不依赖主 C 词条的增益。读取变化面板进行换算的效果放在 `convert` 或 `final` 阶段，控件默认值应独立于试算中的属性。当前优化器按每招单独处理暴击率封顶，假设主 C 的暴击率和暴击伤害不会再转化为自己的其他属性。新增此类转化时需同步修改 `optimizer.js` 的双暴分配，并对照 `calculateFixed` 检查试算与完整结算。

## stats 字段

全部百分比填百分点，如 20 表示 20%。攻击力、生命值、防御力的百分比为 `atkPct, hpPct, defPct`，固定值为 `atk, hp, def`。元素精通 `em`，充能效率 `er`，暴击率 `cr`，暴击伤害 `cd`，治疗加成 `heal`。通用增伤 `dmg`，限定属性增伤直接用 `Pyro, Physical` 等元素名，所有元素增伤（不含物理）`elemental`。限定招式增伤用 `normal, charged, plunge, skill, burst`。其他条件由模块判断。

全抗降低 `shred`，指定属性减抗用 `PyroShred, PhysicalShred` 等。减防 `defShred`，无视防御 `ignore`。倍率独立提升 `power`（如原本的 160% 填 60，多个独立乘算），倍率加算 `atkRate, hpRate, defRate, emRate`。基础伤害附加 `flat`（每段，仅普通直伤），擢升 `elevation`，当前反应专属增伤 `reaction`。仅月曜、星烁的基础提升 `specialBase` 和附加 `specialFlat`，仅剧变的附加 `transformFlat`、独立暴击率 `transformCr`、独立暴击伤害 `transformCd`。
