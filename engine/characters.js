// Source: Chinese talent, passive and constellation descriptions in the character data.
// Talent parameters are one-based fractions. Bonuses passed to add() are percentage points.
(() => {
  'use strict'

  const swirlable = { Pyro: '火', Hydro: '水', Cryo: '冰', Electro: '雷' }
  const cap = (value, max) => Math.max(0, Math.min(value, max))
  const chevreuseAtkPct = hp => cap(hp / 1000, 40)
  const crop = ['bloom', 'hyperbloom', 'burgeon', 'burning']
  const catalyze = ['aggravate', 'spread']
  const leadBase = { target: 'lead' }
  const all = { target: 'team' }
  const others = { target: 'others' }
  const convert = { phase: 'convert' }
  const final = { phase: 'final' }
  const leadConvert = { ...leadBase, ...convert }
  const leadFinal = { ...leadBase, ...final }
  const lunar = { lunarCharged: '月感电', lunarBloom: '月绽放', lunarCrystallize: '月结晶' }

  function transformCrit(add, label, chance) {
    add(label, { transformCr: chance }, leadBase)
    add(label, { transformCd: 100 }, { ...leadBase, unique: 'bloomCrit' })
  }

  function characterEffects(ctx) {
    const { owner, hit, team, lead, isLead, param, conditions = {} } = ctx
    const run = effects[owner.name]
    if (/^奇偶/.test(owner.name)) return true // No single-hit stat buffs.
    if (!run) return false
    const count = (...elements) => team.filter(m => elements.includes(m.element)).length
    const types = new Set(team.map(m => m.element)).size
    const aura = hit.reaction === 'stellarSwirl' ? 'Cryo'
      : hit.reaction === 'swirl' ? hit.reactionElement : conditions.aura
    // Keep the original control in seconds or stacks so manual values still
    // select an exact instant. Only its automatic value uses the axis length.
    const ramp = (key, label, max, seconds, start = 0) => {
      const average = ctx.average || globalThis.Nahida.averageBuff
      return ctx.opt(key, label + '（' + seconds + ' 秒满，最高 ' + max + '）', average(max, seconds, start), max, 0, 0.01)
    }
    run({
      ...hit, ...ctx, conditions, count, types, ramp, p: owner.panel, c: owner.cons,
      qx: !!owner.qixuan, minor: !!(owner.qixuan && ctx.accord?.minor),
      major: !!(owner.qixuan && ctx.accord?.major),
      adepts: team.filter(m => m.qixuan),
      absorbedElement: swirlable[aura] ? aura : 'none',
      conduct: hit.reaction === 'stellarConduct' || !!(ctx.canStellar && hit.stellarField),
      a1: owner.a1 ?? (owner.asc >= 1), a4: owner.a4 ?? (owner.asc >= 4), field: lead.onField,
      E: n => param('E', n), Q: n => param('Q', n),
      basic: ['normal', 'charged', 'plunge'].includes(hit.kind),
      direct: hit.kind !== 'other',
      self: isLead, fullMoon: ctx.moonsign >= 2,
      stellar: ['stellarConduct', 'stellarSwirl'].includes(hit.reaction)
    })
    return true
  }

  const effects = {
    班尼特({ add, opt, c, field, p, Q, self, group, conditions }) {
      if (c >= 2 && opt('low', '二命 · 班尼特生命值低于 70%', false))
        add('踏破绝境', { er: 30 })
      if (!field || !opt('burst', '主 C 位于鼓舞领域', !(self && group === 'Q'))) return
      if (c >= 1 || opt('healthy', '主 C 生命值高于 70%', !conditions.leadLowHp))
        add(c >= 1 ? '美妙旅程 · 含一命' : '美妙旅程',
          { atk: p.baseAtk * (Q(4) + (c >= 1 ? 0.2 : 0)) }, leadConvert)
      // The Pyro bonus also applies to bows and catalysts. Only the infusion is restricted.
      if (c >= 6) add('烈火与勇气', { Pyro: 15 }, leadBase)
    },

    芙宁娜({ add, opt, pick, c, Q, p, self, group, label, basic, element, team, a4, conditions }) {
      if (opt('burst', '普世欢腾', !(self && group === 'Q'))) {
        const max = Q(4) + (c >= 1 ? 100 : 0)
        const fanfare = opt('fanfare', '当前气氛值（含一命起始值）', max, max)
        add('万众狂欢', { dmg: fanfare * Q(5) * 100 }, all)
        if (c >= 2 && fanfare >= max)
          add('二命 · 超出上限', { hpPct: 0.35 * opt('overflow', '溢出气氛值', 400, 400) })
      }
      if (!self) return
      if (/乌瑟勋爵|海薇玛夫人|谢贝蕾妲小姐/.test(label)) {
        if (opt('consume', '沙龙成员消耗队伍生命值', true)) {
          const n = opt('healthy', '队中生命值高于 50% 的人数', team.length - (conditions.lowHp ? 1 : 0), team.length)
          add('沙龙成员 · 消耗生命', { power: n * 10 })
        }
        if (a4) add('无人听的自白', { dmg: cap(p.hp * 0.0007, 28) }, final)
      }
      if (c >= 6 && basic) {
        const state = pick('alignment', '万众瞩目', 'ousia', { none: '未触发', ousia: '荒性', pneuma: '芒性' })
        if (state !== 'none' && element === 'Hydro')
          add('万众瞩目', { hpRate: state === 'pneuma' && !/下坠期间|始基力/.test(label) ? 43 : 18 })
      }
    },

    枫原万叶({ add, opt, c, p, a4, field, self, basic, element, group, kind, conditions }) {
      if (self && field && group === 'A' && kind === 'plunge') opt('midare', '千早振后施展乱岚拨止', !!conditions.skill)
      if (c >= 2 && opt('burst', '流风秋野领域', true)) {
        add('山岚残芯', { em: 200 })
        if (!self && field) add('山岚残芯 · 场上角色', { em: 200 }, leadBase)
      }
      if (a4 && swirlable[element] && opt('swirl' + element, '已扩散' + swirlable[element] + '元素', true))
        add('风物之诗咏', { [element]: p.em * 0.04 }, { ...all, ...convert })
      if (c >= 6 && self && basic && opt('infused', '血赤叶红', true))
        add('血赤叶红', { dmg: p.em * 0.2 }, final)
    },

    钟离({ add, opt, a4, self, group, basic, qx, minor, c, id, p, field }) {
      if (opt('shield', '玉璋护盾覆盖敌人', true)) {
        add('玉璋护盾', { shred: 20 }, leadBase)
        if (minor && c >= 2 && field) add('石者，八荒韫玉而明', { dmg: 50 }, leadBase)
      }
      if (a4 && self && id !== 'qx-pillar' && id !== 'qx-spear')
        add('炊金馔玉', { hpRate: basic ? 1.39 : group === 'Q' ? 33 : 1.9 })
      if (minor && opt('resonated', '天极共鸣命中后 6 秒内', true))
        add('天极共鸣', { shred: cap(p.hp * 0.00025, 10) }, leadFinal)
      if (minor && self && id === 'qx-pillar' && c >= 1 && opt('pillars', '至少两根岩脊影响', true))
        add('岩者，六合引之为骨', { power: 30 })
      if (qx && c >= 4) {
        if (self && group === 'Q') add('天星', { burst: 200 })
        if (opt('meteor', '施放天星后 15 秒内', true)) add('天星 · 生命提升', { hpPct: 50 })
      }
    },

    纳西妲({ add, opt, Q, team, a1, a4, c, p, count, label, self, field, reaction, lead }) {
      const domain = opt('burst', '摩耶之殿', true)
      if (a1 && domain && field) {
        const highest = Math.max(...team.map(member => member.panel.em))
        add('净善摄受明论', { em: cap(highest / 4, 250) }, leadConvert)
      }
      if (self && /灭净三业/.test(label)) {
        const fire = Math.min(2, count('Pyro') + (c >= 1 ? 1 : 0))
        if (domain && fire && opt('fire', '摩耶之殿 · 火元素加成', true)) add('摩耶之殿 · 火', { dmg: Q(fire) * 100 })
        if (a4) {
          const excess = cap(p.em - 200, 800)
          add('慧明缘觉智论', { dmg: excess * 0.1, cr: excess * 0.03 }, final)
        }
      }
      const marked = c >= 2 && opt('mark', '目标带有蕴种印', true)
      if (c >= 4) {
        const n = opt('marks', '附近带有蕴种印的敌人数', marked ? 4 : 0, 4)
        add('比量现行之茎', { em: [0, 100, 120, 140, 160][n] })
      }
      if (marked) {
        const quicken = catalyze.includes(reaction) || catalyze.some(key => lead.conditions?.[key])
        if (opt('quicken', '目标近 8 秒受激化影响', quicken))
          add('正等善见之根 · 激化', { defShred: 30 }, leadBase)
        if (crop.includes(reaction) && opt('transformCrit', '正等善见之根 · 剧变暴击', true))
          transformCrit(add, '正等善见之根 · 剧变暴击', 20)
        if (reaction === 'lunarBloom' && opt('lunarBloom', '正等善见之根 · 月绽放双暴', true))
          add('正等善见之根 · 月绽放', { cr: 10, cd: 20 }, leadBase)
      }
    },

    砂糖({ add, opt, pick, a1, a4, lead, p, c, team, unlocked, hexerei, direct, conditions, absorbedElement }) {
      if (a1) {
        for (const element of new Set(team.map(m => m.element))) {
          if (!swirlable[element] || !opt('swirl' + element, '已扩散' + swirlable[element] + '元素', element === lead.element || element === absorbedElement)) continue
          for (const target of team.filter(m => m.element === element))
            add('触媒置换术', { em: 50 }, { target })
        }
      }
      if (a4 && opt('hit', '风灵命中敌人', true))
        add('小小的慧风', { em: p.em * 0.2 }, { ...others, ...convert })
      if (unlocked && hexerei && direct) {
        if (opt('small', '已召唤小型风灵', true)) add('七循之理 · 小型风灵', { dmg: 5.71428 }, all)
        if (lead.hexerei && opt('large', '已召唤大型风灵', !!conditions.burst))
          add('七循之理 · 大型风灵', { dmg: 7.14285 }, leadBase)
      }
      if (c >= 6) {
        const absorbed = pick('absorb', '大型风灵元素转化', conditions.burst ? absorbedElement : 'none', { none: '未转化', ...swirlable })
        if (swirlable[absorbed]) {
          add('混元熵增论', { [absorbed]: 20 }, all)
          if (unlocked) {
            for (const target of team.filter(m => m.hexerei))
              add('混元熵增论 · 魔导角色', { [absorbed]: 8.57142 }, { target })
          }
        }
      }
    },

    夜兰({ add, opt, c, field, types, a1, a4, self, group, label, ramp, qx, minor, major, id }) {
      if (a1) add('猜先有方', { hpPct: [0, 6, 12, 18, 30][types] })
      const burst = (field || minor) && (a4 || c >= 6) && opt('burst', '玄掷玲珑存在', !(self && group === 'Q' && /技能伤害/.test(label)))
      if (a4 && burst) {
        const t = ramp('elapsed', '玄掷玲珑等效持续秒数', 14, 14)
        const extra = minor && c >= 2 ? opt('arrows', '破局矢及玲珑破局矢命中次数', 10, 10) * 4 : 0
        add('妙转随心', { dmg: (Math.min(50, 1 + 3.5 * t) + extra) * (field ? 1 : 0.6) }, leadBase)
      }
      if (qx && c >= 1 && opt('marked', '萦络纵命索命中后 15 秒内', true)) add('与谋者，以局入局', { em: 80 }, all)
      if (c >= 4 && opt('skill', '络命丝已爆发', true))
        add('诓惑者，接树移花', { hpPct: opt('marks', '络命丝已爆发标记数', 4, 4) * (qx ? 15 : 10) }, all)
      if (self && minor && (/破局矢/.test(label) || id === 'passive-C2-0'))
        add('启玄·掷玉', { dmg: major ? 60 : 0, cd: c >= 6 ? 100 : 0 })
      if (self && c >= 6 && field && burst && id !== 'qx-arrow' && /破局矢/.test(label) && opt('mastermind', '运筹帷幄 · 特殊破局矢', true))
        add('取胜者，大小通吃', { power: 56 })
    },

    希诺宁({ add, opt, team, field, a1, a4, self, basic, kind, c, E, p, conditions }) {
      const converted = team.filter(m => swirlable[m.element]).map(m => m.element)
      const full = a1 && converted.length >= 2 && opt('samples', '三枚源音采样已激活', true)
      const blessing = self && field && opt('blessing', '希诺宁处于夜魂加持', !full)
      const active = new Set(full ? converted : [])
      if (converted.length < 3 && (c >= 2 || blessing || full)) active.add('Geo')
      for (const element of active)
        add('源音采样', { [element + 'Shred']: E(2) * 100 }, leadBase)
      if (a1 && converted.length < 2 && blessing) add('四境四象回声', { normal: 30, plunge: 30 })
      if (a4 && opt('night', '已触发夜魂迸发', full || !!conditions.nightBurst)) add('便携铠装护层', { defPct: 20 })
      if (c >= 2) {
        const buffs = { Geo: { dmg: 50 }, Pyro: { atkPct: 45 }, Hydro: { hpPct: 45 }, Cryo: { cd: 60 } }
        for (const target of team) {
          if (active.has(target.element) && buffs[target.element])
            add('献予灼原的五重奏', buffs[target.element], { target })
        }
      }
      if (c >= 4 && basic && opt('gift', '荣花之赐有剩余次数', true))
        add('荣花之赐', { flat: p.def * 0.65 }, leadFinal)
      if (c >= 6 && blessing && ['normal', 'plunge'].includes(kind) && opt('blessing6', '永夜的祝福', true))
        add('永夜的祝福', { defRate: 300 })
    },

    申鹤({ add, opt, pick, a1, a4, E, Q, c, direct, element, p, self, group, field, basic, label, qx, minor, major, lead, kind }) {
      if (major) add('启玄·符言', { atkPct: 30 })
      const hold = basic || (self && group === 'E' && /长按/.test(label))
      const cast = pick('cast', '仰灵威召将役咒', hold ? 'hold' : 'tap', { off: '未施放', tap: '点按', hold: '长按', both: '两者均在持续' })
      if (cast !== 'off') {
        const free = qx && c >= 6 && ['normal', 'charged'].includes(kind)
        const eligible = element === 'Cryo' || (minor && lead.qixuan && element === 'Hydro')
        if (direct && eligible && (free || opt('quill', '冰翎有剩余次数', true))) {
          add('冰翎', { flat: p.atk * E(3) }, leadFinal)
          if (minor && c >= 6) add('忘玄 · 冰翎', { cd: 70 }, leadBase)
        }
        if (a4 && qx) {
          const bonus = minor && c >= 2 ? 60 : 15
          add('缚灵通真法印', { normal: bonus, charged: bonus, plunge: bonus, skill: bonus, burst: bonus }, all)
        } else if (a4) {
          if (cast !== 'hold') add('缚灵通真法印 · 点按', { skill: 15, burst: 15 }, all)
          if (cast !== 'tap') add('缚灵通真法印 · 长按', { normal: 15, charged: 15, plunge: 15 }, all)
        }
      }
      if (opt('burst', '神女遣灵真诀领域', true)) {
        add('神女遣灵真诀', { CryoShred: Q(2) * 100, PhysicalShred: Q(2) * 100 }, leadBase)
        if (field && a1) add('大洞弥罗尊法', { Cryo: 15 }, leadBase)
        if (field && c >= 2 && element === 'Cryo') add('定蒙', { cd: 15 }, leadBase)
      }
      if (self && c >= 4 && group === 'E') {
        const layers = opt('stacks', '霜霄诀层数', 50, 50)
        add('洞观', { dmg: 5 * layers, cr: qx && layers >= 10 ? 100 : 0 })
      }
    },

    云堇({ add, opt, a4, c, types, kind, p, Q, conditions, reaction, self, count }) {
      const crystal = self && reaction === 'lunarCrystallize' || !!conditions.reacted &&
        (!!swirlable[conditions.aura] || count(...Object.keys(swirlable)) > 0)
      if (c >= 4 && opt('crystal', '触发结晶或月结晶', crystal)) add('昇堂吊云', { defPct: 20 })
      if (kind !== 'normal' || !opt('burst', '已施放破嶂见旌仪', true)) return
      if (opt('flag', '飞云旗阵有剩余次数', true)) {
        const extra = a4 ? [0, 0.025, 0.05, 0.075, 0.115][types] : 0
        add(a4 ? '飞云旗阵 · 含莫从恒蹊' : '飞云旗阵', { flat: p.def * (Q(2) + extra) }, leadFinal)
      }
      if (c >= 2) add('诸般切末', { normal: 15 }, all)
    },

    胡桃({ add, opt, c, p, E, a1, a4, self, field, group, label, element, note, qx, minor, major, kind, adepts }) {
      const active = self && field && opt('skill', '彼岸蝶舞', true)
      if (active) add('彼岸蝶舞', { atk: Math.min(p.hp * E(2), p.baseAtk * 4) }, convert)
      if (active && group === 'A' && element !== 'Pyro') note('彼岸蝶舞期间的普通攻击、重击和下落攻击应选择火元素。')
      if (active && a1 && qx) {
        for (const target of adepts) add('蝶隐之时', { cr: 12 }, { target })
      } else if (!active && a1 && opt('ended', '彼岸蝶舞结束后 8 秒内', !self))
        add('蝶隐之时', { cr: 12 }, others)
      const low = self && group === 'Q' ? /低血量/.test(label) : (a4 || (minor && c >= 6)) && self && opt('low', '胡桃生命值不超过 50%', true)
      if (a4 && self) {
        if (qx && (low || opt('retained', '脱离低血量后 8 秒内', false))) add('血之灶火', { Pyro: 44 })
        else if (low || (qx && opt('medium', '胡桃生命值不超过 75%', false))) add('血之灶火', { Pyro: 33 })
      }
      if (major) add('启玄·散花', { cd: 40 })
      if (minor && active && ['normal', 'charged'].includes(kind)) {
        const charged = kind === 'charged'
        add('启玄·散花', { power: charged ? 10 : 75 })
        if (c >= 1) {
          add('赤团开时斜飞去', { dmg: 33 })
          if (charged) {
            const n = opt('butterflies', '本次消耗蝶影（前三次重击）', 4, 4)
            add('蝶影', { flat: p.atk * (0.3 * n + (n === 4 ? 3.8 : 0)) }, final)
          }
        }
        if (c >= 2 && opt('blossom', '目标处于血梅香影响下', true))
          add('血梅香 · 普攻与重击', { flat: p.hp * (charged ? 0.0333 : 0.03) }, final)
      }
      if (qx && self && c >= 4 && group === 'Q') add('伴君眠花房 · 安神秘法', { flat: p.atk * 4.5 }, final)
      if (c >= 2 && self && /血梅香/.test(label)) add('最不安神晴又复雨', { hpRate: 10 })
      if (c >= 4 && opt('kill', '血梅香目标被击败', false)) add('伴君眠花房', { cr: 12 }, others)
      if (c >= 6 && opt('saved', '已触发幽蝶能留一缕芳', !!(minor && low))) {
        add('幽蝶能留一缕芳', { cr: 100 })
        if (minor) add('幽蝶能留一缕芳 · 溢出暴击', { cd: cap((p.cr - 100) * 1.5, 150) }, final)
      }
    },

    那维莱特({ add, opt, c, a1, a4, self, label, types }) {
      if (!self) return
      if (a1 && /衡平推裁|洪流/.test(label)) {
        const n = opt('reactions', '近 30 秒不同水反应种类数', cap(types - 1, 3), 3)
        const stacks = Math.min(3, n + (c >= 1 && opt('entry', '一命 · 登场层数', true) ? 1 : 0))
        add('古海孑遗的权柄', { power: [0, 10, 25, 60][stacks] })
        if (c >= 2) add('律法的命诫', { cd: stacks * 14 })
      }
      if (a4) add('至高仲裁的纪律', { Hydro: cap((opt('hp', '当前生命值比例 (%)', 80, 100) - 30) * 0.6, 30) })
    },

    雷电将军({ add, opt, c, E, Q, p, lead, self, group, a4, label, conditions }) {
      if (lead.energy && opt('eye', '雷罚恶曜之眼', true))
        add('雷罚恶曜之眼', { burst: lead.energy * E(4) * 100 }, leadBase)
      if (a4) add('殊胜之御体', { Electro: Math.max(0, p.er - 100) * 0.4 }, final)
      if (self && group === 'Q') {
        if (opt('wheel', '诸愿百眼之轮 · 愿力加成', true)) {
          const stacks = opt('resolve', '愿力层数', 60, 60)
          add('诸愿百眼之轮', { atkRate: stacks * Q(/梦想一刀/.test(label) ? 2 : 3) * 100 })
        }
        if (c >= 2 && opt('ignore', '斩铁断金 · 无视防御', true)) add('斩铁断金', { ignore: 60 })
      }
      if (c >= 4 && opt('ended', '梦想一心结束后 10 秒内', !self && !!conditions.burst))
        add('誓奉常道', { atkPct: 30 }, others)
    },

    玛薇卡({ add, opt, pick, c, Q, self, group, label, field, kind, a1, a4, conditions }) {
      const slash = self && group === 'Q'
      const bike = self && /驰轮车/.test(label)
      if (a1 && opt('night', '已触发夜魂迸发', true)) add('炎花献礼', { atkPct: 30 })
      if (c >= 1 && opt('gained', '近 8 秒获取战意', true)) add('夜主的授记', { atkPct: 40 })
      if (opt('burst', '已施放燔天之时', slash || bike || !!conditions.burst)) {
        const spirit = opt('spirit', '施放时战意', Q(9), Q(9), Q(9) / 2)
        if (a4 && field) {
          const remain = c >= 4 ? 1 : opt('remain', '基扬戈兹剩余比例 (%)', 100, 100) / 100
          add('基扬戈兹', { dmg: Math.min(40, spirit * 0.2) * remain + (c >= 4 ? 10 : 0) }, leadBase)
        }
        if (slash || (bike && /普通攻击|重击/.test(label) && opt('furnace', '死生之炉', true)))
          add('燔天之时 · 战意', { atkRate: spirit * Q(slash ? 3 : /普通攻击/.test(label) ? 4 : 5) * 100 })
      }
      if (c < 2) return
      const form = slash || bike ? 'bike' : pick('form', '诸火武装形态', 'ring', { none: '未加持', ring: '焚曜之环', bike: '驰轮车' })
      if (form === 'none') return
      add('灰烬的代价', { baseAtk: 200 })
      if (form === 'ring' || c >= 6) add('焚曜之环', { defShred: 20 }, leadBase)
      if (self && form === 'bike')
        add('灰烬的代价 · 驰轮车', { atkRate: slash ? 120 : kind === 'normal' ? 60 : kind === 'charged' ? 90 : 0 })
    },

    五郎({ add, opt, field, c, a1, a4, count, E, group, self, element }) {
      const geo = count('Geo')
      if (opt('flag', '大将旗指物或大将威仪', true)) {
        if (field) add('大将旗指物', { def: E(2), Geo: geo >= 3 ? E(3) * 100 : 0 }, leadBase)
        if (c >= 6 && element === 'Geo')
          add('犬勇·忠如山', { cd: [0, 10, 20, 40, 40][geo] }, leadBase)
      }
      if (a1 && opt('burst', '已施放兽牙逐突形胜战法', true))
        add('不畏风雨', { defPct: 25 }, all)
      if (a4 && self && ['E', 'Q'].includes(group)) add('报恩之守', { defRate: group === 'E' ? 156 : 15.6 })
    },

    九条裟罗({ add, opt, c, element, E, p }) {
      if (opt('feather', '主 C 获得天狗咒雷加成', true)) {
        add('天狗咒雷', { atk: E(2) * p.baseAtk }, leadConvert)
        if (c >= 6 && element === 'Electro') add('我界', { cd: 60 }, leadBase)
      }
    },

    珐露珊({ add, opt, c, element, Q, a1, a4, direct, p }) {
      const burst = opt('burst', '祈风之赐', true)
      if ((a1 || burst) && opt('debuff', '目标受诡风之祸影响', burst))
        add('诡风之祸', { AnemoShred: Q(4) * 100 }, leadBase)
      if (burst && element === 'Anemo') {
        add('祈风之赐', { Anemo: Q(2) * 100 }, all)
        if (a4 && direct && opt('wind', '本次触发烈风护持', true))
          add('七窟遗智', { flat: p.baseAtk * 0.32 }, leadFinal)
        if (c >= 6) add('妙道合真', { cd: 40 }, leadBase)
      }
    },

    莫娜({ add, opt, c, Q, p, a4, unlocked, hexerei, lead, field, self, kind, reaction, reactionElement, ramp }) {
      const omen = opt('omen', '目标处于星异状态', true)
      if (omen) {
        add('星异', { dmg: Q(10) * 100 }, leadBase)
        if (c >= 4) add('灭绝的预言', { cr: 15 }, leadBase)
        if (unlocked && c >= 4 && lead.hexerei) add('灭绝的预言 · 魔导角色', { cd: 15 }, leadBase)
      }
      if (c >= 1 && (['electroCharged', 'lunarCharged', 'vaporize', 'lunarCrystallize'].includes(reaction)
        || (reaction === 'swirl' && reactionElement === 'Hydro')) && opt('omenHit', '近 8 秒命中星异目标', omen)) {
        const back = unlocked && opt('back', '从后台触发沉没的预言', !field)
        add('沉没的预言', { reaction: back ? 24 : 15 }, leadBase)
      }
      const charged = unlocked && c >= 2 && opt('hit', '莫娜的重击在近 12 秒内命中', self && kind === 'charged')
      if (charged)
        add('星月的连珠', { em: 80 }, all)
      if (a4) add('托付于命运吧！', { Hydro: p.er * 0.2 }, final)
      if (unlocked && hexerei && !self && reaction === 'vaporize')
        add('水星天的辉光', { reaction: opt('glow', '水星天的辉光层数', 3, 3) * 5 }, leadBase)
      if (c >= 6 && self && kind === 'charged') {
        const duration = unlocked ? '场上处于虚实流动或附近有星异敌人的秒数' : '虚实流动移动秒数'
        add('厄运的修辞', { charged: ramp('dash', duration, 3, 3) * 60 })
        if (unlocked && omen) add('厄运的修辞 · 星异目标', { power: 100 })
      }
    },

    夏沃蕾({ add, opt, a1, a4, team, types, count, p, c, reaction }) {
      const valid = types === 2 && count('Electro') && count('Pyro')
      if (a1 && valid && opt('overload', '目标近 6 秒受超载影响', true))
        add('尖兵协同战法', { PyroShred: 40, ElectroShred: 40 }, leadBase)
      if (a4 && opt('shot', '已发射超量装药弹头', reaction === 'overload' || !!(count('Electro') && count('Pyro')))) {
        for (const target of team.filter(m => ['Electro', 'Pyro'].includes(m.element)))
          add('纵阵武力统筹', { atkPct: chevreuseAtkPct(p.hp) }, { target, ...convert })
      }
      if (c >= 6) {
        const bonus = 20 * opt('heals', '主 C 受治疗叠层', 3, 3)
        add('终结罪恶的追缉', { Pyro: bonus, Electro: bonus }, leadBase)
      }
    },

    闲云({ add, opt, pick, c, a1, a4, p, field, self, kind, label, qx, minor, major, lead, team, adepts, owner, id }) {
      if (c >= 2 && opt('skill', '已施放步天梯', true)) {
        add('鹤唳远人间', { atkPct: 20 })
        if (minor) for (const target of adepts) {
          if (target !== owner) add('鹤唳远人间 · 其他启玄角色', { atkPct: 50 }, { target })
        }
      }
      if (major && opt('bamboo', '竹星命中后 4.5 秒内', true)) {
        const active = field ? lead : team.find(m => m !== lead)
        const el = pick('activeElement', '竹星命中时前台角色元素', active.element,
          Object.fromEntries(team.map(m => [m.element, globalThis.Nahida.elements[m.element]])))
        add('启玄·栖云', { [el + 'Shred']: 40 }, leadBase)
      }
      if (minor && c >= 6 && opt('wave', '闲云冲击波命中后 16 秒内', true))
        add('知是留云僊', { defShred: 30 }, leadBase)
      if (kind !== 'plunge') return
      if (a1) {
        const extra = qx && c >= 1
        const layers = opt('stacks', extra ? '风翎层数（不含一命）' : '风翎层数', 4, 4)
        const n = extra && layers && opt('feather', '冲击波触发一命额外风翎', true) ? Math.min(4, layers + 1) : layers
        add('风翎', { cr: [0, 4, 6, 8, 10][n], cd: qx ? [0, 28, 32, 36, 40][n] : 0 }, leadBase)
      }
      if (field && a4 && id !== 'qx-feather' && !/下坠期间|下落期间/.test(label) && opt('star', '本目标获得仙力助推', true))
        add('细想应是洞中仙', { flat: Math.min(p.atk, 4500) * (c >= 2 ? 4 : 2) }, leadFinal)
      if (self && c >= 6 && /闲云冲击波/.test(label)) {
        const steps = Number(label.match(/([123])次步天梯/)?.[1]) || opt('steps', '步天梯次数', 3, 3)
        add('知是留云僊', { cd: [0, 15, 35, 70][steps] })
      }
    },

    伊安珊({ add, opt, a1, p, Q, c, field, self, owner, team }) {
      if (a1 && opt('form', '标准动作', true)) {
        add('强化抗阻练习', { atkPct: 20 })
        if (c >= 2 && !self && field) add('偷懒是健身大忌！', { atkPct: 30 }, leadBase)
      }
      if (field && opt('burst', '动能标示存在', true)) {
        const n = opt('points', '当前夜魂值', 54, 54)
        // Both effects run in the conversion phase. The Scale can use
        // Chevreuse's ATK% but must not reuse arbitrary converted ATK.
        const chev = team.find(m => m.name === '夏沃蕾')
        const shot = chev?.a4 && chev.settings['char.shot'] !== false
        const bonus = shot && owner.config.overrides.atk == null
          ? p.baseAtk * chevreuseAtkPct(chev.panel.hp) / 100 : 0
        add('动能标示', { atk: Math.min(Q(4), (p.atk + bonus) * (n >= 42 ? Q(2) : Q(3) * n)) }, leadConvert)
      }
      if (field && c >= 6 && opt('overflow', '极限发力', false))
        add('极限发力', { dmg: 25 }, leadBase)
    },

    爱可菲({ add, opt, a4, count, c, self, element, direct, field, p }) {
      const n = count('Hydro', 'Cryo')
      if (a4 && opt('hit', '低温烹饪或花刀技法已命中', true)) {
        const shred = [0, 5, 10, 15, 55][n]
        add('灵感浸入调味', { HydroShred: shred, CryoShred: shred }, leadBase)
        if (c >= 1 && n === 4 && element === 'Cryo')
          add('味蕾绽放的餐前旋舞', { cd: 60 }, leadBase)
      }
      if (c >= 2 && !self && field && direct && element === 'Cryo' && opt('cold', '冷煮有剩余次数', true))
        add('现制名肴', { flat: p.atk * 2.4 }, leadFinal)
    },

    茜特菈莉({ add, opt, a1, a4, c, self, field, direct, p, label }) {
      if (a1 && opt('melt', '伊兹帕帕存在时触发冻结或融化', true)) {
        const shred = c >= 2 ? 40 : 20
        add('五重天的寒雨', { PyroShred: shred, HydroShred: shred }, leadBase)
      }
      if (a4 && self && /霜陨风暴|冰风暴/.test(label))
        add('白燧蝶的星衣', { emRate: /霜陨风暴/.test(label) ? 90 : 1200 })
      if (c >= 1 && !self && field && direct && opt('blade', '星刃有剩余层数', true))
        add('白星之裙', { flat: p.em * 2 }, leadFinal)
      if (c >= 2) {
        add('吞心者的巡行', { em: 125 })
        if (!self && field && opt('shield', '白曜护盾庇护或伊兹帕帕跟随', true))
          add('吞心者的巡行 · 队友', { em: 250 }, leadBase)
      }
      if (c >= 6) {
        const n = opt('secret', '秘律之数', 40, 40)
        add('原动天的密契', { Pyro: n * 1.5, Hydro: n * 1.5 }, all)
        add('原动天的密契 · 自身', { dmg: n * 2.5 })
      }
    },

    罗莎莉亚({ add, opt, a1, a4, c, p }) {
      if (a1 && opt('back', '从背后攻击', false)) add('聆听忏悔的幽影', { cr: 12 })
      if (opt('burst', '已施放终命的圣礼', true)) {
        if (a4) add('暗中支援的黯色', { cr: cap(p.cr * 0.15, 15) }, { ...others, ...convert })
        if (c >= 6) add('代行裁判', { PhysicalShred: 20 }, leadBase)
      }
      if (c >= 1 && opt('crit', '近 4 秒造成暴击', false)) add('罪之导引', { normal: 10 })
    },

    迪奥娜({ add, opt, c, field, unlocked, stellar, reaction, reactionElement, conduct, conditions }) {
      if (c >= 2) add('猫爪冰摇', { skill: 15 })
      if (c < 6) return
      if (unlocked) add('猫尾打烊之时 · 生命上限', { hpPct: 25 })
      if (!field || !opt('burst', '主 C 位于最烈特调领域', true)) return
      if (opt('healthy', '主 C 生命值高于 50%', !conditions.leadLowHp)) add('猫尾打烊之时', { em: 200 }, leadBase)
      const related = stellar || reaction === 'superconduct' || (reaction === 'swirl' && reactionElement === 'Cryo')
      if (unlocked && related && opt('glow', '迪奥娜处于对应辉映状态', stellar || (conduct && reaction === 'superconduct')))
        add('猫尾打烊之时 · 辉映', { reaction: 40 }, leadBase)
    },

    白术({ add, opt, c, a1, a4, p, reaction, self, group }) {
      if (a1 && opt('healthy', '场上角色生命值不低于 50%', true)) add('五运终天', { Dendro: 25 })
      const rate = crop.includes(reaction) ? 2 : catalyze.includes(reaction) ? 0.8 : reaction === 'lunarBloom' ? 0.7 : 0
      if (a4 && rate && opt('healed', '主 C 获得无郤气护盾治疗', true))
        add('木运之岁', { reaction: Math.min(50, p.hp / 1000) * rate }, leadFinal)
      if (c >= 4 && opt('burst', '已施放愈气全形论', true)) add('法古观冥', { em: 80 }, all)
      if (c >= 6 && self && group === 'Q') add('真邪合离', { hpRate: 8 })
    },

    妮露({ add, opt, c, a1, a4, count, types, p, reaction, self, label, note }) {
      if (a1 && types === 2 && count('Dendro') && count('Hydro') && opt('cup', '金杯的丰馈', true)) {
        if (opt('hit', '受到草元素攻击', true)) add('折旋落英之庭', { em: 100 }, all)
        if (a4 && reaction === 'bloom')
          add('丰穰之核', { reaction: cap((p.hp - 30000) * 0.009, 400) }, leadFinal)
        if (['hyperbloom', 'burgeon'].includes(reaction)) note('丰穰之核无法触发超绽放或烈绽放。')
        if (c >= 2) {
          if (opt('hydro', '已造成水元素伤害', true)) add('星天的花雨 · 水', { HydroShred: 35 }, leadBase)
          if (opt('bloom', '已造成绽放或月绽放伤害', true)) add('星天的花雨 · 草', { DendroShred: 35 }, leadBase)
        }
      }
      if (self && c >= 1 && /水月/.test(label)) add('却月的轻舞', { dmg: 65 })
      if (c >= 4 && opt('step', '第三段舞步命中', true)) add('挽漪的节音', { burst: 50 })
      if (c >= 6) add('断霜的弦歌', { cr: cap(p.hp * 0.0006, 30), cd: cap(p.hp * 0.0012, 60) }, final)
    },

    米卡({ add, opt, c, a1, a4, field, element }) {
      if (field && element === 'Physical' && opt('wind', '灵风生效', true)) {
        const max = 3 + Number(a4) + Number(c >= 6)
        if (a1) add('侦明', { Physical: opt('stacks', '侦明层数', max, max) * 10 }, leadBase)
        if (c >= 6) add('依随的策援', { cd: 60 }, leadBase)
      }
    },

    坎蒂丝({ add, opt, c, a4, Q, p, kind, element, basic }) {
      if (c >= 2 && opt('skill', '苍鹭庇卫命中', true)) add('贯月的耀锋', { hpPct: 20 })
      if (basic && opt('burst', '赤冕祝祷', true) && kind === 'normal' && element !== 'Physical') {
        add('赤冕祝祷', { normal: Q(3) * 100 }, leadBase)
        if (a4) add('漫沙陨穹', { normal: p.hp * 0.0005 }, leadFinal)
      }
    },

    莱依拉({ add, opt, c, a4, p, self, kind, label }) {
      if (a4 && self && /飞星/.test(label)) add('勿扰沉眠', { hpRate: 1.5 })
      if (c >= 4 && ['normal', 'charged'].includes(kind) && opt('star', '启明', true))
        add('启明', { flat: p.hp * 0.05 }, leadFinal)
      if (c >= 6 && self && /飞星|星光弹/.test(label)) add('曜光灵炬', { dmg: 40 })
    },

    优菈({ add, opt, c, E, Q, self, label }) {
      if (opt('hold', '长按战技已消耗冷酷之心', true)) {
        add('冰潮的涡旋', { PhysicalShred: E(4) * 100, CryoShred: E(5) * 100 }, leadBase)
        if (c >= 1) add('光潮的幻象', { Physical: 30 })
      }
      if (!self || !/光降之剑/.test(label)) return
      if (!label.includes('残缺')) {
        const n = opt('stacks', '光降之剑能量层数', Q(4), Q(4))
        add('光降之剑 · 积蓄能量', { atkRate: Q(3) * n * 100 })
      }
      if (c >= 4 && opt('low', '敌人生命值低于 50%', false)) add('自卑者的逞强', { dmg: 25 })
    },

    玛拉妮({ add, opt, c, E, self, a4, group, label }) {
      if (!self) return
      if (/鲨鲨撕咬|鲨鲨飞弹/.test(label)) {
        const n = opt('stacks', '浪势充能层数', 3, 3)
        add('浪势充能', { hpRate: (n * E(2) + (n === 3 ? E(3) : 0)) * 100 })
        if (c >= 1 && n === 3 && (c >= 6 || opt('first', '本次为首次巨浪鲨鲨撕咬', true)))
          add('悠闲的「梅兹特利」', { hpRate: 66 })
        // Only the minimum and maximum falloff are specified in the supplied talent.
        const power = opt('power', '多目标衰减后威力 (%)', 100, 100, 72)
        add('踏鲨破浪 · 多目标衰减', { power: power - 100 })
      }
      if (group === 'Q') {
        if (a4) add('逐浪心得', { hpRate: 15 * opt('waves', '逐浪心得层数', 3, 3) })
        if (c >= 4) add('鲨鲨主食是豚豚', { burst: 75 })
      }
    },

    魈({ add, opt, c, Q, a1, a4, self, group, field, ramp, qx, minor, label }) {
      if (minor && self && /坠地冲击/.test(label)) add('启玄·青金', { power: 20 })
      if (qx && c >= 2 && self && field) add('空劫·虚空华开敷变', { cd: 25 * opt('wounds', '损失生命值叠层（15 秒内）', 3, 3) })
      if (c >= 2 && (!self || !field)) add('空劫·虚空华开敷变', { er: 25 })
      if (c >= 4 && opt('low', '魈生命值低于 50%', false)) add('神通·诸苦灭尽', { defPct: 100 })
      if (self && field && opt('burst', '靖妖傩舞', true)) {
        const bonus = Q(1) * 100
        add('靖妖傩舞', { normal: bonus, charged: bonus, plunge: bonus })
        if (a1) add('降魔·平妖大圣', { dmg: (qx ? opt('stacks', '平妖大圣层数，含命中叠层', 5, 5)
          : ramp('stacks', '平妖大圣层数，含初始层', 5, 12, 1)) * 5 })
      }
      if (self && a4 && group === 'E')
        add('坏劫·国土碾尘', { skill: opt('dashes', '此前风轮两立次数', 3, 3) * 15, power: qx ? 50 : 0 })
    },

    神里绫人({ add, opt, c, E, Q, self, a1, field, label }) {
      if (field && opt('burst', '处于水囿领域', true)) add('神里流·水囿', { normal: Q(2) * 100 }, leadBase)
      if (self && /瞬水剑/.test(label)) {
        const n = opt('waves', '浪闪层数', c >= 2 ? 5 : 4, c >= 2 ? 5 : 4)
        if (label !== '额外瞬水剑') add('浪闪', { hpRate: n * E(5) * 100 })
        if (c >= 1 && opt('low', '敌人生命值不超过 50%', false)) add('镜华风姿', { dmg: 40 })
        if (c >= 2 && n >= 3) add('世有源泉', { hpPct: 50 })
      }
    },

    诺艾尔({ add, opt, c, p, Q, self, field, label }) {
      if (c >= 2) add('旋风女仆', { charged: 15 })
      if (self && field && opt('burst', '大扫除防御转攻击生效', !/爆发伤害/.test(label)))
        add('大扫除', { atk: p.def * (Q(3) + (c >= 6 ? 0.5 : 0)) }, convert)
    },

    荒泷一斗({ add, opt, c, Q, p, a4, self, field, label, kind, conditions }) {
      const active = self && field && opt('burst', '怒目鬼王', true)
      if (active) add('怒目鬼王', { atk: p.def * Q(2) }, convert)
      if (self && a4 && /荒泷逆袈裟/.test(label)) add('赤鬼之血', { defRate: 35 })
      if (c >= 4 && !active && opt('ended', '怒目鬼王结束后 10 秒内', !self && !!conditions.burst))
        add('奉行牢狱，茶饭之所', { defPct: 20, atkPct: 20 }, all)
      if (self && c >= 6 && kind === 'charged') add('在下荒泷一斗是也', { cd: 70 })
    },

    阿蕾奇诺({ add, opt, c, param, kind, self, element, note, basic }) {
      if (!self) return
      add('唯厄月可知晓', { Pyro: 40 })
      if (!basic && !(kind === 'burst' && c >= 6)) return
      const bond = opt('bond', '当前生命之契 (%)', 200, 200, 0, 0.1)
      if (kind !== 'normal' && kind !== 'burst') return
      if (kind === 'normal' && bond >= 30) {
        add('红死之宴', { atkRate: (param('A', 12) + (c >= 1 ? 1 : 0)) * bond })
        if (element !== 'Pyro') note('红死之宴下普通攻击应选择火元素。')
      }
      if (c >= 6) {
        if (kind === 'burst') add('厄月将升 · 六命', { atkRate: 7 * bond })
        if (opt('skill', '施放万相化灰后 20 秒内', true))
          add('共飨新生', { cr: 10, cd: 70 })
      }
    },

    丝柯克({ add, opt, c, Q, a1, a4, self, count, group, kind }) {
      if (!self) return
      const normal = group === 'E' && kind === 'normal'
      const canRift = a1 && count('Hydro', 'Electro', 'Anemo', 'Geo') > 0
      if (a4) {
        const max = Math.max(0, count('Hydro', 'Cryo') - 1)
        const n = max ? opt('stacks', '死河渡断层数', max, max) : 0
        if (normal) add('万流归寂 · 七相一闪', { power: [0, 10, 20, 70][n] })
        if (group === 'Q') add('万流归寂 · 极恶技·灭', { power: [0, 5, 15, 60][n] })
        if (c >= 4) add('流断', { atkPct: [0, 10, 20, 40][n] })
      }
      if (group === 'Q') {
        const max = c >= 2 ? 22 : 12
        const excess = opt('excess', '超过 50 点的有效蛇之狡谋', canRift ? max : 0, max)
        add('极恶技·灭', { atkRate: excess * Q(3) * 100 })
      }
      if ((group === 'E' || (group === 'P' && kind !== 'burst')) && opt('wither', '已施放极恶技·尽', true)) {
        if (normal && opt('charges', '凋尽有剩余次数', true)) {
          const cracks = a1 ? opt('cracks', '汲取虚境裂隙数', canRift ? 3 : 0, 3) : 0
          add('凋尽', { normal: Q(4 + cracks) * 100 })
        }
        if (c >= 2) add('坠渊', { atkPct: 70 })
      }
    },

    克洛琳德({ add, opt, a1, a4, p, c, self, kind, element, count, conditions }) {
      if (!self) return
      if (a1 && element === 'Electro' && ['normal', 'burst'].includes(kind)) {
        const n = opt('stacks', '破夜的明焰层数', conditions.reacted || count('Dendro', 'Pyro', 'Hydro', 'Cryo', 'Geo', 'Anemo') ? 3 : 0, 3)
        add('破夜的明焰', { flat: Math.min(p.atk * n, 9000) * (c >= 2 ? 0.3 : 0.2) }, final)
      }
      if (a4) add('契令的酬偿', { cr: opt('crit', '契令的酬偿层数', 2, 2) * 10 })
      if (c >= 4 && kind === 'burst')
        add('铭记泪，生命与仁爱', { burst: cap(opt('bond', '当前生命之契 (%)', 200, 200) * 2, 200) })
      if (c >= 6 && opt('skill', '施放狩夜之巡后 12 秒内', true)) add('勿将希望弃扬', { cr: 10, cd: 70 })
    },

    提纳里({ add, opt, c, p, a1, a4, self, kind, group, reaction, conditions, count }) {
      if (a1 && opt('arrow', '已发射花筥箭', true)) add('眼识殊明', { em: 50 })
      if (a4) {
        const bonus = cap(p.em * 0.06, 60)
        add('诸叶辨通', { charged: bonus, burst: bonus }, final)
      }
      if (c >= 1 && self && kind === 'charged') add('由根须断定肇始', { cr: 15 })
      if (c >= 2 && opt('domain', '识蕴领域内存在敌人', true)) add('由茎干剖析来缘', { Dendro: 20 })
      if (c >= 4 && opt('burst', '已施放造生缠藤箭', true)) {
        const reacted = self ? group === 'Q' && ['burning', 'bloom', 'lunarBloom', 'spread'].includes(reaction)
          : !!conditions.reacted && count('Hydro', 'Pyro', 'Electro') > 0
        add('由片叶管窥枯荣', { em: opt('reacted', '缠藤箭已触发对应草反应', reacted) ? 120 : 60 }, all)
      }
    },

    艾尔海森({ add, opt, c, p, a4, self, group, label, basic }) {
      if (self && basic) opt('mirror', '持有琢光镜', true)
      if (a4 && self && (group === 'Q' || /光幕攻击/.test(label)))
        add('谜林道破', { dmg: cap(p.em * 0.1, 100) }, final)
      const created = c >= 2 ? opt('created', '近 8 秒产生琢光镜数', 4, 4) : 0
      if (created) add('辩章', { em: created * 50 })
      if (c >= 4 && opt('burst', '殊境·显象缚结加成', true)) {
        const used = opt('used', '爆发消耗琢光镜数', self && c < 6 ? 0 : 3, 3)
        add('义贯 · 消耗', { em: used * 30 }, others)
        add('义贯 · 生成', { Dendro: (c >= 6 ? 3 : 3 - used) * 10 })
      }
      if (c >= 6 && opt('excess', '满层时生成琢光镜', created > 3)) add('正理', { cr: 10, cd: 70 })
    },

    流浪者({ add, opt, a1, self, group, count, c, label, conditions }) {
      if (!self) return
      if (c >= 1 && /风矢/.test(label)) add('初番 · 茂风流羽行', { atkRate: 25 })
      if (!opt('skill', '优风倾姿', /空居|风矢/.test(label) || !!conditions.skill)) return
      if (a1 && opt('pyro', '拾玉得花 · 火', !!count('Pyro'))) add('拾玉得花 · 火', { atkPct: 30 })
      if (a1 && opt('cryo', '拾玉得花 · 冰', !!count('Cryo'))) add('拾玉得花 · 冰', { cr: 20 })
      if (c >= 2 && group === 'Q')
        add('箙岛廓白浪', { burst: opt('points', '已消耗空居力（有效值）', 50, 50) * 4 })
    },

    林尼({ add, opt, a1, a4, E, self, field, group, count, c, label, ramp }) {
      if (a4 && opt('affected', '目标处于火元素影响下', true))
        add('完场喝彩', { dmg: Math.min(100, 40 + count('Pyro') * 20) })
      if (a1 && self && /礼花术弹/.test(label) && opt('consumed', '隐具魔术箭消耗生命', true))
        add('惊险演出', { atkRate: 80 })
      if (self && group === 'E')
        add('眩惑光戏法', { atkRate: E(2) * 100 * opt('stacks', '隐具余数层数', 5, 5) })
      if (self && c >= 2 && field)
        add('集意专注', { cd: ramp('focus', '集意专注层数', 3, 6) * 20 })
      if (c >= 4 && opt('hit', '火元素重击已命中', true))
        add('熟稔习练的筹谋', { PyroShred: 20 }, leadBase)
    },

    娜维娅({ add, opt, a1, a4, basic, self, count, c, label, note }) {
      if (self && a1 && basic && opt('skill', '施放典仪式晶火后 4 秒内', true))
        add('不明流通渠道', { dmg: 40 })
      if (a4) add('互助关系网', { atkPct: Math.min(count(...Object.keys(swirlable)), 2) * 20 })
      if (self && /玫瑰晶弹/.test(label)) {
        const n = opt('shards', '消耗裂晶弹片数', 6, 6)
        if (n >= 3 && opt('full', '11 枚玫瑰晶弹全部命中', true))
          add('玫瑰晶弹 · 全中', { power: 100 })
        else note('玫瑰晶弹未全中时仅使用基础倍率。')
        const excess = Math.max(n - 3, 0)
        if (excess) add('裂晶弹片', { dmg: excess * 15 })
        if (c >= 2) add('总指挥的乘胜追击', { cr: Math.min(3, n) * 12 })
        if (c >= 6) add('刺玫会长的灵活手腕', { cd: excess * 45 })
      }
      if (c >= 4 && opt('burst', '如霰澄天的鸣礼命中', true))
        add('铭誓者的绝不姑息', { GeoShred: 20 }, leadBase)
    },

    宵宫({ add, opt, a1, a4, c, self }) {
      if (a1 && self) add('袖火百景图', { Pyro: opt('stacks', '袖火百景图层数', 10, 10) * 2 })
      if (a4 && opt('burst', '施放琉金云间草后 15 秒内', !self))
        add('炎昼风物诗', { atkPct: 10 + (a1 ? opt('cast', '施放时袖火百景图层数', 10, 10) : 0) }, others)
      if (c >= 1 && opt('kill', '琉金火光目标被击败', false)) add('赤玉琉金', { atkPct: 20 })
      if (c >= 2 && opt('crit', '火伤已造成暴击', false)) add('万灯送火', { Pyro: 25 })
    },

    莱欧斯利({ add, opt, a1, a4, c, self, kind, reaction, label, unlocked, conduct, conditions }) {
      if (!self) return
      const star = reaction === 'stellarConduct'
      const uppercut = /天辉·凌跃拳/.test(label)
      const enhanced = /强化斥逐拳/.test(label)
      const special = uppercut || (enhanced && /星超导/.test(label))
      const regularIce = /惩戒·凌跃拳·额外冰锥/.test(label)
      const glowing = unlocked && !regularIce && (special || opt('glow', '莱欧斯利处于辉映·星超导', conduct))
      if (a1 && !glowing && !special && kind === 'charged' && (regularIce || opt('grace', '惩戒·凌跃拳', !!conditions.lowHp))) {
        add('公理终有辩诉之日', { charged: c >= 1 ? 200 : 50 })
        if (c >= 6) add('予无罪者以念抚', { cr: 10, cd: 80 })
      }
      const n = a4 ? opt('stacks', '检偿之敕层数', 5, 5) : 0
      if (a4) {
        add('检偿之敕', { atkPct: n * 6 })
        if (c >= 2) add('予骄暴者以镣锁', { burst: n * 40 })
      }
      if (!unlocked) return
      const maxed = c >= 2 && n === 5
      if (!glowing) {
        if (maxed && ['normal', 'charged'].includes(kind))
          add('予骄暴者以镣锁 · 满层', { power: kind === 'normal' ? 25 : 30 })
        return
      }
      if (star) add('冤苦终有显明之期', { reaction: 30 })
      // Optional interpretation of ordinary Cryo hits in BV1x7ay6HESU.
      if (maxed && enhanced && !star && /[一二四]段/.test(label) &&
          opt('ordinaryBonus', '辉映时一、二、四段沿用二命满层普攻倍率', false))
        add('予骄暴者以镣锁 · 普攻', { power: 25 })
      if (special && star) {
        const rate = uppercut ? 100 : /三段/.test(label) ? 60 : 80
        add('冤苦终有显明之期 · 星超导倍率', { power: rate * (maxed ? 1.5 : 1) - 100 })
        if (/额外冰锥/.test(label)) add('予无罪者以念抚 · 额外冰锥', { power: -80 })
      }
      if (!a1) return
      if (c >= 1 && (uppercut || (enhanced && /五段/.test(label))) &&
          opt('follow', uppercut ? '近 5 秒强化斥逐拳第五段已命中' : '天辉命中后首次强化斥逐拳第五段', false))
        add('予行恶者以惩惧', star ? { reaction: 50 } : { dmg: 50 })
      if (c >= 6 && (uppercut || enhanced)) add('予无罪者以念抚 · 辉映', { cr: 10, cd: 80 })
    },

    赛诺({ add, opt, a1, a4, c, self, group, kind, Q, label, unlocked, reaction, field, p, conduct, conditions }) {
      const companion = /渡荒之雷·星偕/.test(label)
      const inBurst = group === 'Q' || /冥祭|渡荒之雷/.test(label)
      if (unlocked && c >= 1 && field && (!self || inBurst) &&
          opt('sun', self ? '辉映·星超导下获得偕日共升' : '主 C 切入并继承偕日共升',
            self ? (companion || conduct) : conduct && !!conditions.burst)) {
        add('偕日共升', { em: 200 }, leadBase)
        if (c >= 2 && reaction === 'stellarConduct')
          add('偕日共升 · 引谒归灵', { reaction: opt('sunHits', '偕日共升期间普攻或重击叠层', 5, 5) * 16 }, leadBase)
      }
      if (!self) return
      if (inBurst) {
        add('启途誓使', { em: Q(12) })
        if (a1 && group === 'E' && opt('eye', '末途真眼 · 裁定', true)) add('裁定', { skill: 35 })
        if (a4 && kind === 'normal') add('九弓的执命', { flat: p.em * 1.5 }, final)
        if (a4 && /渡荒之雷/.test(label) && (!companion || unlocked))
          add('九弓的执命', companion ? { specialFlat: p.em * 6 } : { flat: p.em * 2.5 }, final)
      }
      if (c >= 2) add('令仪·引谒归灵', { Electro: opt('stacks', '引谒归灵层数', 5, 5) * 10 })
    },

    神里绫华({ add, opt, a1, a4, c, self, kind, basic }) {
      if (self && basic) opt('infusion', '霰步冰元素附魔', true)
      if (a1 && opt('skill', '施放冰华后 6 秒内', true)) add('天罪国罪镇词', { normal: 30, charged: 30 })
      if (a4 && opt('dash', '霰步结束时冰雾命中', true)) add('寒天宣命祝词', { Cryo: 18 })
      if (c >= 4 && opt('burst', '霜见雪关扉已命中', true)) add('盈缺流返', { defShred: 30 }, leadBase)
      if (c >= 6 && self && kind === 'charged' && opt('dance', '薄冰舞踏', true)) add('间水月', { charged: 298 })
    },

    琴({ add, opt, c }) {
      if (c >= 1 && opt('hold', '风压剑长按超过 1 秒', false)) add('流转剑脊的暴风', { skill: 40 })
      if (c >= 4 && opt('burst', '敌人处于蒲公英之风领域', true)) add('蒲公英的国土', { AnemoShred: 40 }, leadBase)
    },

    丽莎({ add, opt, a4, c, self, group, label }) {
      if (a4 && opt('burst', '蔷薇的雷光已命中', true)) add('静电场力', { defShred: 15 }, leadBase)
      if (c >= 2 && opt('hold', '长按苍雷', self && group === 'E' && /长按/.test(label))) add('空间电势结界', { defPct: 25 })
    },

    芭芭拉({ add, opt, field, c }) {
      if (c >= 2 && field && opt('skill', '演唱，开始♪ 持续中', true)) add('元气迸发', { Hydro: 15 }, leadBase)
    },

    凯亚({ add, opt, c, self, kind }) {
      if (self && c >= 1 && ['normal', 'charged'].includes(kind) && opt('cryo', '敌人受冰元素影响', true))
        add('卓越的血脉', { cr: 15 })
    },

    迪卢克({ add, opt, a4, c, self }) {
      if (!self) return
      if (opt('burst', '黎明附魔', true) && a4) add('熔毁之翼', { Pyro: 20 })
      if (c >= 1 && opt('high', '敌人生命值高于 50%', true)) add('罪罚裁断', { dmg: 15 })
      if (c >= 2) add('炙热余烬', { atkPct: 10 * opt('stacks', '炙热余烬层数', 3, 3) })
      if (c >= 4 && opt('timed', '触发流火焦灼', false)) add('流火焦灼', { skill: 40 })
      if (c >= 6 && opt('skill', '施放逆焰之刃后两次普攻内', true)) add('清算黑暗的炎之剑', { normal: 30 })
    },

    雷泽({ add, opt, a4, c, self, label, p, unlocked }) {
      if (a4 && opt('energy', '能量低于 50%', false)) add('饥饿', { er: 30 })
      if (unlocked && self && /狼魂|雷狼/.test(label))
        add('苍雷奔涌', { flat: p.atk * 0.7 }, final)
      if (c >= 1 && opt('particle', '获取晶球或微粒', true)) add('狼性', { dmg: 10 })
      if (c >= 2 && opt('low', '敌人生命值低于 30%', false)) add('压制', { cr: 10 })
      if (c >= 4 && opt('skill', '点按利爪与苍雷命中', true)) add('撕咬', { defShred: 15 }, leadBase)
      if (unlocked && c >= 6 && opt('sigil', '近 15 秒消耗雷之印', false))
        add('天狼', { cr: 10, cd: 50 })
    },

    安柏({ add, opt, a1, a4, c, self, group }) {
      if (a1 && self && group === 'Q') add('百发百中！', { cr: 10 })
      if (a4 && opt('weak', '瞄准射击命中弱点', false)) add('压制射击', { atkPct: 15 })
      if (c >= 6 && opt('burst', '使用箭雨后 10 秒内', true)) add('疾如野火', { atkPct: 15 }, all)
    },

    温迪({ add, opt, pick, c, field, unlocked, hexerei, self, group, label, conditions, absorbedElement,
      lead, team, element, reaction }) {
      const swirl = reaction === 'swirl' || reaction === 'stellarSwirl'
      const canSwirl = swirl || team.some(m => swirlable[m.element])
      const trigger = field && (lead.element === 'Anemo' || element === 'Anemo' || swirl)
      if (unlocked && hexerei && (trigger || (self && group === 'Q')) &&
        opt('swirl', '暴风之眼期间场上角色已扩散或星扩散', canSwirl)) {
        if (trigger) add('颂时风若', { dmg: 50 }, leadBase)
        if (self && group === 'Q') add('颂时风若 · 暴风之眼', { power: 35 })
      }
      if (c >= 2 && opt('skill', '高天之歌命中', true)) {
        const shred = unlocked || opt('air', '敌人被击飞且未落地', false) ? 24 : 12
        add('眷恋的泠风', { AnemoShred: shred, PhysicalShred: shred }, leadBase)
      }
      if (unlocked && c >= 2 && self && group === 'E' && /点按/.test(label) && opt('wind', '风起之时', !!conditions.burst))
        add('风起之时', { power: 200 })
      if (c >= 4 && (unlocked ? opt('cast', '施放战技或爆发后 10 秒内', true) : opt('orb', '获取晶球或微粒', true))) {
        add('自由的凛风', { Anemo: 25 })
        if (unlocked && !self && field) add('自由的凛风 · 场上队友', { Anemo: 25 }, leadBase)
      }
      if (c >= 6 && opt('burst', '风神之诗命中', true)) {
        add('抗争的暴风', { AnemoShred: 20 }, leadBase)
        if (unlocked) add('抗争的暴风 · 温迪', { cd: 100 })
        const absorbed = pick('absorb', '风神之诗元素转化', absorbedElement, { none: '未转化', ...swirlable })
        if (swirlable[absorbed]) add('抗争的暴风 · 元素转化', { [absorbed + 'Shred']: 20 }, leadBase)
      }
    },

    香菱({ add, opt, c, a4, self, group }) {
      if (a4 && opt('chili', '主 C 拾取辣椒', false)) add('绝云朝天椒', { atkPct: 10 }, leadBase)
      if (c >= 1 && opt('skill', '锅巴命中', true)) add('外酥里嫩', { PyroShred: 15 }, leadBase)
      if (c >= 6 && opt('burst', '旋火轮已存在', !(self && group === 'Q'))) add('大龙卷旋火轮', { Pyro: 15 }, all)
    },

    北斗({ add, opt, c, E, a4, self, group, unlocked, field, conduct, ramp }) {
      const counters = !self || group !== 'E' ? 0 : unlocked
        ? ramp('counter', '长按捉浪积攒层数', 2, 1.6) : opt('counter', '捉浪受击层数', 2, 2)
      if (counters) add('捉浪', { atkRate: counters * E(4) * 100 })
      if (a4 && opt('full', '已施放满层捉浪', counters === 2)) add('霹雳连霄', { normal: 15, charged: 15 })
      if (c >= 6 && opt('burst', '斫雷持续中', true)) {
        add('北斗祓幽孽', { ElectroShred: 15 }, leadBase)
        if (unlocked && opt('glow', '北斗处于辉映·星超导', conduct)) {
          add('北斗祓幽孽 · 辉映', { CryoShred: 15 }, leadBase)
          if (field) add('北斗祓幽孽 · 场上角色', { em: 200 }, leadBase)
        }
      }
    },

    行秋({ add, opt, c, a4, self, group }) {
      if (a4) add('虚实工笔', { Hydro: 20 })
      if (c < 2 || !opt('burst', '裁雨留虹持续中', true)) return
      if (opt('rain', '剑雨已命中', true)) add('天青现虹', { HydroShred: 15 }, leadBase)
      if (self && c >= 4 && group === 'E' && opt('power', '孤舟斩蛟 · 战技强化', true)) add('孤舟斩蛟', { power: 50 })
    },

    凝光({ add, opt, a4 }) {
      if (a4 && opt('wall', '主 C 穿过璇玑屏', true)) add('储之千日，用之一刻', { Geo: 12 }, leadBase)
    },

    可莉({ add, opt, a1, c, self, kind, hexerei, unlocked, field, label }) {
      if (self && a1 && kind === 'charged' && opt('spark', '消耗爆裂火花', true)) {
        add('砰砰礼物', { charged: 50 })
        if (unlocked && hexerei) {
          const n = opt('medals', '轰轰勋章枚数', 3, 3)
          add('火花魔法 · 嘭嘭轰击', { power: [0, 15, 30, 50][n] })
        }
      }
      if (unlocked && c >= 1 && opt('chain', '近 12 秒触发连环轰隆', self && /连环轰隆/.test(label))) add('连环轰隆', { atkPct: 60 })
      if (c >= 2 && opt('mine', unlocked ? '蹦蹦炸弹或诡雷命中' : '诡雷命中', true))
        add('破破弹片', { defShred: 23 }, leadBase)
      if (unlocked && c >= 4 && self && field && /一触即发/.test(label)) add('一触即发 · 在场', { dmg: 100 })
      if (c >= 6 && opt('burst', '施放轰轰火花后 25 秒内', true)) {
        add('火力全开', { Pyro: 10 }, all)
        if (unlocked) add('火力全开 · 可莉', { Pyro: 40 })
      }
    },

    菲谢尔({ add, opt, unlocked, hexerei, self, field, label, reaction, c, kind, conditions }) {
      if (self && c >= 2 && /召唤伤害/.test(label)) add('圣裁影羽', { atkRate: 200 })
      if (unlocked && hexerei && !(self && /幽邃鸦眼/.test(label)) && opt('oz', '奥兹在场', true)) {
        const joint = self ? /奥兹·协同攻击/.test(label) : field && kind === 'normal'
        const scale = c >= 6 && opt('joint', '近 10 秒奥兹进行协同攻击', joint) ? 2 : 1
        const atkPct = opt('overload', '近 10 秒触发超载', reaction === 'overload' || !!conditions.overload) ? 22.5 * scale : 0
        const em = opt('charged', '近 10 秒触发感电或月感电', ['electroCharged', 'lunarCharged'].includes(reaction)
          || !!(conditions.electroCharged || conditions.lunarCharged)) ? 90 * scale : 0
        add('宵世幻奏', { atkPct, em })
        if (!self && field) add('宵世幻奏', { atkPct, em }, leadBase)
      }
    },

    达达利亚({ note }) {
      note('仅计入普通攻击等级天赋，不追加断流的独立攻击。')
    },

    七七({ add, opt, pick, c, self, kind, reaction, reactionElement, unlocked, field, stellar, p, conduct }) {
      if (self && c >= 2 && ['normal', 'charged'].includes(kind) && opt('cryo', '敌人受冰元素影响', true))
        add('冰寒蚀骨', { dmg: 15 })
      if (!unlocked) return
      const mode = pick('glow', '七七辉映状态', stellar ? reaction : conduct ? 'stellarConduct' : 'none',
        { none: '未辉映', stellarConduct: '星超导', stellarSwirl: '星扩散' })
      if (c >= 2 && mode !== 'none') add('冰寒蚀骨 · 辉映', { atkPct: 50 })
      const related = mode === 'stellarConduct' ? ['superconduct', 'stellarConduct'].includes(reaction)
        : mode === 'stellarSwirl' && (reaction === 'stellarSwirl' || (reaction === 'swirl' && reactionElement === 'Cryo'))
      if (related && opt('stellar', '寒病鬼差持续中', true))
        add('七宝奉真', { reaction: 50 }, all)
      if (c >= 6 && !self && field && stellar && opt('charges', '洞玄有剩余层数', true))
        add('起死回骸 · 洞玄', { specialFlat: p.atk * 6 }, leadFinal)
    },

    重云({ add, opt, a4, c, basic, lead, field, conditions, label, self, minor, major }) {
      if (major && opt('domain', '重华叠霜领域持续中', true)) add('启玄·越衡', { skill: 100 })
      if (minor && c >= 6 && opt('blades', '施放战技或爆发后 12 秒内', true)) add('四灵捧圣', { cd: 60 })
      if (field && basic && ['Sword', 'Claymore', 'Polearm'].includes(lead.type))
        opt('infusion', '重华叠霜领域附魔', !!conditions.skill)
      if (a4 && opt('sword', '追冰剑诀命中', self && /追冰剑诀/.test(label))) add('追冰剑诀', { CryoShred: 10 }, leadBase)
      if (c >= 6 && opt('low', '敌人生命值比例低于重云', true)) add('四灵捧圣', { burst: 15 })
    },

    甘雨({ add, opt, a1, a4, c, self, field, label, ramp, qx, minor, major, adepts, count, Q, id }) {
      if (a1 && self && /霜华/.test(label) && opt('arrow', '近 5 秒已发射霜华矢', true)) add('唯此一心', { cr: 20 })
      const burst = (qx || (a4 && field) || c >= 4) && opt('burst', '降众天华领域生效', true)
      if (a4 && burst) {
        if (qx || field) add('天地交泰', { Cryo: 20 }, qx ? all : leadBase)
        if (qx) for (const target of adepts) add('天地交泰 · 启玄', { elemental: 20 }, { target })
      }
      if (major) add('启玄·晓角', { cd: 40 })
      if (minor && c >= 2 && opt('strategy', '策明 · 战技后 10 秒内', true)) add('策明', { atkPct: 50 })
      if (self && qx) {
        if (id === '10373-0-0-0' && count('Cryo') >= 2)
          add('降众天华 · 冰棱', { dmg: Q(6) * 100 * ramp('icicles', '冰棱提升层数', 5, 15) })
        if (/霜华绽发/.test(label)) {
          if (minor && count('Cryo') === 1 && opt('lotus', '消耗一朵冰莲', true)) add('启玄·晓角', { power: 200 })
          if (c >= 1 && burst) add('饮露 · 霜华绽发', { dmg: 60 })
        }
        if (minor && c >= 6 && /霜华/.test(label) && opt('first', '战技后首次霜华矢', true)) add('履虫', { cd: 60 })
      }
      if (c >= 1 && opt('hit', '霜华矢或霜华绽发已命中', true)) add('饮露', { CryoShred: 15 }, leadBase)
      if (c >= 4 && burst) add('西狩', { dmg: qx ? ramp('hunt', '西狩增伤', 50, 9, 5)
        : 5 * ramp('stacks', '西狩叠层，含初始层', 5, 12, 1) }, leadBase)
    },

    阿贝多({ add, opt, a1, a4, c, p, self, field, unlocked, hexerei, direct, group, kind, label, lead, reaction }) {
      const magic = unlocked && hexerei
      const flower = (magic || (unlocked && c >= 1)) && opt('flower', '炼成阳华后 20 秒内', true)
      const silver = magic && opt('silver', '炼成瑰银后 20 秒内', flower)
      if (unlocked && c >= 1 && flower) add('伊甸之花', { defPct: 50 })
      if (a1 && self && /刹那之花/.test(label)) {
        if (opt('low', '目标生命值低于 50%', false)) add('白垩色的威压', { dmg: 25 })
        if (magic && opt('present', '场上存在瑰银', silver)) add('白垩色的威压 · 瑰银', { defRate: 240 })
      }
      const trigger = unlocked && c >= 2 ? '近 10 秒施放大地之潮或后台清除四层生灭计数' : '施放大地之潮后 10 秒内'
      if (a4 && opt('burst', trigger, true)) add('瓶中人的天慧', { em: 125 }, all)
      if (self && c >= 2 && group === 'Q') {
        const shattered = magic && c >= 6 && opt('shatter', '大地之潮摧毁瑰银', silver)
        add('显生之宙', { defRate: 30 * (shattered ? 4 : opt('stacks', '生灭计数层数', 4, 4)) })
        if (shattered && /生灭之花/.test(label)) add('无垢之土 · 生灭之花', { defRate: 250 })
      }
      if (c >= 4 && field && opt('field', '主 C 位于阳华领域', true)) {
        add('神性之陨', { plunge: 30 }, leadBase)
        if (c >= 6 && opt('crystal', '受结晶盾庇护或领域内有月笼', reaction === 'lunarCrystallize')) add('无垢之土', { dmg: 17 }, leadBase)
      }
      if (magic && c >= 4 && field && kind === 'plunge' && !/下坠期间|下落期间/.test(label)
          && opt('jump', '跳跃摧毁瑰银后的首次坠地冲击', silver))
        add('神性之陨 · 瑰银', { plunge: 30 }, leadBase)
      if (magic && direct) {
        if (flower) add('白芒之书 · 阳华', { dmg: cap(p.def * 0.004, 12) }, leadFinal)
        if (lead.hexerei && silver)
          add('白芒之书 · 瑰银', { dmg: cap(p.def * 0.01, 30) }, leadFinal)
      }
    },

    刻晴({ add, opt, a1, a4, c, self, basic, qx, minor, major, kind, adepts, team }) {
      if (self && a1 && basic) opt('infusion', '再次施放星斗归位后 5 秒内', true)
      if (a4 && opt('burst', '施放天街巡游后 8 秒内', true)) add('玉衡之贵', { cr: 15, er: 15, em: qx ? 80 : 0 })
      if (major && self) {
        if (['normal', 'charged'].includes(kind)) add('启玄·玉晨', { power: 15 })
        if (['skill', 'burst'].includes(kind)) add('启玄·玉晨', { power: 25 })
      }
      if (minor && c >= 1 && opt('trace', '施加雷痕后 10 秒内', true)) {
        add('雷厉', { Electro: 15 })
        if (c >= 4 && team.length > 1 && opt('backstage', '后台角色命中雷痕目标', true)) {
          add('调律', { normal: 20, charged: 20 })
          for (const target of adepts) add('调律 · 启玄', { skill: 20, burst: 20 }, { target })
        }
      }
      if (c >= 4 && opt('reacted', '已触发雷元素相关反应', true)) add('调律', { atkPct: 25 })
      if (c >= 6) {
        const bonus = opt('stacks', '廉贞层数', 4, 4) * 6
        add('廉贞', { Electro: bonus, cd: qx ? bonus : 0 })
      }
    },

    辛焱({ add, opt, a4, c, self, element, p, kind }) {
      if (a4 && opt('shield', '主 C 受热情拂扫护盾保护', true)) add('这才是摇滚！', { Physical: 15 }, leadBase)
      if (c >= 2 && self && kind === 'burst' && element === 'Physical') add('开场即兴段', { cr: 100 })
      if (c >= 4 && opt('hit', '热情拂扫挥舞命中', true)) add('节奏的传染', { PhysicalShred: 15 }, leadBase)
      if (c >= 6 && self && kind === 'charged') add('地狱里摇摆', { atk: p.def / 2 }, convert)
    },

    烟绯({ add, opt, a1, c, self, Q, kind, label, major, minor, qx, group }) {
      if (!self) return
      const seals = label.match(/(\d)枚丹火印/)
      const max = c >= 6 ? 4 : 3
      const n = seals ? Number(seals[1]) : a1 || qx ? opt('seals', '消耗丹火印数', max, max) : 0
      if (a1) add('关联条款', { Pyro: 5 * n })
      if (major) add('启玄·启雾', { Pyro: 30 })
      if (kind !== 'charged') return
      if (minor) add('启玄·启雾', { power: 140 })
      if (group === 'A' && minor && n === max && opt('stamp', '盖印论定', true)) add('盖印论定', { Pyro: 20 })
      if (group === 'A' && qx && c >= 6) add('是额外条款', { cr: n * 5 })
      if (opt('burst', '灼灼', true)) add('凭此结契', { charged: Q(2) * 100 })
      if (c >= 2 && opt('low', '目标生命值低于 50%', false)) add('最终解释权', { cr: 20 })
    },

    托马({ add, opt, c, a4, self, label }) {
      if (a4 && self && /炽火崩破/.test(label)) add('烈火攻燔', { hpRate: 2.2 })
      if (c >= 6 && opt('shield', '获取或刷新烈烧佑命护盾', true))
        add('炽烧的至心', { normal: 15, charged: 15, plunge: 15 }, all)
    },

    早柚({ add, opt, c, self, p, label, ramp }) {
      if (self && c >= 2 && /风风轮舞踢/.test(label)) {
        const n = /长按/.test(label) ? ramp('stacks', '风风轮舞踢增伤层数', 20, 10) : opt('stacks', '风风轮舞踢增伤层数', 1, 1)
        add('理清逃跑路线', { skill: n * 3.3 })
      }
      if (self && c >= 6 && /不倒貉貉/.test(label)) add('呼呼大睡时间', { atkRate: cap(p.em * 0.2, 400) }, final)
    },

    八重神子({ add, opt, note, a4, c, self, p, group, label, unlocked, reaction, field, conduct, conditions, count }) {
      // A prepared Sakura can trigger Superconduct off-field. When Yae is
      // the lead, her own earlier procs also count for subsequent axis rows.
      const prepared = count('Cryo') > 0 || conditions.aura === 'Cryo' || conduct
      const triggered = prepared || !!(conditions.superconduct || conditions.stellarConduct)
      if (self && group === 'E') {
        if (a4) add('启蜇之祝词', { skill: p.em * 0.15 }, final)
        if (unlocked && opt('superconduct', '超导或星超导强化落雷', triggered)) add('祓所之讬宣', { atkRate: 80 })
        if (c >= 6) add('大杀生咒禁', { ignore: 60 })
      }
      if (c >= 4 && opt('hit', '杀生樱落雷已命中', true)) add('绯樱引雷章', { Electro: 20 }, all)
      if (!unlocked) return
      if (c >= 1) {
        if (opt('trigger', '一命 · 神子近 10 秒触发超导、星超导或造成星超导伤害', triggered))
          add('野狐供真篇', { Electro: 50, reaction: reaction === 'stellarConduct' ? 50 : 0 }, all)
        note('有冰元素队友或处于极星辉域时，默认神子已提前触发「野狐供真篇」。若神子未触发或增益已过期，请关闭此项。')
      }
      if (c >= 2) {
        const selected = self && group === 'E' ? ['壹阶', '贰阶', '叁阶', '肆阶'].findIndex(s => label.includes(s)) + 1 : 0
        const tier = selected || opt('tier', '在场杀生樱位阶（0 为不在场）', 4, 4)
        const em = [0, 60, 90, 120, 200][tier]
        add('望月吼哕声', { em })
        if (!self && field) add('望月吼哕声 · 场上队友', { em }, leadBase)
      }
      if (c >= 4) add('绯樱引雷章 · 爆发', { burst: 100 })
      if (c >= 6 && self && reaction === 'stellarConduct') add('大杀生咒禁 · 星超导', { cd: 200 })
    },

    鹿野院平藏({ add, opt, a4, c, self, E, group }) {
      if (self && group === 'E') {
        const n = opt('stacks', '变格层数', 4, 4)
        add('勠心拳 · 变格与正论', { atkRate: (E(2) * n + (n === 4 ? E(3) : 0)) * 100 })
        if (c >= 6) add('奇想天开捕物帐', { cr: n * 4, cd: n === 4 ? 32 : 0 })
      }
      if (a4 && opt('hit', '勠心拳已命中', true)) add('因由勘破', { em: 80 }, others)
    },

    绮良良({ add, opt, a4, c, p }) {
      if (a4) add('应时惑目之灵', { skill: p.hp * 0.0004, burst: p.hp * 0.0003 }, final)
      if (c >= 6 && opt('cast', '施放战技或爆发后 15 秒内', true)) add('沿途百景会心', { elemental: 12 }, all)
    },

    埃洛伊({ add, opt, a1, a4, E, ramp }) {
      const n = opt('coils', '线圈层数（4 层进入冰驰）', 4, 4)
      if (!n) return
      add('冰尘雪野', { normal: E(4 + n) * 100 })
      if (a1) {
        add('战斗覆盖', { atkPct: 16 })
        add('战斗覆盖 · 队友', { atkPct: 8 }, others)
      }
      if (a4 && n === 4) add('强力攻击', { Cryo: 3.5 * ramp('elapsed', '冰驰等效持续秒数', 10, 10) })
    },

    珊瑚宫心海({ add, opt, a4, c, p, Q, self, field, group, kind }) {
      add('庙算无遗', { cr: -100, heal: 25 })
      if (!self || !field || !opt('burst', '仪来羽衣', group !== 'Q')) return
      const index = group === 'E' ? 9 : kind === 'normal' ? 4 : kind === 'charged' ? 5 : 0
      if (index) {
        add('海人化羽', { hpRate: Q(index) * 100 })
        if (index !== 9 && a4) add('真珠御呗', { hpRate: p.heal * 0.15 }, final)
      }
      if (c >= 6 && opt('healed', '已治疗生命值不低于 80% 的角色', true)) add('珊瑚一心', { Hydro: 40 })
    },

    久岐忍({ add, opt, a1, a4, c, self, group }) {
      if (a1 && opt('low', '生命值不高于 50%', false)) add('破笼之志', { heal: 15 })
      if (self && a4 && group === 'E') add('安心之所', { emRate: 25 })
      if (c >= 6 && opt('saved', '触发割舍软弱之心', false)) add('割舍软弱之心', { em: 150 })
    },

    柯莱({ add, opt, c, self, field }) {
      if (c >= 1 && !(self && field)) add('巡护深林', { er: 20 })
      if (c >= 4 && opt('burst', '已施放猫猫秘宝', true)) add('骞林馈遗', { em: 60 }, others)
    },

    多莉({ add, opt, c, field, self, basic }) {
      if (self && basic && c >= 6) opt('infusion', '施放镇灵之灯后 3 秒内', true)
      if (c >= 4 && field && opt('low', '连接主 C 且能量低于 50%', false)) add('酌盈剂虚', { er: 30 }, leadBase)
    },

    瑶瑶({ add, opt, c, p, field }) {
      if (c >= 1 && field && opt('radish', '主 C 在白玉萝卜炸裂范围内', true)) add('妙受琼阁', { Dendro: 15 }, leadBase)
      if (c >= 4 && opt('cast', '施放战技或爆发后 8 秒内', true)) add('爰爰可亲', { em: cap(p.hp * 0.003, 120) }, convert)
    },

    迪希雅({ add, opt, c, self, group, label }) {
      if (c < 1) return
      add('皎洁之火铓辉灿漫', { hpPct: 20 })
      if (!self) return
      if (group === 'E' || group === 'Q') add('皎洁之火铓辉灿漫', { hpRate: group === 'E' ? 3.6 : 6 })
      if (c >= 2 && /领域伤害/.test(label) && opt('hit', '领域内角色受击', false)) add('净沙利刃明映万乘', { dmg: 50 })
      if (c >= 6 && group === 'Q') add('燎燃利爪裂帛斫金', { cr: 10, cd: 15 * opt('crits', '此前炽鬃拳暴击次数', 4, 4) })
    },

    卡维({ add, opt, c, self, a4, field, Q, reaction }) {
      if (self && field && opt('burst', '繁绘隅穹持续中', true)) {
        if (a4) add('工艺家的奇想', { em: 25 * opt('stacks', '工艺家的奇想层数', 4, 4) })
        if (reaction === 'bloom') add('繁绘隅穹', { reaction: Q(3) * 100 })
      }
      if (c >= 4 && reaction === 'bloom') add('百柱的酣宴', { reaction: 60 })
    },

    琳妮特({ add, opt, a1, a4, types, c, self, label, absorbedElement }) {
      const burst = (a1 || a4) && opt('burst', '已施放运变惊奇', true)
      if (a1 && burst) add('巧施协同', { atkPct: 4 + 4 * types }, all)
      if (a4 && burst && opt('absorb', '惊奇猫猫盒元素转化', absorbedElement !== 'none' || (self && /彩练术弹/.test(label))))
        add('道具完备', { burst: 15 })
      if (c >= 6 && opt('thrust', '已施放谜影突刺', true)) add('示辨真意的眼', { Anemo: 20 })
    },

    菲米尼({ add, opt, a4, c, self, label, reaction, count }) {
      if (!self) return
      if (/高压粉碎/.test(label)) {
        if (a4 && opt('shatter', '已触发碎冰', reaction === 'shatter')) add('并流式冷凝机关', { skill: 40 })
        if (c >= 1) add('深水与泡沫之梦', { cr: 15 })
      }
      if (c >= 4) {
        const possible = count('Hydro', 'Electro') || ['shatter', 'superconduct', 'stellarConduct'].includes(reaction)
        const max = c >= 6 ? 3 : 2
        const n = opt('stacks', '冻结、碎冰、超导或星超导叠层', possible ? max : 0, max)
        add('雪月与芦笛之舞', { atkPct: 9 * Math.min(n, 2) })
        if (c >= 6) add('梦晓与决意之刻', { cd: 12 * n })
      }
    },

    夏洛蒂({ add, opt, a4, team, owner, c }) {
      if (a4) {
        const fontaine = team.filter(m => m !== owner && m.region === 'ASSOC_TYPE_FONTAINE').length
        add('多样性调查', { Cryo: (team.length - 1 - fontaine) * 5, heal: fontaine * 5 })
      }
      if (c >= 2) add('以求真为职守', { atkPct: 10 * opt('targets', '温亨廷先生命中人数', 3, 3) })
      if (c >= 4 && opt('marked', '命中有剪影或印象标记的敌人', true)) add('以督促为责任', { burst: 10 })
    },

    嘉明({ add, opt, a4, c, self, label }) {
      if (!self) return
      if (/踏云献瑞/.test(label)) {
        if (a4 && opt('healthy', '生命值不低于 50%', true)) add('祥烟瑞气', { dmg: 20 })
        if (c >= 6) add('百兽俱驯', { cr: 20, cd: 40 })
      }
      if (c >= 2 && opt('overflow', '受到溢出治疗', false)) add('步踏梅花', { atkPct: 20 })
    },

    千织({ add, opt, a1, a4, c, count, self, kind, basic }) {
      if (a1 && self && basic) opt('infusion', '裁锦 · 岩元素附魔', true)
      if (a4 && opt('construct', '创造岩造物或触发一命', c >= 1 && count('Geo') >= 2)) add('锦上添花', { Geo: 20 })
      if (c >= 6 && self && kind === 'normal') add('万理一空', { defRate: 235 })
    },

    希格雯({ add, opt, a1, c, self, field, kind, p }) {
      if (a1 && opt('skill', '半强制静养', true)) {
        add('应有适当的休憩', { Hydro: 8 })
        if (!self && !field && kind === 'skill' && opt('remaining', '静养计数有剩余', true))
          add('静养计数', { flat: cap((p.hp - 30000) / 1000, 35) * (c >= 1 ? 100 : 80) }, leadFinal)
      }
      if (c >= 2 && opt('hit', '激愈水球或过饱和心意注射已命中', true))
        add('最仁慈的精灵', { HydroShred: 35 }, leadBase)
      if (self && c >= 6 && kind === 'burst' && opt('healed', '已进行治疗', true)) {
        const hp = Math.min(p.hp, 50000)
        add('最光辉的精灵', { cr: hp * 0.0004, cd: hp * 0.0022 }, final)
      }
    },

    赛索斯({ add, opt, a4, self, c, label, Q, note, kind, element, field, conditions }) {
      if (self && /贯影箭/.test(label)) {
        if (a4 && opt('gift', '热砂炫影', true)) add('砂王的赐礼', { emRate: 700 })
        if (c >= 1) add('封龛谒灵歌', { cr: 15 })
      }
      if (self && field && /[一二三]段伤害/.test(label) && opt('burst', '转为瞑弦矢', !!conditions.burst)) {
        add('寂想瞑影', { emRate: Q(1) * 100 })
        if (kind !== 'charged' || element !== 'Electro') note('瞑弦矢伤害应设为雷元素重击。')
      }
      if (c >= 2) add('寂秘纸草经', { Electro: 15 * opt('stacks', '寂秘纸草经层数', 2, 2) })
      if (c >= 4 && opt('hit', '贯影箭或瞑弦矢命中至少 2 人', false)) add('真念鸵羽集', { em: 80 }, all)
    },

    艾梅莉埃({ add, opt, c, a4, p, self, kind }) {
      if (a4 && opt('burning', '目标处于燃烧状态', true)) add('精馏', { dmg: cap(p.atk * 0.015, 36) }, final)
      if (c >= 1) add('淡香浸析', { skill: 20 })
      if (c >= 2 && opt('hit', '战技、爆发或清露香氛已命中', true)) add('湖光顶调', { DendroShred: 30 }, leadBase)
      if (c >= 6 && self && ['normal', 'charged'].includes(kind) && opt('infused', '茉洁香迹', true))
        add('茉洁香迹', { atkRate: 300 })
    },

    卡齐娜({ add, opt, c, a1, a4, self, field, group }) {
      if (a1 && opt('night', '已触发夜魂迸发', true)) add('山的回声', { Geo: 20 })
      if (a4 && self && group === 'E') add('坚岩之重', { defRate: 20 })
      if (c >= 4 && field) add('敌人越多，越要小心', { defPct: [0, 8, 12, 16, 20][opt('targets', '超级钻钻领域敌人数', 4, 4)] }, leadBase)
    },

    基尼奇({ add, opt, a4, c, self, label }) {
      if (self && /迴猎贯鳞炮/.test(label)) {
        if (a4) add('猎人心得', { atkRate: 320 * opt('stacks', '猎人心得层数', 2, 2) })
        if (c >= 1) add('七鹦之喙', { cd: 100 })
        if (c >= 2 && opt('first', '首次迴猎贯鳞炮', true)) add('星虎之掌 · 首次', { dmg: 100 })
      }
      if (c >= 2 && opt('hit', '战技已命中', true)) add('星虎之掌', { DendroShred: 30 }, leadBase)
      if (c >= 4) add('蜂鸟之羽', { burst: 70 })
    },

    恰斯卡({ add, opt, c, a1, team, self, label }) {
      if (!self || !/追影弹/.test(label)) return
      if (a1 && /焕光追影弹/.test(label)) {
        const n = new Set(team.filter(m => swirlable[m.element]).map(m => m.element)).size
        add('焕影之灵', { dmg: [0, 15, 35, 65][Math.min(n + Number(c >= 2), 3)] })
      }
      if (c >= 6 && opt('next', '命袭生效', false)) add('相决，斗争的荣光', { cd: 120 })
    },

    欧洛伦({ add, opt, c, field, a1, owner, team, reaction, count }) {
      if (c >= 2) add('灵式超感', { Electro: 8 * opt('hits', '黯声回响命中敌人数', 4, 4) })
      if (a1 && c >= 6 && field) {
        const canTrigger = count('Hydro') || ['electroCharged', 'lunarCharged'].includes(reaction)
          || team.some(m => m !== owner && m.conditions?.nightsoul)
        add('致深泉的颂赞', { atkPct: opt('stacks', '显象超感叠层', canTrigger ? 3 : 0, 3) * 10 }, leadBase)
      }
    },

    蓝砚({ add, opt, c, a4, self, group }) {
      if (self && a4 && ['E', 'Q'].includes(group)) add('苍翎镇邪敕符', { emRate: group === 'E' ? 309 : 774 })
      if (c >= 4 && opt('burst', '已施放鹍弦踏月出', true)) add('揽龙鹰兮结血珠', { em: 60 }, all)
    },

    梦见月瑞希({ add, opt, c, a4, self, field, reaction, p, E, label, element, unlocked, group }) {
      if (unlocked && c >= 6) {
        const excess = cap(p.em - 500, 500)
        add('慕念萦心间 · 精通转化', { cr: 0.04 * excess, cd: 0.16 * excess }, final)
      }
      if (self !== field || !opt('dream', '瑞希在前台处于梦浮状态', self)) return
      if (a4 && opt('hit', '其他角色水火冰雷攻击命中', true)) add('昼想夜梦', { em: 100 })
      if (unlocked) {
        add('廓然梦生 · 共享精通', { em: p.em * 0.1 }, { ...all, ...convert })
        if (self && /持续攻击/.test(label) && opt('enhanced', '扩散强化持续攻击', true))
          add('廓然梦生', { flat: p.em * 10 }, final)
      }
      if (c >= 2) {
        const dmg = p.em * 0.04
        add('缠忆君影梦相见', { Pyro: dmg, Hydro: dmg, Cryo: dmg, Electro: dmg }, { ...others, ...convert })
        if (unlocked) add('缠忆君影梦相见 · 减抗', {
          PyroShred: 20, HydroShred: 20, CryoShred: 20, ElectroShred: 20, AnemoShred: 20
        }, leadBase)
      }
      if (!['swirl', 'stellarSwirl'].includes(reaction)) return
      const stellar = reaction === 'stellarSwirl'
      add('秋沙歌枕巡礼', { reaction: p.em * E(stellar ? 6 : 2) }, leadFinal)
      const extra = self && group === 'P' && /梦浮·星扩散|二十三夜待/.test(label)
      if (!extra && c >= 1 && element === 'Anemo' && opt('night', '目标处于二十三夜待', true))
        add('宿雾若水遥', stellar ? { specialFlat: 5.5 * p.em } : { transformFlat: 11 * p.em }, leadFinal)
      if (c >= 6) add('慕念萦心间', stellar ? { cr: 10, cd: 20 } : { transformCr: 30, transformCd: 100 }, leadBase)
    },

    瓦雷莎({ add, opt, c, a1, a4, p, self, kind, label, group }) {
      if (a4) add('英雄，二度归来！', { atkPct: 35 * opt('stacks', '夜魂迸发叠层', 2, 2) })
      if (!self) return
      if (kind === 'plunge' && !/下坠期间/.test(label)) {
        // C1 grants a fresh Rainbow Crash for the special plunge itself.
        const special = group === 'Q' && c >= 1 && label.includes('大火山崩落')
        if (a1 && (group !== 'Q' || special) && opt('skill', '虹色坠击', true))
          add('虹色坠击', { atkRate: c >= 1 || /炽热激情/.test(label) ? 180 : 50 })
        if (c >= 4 && opt('courage', '精进勇猛', false)) add('精进勇猛', { flat: cap(p.atk * 5, 20000) }, final)
      }
      if (c >= 4 && group === 'Q' && /炽热激情|大火山崩落/.test(label)) add('直面前路的勇气', { dmg: 100 })
      if (c >= 6 && ['plunge', 'burst'].includes(kind)) add('正义英雄的凯旋', { cr: 10, cd: 100 })
    },

    伊法({ add, opt, c, a1, a4, self, field, reaction, team, owner, E }) {
      if (a1 && self && field && ['swirl', 'stellarSwirl', 'electroCharged', 'lunarCharged'].includes(reaction)) {
        const max = team.some(m => m !== owner && m.conditions?.nightsoul) ? 150 : E(4)
        const points = opt('points', '夜魂加持时全队夜魂值总和', max, max)
        const n = c >= 2 ? Math.min(points + 4 * Math.max(0, points - 60), 200) : points
        add('救援要义', { reaction: n * (['lunarCharged', 'stellarSwirl'].includes(reaction) ? 0.24 : 1.5) })
      }
      if (a4 && opt('night', '已触发夜魂迸发', true)) add('互助救援协议', { em: 80 })
      if (c >= 4 && opt('burst', '已施放复合镇静域', true)) add('糜烂应体的置换', { em: 100 })
    },

    塔利雅({ note }) {
      note('西风之眷提供攻速，单次命中不加伤。')
    },

    伊涅芙({ add, opt, a4, c, p, self, field, reaction }) {
      if (a4 && opt('burst', '参数重构', true)) {
        add('全相重构协议', { em: p.atk * 0.06 }, convert)
        if (!self && field) add('全相重构协议', { em: p.atk * 0.06 }, leadConvert)
      }
      if (reaction === 'lunarCharged') {
        add('月兆祝赐 · 象拟中继', { specialBase: cap(p.atk * 0.007, 14) }, leadFinal)
        if (c >= 1 && opt('shield', '载流复合', true))
          add('循环整流引擎', { reaction: cap(p.atk * 0.025, 50) }, leadFinal)
      }
    },

    菈乌玛({ add, opt, a1, a4, c, fullMoon, p, E, Q, reaction, self, label }) {
      const moon = reaction === 'lunarBloom'
      const blooms = ['bloom', 'hyperbloom', 'burgeon'].includes(reaction)
      if (opt('skill', '战技或霜林圣域已命中', true)) {
        add('终宵永眠', { HydroShred: E(8) * 100, DendroShred: E(8) * 100 }, leadBase)
        if (a1 && fullMoon && moon) add('奉向霜夜的明光', { cr: 10, cd: 20 }, leadBase)
        if (a1 && !fullMoon && blooms) transformCrit(add, '奉向霜夜的明光', 15)
      }
      if (a4) add('奉向甘泉的沐濯', { skill: cap(p.em * 0.04, 32) }, final)
      if (self && /长按二段/.test(label)) {
        const drops = opt('drops', '消耗草露枚数', 3, 3, 1)
        add('终宵永眠 · 额外草露', { emRate: (drops - 1) * E(3) * 100 })
      }
      if ((moon || blooms) && opt('burst', '苍色祷歌有剩余层数', true)) {
        const factor = moon ? Q(4) + (c >= 2 ? 4 : 0) : Q(3) + (c >= 2 ? 5 : 0)
        add('苍色祷歌', { [moon ? 'specialFlat' : 'transformFlat']: p.em * factor }, leadFinal)
      }
      if (moon) {
        add('月兆祝赐 · 千籁恩宠', { specialBase: cap(p.em * 0.0175, 14) }, leadFinal)
        if (fullMoon && c >= 2) add('纺出那终北的告诫与述说', { reaction: 40 }, leadBase)
        if (fullMoon && c >= 6) add('我愿将这血与泪奉予月明', { elevation: 25 }, leadBase)
      }
    },

    菲林斯({ add, opt, a1, a4, c, p, fullMoon, reaction }) {
      if (a4) add('幽焰的呢喃', { em: c >= 4 ? cap(p.atk * 0.1, 220) : cap(p.atk * 0.08, 160) }, convert)
      if (fullMoon && c >= 2 && opt('hit', '在场时雷元素攻击已命中', true))
        add('渡越魍魉之墙', { ElectroShred: 25 }, leadBase)
      if (c >= 4) add('荒山嘶啭之夜', { atkPct: 20 })
      if (reaction !== 'lunarCharged') return
      add('月兆祝赐 · 旧世潜藏', { specialBase: cap(p.atk * 0.007, 14) }, leadFinal)
      if (a1 && fullMoon) add('寒冬的交响', { reaction: 20 })
      if (c >= 6) {
        add('歌与亡者之舞', { elevation: 35 })
        if (fullMoon) add('歌与亡者之舞 · 满辉', { elevation: 10 }, all)
      }
    },

    爱诺({ add, opt, a4, c, self, field, group, fullMoon, reaction }) {
      if (self && a4 && group === 'Q') add('结构化功率提升', { emRate: 50 })
      if (c >= 1 && opt('cast', '施放战技或爆发后 15 秒内', true)) {
        add('灰与力场的平衡理论', { em: 80 })
        if (!self && field) add('灰与力场的平衡理论', { em: 80 }, leadBase)
      }
      if (c >= 6 && field && (lunar[reaction] || ['electroCharged', 'bloom'].includes(reaction))
          && opt('burst', '施放精密水冷仪后 15 秒内', true))
        add('天才之为构造之责任', { reaction: fullMoon ? 35 : 15 }, leadBase)
    },

    奈芙尔({ add, opt, a1, c, self, p, Q, reaction, label, group, fullMoon }) {
      if (c >= 4 && opt('dance', '影舞减抗生效', self)) add('眩惑入谜局之网', { DendroShred: 20 }, leadBase)
      if (reaction === 'lunarBloom') {
        add('月兆祝赐 · 廊下暮影', { specialBase: cap(p.em * 0.0175, 14) }, leadFinal)
        if (self && c >= 1 && /幻戏/.test(label)) add('谋篇乃成败之始', { emRate: 60 })
        if (c >= 6 && fullMoon) add('决胜于逆转之时', { elevation: 15 })
      }
      if (a1 && fullMoon && self) {
        const max = c >= 2 ? 5 : 3
        const n = opt('veil', '伪秘之帷层数', max, max)
        if (n === max) add('月下的豪赌', { em: c >= 2 ? 200 : 100 })
        if (group === 'Q') add('圣约·真眸幻戏', { burst: Q(5) * n * 100 })
        if ((group === 'E' || group === 'P') && /幻戏/.test(label)) add('伪秘之帷', { power: n * 8 })
      }
    },

    杜林({ add, opt, pick, a1, a4, c, p, self, field, direct, group, label, hexerei, reaction, reactionElement }) {
      if (c >= 4) add('流溢之原', { burst: 40 })
      const form = self && group === 'Q' ? (/黑度法|黑蚀之龙/.test(label) ? 'black' : 'white')
        : pick('form', '力量显现', 'white', { none: '未施放', white: '白焰之龙', black: '黑蚀之龙' })
      if (form === 'none') return
      const white = form === 'white'
      if (a1 && !white && ['vaporize', 'melt'].includes(reaction))
        add('光灵遵神数显现 · 黑蚀', { reaction: hexerei ? 70 : 40 })
      if ((white && a1) || c >= 2) {
        const recent = { burning: 'Dendro', overload: 'Electro',
          swirl: reactionElement === 'Pyro' ? 'Anemo' : 'none',
          ...(c >= 2 ? { vaporize: 'Hydro', melt: 'Cryo' } : {}) }
        const element = pick('trigger', '近期火反应参与元素', recent[reaction] || 'none', {
          none: '未触发', Dendro: '燃烧 · 草', Electro: '超载 · 雷', Anemo: '扩散 · 风',
          Geo: '结晶 · 岩', ...(c >= 2 ? { Hydro: '蒸发 · 水', Cryo: '融化 · 冰' } : {})
        })
        if (element !== 'none') {
          if (white && a1 && ['Dendro', 'Electro', 'Anemo', 'Geo'].includes(element)) {
            const shred = hexerei ? 35 : 20
            add('光灵遵神数显现 · 白焰', { PyroShred: shred, [element + 'Shred']: shred }, leadBase)
          }
          if (c >= 2) add('无底之想', { Pyro: 50, [element]: 50 }, all)
        }
      }
      if (a4 && self && /白焰之龙|黑蚀之龙/.test(label) && opt('melt', '肇象有剩余层数', true))
        add('肇象熔炼', { power: cap(p.atk * 0.03, 75) }, final)
      if (c >= 1 && opt('charges', '轮变启迪有剩余层数', true)) {
        if (white && !self && field && direct) add('轮变启迪', { flat: p.atk * 0.6 }, leadFinal)
        if (!white && self && group === 'Q') add('轮变启迪', { flat: p.atk * 1.5 }, final)
      }
      if (c >= 6) {
        if (self && group === 'Q') add('双重诞生', { ignore: white ? 30 : 70 })
        if (white && opt('hit', '白化法或白焰之龙已命中', true)) add('双重诞生 · 白化法', { defShred: 30 }, leadBase)
      }
    },

    雅珂达({ add, opt, a4, c, field, fullMoon, team }) {
      if (a4 && field && opt('healthy', '受到治疗时生命值高于 70%', true)) add('蜜莓的嘉赏', { em: 100 }, leadBase)
      if (c >= 6 && fullMoon && opt('bottle', '呼噜噜秘藏瓶已装满', true)) {
        for (const target of team.filter(m => m.moonsign))
          add('最渺小的幸运', { cr: 5, cd: 40 }, { target })
      }
    },

    哥伦比娅({ add, opt, pick, a1, c, p, Q, self, field, fullMoon, reaction, element, label, count }) {
      if (a1) add('月亮诱发的疯狂', { cr: 5 * opt('stacks', '月诱层数', lunar[reaction] || count('Electro', 'Dendro', 'Geo') ? 3 : 0, 3) })
      if (c >= 2 && opt('light', '皎辉', true)) {
        add('皎辉', { hpPct: 40 })
        if (field && fullMoon) {
          const mode = pick('gravity', '积攒最多引力值的反应', lunar[reaction] ? reaction : 'lunarCharged', lunar)
          const stat = { lunarCharged: 'atk', lunarBloom: 'em', lunarCrystallize: 'def' }[mode]
          add('皎辉 · ' + lunar[mode], { [stat]: p.hp * (stat === 'em' ? 0.0035 : 0.01) }, leadConvert)
        }
      }
      if (opt('burst', '月之领域', true)) {
        if (lunar[reaction]) add('她的乡愁', { reaction: Q(2) * 100 }, leadBase)
        if (c >= 6 && ['Hydro', 'Geo', 'Electro', 'Dendro'].includes(element) &&
            opt('reacted', '已触发对应元素参与的月曜反应', !!lunar[reaction]))
          add('夜昏且暗，且随月光', { cd: 80 }, leadBase)
      }
      if (lunar[reaction]) {
        add('月兆祝赐 · 借汝月光', { specialBase: cap(p.hp * 0.0002, 7) }, leadFinal)
        if (c >= 1) add('命之座 · 月曜擢升', { elevation: [0, 1.5, 8.5, 10, 11.5, 13, 20][c] }, leadBase)
        if (self && c >= 4 && /引力干涉/.test(label))
          add('花岚云翳，山岩树影', { specialFlat: p.hp * (reaction === 'lunarBloom' ? 0.025 : 0.125) }, final)
      }
    },

    兹白({ add, opt, a1, a4, c, self, count, p, label, reaction, fullMoon }) {
      if (a4) add('叠嶂峦岫出云', { defPct: 15 * Math.max(0, count('Geo') - 1), em: 60 * count('Hydro') })
      if (reaction !== 'lunarCrystallize') return
      add('月兆祝赐 · 浮明若流', { specialBase: cap(p.def * 0.007, 14) }, leadFinal)
      if (c >= 2 && opt('mode', '月转时隙', self)) add('化于生而死于尸', { reaction: 30 }, all)
      if (!self) return
      if (/灵驹飞踏第二段/.test(label)) {
        if (a1 && opt('buff', '太阴降', true)) add('太阴降', { defRate: 60 + (c >= 2 && fullMoon ? 550 : 0) })
        if (c >= 1 && opt('first', '本次为首次灵驹飞踏', true)) add('出勃然而入寥然', { reaction: 220 })
      }
      if (c >= 4 && /第四段额外/.test(label) && opt('next', '月涣华', false)) add('月涣华', { power: 150 })
      if (c >= 6) add('天地忽如一远行', { elevation: 1.6 * opt('excess', '时隙浮光超出 70 点的消耗量', 30, 30) })
    },

    叶洛亚({ add, opt, a1, a4, c, count, p, Q, element, reaction, fullMoon, field, direct }) {
      if (a1 && opt('oath', '执灯之誓', true)) {
        if (element === 'Geo') add('执灯之誓', c >= 6 ? { cr: 10, cd: 30 } : { cr: 5, cd: 10 }, others)
        if (fullMoon) add('执灯之誓 · 满辉', { em: c >= 6 ? 80 : 50 }, others)
      }
      if (!field || !opt('burst', '魇夜的莺歌有剩余层数', true)) return
      if (c >= 4) add('逐日之狼', { def: 200 }, leadBase)
      if (!direct || element !== 'Geo') return
      const n = a4 ? Math.min(3, count('Geo', 'Hydro')) : 0
      const moon = reaction === 'lunarCrystallize'
      const rate = moon ? Q(4) + [0, 0.48, 0.96, 1.6][n] : Q(3) + [0, 0.07, 0.14, 0.24][n]
      add('夜莺之歌', { [moon ? 'specialFlat' : 'flat']: p.em * rate }, leadFinal)
    },

    法尔伽({ add, opt, pick, a1, a4, c, self, p, kind, label, count, absorbedElement }) {
      const elements = ['Pyro', 'Hydro', 'Electro', 'Cryo']
      const preferred = elements.find(e => count(e))
      if (a1 && preferred) {
        const dmg = cap(p.atk * 0.01, 25)
        add('晓风的行军', { Anemo: dmg, [preferred]: dmg }, final)
      }
      const special = /四风将起|苍噬/.test(label)
      if (a1 && self && /狂飙突进|四风将起|苍噬/.test(label)) {
        const pairs = Number(count('Anemo') >= 2) + Number(elements.some(e => count(e) >= 2))
        add('晓风的行军 · 双元素', { power: [0, 40, 120][pairs] })
      }
      if (self && a4) {
        const n = opt('vow', '苍牙之誓层数', preferred || absorbedElement !== 'none' ? 4 : 0, 4)
        if (special || ['normal', 'charged'].includes(kind)) add('苍牙之誓', { dmg: n * 7.5 })
        if (c >= 6) add('苍牙之誓 · 六命', { cd: n * 20 })
      }
      if (c >= 1 && self && special && opt('wine', '歌中的佳酿', true)) add('歌中的佳酿', { power: 100 })
      if (c >= 4) {
        const swirled = pick('swirl', '扩散或星扩散元素', absorbedElement !== 'none' ? absorbedElement : preferred || 'none', { none: '未扩散', ...swirlable })
        if (swirlable[swirled]) add('歌唱的自由', { Anemo: 20, [swirled]: 20 }, all)
      }
    },

    洛恩({ add, opt, a4, c, self, label, E, Q, group, hexerei, reaction, reactionElement, team, conditions }) {
      const cryo = ['melt', 'superconduct', 'stellarConduct', 'stellarSwirl'].includes(reaction)
        || (reaction === 'swirl' && reactionElement === 'Cryo')
      if (a4 && opt('reacted', '奇谋时其他队员触发冰元素反应', !self && cryo && !!conditions.skill)) {
        add('戏言的杰作', { atkPct: 15 })
        if (!self && opt('lead', '主 C 是触发者', true)) add('戏言的杰作', { atkPct: 15 }, leadBase)
      }
      if (c >= 2 && opt('blade', '已触发破邪之刃', true)) add('破邪之刃', { em: 200 }, others)
      if (!self) return
      const max = c >= 1 ? 300 : 100
      const points = team.length > 1 ? max : 0
      let enough = team.length > 1
      if (group === 'Q' || /镂骨彻心/.test(label)) {
        const capped = group === 'Q' && c >= 4 && opt('scheme', '在奇谋状态下施放爆发', true)
        const n = capped ? max : opt('points', '实际争胜点数', points, max)
        enough = n >= max / 2
        add('争胜', { power: n * (group === 'Q' ? Q(2) : E(18)) * 100 })
        if (c >= 6 && (group !== 'Q' || capped)) add('身沦魂销，唯余欢悦', { cd: 175 })
      }
      if (hexerei && opt('enough', '满足不愈之刺的争胜条件', enough))
        add('不愈之刺', { normal: 40, charged: 40 })
    },

    莉奈娅({ add, opt, a1, a4, c, self, field, p, team, lead, reaction, label, fullMoon }) {
      if (a1 && opt('lumi', '露米在场', true))
        add('野外观察手记', { GeoShred: fullMoon ? 30 : 15 }, leadBase)
      if (a4 && field) add('万类博物图鉴', { em: p.def * 0.05 }, lead.moonsign ? leadConvert : convert)
      const hammer = self && /百万吨重锤/.test(label)
      if (reaction === 'lunarCrystallize') {
        add('月兆祝赐 · 栖地考察', { specialBase: cap(p.def * 0.007, 14) }, leadFinal)
        if (c >= 1) {
          const n = opt('charges', '历览编录有效层数', hammer ? 5 : 1, hammer ? 5 : 1)
          add('历览编录', { specialFlat: p.def * n * (hammer ? 1.5 : 0.75) * (c >= 6 ? 1.5 : 1) }, leadFinal)
        }
        if (fullMoon && c >= 6) add('黄金猎犬之梦', { elevation: 25 }, leadBase)
      }
      if (c >= 2 && opt('duet', '已触发月笼谐奏', true)) {
        for (const target of team.filter(m => ['Geo', 'Hydro'].includes(m.element)))
          add('喜或悲的谕告', { cd: 40 }, { target })
        if (hammer) add('喜或悲的谕告 · 百万吨重锤', { cd: 150 })
        if (c >= 4) {
          add('专家的直感觉', { defPct: 25 })
          if (!self && field) add('专家的直感觉', { defPct: 25 }, leadBase)
        }
      }
    },

    尼可({ add, opt, a1, a4, c, p, E, team, self, field, lead, owner, direct }) {
      if (!opt('skill', '虚己之赐', true)) return
      add('虚己之赐', { atk: Math.min(E(6), E(5) * p.atk) }, { ...all, ...convert })
      if (c >= 2) add('虚己之赐 · 二命', { atk: 300 }, all)
      const own = a4 && opt('observed', '场上角色元素伤害已命中', true)
      const promoted = a1 && !self && field && (lead.hexerei || opt('promoted', '主 C 持续在场 3 秒', true))
      const sources = team.filter(m => (m === owner && own) || (m === lead && promoted) || (own && c >= 6))
      for (const target of sources) {
        add('圣祝之引', { atk: 300 }, { target })
        if (c >= 2) add('圣祝之引 · 减抗', { [target.element + 'Shred']: 25 }, { ...leadBase, unique: 'nicole' })
        if (c >= 6) add('圣祝之引 · 六命', { ignore: 40 }, { target })
      }
      if (direct && c >= 4 && opt('guide', '主 C 的先导之佑有剩余次数', sources.includes(lead)))
        add('先导之佑', { flat: p.atk * 0.7 }, leadFinal)
    },

    布伦妮({ add, opt, a4, c, p, self, field, lead, direct, hexerei, reaction }) {
      if (c >= 2 && opt('hunting', '诱巫饵铃处于寻猎模式', true)) {
        const hits = opt('hits', '寻猎魔女命中次数', 6, 6)
        add('寻猎魔女', { atkPct: 10 + hits * 5 })
      }
      if (!a4 || !opt('hammer', '转化后的狩灾誓锤已命中', true)) return
      if (direct && !self) add('振铃鼓舞', { dmg: cap((p.atk - 2000) * 0.025, 50) }, leadFinal)
      const reacted = !self && (reaction !== 'none' || !!lead.conditions?.reacted)
      if (hexerei && opt('witch', '受鼓舞魔导角色触发反应', reacted && !!lead.hexerei)) {
        add('寻魔之誓', { atkPct: 60 })
        if (lead.hexerei && !self && opt('swirl', '主 C 触发扩散或星扩散', ['swirl', 'stellarSwirl'].includes(reaction)))
          add('寻魔之誓 · 扩散', { atkPct: 30 }, leadBase)
      }
      if (c >= 6 && opt('reacted', '受鼓舞角色触发反应', reacted)) {
        add('六命 · 振铃鼓舞', { atk: 350 })
        if (field && !self) add('六命 · 振铃鼓舞', { atk: 350 }, leadBase)
      }
    },

    桑多涅({ add, opt, a1, a4, c, stellar, self, p, label }) {
      if (a4) add('淑女的行事准则', { em: cap(p.atk * 0.08, 160) }, convert)
      if (!stellar) return
      add('星耀祝礼 · 唯理为光', { specialBase: cap(p.atk * 0.007, 14) }, leadFinal)
      if (c >= 1 && opt('mode', '解算模式', true)) add('鎏金未凋，夕暮已远', { reaction: 30 }, all)
      if (a1 && self && /棱晶弹/.test(label) && opt('second', '功率超过 50 点时的第二枚棱晶弹', false))
        add('悠久的演算机关', { power: 300 })
      if (a1 && self && /聚能光束/.test(label)) add('改进战术', { power: opt('stacks', '改进战术层数', 10, 10) * 10 })
      if (self && c >= 2 && /冷凝射线/.test(label)) add('回望镜中，时岁翩然', { cd: 40 + 20 * opt('rays', '冷凝射线叠层', 3, 3) })
      if (c >= 6) add('水仙梦醒，且望晨光', { elevation: 20 })
    },

    米提亚({ add, opt, pick, c, a1, a4, self, field, label, reaction, p, E, conduct, count, ramp }) {
      if (reaction === 'stellarConduct') {
        add('星耀祝礼 · 极密协议', { specialBase: cap(p.em * 0.028, 14) }, leadFinal)
        if (c >= 6) add('元素阶跃的理之门', { elevation: 20 }, all)
      }
      const mode = pick('mode', '侦测炉心', 'steady', { none: '不存在', steady: '稳态', overload: '过载' })
      const start = mode !== 'none' && c >= 1 ? 1 : 0
      const beacons = (key, title, max) => conduct || count('Cryo')
        ? ramp(key, title, max, 1.5 * (max - start), start) : opt(key, title, start, max)
      if (a4) add('超限易爆试剂', { cr: 5 * beacons('created', '近 15 秒创造递变信标数', 4) })
      if (mode === 'none') return
      if (mode === 'steady') {
        const n = beacons('beacons', '携带递变信标数', c >= 1 ? 5 : 3)
        if (a1) add('基准承压测验', { em: 30 * n }, all)
        if (self && /稳态炉心引爆/.test(label) && n > 1)
          add('递变信标 · 额外信标', { emRate: E(5) * (n - 1) * 100 })
        if (c >= 6 && self && /稳态炉心/.test(label)) add('元素阶跃的理之门', { power: 15 })
      }
      if (c >= 1 && field) add('缺位寻踪的观察者', { cd: 40 }, leadBase)
      if (c >= 2) {
        if (opt('zone', '敌人处于极星辉域', conduct))
          add('惰性之外的沉寂物', { CryoShred: 20, ElectroShred: 20 }, leadBase)
        if (mode === 'steady') add('侦测炉心 · 稳态', { em: 123 }, all)
        else if (field) add('侦测炉心 · 过载', { em: 234 }, leadBase)
      }
    },

    瓦列里({ add, opt, c, a4, self, label, p, param, element, reaction, note }) {
      if (c >= 2 && opt('shield', '施放堡垒骤进后 18 秒内', true)) add('伴随冲阵的队型', { em: 100 }, all)
      if (element !== 'Electro') return
      const star = reaction === 'stellarConduct'
      if (opt('order', '本次命中消耗攻斥指令', false)) {
        const n = a4 ? opt('points', '此前抵近轰击消耗冲击势能', c >= 4 ? 130 : 100, c >= 4 ? 130 : 100, 40) : 0
        const rate = param('A', star ? 8 : 7) + n * (star ? 0.009 : 0.003)
        add('攻斥指令', { [star ? 'specialFlat' : 'flat']: rate * p.atk }, leadFinal)
        note('攻斥指令的对象和生效次数按手动选择计算。')
      }
      if (c >= 6) {
        if (self && /抵近轰击|雷霰重弹/.test(label)) add('穿透敌阵的威能', { dmg: 100 })
        if (opt('hit', '抵近轰击或雷霰重弹已命中', true))
          add('穿透敌阵的威能 · 命中', { cr: 10, cd: star ? 40 : 0 }, leadBase)
      }
    },

    沃雅妮莎({ add, opt, a1, a4, c, p, E, Q, field, reaction, element, direct }) {
      if (!opt('song', '遥久之歌', true)) return
      add('遥久之歌', { burst: Q(2) * 100 })
      if (opt('hit', '晨声纷流或唤春角笛命中', true))
        add('宣叙·晨声纷流', { HydroShred: E(8) * 100, CryoShred: E(8) * 100 }, leadBase)
      const swirl = reaction === 'stellarSwirl'
      const vortex = a1 && opt('vortex', '创造或引爆流荡风旋', swirl)
      if (vortex) add('最后的塑诗者', { AnemoShred: 35 }, leadBase)
      const iceWater = !vortex && direct && ['Hydro', 'Cryo'].includes(element)
      if (a4 && ((vortex && swirl) || iceWater)) {
        const song = field ? '领唱' : '重唱'
        if (opt(field ? 'solo' : 'duet', song + '有剩余层数', true)) {
          const excess = cap(p.hp - 40000, 25000)
          add('十二弦的泪歌 · ' + song, swirl ? { specialFlat: excess * 0.26 } : { flat: excess * 0.14 }, leadFinal)
        }
      }
      if (c >= 1 && opt('healed', '遥久之歌已治疗', true))
        add('聚光灯下的水华', { atk: p.hp * 0.008 }, { ...all, ...convert })
      if ((field || c >= 6) && c >= 2 && opt('horn', '唤春角笛已攻击', true)) {
        if (vortex && swirl) add('黑与白的双音 · 星扩散', { cd: 60 }, leadBase)
        if (!vortex && ['Hydro', 'Cryo'].includes(element)) add('黑与白的双音', { cd: 50 }, leadBase)
      }
      if (c >= 4) add('柔波摇漾的低诉', { hpPct: opt('stacks', '柔波摇漾的低诉层数', 3, 3) * 20 })
      if (c >= 6) add('永不落幕的盛歌', { elevation: swirl ? 25 : 0, Hydro: 60, Cryo: 60 }, all)
    },

    萍末({ add, opt, c, a4, self, team, p, E, basic, field, kind, note, liyue, minor, major, adepts, lead }) {
      const scenes = c >= 1 ? opt('manifest', '元虚显化的景色数', 3, 3) : 0
      if (scenes) add('浪迹浮尘步天歌', { atkPct: 10 * scenes })
      if (a4 && opt('all', '存服真景生效', scenes === 3 || !!liyue)) {
        if (c >= 1) add('存服真景 · 一命', { atkPct: 20 })
        add('御景照九隅', { elemental: cap(p.atk * 0.016, 40) }, { ...all, ...final })
      }
      if (liyue ? major : opt('major', '启玄 · 大合仪', false)) {
        for (const target of liyue ? adepts : team.filter(m => ['萍末', '青枰'].includes(m.name)))
          add('直符避凶', { atkPct: 30 }, { target })
      }
      const eligible = self || (minor && (c >= 2 || lead.qixuan))
      if ((!liyue || eligible) && opt('dust', '主 C 持有涤尘并满足生效条件', !!liyue)) {
        const index = basic && field ? 3 : !field && ['skill', 'burst'].includes(kind) ? 4 : 0
        if (index) {
          const atk = Math.min(c >= 1 ? 3000 : E(7), p.atk)
          add('涤尘', { flat: atk * E(index) * (c >= 2 ? 1.5 : 1) }, leadFinal)
        }
        if (c >= 6) add('郁仪结璘照古今', { cd: 100 }, leadBase)
        note('涤尘按本次攻击有剩余层数计算，可在独立条件中关闭。')
      }
      if (c >= 4 && opt('shred', '元虚显化后 6 秒内', true)) add('风起青萍水上沤', { defShred: 30 }, leadBase)
      if (c >= 6 && self && basic && opt('burst', '施放琴心三叠后 8 秒内', true) && kind === 'normal')
        add('郁仪结璘照古今 · 普攻', { atkRate: 360 })
    },

    薇斯纳({ add, opt, a1, a4, c, count, team, self, p, label, reaction, basic }) {
      if (self && basic) opt('mode', '巡风列装模式', true)
      if (a4) {
        const n = count('Cryo', 'Anemo')
        add('理典·冬之凯风', { atkPct: 6 * n, em: 25 * (team.length - n) })
      }
      if (a1 && self) {
        const n = opt('stacks', '整肃层数', 6, 6)
        if (/灵剑/.test(label)) add('仪典·春之行列', { power: n * 10 })
        if (c >= 2 && n === 6) add('迎春的轮舞', { atkPct: 40 })
      }
      if (reaction !== 'stellarSwirl') return
      add('星耀祝礼 · 散华序饰', { specialBase: cap(p.atk * 0.007, 14) }, leadFinal)
      if (c >= 1 && opt('mode', '巡风列装模式', true)) add('送冬的华宴', { reaction: 20 })
      if (c >= 6) add('不移的赤忱', { elevation: 20 })
    },

    青枰({ add, opt, pick, c, a1, a4, team, self, label, note, liyue, minor, major, adepts, owner }) {
      if (a1) {
        const mode = liyue ? (major ? 'major' : minor ? 'minor' : 'off')
          : pick('mode', '启玄', 'off', { off: '未触发', minor: '小合仪', major: '大合仪' })
        const max = mode === 'off' ? 4 : 6
        const dmg = opt('dmg', '知几 · 增伤层数', max, max)
        const cr = opt('crit', '知几 · 暴击层数', max, max)
        const er = opt('energy', '知几 · 充能层数', max, max)
        const unit = liyue && c >= 6 ? 6 : 4
        add('知几', { dmg: dmg * unit, cr: cr * unit, er: er * unit })
        if (mode === 'major') {
          const shared = unit * 0.75
          for (const target of liyue ? adepts.filter(m => m !== owner) : team.filter(m => m.name === '萍末'))
            add('咸临', { dmg: dmg * shared, cr: cr * shared, er: er * shared }, { target })
        }
      }
      if (a4 && self && /提子/.test(label) && opt('next', '凤翼势后的首次白子提子', false))
        add('击蒙', { atkRate: 444 })
      if (c >= 2) add('得算', { dmg: 25 * opt('stacks', '得算层数', 3, 3) })
      if (self && /提子/.test(label)) note('未自动追加黑子，需按招式单独设置。')
    },

    达妮卡({ add, opt, pick, c, a1, a4, self, field, label, reaction, p, Q, conduct }) {
      const star = reaction === 'stellarConduct'
      if (star) add('星耀祝礼 · 纤毫不遗', { specialBase: cap(p.atk * 0.007, 14) }, leadFinal)
      if (!opt('anchor', '准雷定锚存在', true)) return
      const active = opt('glow', '辉映 · 星超导', conduct)
      const mode = pick('mode', '侍者形态', self && !/护持之志/.test(label) ? 'clean' : 'guard',
        { none: '未进入', guard: '御前护卫', clean: '清扫者' })
      if (a1) add('古海浪的咏歌', { ElectroShred: active ? 30 : 15, CryoShred: active ? 30 : 0 }, leadBase)
      if (a4 && opt('defend', '已施放护持之志', mode === 'guard')) add('应是扫除之日', { atkPct: 20 })
      if (active && mode !== 'none' && opt('burst', '净世卫仪强化', true)) {
        if (mode === 'guard')
          add('净世卫仪 · 御前护卫', { atk: Math.min(Q(6) * p.atk, Q(7)) * (c >= 1 ? 2 : 1) }, { ...all, ...convert })
        else if (self && /荡除之志/.test(label))
          add('净世卫仪 · 清扫者', { reaction: Q(8) * 100 * (c >= 1 ? 2.2 : 1) })
      }
      if (!star) return
      if (c >= 2 && opt('song', '可消耗祝歌', true))
        add('祝歌', { specialFlat: p.atk * (self && mode === 'clean' ? 5 : 0.8) }, leadFinal)
      if (c >= 6) {
        add('醒于晨前之星', { elevation: 15 }, all)
        if (field && mode === 'guard') add('御前护卫', { reaction: cap(p.atk * 0.01, 40) }, leadFinal)
        if (self && mode === 'clean' && /荡除之志/.test(label))
          add('清扫者', { cr: cap(p.atk * 0.005, 10), cd: cap(p.atk * 0.05, 100) }, final)
      }
    },

    阿罗夏({ add, opt, c, a4, field, self, group, p, E, reaction }) {
      if (a4) {
        const dmg = cap(p.er * 0.35, 70)
        add('告别冬麦与残叶', { skill: dmg, burst: dmg }, final)
      }
      if (!field && !(self && group === 'Q' && opt('snapshot', '施放爆发时已持有猎者之准', false))) return
      const n = opt('stacks', '猎者之准层数', c >= 6 ? 2 : 1, c >= 6 ? 2 : 1)
      if (!n) return
      add('猎者之准', { atkPct: E(5) * n * 100, em: n === 2 ? 100 : 0 }, leadBase)
      if (reaction === 'stellarConduct') add('星赴险域', { reaction: 20 * n }, leadBase)
    },

    安娜丝塔夏({ add, opt, pick, a1, a4, c, self, team, lead, owner, p, label, kind, stellar, Q, note, queenSix }) {
      const special = self && queenSix && c >= 6
      const glory = self && (special || kind === 'normal' || /永夜将明|裁灭/.test(label))
      const mode = pick('mode', '极星圣裁持有的加护', glory || (!self && !owner.slot) ? 'glory' : 'love',
        { none: '未施放', love: '慈爱', glory: '荣耀' })
      const loveBurst = mode === 'love' && opt('burst', '致新世界持续中', true)
      if (a1 && mode !== 'none') {
        // Keep each donor's element. Only distributed shares are split.
        const n = team.length - 1
        const queenShares = n && loveBurst && opt('selfSealed', '女皇封存自身或解封后 8 秒内', !self || !lead.onField)
        const allyShares = n && !self && mode === 'glory' && opt('shared', '本角色被封存或解封后 8 秒内', !owner.slot)
        const donor = self ? queenShares : allyShares
        let ice = +(lead.element === 'Cryo'), other = 1 - ice
        if (donor && !c) ice = other = 0
        if (queenShares && !self) ice += (c ? 3 : 1) / n
        if (self && mode === 'glory' && n) {
          const afterBurst = kind === 'normal' && owner.config.mode === 'axis'
            ? owner.conditions.burst : glory
          const sealed = special ? n : opt('sealed', '分出荣勋的队友数（含解封后 8 秒）', afterBurst ? n : 0, n)
          const cryo = team.filter(m => m !== owner && m.element === 'Cryo').length
          const lo = Math.max(0, sealed - n + cryo), hi = Math.min(sealed, cryo)
          const cold = c && lo < hi ? opt('sealedCryo', '其中冰元素队友数', hi, hi, lo) : hi
          ice += cold / (team.length - sealed)
          other += (sealed - cold) / (team.length - sealed)
        }
        if (ice + other) {
          const scale = c >= 4 ? 1.3 : 1
          const stats = { cd: 12 * (ice + other) * scale }
          if (c && ice) stats.atkPct = 15 * ice * scale
          if (c && other) stats.em = 60 * other * scale
          add('荣勋 · 含封存分配', stats, leadBase)
        }
      }
      if (special) add('无垢的黎明 · 强化裁三', { power: 150 })
      else if (c >= 2 && glory && mode === 'glory') add('致严冬 · 荣耀', { power: 30 })
      if (!stellar) return
      add('星耀祝礼 · 无染复临', { specialBase: cap(p.atk * 0.007, 14) }, leadFinal)
      if (a4) note('未挽的悼亡在女皇主动轴中自动计入极星辉域层数。手录轴请填写含天赋的总层数，星扩散系数需手动调整。')
      if (mode === 'love') {
        if (loveBurst) add('致新世界', { reaction: Q(2) * 100 }, all)
        if (c >= 2) add('致严冬 · 慈爱', { cd: 50 }, all)
      }
      if (c >= 2) add('致严冬 · 擢升', { elevation: 5 }, all)
      if (c >= 6 && mode === 'love') add('无垢的黎明 · 慈爱', { elevation: 10 }, all)
      if (c >= 6 && mode === 'glory') add('无垢的黎明 · 荣耀', { elevation: 20 })
    },

    奥黛塔({ add, opt, pick, a1, a4, c, p, Q, reaction, stellar, conduct, self, odetteTransfers }) {
      const active = odetteTransfers !== -1
      const mode = pick('mode', '独舞倒影辉映', !active ? 'none' : stellar ? reaction : conduct ? 'stellarConduct' : 'none',
        { none: '未辉映', stellarConduct: '星超导', stellarSwirl: '星扩散' })
      if (c >= 2 && mode !== 'none') add('独舞倒影', {
        CryoShred: 20, [mode === 'stellarConduct' ? 'ElectroShred' : 'AnemoShred']: 20
      }, leadBase)
      const max = c >= 1 ? 6 : 4
      // Timed axes store completed transfers, so switching constellations
      // changes both the initial pool and the number granted per second.
      const given = active ? Math.min(max, (odetteTransfers ?? 0) * (c >= 1 ? 2 : 1)) : 0
      const own = active ? max - (c >= 6 ? 0 : given) : 0
      const initial = odetteTransfers == null ? max : self ? own : given
      const n = a1 ? opt('stacks', '主 C 拥有的华彩层数', initial, max) : 0
      if (a1 && c >= 2 && odetteTransfers != null) {
        // Timed transfers also feed Danica's Q. An untimed row only specifies
        // the attacker's stacks, not a support's stats at an earlier cast.
        const allies = self ? given : n
        if (allies) add('华彩 · 二命', { atkPct: allies * 7 }, others)
        const retained = self ? n : own
        if (retained) add('华彩 · 二命', { atkPct: retained * 7 })
      } else if (n && c >= 2) add('华彩 · 二命', { atkPct: n * 7 }, leadBase)
      if (!stellar) return
      if (n) add('获选者的春祭 · 华彩', { reaction: n * 15 }, leadBase)
      add('星耀祝礼 · 银晓之舞', { specialBase: cap(p.atk * 0.007, 14) }, leadFinal)
      if (a4) add('赤忱者的悲歌', { power: cap((p.atk - 1000) * 0.015, 30) }, final)
      if (opt('burst', '雪鹄之梦', true)) {
        add('雪鹄之梦', { reaction: Q(3) * 100 })
        if (c >= 4) add('雪鹄之梦 · 队友', { reaction: Q(3) * 50 }, others)
      }
      if (c >= 6) {
        if (n) add('华彩 · 六命', { elevation: 25 }, leadBase)
        add('触及苍穹永恒的面容', { elevation: 20 })
      }
    },

    旅行者({ add, opt, pick, a1, a4, c, p, owner, self, field, group, kind, element, label, reaction, basic, stellar, E, Q, note, unlocked, lead, conduct, conditions, absorbedElement, ramp }) {
      if (self && unlocked) note('历次元素共鸣的额外强化请在面板修正中填写。')
      const special = self && field && unlocked && group === 'A' && kind === 'charged' && opt('blade', '满足对应元素的特殊重击条件', false)
      if (special) {
        const rates = { Pyro: 200, Hydro: 150, Anemo: 60, Cryo: 140, Geo: 120, Electro: 100, Dendro: 80 }
        const extra = owner.element === 'Hydro' && opt('healthy', '水狱消耗生命值', true) ? 100 : 0
        add('异邦天赋 · 特殊重击', { atkRate: rates[owner.element] + extra })
        if (element !== owner.element) note('特殊重击需选择旅行者自身元素。')
      }
      switch (owner.element) {
        case 'Pyro': {
          if (c >= 1 && field) {
            const night = opt('night', '主 C 处于夜魂加持', self || !!lead.conditions?.nightsoul)
            if (opt('skill', '焰烈之槛或灼火之槛存在', true))
              add('流光的星火', { dmg: night ? 15 : 6 }, leadBase)
            if (c >= 6 && self && basic && night) add('永燃的圣火', { cd: 40 })
          }
          if (c >= 4 && opt('burst', '施放灼火燎原后 9 秒内', true)) add('燎灼的烈火', { Pyro: 20 })
          break
        }
        case 'Hydro':
          if (a4 && self && /喷发激流/.test(label)) {
            const cost = opt('cost', '充盈累计消耗生命值', 12000, 12000)
            add('澄明的净水', { flat: Math.min(5000, cost * 0.45) }, final)
          }
          break
        case 'Anemo':
          if (c >= 2) add('革新的旋风', { er: 16 })
          if (c >= 6 && opt('hit', '风息激荡命中', true)) {
            add('纠缠的信风', { AnemoShred: 20 }, leadBase)
            const element = pick('element', '风息激荡元素转化', absorbedElement, { none: '未转化', ...swirlable })
            if (swirlable[element]) add('纠缠的信风 · 元素转化', { [element + 'Shred']: 20 }, leadBase)
          }
          break
        case 'Cryo': {
          if (stellar) add('星耀祝礼 · 幻变冰镜', { specialBase: cap(p.atk * 0.0035, 7) }, leadFinal)
          if (a1 && self && basic && !special && opt('cold', '辉映星超导且栗烈寒星存在', conduct && !!conditions.skill))
            add('自锐的凛冰', { atkRate: 80 })
          if (a4) add('通明的冽冰', { em: cap(p.atk * 0.08, 160) }, convert)
          if (c >= 2 && field && opt('hit', '冰雾剑冰晶已命中', true))
            add('嗡鸣的陨冰', { em: opt('trigger', '主 C 已触发星烁反应或造成其伤害', stellar) ? 120 : 60 }, leadBase)
          if ((self && group === 'Q') || (stellar && c >= 6 && !self)) {
            const n = opt('stacks', '聚冰成锋消耗寒辉层数', 8, 8)
            if (self) {
              const index = reaction === 'stellarConduct' ? 9 : reaction === 'stellarSwirl' ? 11 : 2
              add('聚冰成锋 · 寒辉', { atkRate: n * Q(index) * 100 })
            } else add('肃杀的熙冰', { reaction: 5 * n }, others)
          }
          break
        }
        case 'Geo':
          if (c >= 1 && field && opt('wall', '主 C 在岩潮叠嶂内', true)) add('巍然的青岩', { cr: 10 }, leadBase)
          break
        case 'Electro':
          if (opt('amulet', '主 C 拾取丰穰勾玉', true)) {
            add('丰穰勾玉', { er: E(4) * 100 }, leadBase)
            if (a4) add('回响的轰雷', { er: p.er * 0.1 }, leadConvert)
          }
          if (c >= 2 && opt('hit', '威光落雷命中', true)) add('震怒的苍雷', { ElectroShred: 15 }, leadBase)
          if (self && c >= 6 && /威光落雷/.test(label) && opt('third', '第三次威光落雷', false))
            add('撼世的神雷', { power: 100 })
          break
        case 'Dendro':
          if (a1 && field) {
            const lamp = ['Hydro', 'Pyro', 'Electro'].includes(absorbedElement) ? absorbedElement : 'none'
            const converted = c >= 4 ? pick('lamp', '莲光幻变', lamp, { none: '未转化', Hydro: '水', Electro: '雷', Pyro: '火' }) : 'none'
            const start = converted === 'none' ? 0 : 5
            const n = ramp('stacks', '莲光遍照层数', 10, 10 - start, start)
            add('蔓生的埜草', { em: 6 * n }, leadBase)
            if (n && c >= 6) {
              add('蕴思的霜草', { Dendro: 12 }, leadBase)
              if (swirlable[converted]) add('莲光幻变', { [converted]: 12 }, leadBase)
            }
          }
          if (a4) add('繁庑的丛草', { skill: p.em * 0.15, burst: p.em * 0.1 }, final)
          break
      }
    }
  }

  ;(globalThis.Nahida ||= {}).characterEffects = characterEffects
})()
