const { test } = require('node:test')
const assert = require('node:assert/strict')
const { N, D } = require('./load.cjs')

// Use real catalog levels, options and damage paths. Isolate one provider's
// modifiers from base attributes, equipment, and other party members.
function scenario(roster, label, overrides = {}) {
  const state = N.defaultState()
  for (let slot = 3; slot > 0; slot--) N.setMember(state, slot, '')
  for (const [slot, [number, settings = {}, cons = 6]] of roster.entries()) {
    const id = String(10000000 + number)
    N.setMember(state, slot, id)
    const build = state.builds[id]
    build.cons = cons
    for (const [key, value] of Object.entries({ unlocked: true, ...settings }))
      build.options['char.' + key] = value
  }
  const character = D.characters[state.party[0]]
  const hit = character.hits.find(h => label.test(h.label))
  assert.ok(hit, character.name + ' ' + label)
  const result = N.evaluate(state, { ...N.newRow(character, hit.id), ...overrides }, 1)
  assert.ok(Number.isFinite(result.expected))
  return {
    ...result,
    stat(name, key, slot = 0) {
      return result.team[slot].applied
        .filter(row => row.source === name && !['角色基础', '角色突破'].includes(row.label))
        .reduce((n, row) => n + (row.stats[key] || 0), 0)
    }
  }
}

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, actual + ' ≠ ' + expected)

test('独立追击使用各自的增伤类型和属性，只有本体继承浪闪', () => {
  for (const [id, label, kind, element, hits] of [
    [31, /幽邃鸦眼/, 'normal', 'Physical', 1], [36, /冰之刃/, 'other', 'Cryo', 3],
    [47, /乱岚拨止/, 'plunge', 'Pyro', 1], [65, /雷草标/, 'skill', 'Electro', 1],
    [54, /决水于溪/, 'other', 'Hydro', 1], [98, /夜巡之影/, 'normal', 'Electro', 2],
    [114, /晶刃/, 'charged', 'Cryo', 1], [114, /爆发协同/, 'burst', 'Cryo', 1],
    [114, /普攻协同/, 'normal', 'Cryo', 3], [114, /受击反击/, 'charged', 'Cryo', 3]
  ]) {
    const r = scenario([[id]], label)
    assert.equal(r.hit.kind, kind)
    assert.equal(r.hit.element, element)
    assert.equal(r.hit.hits, hits)
    assert.ok(r.expected > 0)
  }
  const ordinary = scenario([[66, { waves: 5 }]], /一段瞬水剑/)
  assert.ok(ordinary.stat('神里绫人', 'hpRate') > 0)
  const extra = scenario([[66, { waves: 5 }]], /额外瞬水剑/)
  assert.equal(extra.stat('神里绫人', 'hpRate'), 0)
  close(extra.factors.talent, extra.lead.panel.atk * 4.5)
  assert.equal(extra.hit.hits, 2)
  close(scenario([[75]], /倾落·风矢/).stat('流浪者', 'atkRate'), 25)
  close(scenario([[75, {}, 0]], /倾落·风矢/).stat('流浪者', 'atkRate'), 0)
})

test('追击按原天赋逐级换算，优菈残剑不使用积蓄层数，绫华小冰风暴各自计段', () => {
  const shards = scenario([[51, { stacks: 30 }]], /残缺光降之剑/)
  const full = scenario([[51, { stacks: 30 }]], /光降之剑基础/)
  close(shards.hit.rates.atk, full.hit.rates.atk * 0.5)
  assert.equal(shards.stat('优菈', 'atkRate'), 0)
  assert.ok(full.stat('优菈', 'atkRate') > 0)
  assert.equal(shards.hit.element, 'Physical')
  for (const cons of [2, 6]) {
    const main = scenario([[2, {}, cons]], /^切割/)
    const side = scenario([[2, {}, cons]], /小型霜见雪关扉·切割/)
    assert.equal(side.hit.level, cons === 2 ? 10 : 13)
    assert.equal(side.hit.hits, 2)
    close(side.expected, main.expected * 0.4)
  }
  const puppet = scenario([[94]], /绢·单次/)
  const base = scenario([[94]], /^袖伤害/)
  for (const key of ['atk', 'def']) close(puppet.hit.rates[key], base.hit.rates[key] * 1.7)
})

test('状态可改变伤害种类，赛索斯瞑弦矢按雷重击，万叶乱岚拨止与转化伤害分开', () => {
  const shot = scenario([[97, { burst: true }]], /^一段伤害/)
  assert.equal(shot.hit.kind, 'charged')
  assert.equal(shot.hit.element, 'Electro')
  close(shot.stat('赛索斯', 'emRate'), N.parameters(shot.lead, 'Q', 1) * 100)
  const back = scenario([[97, { burst: true }]], /^一段伤害/, { offField: true })
  assert.equal(back.hit.kind, 'normal')
  assert.equal(back.hit.element, 'Physical')
  assert.equal(back.stat('赛索斯', 'emRate'), 0)
  const kazuha = [[47, { midare: true }, 0]]
  assert.equal(scenario(kazuha, /高空坠地/).hit.element, 'Anemo')
  assert.equal(scenario(kazuha, /乱岚拨止/, { element: 'Cryo' }).hit.element, 'Cryo')
  assert.equal(scenario(kazuha, /^一段伤害/).hit.element, 'Physical')
  assert.equal(scenario([[94]], /^一段伤害/).hit.element, 'Geo')
  assert.equal(scenario([[94, { infusion: false }]], /^一段伤害/).hit.element, 'Physical')
})

test('两位旅行者的异邦天赋可解锁，特殊重击与其延后追加的伤害分开结算', () => {
  for (const prefix of ['10000005-', '10000007-']) {
    const s = N.defaultState()
    for (const [element, rate] of [['Pyro', 200], ['Hydro', 250], ['Cryo', 140], ['Dendro', 80]]) {
      const c = Object.values(D.characters).find(x => x.id.startsWith(prefix) && x.element === element)
      N.setMember(s, 0, c.id)
      const b = s.builds[c.id]
      b.single = N.newRow(c, c.hits.find(h => h.kind === 'charged').id)
      b.options = { 'char.blade': true, 'char.unlocked': false }
      assert.equal(N.calculate(s).rows[0].hit.element, 'Physical')
      delete b.options['char.unlocked']
      const r = N.calculate(N.restore(N.snapshot(s))).rows[0]
      assert.equal(r.hit.element, element)
      close(r.lead.panel.atkRate, rate)
      if (element === 'Dendro') {
        b.single = N.newRow(c, c.hits.find(h => h.requires === 'U').id)
        const bonus = N.calculate(s).rows[0]
        assert.equal(bonus.hit.hits, 2)
        close(bonus.factors.talent, bonus.lead.panel.atk * 1.2)
      }
    }
  }
})

test('雷泽个人课业与天狼可独立于双魔导，旧开关不绕过任务', () => {
  const locked = scenario([[20, { unlocked: false, witch: true, sigil: true }]], /狼魂/)
  assert.equal(locked.stat('雷泽', 'flat'), 0)
  assert.equal(locked.stat('雷泽', 'cd'), 0)
  const active = scenario([[20, { sigil: true }]], /狼魂/)
  close(active.stat('雷泽', 'flat'), 0.7 * active.lead.panel.atk)
  assert.equal(active.stat('雷泽', 'cr'), 10)
  assert.equal(active.stat('雷泽', 'cd'), 50)
})

test('专属攻击随命座、个人强化与队伍变化解锁，追踪箭和飓风箭的等级一致', () => {
  const venti = [[22, {}, 1]], pair = [...venti, [43]]
  assert.equal(scenario(venti, /飓风箭·一段伤害/).expected, 0)
  assert.equal(scenario([[22, {}, 0], [43]], /飓风箭·一段追踪/).expected, 0)
  assert.equal(scenario([[22], [43, { unlocked: false }]], /飓风箭·一段伤害/).expected, 0)
  const parent = scenario(pair, /飓风箭·一段伤害/)
  const arrows = scenario(pair, /飓风箭·一段追踪/)
  assert.equal(arrows.hit.hits, 2)
  assert.ok(arrows.expected > 0)
  close(arrows.hit.rates.atk, 0.2 * parent.hit.rates.atk)
  assert.equal(scenario([[20]], /雷之印溢出/).expected, 0)
  assert.ok(scenario([[20], [22]], /雷之印溢出/).expected > 0)
  assert.equal(scenario([[35, { unlocked: false }]], /寒病鬼差协同/).expected, 0)
  assert.ok(scenario([[35]], /寒病鬼差协同/).expected > 0)
  assert.equal(scenario([[58, {}, 1]], /肆阶/).expected, 0)
  assert.ok(scenario([[58, {}, 2]], /肆阶/).expected > 0)
  assert.equal(scenario([[48, {}, 5]], /4枚丹火印/).expected, 0)
  assert.equal(scenario([[48]], /4枚丹火印/).stat('烟绯', 'Pyro'), 20)
})

test('额外炽焰箭与额外空居·不生断复用普攻和战技等级，按实际触发次数计', () => {
  for (const [id, source, extra, percent] of [
    [49, /^炽焰箭·一段/, /额外炽焰箭·一段/, 0.6],
    [75, /^空居·不生断·三段/, /额外空居·不生断·三段/, 0.4]
  ]) {
    const h = scenario([[id]], source)
    const additional = scenario([[id]], extra)
    assert.equal(h.hit.hits, 2)
    assert.equal(additional.hit.hits, 1)
    assert.equal(additional.hit.kind, 'normal')
    close(additional.hit.rates.atk, h.hit.rates.atk * percent)
    assert.equal(scenario([[id, {}, 5]], extra).expected, 0)
  }
})

test('温迪强化二命减抗取代击飞条件，点按、风伤共享与六命暴伤各自生效', () => {
  const regular = scenario([[22, { unlocked: false, wind: true }]], /点按/)
  assert.equal(regular.stat('温迪', 'AnemoShred'), 32)
  assert.equal(regular.stat('温迪', 'power'), 0)
  const enhanced = scenario([[22, { wind: true }]], /点按/)
  assert.equal(enhanced.stat('温迪', 'AnemoShred'), 44)
  assert.equal(enhanced.stat('温迪', 'power'), 200)
  assert.equal(enhanced.stat('温迪', 'cd'), 100)
  assert.equal(scenario([[22, { wind: true }]], /长按/).stat('温迪', 'power'), 0)
  const support = scenario([[43], [22]], /技能伤害/)
  assert.equal(support.stat('温迪', 'Anemo'), 25)
  assert.equal(support.stat('温迪', 'cd'), 0)
})

test('可莉区分火花、勋章、退场爆炸和个人加成，砂糖六命只给魔导角色额外增伤', () => {
  const party = [[29, { medals: 3, chain: true }], [43, { absorb: 'Pyro' }]]
  const charged = scenario(party, /重击伤害/)
  assert.equal(charged.stat('可莉', 'atkPct'), 60)
  assert.equal(charged.stat('可莉', 'charged'), 50)
  assert.equal(charged.stat('可莉', 'power'), 50)
  assert.equal(charged.stat('可莉', 'Pyro'), 50)
  assert.equal(charged.stat('可莉', 'Pyro', 1), 10)
  close(charged.stat('砂糖', 'Pyro'), 28.57142)
  assert.equal(scenario(party, /一触即发/).stat('可莉', 'dmg'), 100)
  assert.equal(scenario(party, /一触即发/, { offField: true }).stat('可莉', 'dmg'), 0)
  party[0][1].unlocked = false
  const locked = scenario(party, /重击伤害/)
  assert.equal(locked.stat('可莉', 'Pyro'), 10)
  assert.equal(locked.stat('可莉', 'power'), 0)
  assert.equal(locked.stat('砂糖', 'Pyro'), 20)
})

test('菲谢尔六命协同攻击使双魔导共享翻倍，后台主 C 不额外获得加成', () => {
  const party = [[22], [31, { overload: true, charged: true, joint: true }]]
  const active = scenario(party, /点按/)
  assert.equal(active.stat('菲谢尔', 'atkPct'), 45)
  assert.equal(active.stat('菲谢尔', 'em'), 180)
  assert.equal(scenario(party, /点按/, { offField: true }).stat('菲谢尔', 'em'), 0)
  party[1][1].joint = false
  assert.equal(scenario(party, /点按/).stat('菲谢尔', 'em'), 90)
  party[1][1].unlocked = false
  assert.equal(scenario(party, /点按/).stat('菲谢尔', 'em'), 0)
})

test('阿贝多瑰银区分刹那之花、生灭之花与坠地冲击', () => {
  const party = [[38, { present: true, shatter: true, jump: true }], [43]]
  const flower = scenario(party, /刹那之花/)
  assert.equal(flower.stat('阿贝多', 'defRate'), 240)
  assert.equal(flower.stat('阿贝多', 'defPct'), 50)
  assert.equal(scenario(party, /生灭之花/).stat('阿贝多', 'defRate'), 370)
  assert.equal(scenario(party, /爆发伤害/).stat('阿贝多', 'defRate'), 120)
  assert.equal(scenario(party, /高空坠地/).stat('阿贝多', 'plunge'), 60)
  assert.equal(scenario(party, /下坠期间/).stat('阿贝多', 'plunge'), 30)
  party[1][1] = { unlocked: false }
  assert.equal(scenario(party, /刹那之花/).stat('阿贝多', 'defRate'), 0)
})

test('莫娜强化星异区分后台触发、魔导暴伤和自身重击', () => {
  const party = [[29], [41, { hit: true, glow: 2 }]]
  const back = scenario(party, /重击伤害/, { offField: true, reaction: 'vaporize' })
  assert.equal(back.stat('莫娜', 'reaction'), 34)
  assert.equal(back.stat('莫娜', 'em'), 80)
  assert.equal(back.stat('莫娜', 'cd'), 15)
  party[1][1].unlocked = false
  const locked = scenario(party, /重击伤害/, { offField: true, reaction: 'vaporize' })
  assert.equal(locked.stat('莫娜', 'reaction'), 15)
  assert.equal(locked.stat('莫娜', 'cd'), 0)
  const mona = scenario([[41, { dash: 3 }]], /重击伤害/)
  assert.equal(mona.stat('莫娜', 'charged'), 180)
  assert.equal(mona.stat('莫娜', 'power'), 100)
})

test('北斗、迪奥娜及七七的辉映加成按领域、前后台和元素区分', () => {
  const party = [[86], [24], [39, { healthy: false }], [35]]
  const active = scenario(party, /天辉/)
  assert.equal(active.stat('北斗', 'CryoShred'), 15)
  assert.equal(active.stat('北斗', 'em'), 200)
  assert.equal(active.stat('迪奥娜', 'em'), 0)
  assert.equal(active.stat('迪奥娜', 'hpPct', 2), 25)
  assert.equal(active.stat('迪奥娜', 'reaction'), 40)
  assert.equal(active.stat('七七', 'reaction'), 50)
  assert.equal(active.stat('七七', 'atkPct', 3), 50)
  close(active.stat('七七', 'specialFlat'), active.team[3].panel.atk * 6)
  const back = scenario(party, /天辉/, { offField: true })
  assert.equal(back.stat('北斗', 'em'), 0)
  assert.equal(back.stat('北斗', 'CryoShred'), 15)
  assert.equal(back.stat('迪奥娜', 'reaction'), 0)
  assert.equal(back.stat('七七', 'specialFlat'), 0)
  for (const member of party.slice(1)) member[1] = { unlocked: false }
  const locked = scenario(party, /天辉/)
  assert.equal(locked.stat('北斗', 'ElectroShred'), 15)
  assert.equal(locked.stat('北斗', 'CryoShred'), 0)
  assert.equal(locked.stat('七七', 'reaction'), 0)
  assert.equal(locked.stat('迪奥娜', 'reaction'), 0)
})

test('八重神子分开处理杀生樱与额外落雷，赛诺的继承效果仅给下一位场上角色', () => {
  const party = [[58, { trigger: true, superconduct: true }], [71, { sun: true, sunHits: 5 }]]
  const sakura = scenario(party, /杀生樱伤害·肆阶/)
  assert.equal(sakura.stat('八重神子', 'em'), 200)
  assert.equal(sakura.stat('八重神子', 'atkRate'), 80)
  assert.equal(sakura.stat('八重神子', 'burst'), 100)
  const extra = scenario(party, /额外落雷/)
  assert.equal(extra.stat('八重神子', 'atkRate'), 0)
  assert.equal(extra.stat('八重神子', 'cd'), 200)
  assert.equal(extra.stat('八重神子', 'reaction'), 50)
  assert.equal(extra.stat('赛诺', 'em'), 200)
  assert.equal(extra.stat('赛诺', 'reaction'), 80)
  assert.equal(scenario(party, /额外落雷/, { offField: true }).stat('赛诺', 'reaction'), 0)
  const cyno = [[71, { sun: true }], [58, { tier: 3 }]]
  const normal = scenario(cyno, /渡荒之雷$/)
  close(normal.stat('赛诺', 'flat'), normal.lead.panel.em * 2.5)
  const star = scenario(cyno, /渡荒之雷·星偕/)
  assert.equal(star.stat('赛诺', 'emRate'), 0)
  close(star.stat('赛诺', 'specialFlat'), star.lead.panel.em * 6)
  close(star.factors.base, star.lead.panel.atk * 2 * star.factors.specialFactor + star.lead.panel.em * 6)
  assert.equal(star.stat('八重神子', 'em'), 120)
})

test('莱欧斯利星超导变招按原倍率只乘一次，二命满层后区分辉映状态', () => {
  for (const [re, regular, full] of [[/三段伤害·星超导/, -40, -10], [/五段伤害·星超导/, -20, 20], [/天辉/, 0, 50]]) {
    const normal = scenario([[86, { stacks: 4 }]], re)
    assert.equal(normal.stat('莱欧斯利', 'power'), regular)
    const boosted = scenario([[86, { stacks: 5, follow: true }]], re)
    assert.equal(boosted.stat('莱欧斯利', 'power'), full)
    assert.equal(boosted.stat('莱欧斯利', 'reaction'), regular === -40 ? 30 : 80)
    assert.equal(boosted.stat('莱欧斯利', 'cr'), 10)
    assert.equal(boosted.stat('莱欧斯利', 'cd'), 80)
    assert.equal(boosted.stat('莱欧斯利', 'charged'), 0)
  }
  const regular = scenario([[86, { stacks: 5, grace: true }]], /重击伤害/)
  assert.equal(regular.stat('莱欧斯利', 'power'), 30)
  assert.equal(regular.stat('莱欧斯利', 'charged'), 200)
  assert.equal(scenario([[86, { unlocked: false, stacks: 5 }]], /重击伤害/).stat('莱欧斯利', 'power'), 0)
  const boosted = [[86, { stacks: 5, follow: true }]]
  for (const [main, ice] of [[/五段伤害·星超导$/, /五段伤害·星超导·额外冰锥/], [/天辉·凌跃拳$/, /天辉·凌跃拳·额外冰锥/]]) {
    close(scenario(boosted, ice).expected, scenario(boosted, main).expected * 0.2)
  }
  close(scenario([[86, { unlocked: false }]], /惩戒·凌跃拳·额外冰锥/).expected,
    scenario([[86, { unlocked: false, grace: true }]], /重击伤害/).expected)
})

test('瑞希的追加攻击不重复计入二十三夜待，精通转暴击按上限换算', () => {
  const party = [[109, { dream: true, night: true }]]
  for (const label of [/二十三夜待·星扩散/, /梦浮·星扩散/, /二十三夜待·追加风伤/]) {
    const hit = scenario(party, label)
    assert.equal(hit.stat('梦见月瑞希', 'specialFlat'), 0)
    assert.equal(hit.stat('梦见月瑞希', 'transformFlat'), 0)
    assert.equal(hit.stat('梦见月瑞希', 'AnemoShred'), 20)
    const excess = Math.min(500, Math.max(hit.lead.panel.em - 500, 0))
    close(hit.stat('梦见月瑞希', 'cd'), excess * 0.16 + (hit.hit.reaction === 'stellarSwirl' ? 20 : 0))
  }
  const trigger = scenario(party, /持续攻击/, { reaction: 'swirl' })
  close(trigger.stat('梦见月瑞希', 'transformFlat'), trigger.lead.panel.em * 11)
  close(trigger.stat('梦见月瑞希', 'flat'), trigger.lead.panel.em * 10)
  party[0][1].unlocked = false
  party[0][1].awaken = true
  const locked = scenario(party, /持续攻击/, { reaction: 'swirl' })
  assert.equal(locked.stat('梦见月瑞希', 'flat'), 0)
  assert.equal(locked.stat('梦见月瑞希', 'AnemoShred'), 0)
})
