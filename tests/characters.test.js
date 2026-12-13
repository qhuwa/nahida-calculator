const { test } = require('node:test')
const assert = require('node:assert/strict')
require('../engine/characters.js')
require('../engine/conditions.js')

const { characterEffects } = globalThis.Nahida
const panel = { baseAtk: 800, atk: 2200, def: 2000, em: 800, hp: 30000, er: 250, cr: 65, cd: 140, heal: 0 }
const member = (element, args = {}) => ({
  element, name: element, type: 'Sword', asc: 6, cons: 0, energy: 80, onField: true, panel, ...args
})

// Capture what a single provider contributes to the selected hit. Panels here are
// explicitly supplied snapshots, allowing each stage to be checked in isolation.
function run(name, cfg = {}) {
  const owner = member(cfg.element || 'Dendro', { name, ...cfg.owner, panel: { ...panel, ...cfg.panel } })
  const lead = cfg.lead || owner
  const team = [lead, ...(lead === owner ? [] : [owner]), ...(cfg.extra || [])]
  const hit = { group: 'E', label: '技能伤害', element: lead.element, kind: 'skill', reaction: 'none', ...cfg.hit }
  const records = []
  function get(key, label, initial) { return cfg.options?.[key] ?? initial }
  function param(group, n) {
    const key = group + n
    assert.ok(key in cfg.params, 'missing parameter ' + key)
    return cfg.params[key]
  }
  function add(label, stats, { target = 'self', phase = 'base' } = {}) {
    assert.ok(label.length)
    for (const value of Object.values(stats)) assert.ok(Number.isFinite(value), label)
    const targets = { self: [owner], lead: [lead], team, others: team.filter(m => m !== owner) }
    for (const m of targets[target] || [target]) records.push({ member: m, label, stats, phase })
  }
  assert.equal(characterEffects({
    owner, lead, team, hit, isLead: owner === lead, param, add,
    opt: get, pick: get, note() {}, hexerei: false, moonsign: 0, ...cfg.ctx
  }), true)
  return (stat, phase, target = lead) => records
    .filter(r => r.member === target && (!phase || r.phase === phase))
    .reduce((sum, r) => sum + (r.stats[stat] || 0), 0)
}

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' ≠ ' + expected)

test('班尼特以基础攻击力为准，一命移除血量限制，六命火伤也覆盖前台弓手', () => {
  const cfg = { element: 'Pyro', lead: member('Pyro'), params: { Q4: 1.008 }, options: { healthy: false } }
  assert.equal(run('班尼特', cfg)('atk'), 0)
  cfg.owner = { cons: 6 }
  const bonus = run('班尼特', cfg)
  close(bonus('atk', 'convert'), 966.4)
  assert.equal(bonus('Pyro'), 15)
  cfg.lead.type = 'Bow'
  assert.equal(run('班尼特', cfg)('Pyro'), 15)
  cfg.lead.onField = false
  assert.equal(run('班尼特', cfg)('atk'), 0)
  assert.equal(run('班尼特', cfg)('Pyro'), 0)
})

test('瑞希梦浮增益要求瑞希本人在前台，二命和六命可作用于后台队友', () => {
  const cfg = {
    element: 'Anemo', owner: { cons: 6 }, lead: member('Hydro'), options: { dream: true }, ctx: { unlocked: true },
    params: { E2: 0.45, E6: 0.045 }
  }
  assert.equal(run('梦见月瑞希', cfg)('Hydro'), 0)
  cfg.lead.onField = false
  const bonus = run('梦见月瑞希', cfg)
  close(bonus('Hydro'), 32)
  close(bonus('em'), 80)
  cfg.hit = { element: 'Anemo', reaction: 'swirl' }
  const swirl = run('梦见月瑞希', cfg)
  close(swirl('reaction'), 360)
  close(swirl('transformFlat'), 8800)
  close(swirl('transformCr'), 30)
  cfg.options.dream = false
  close(run('梦见月瑞希', cfg)('Hydro'), 0)
})

test('沃雅妮莎六命解除前台限制，预览命座区分景色数与加护', () => {
  const cfg = { lead: member('Hydro', { onField: false }), owner: { cons: 2 }, params: { Q2: 0.3, E8: 0.15 } }
  close(run('沃雅妮莎', cfg)('cd'), 0)
  cfg.owner.cons = 6
  close(run('沃雅妮莎', cfg)('cd'), 50)
  close(run('萍末', { owner: { cons: 1 }, options: { manifest: 2 } })('atkPct'), 20)
  close(run('萍末', { owner: { cons: 1 }, options: { manifest: 3 } })('atkPct'), 50)
  for (const [mode, value] of [['none', 5], ['love', 15], ['glory', 25]]) {
    close(run('安娜丝塔夏', {
      owner: { cons: 6 }, options: { mode }, hit: { reaction: 'stellarConduct' }, params: cfg.params
    })('elevation'), value)
  }
})

test('沃雅妮莎按前后台分别检查剩余层，奥黛塔每层华彩增加 15% 星烁伤害', () => {
  const cfg = { lead: member('Hydro'), panel: { hp: 50000 }, params: { Q2: 0.3, E8: 0.15 } }
  close(run('沃雅妮莎', cfg)('flat'), 1400)
  cfg.options = { solo: false }
  close(run('沃雅妮莎', cfg)('flat'), 0)
  cfg.lead.onField = false
  cfg.panel.hp = 75000
  close(run('沃雅妮莎', cfg)('flat'), 3500)
  cfg.hit = { reaction: 'stellarSwirl', element: 'Anemo', kind: 'other' }
  close(run('沃雅妮莎', cfg)('specialFlat'), 6500)
  cfg.options.duet = false
  close(run('沃雅妮莎', cfg)('specialFlat'), 0)
  cfg.options = { burst: false, stacks: 3 }
  close(run('奥黛塔', cfg)('reaction'), 45)
  cfg.hit.reaction = 'swirl'
  close(run('奥黛塔', cfg)('reaction'), 0)
})

test('纳西妲精通共享取队内最高值，灭净三业的精通转化单独封顶', () => {
  const cfg = {
    owner: { cons: 1 }, panel: { em: 1060 }, hit: { label: '灭净三业伤害' },
    extra: [member('Pyro', { panel: { em: 1200 } })], params: { Q2: 0.40176 }
  }
  const bonus = run('纳西妲', cfg)
  close(bonus('em', 'convert'), 250)
  close(bonus('dmg', 'base'), 40.176)
  close(bonus('dmg', 'final'), 80)
  close(bonus('cr', 'final'), 24)
  cfg.owner.onField = false
  cfg.panel.em = 500
  const back = run('纳西妲', cfg)
  close(back('em'), 0)
  close(back('dmg'), 70.176)
  cfg.hit.label = '长按伤害'
  close(run('纳西妲', cfg)('dmg'), 0)
})

test('纳西妲二命区分激化减防、剧变暴击和月绽放双暴', () => {
  const cfg = { owner: { cons: 2 }, lead: member('Electro'), hit: { reaction: 'aggravate' } }
  assert.equal(run('纳西妲', cfg)('defShred'), 30)
  cfg.hit.reaction = 'hyperbloom'
  const bloom = run('纳西妲', cfg)
  assert.equal(bloom('defShred'), 0)
  assert.equal(bloom('transformCr'), 20)
  assert.equal(bloom('transformCd'), 100)
  assert.equal(bloom('cr'), 0)
  cfg.hit.reaction = 'lunarBloom'
  assert.equal(run('纳西妲', cfg)('cd'), 20)
})

test('芙宁娜二命溢出气氛值仅转生命，沙龙成员伤害独立计算', () => {
  const cfg = {
    owner: { cons: 2 }, hit: { label: '乌瑟勋爵伤害' }, panel: { hp: 45000 },
    options: { fanfare: 400, overflow: 200 }, params: { Q4: 300, Q5: 0.0025 },
    extra: [member('Anemo'), member('Geo')]
  }
  const b = run('芙宁娜', cfg)
  close(b('dmg', 'base'), 100)
  close(b('dmg', 'final'), 28)
  close(b('hpPct'), 70)
  close(b('power'), 30)
  cfg.hit.label = '荒性泡沫伤害'
  assert.equal(run('芙宁娜', cfg)('power'), 0)
})

test('万叶风物之诗咏限定扩散元素，砂糖固定共享按角色本身的元素分发', () => {
  const cfg = { element: 'Anemo', lead: member('Cryo'), panel: { em: 900 } }
  const kazuha = run('枫原万叶', cfg)
  assert.equal(kazuha('Cryo', 'convert'), 36)
  assert.equal(kazuha('Pyro'), 0)
  cfg.hit = { element: 'Physical' }
  assert.equal(run('枫原万叶', cfg)('Physical'), 0)
  cfg.extra = [member('Geo')]
  const sucrose = run('砂糖', cfg)
  assert.equal(sucrose('em'), 230)
  assert.equal(sucrose('em', null, cfg.extra[0]), 180)
  assert.equal(run('砂糖', { ...cfg, owner: { asc: 1 } })('em'), 50)
})

test('钟离护盾可禁用，夜兰按手动秒数增伤且仅对场上主 C 生效', () => {
  const cfg = { lead: member('Hydro') }
  assert.equal(run('钟离', cfg)('shred'), 20)
  cfg.options = { shield: false, elapsed: 14 }
  assert.equal(run('钟离', cfg)('shred'), 0)
  assert.equal(run('夜兰', cfg)('dmg'), 50)
  cfg.options.elapsed = 0
  assert.equal(run('夜兰', cfg)('dmg'), 1)
  cfg.lead.onField = false
  assert.equal(run('夜兰', cfg)('dmg'), 0)
})

test('18 秒加权平均保留初始值和满层平台，短轴只计算增长段，手填值优先', () => {
  close(run('夜兰')('dmg'), 1 + 3.5 * 14 * 11 / 18)
  close(run('魈', { params: { Q1: 0.9 } })('dmg'), 55 / 3)
  close(run('甘雨', { owner: { cons: 4 } })('dmg'), 55 / 3)
  close(run('林尼', { owner: { cons: 2 }, hit: { group: 'A' } })('cd'), 50)
  close(run('旅行者')('em'), 60 * 13 / 18)
  close(run('旅行者', { owner: { cons: 4 }, ctx: { conditions: { aura: 'Electro' } } })('em'), 60 - 75 / 18)
  const cfg = { ctx: { average: (max, seconds, start) => globalThis.Nahida.averageBuff(max, seconds, start, 6) } }
  close(run('夜兰', cfg)('dmg'), 11.5)
  close(run('甘雨', { ...cfg, owner: { cons: 4 } })('dmg'), 10)
  cfg.options = { elapsed: 0.5 }
  close(run('夜兰', cfg)('dmg'), 2.75)
  cfg.options.burst = false
  close(run('夜兰', cfg)('dmg'), 0)
})

test('气氛、溢出与愿力默认取上限，零层和手动关闭分别生效', () => {
  const cfg = { owner: { cons: 2 }, params: { Q4: 300, Q5: 0.0025 }, hit: { label: '乌瑟勋爵伤害' } }
  close(run('芙宁娜', cfg)('dmg', 'base'), 100)
  close(run('芙宁娜', cfg)('hpPct'), 140)
  cfg.options = { fanfare: 0, consume: false }
  close(run('芙宁娜', cfg)('hpPct'), 0)
  close(run('芙宁娜', cfg)('power'), 0)
  close(run('芙宁娜', cfg)('dmg', 'base'), 0)
  const q = { owner: { cons: 2 }, params: { Q2: 0.05, E4: 0.003 }, hit: { group: 'Q', label: '梦想一刀' } }
  close(run('雷电将军', q)('atkRate'), 300)
  close(run('雷电将军', q)('ignore'), 60)
  q.options = { resolve: 0, ignore: false }
  close(run('雷电将军', q)('atkRate'), 0)
  close(run('雷电将军', q)('ignore'), 0)
  q.options = { resolve: 60, wheel: false }
  close(run('雷电将军', q)('atkRate'), 0)
  q.hit.group = 'E'
  close(run('雷电将军', q)('ignore'), 0)
})

test('真空期与满层条件按招式和队伍区分，北斗受击可手动覆盖长按平均值', () => {
  const beidou = { params: { E4: 1.6 }, ctx: { unlocked: true } }
  close(run('北斗', beidou)('atkRate'), 320 * (18 - 0.8) / 18)
  close(run('北斗', { ...beidou, options: { counter: 2 } })('atkRate'), 320)
  close(run('北斗', { ...beidou, options: { counter: 0 } })('atkRate'), 0)
  const mitia = { element: 'Electro', owner: { cons: 1 } }
  close(run('米提亚', mitia)('em'), 30)
  mitia.extra = [member('Cryo')]
  close(run('米提亚', mitia)('em'), 130)
  close(run('米提亚', mitia)('cr'), 18.125)
  mitia.options = { beacons: 0, created: 0 }
  close(run('米提亚', mitia)('em'), 0)
  close(run('米提亚', mitia)('cr'), 0)
  const sayu = { owner: { cons: 2 }, hit: { label: '风风轮舞踢点按伤害' } }
  close(run('早柚', sayu)('skill'), 3.3)
  sayu.hit.label = '风风轮舞踢长按伤害'
  close(run('早柚', sayu)('skill'), 66 * 13 / 18)
})

test('纳西妲按招式和蔓激化触发，突破、蕴种印与反应开关分别生效', () => {
  const cfg = { owner: { cons: 4 }, hit: { label: '灭净三业伤害', reaction: 'spread' }, params: { Q1: 0.25 } }
  const on = run('纳西妲', cfg)
  close(on('em', 'base'), 160)
  close(on('cr'), 18)
  close(on('defShred'), 30)
  cfg.options = { quicken: false, fire: false }
  cfg.owner.a4 = false
  close(run('纳西妲', cfg)('dmg'), 0)
  close(run('纳西妲', cfg)('cr'), 0)
  close(run('纳西妲', cfg)('defShred'), 0)
  cfg.options = { mark: false, quicken: true }
  close(run('纳西妲', cfg)('defShred'), 0)
  cfg.owner = { asc: 0 }
  close(run('纳西妲', cfg)('em'), 0)
  close(run('纳西妲', cfg)('cr'), 0)
})

test('前台、爆发状态和命座控制行秋、夜兰与班尼特的触发', () => {
  const cfg = { owner: { cons: 6 }, hit: { label: '破局矢伤害', group: 'A' } }
  close(run('夜兰', cfg)('power'), 56)
  cfg.owner.onField = false
  close(run('夜兰', cfg)('power'), 0)
  cfg.owner.onField = true
  cfg.options = { burst: false, mastermind: true }
  close(run('夜兰', cfg)('power'), 0)
  cfg.hit = { group: 'E' }
  close(run('行秋', cfg)('power'), 0)
  delete cfg.options
  close(run('行秋', cfg)('power'), 50)
  close(run('行秋', cfg)('HydroShred'), 15)
  cfg.options = { rain: false }
  close(run('行秋', cfg)('HydroShred'), 0)
  cfg.owner.cons = 1
  close(run('行秋', cfg)('power'), 0)
  const low = { lead: member('Pyro'), ctx: { conditions: { leadLowHp: true } }, params: { Q4: 1 } }
  close(run('班尼特', low)('atk'), 0)
  close(run('班尼特', { ...low, owner: { cons: 1 } })('atk'), 960)
})

test('队伍反应和前序操作只为满足条件的效果提供默认值', () => {
  const cfg = { element: 'Hydro', hit: { label: '衡平推裁持续伤害' }, extra: [member('Hydro'), member('Electro')] }
  close(run('那维莱特', cfg)('power'), 10)
  cfg.extra.push(member('Geo'))
  close(run('那维莱特', cfg)('power'), 25)
  cfg.owner = { cons: 1 }
  close(run('那维莱特', cfg)('power'), 60)
  const venti = { owner: { cons: 2 }, hit: { label: '点按伤害' }, ctx: { unlocked: true, conditions: { burst: false } } }
  close(run('温迪', venti)('power'), 0)
  venti.ctx.conditions.burst = true
  close(run('温迪', venti)('power'), 200)
  venti.options = { wind: false }
  close(run('温迪', venti)('power'), 0)
  const durin = { lead: member('Electro'), hit: { reaction: 'overload' } }
  close(run('杜林', durin)('ElectroShred'), 20)
  close(run('杜林', { ...durin, options: { trigger: 'none' } })('ElectroShred'), 0)
  durin.hit.reaction = 'none'
  close(run('杜林', durin)('ElectroShred'), 0)
})

test('希诺宁需两枚转化采样且同元素不叠加，二命只强化同类队员', () => {
  const cfg = { element: 'Geo', lead: member('Hydro'), params: { E2: 0.36 } }
  assert.equal(run('希诺宁', cfg)('HydroShred'), 0)
  cfg.owner = { cons: 2 }
  assert.equal(run('希诺宁', cfg)('GeoShred'), 36)
  cfg.extra = [member('Hydro'), member('Cryo')]
  const b = run('希诺宁', cfg)
  assert.equal(b('HydroShred'), 36)
  assert.equal(b('GeoShred'), 0)
  assert.equal(b('hpPct'), 45)
  assert.equal(b('cd'), 0)
  assert.equal(b('cd', null, cfg.extra[1]), 60)
})

test('申鹤冰翎和云堇飞云旗阵按命中种类与最终面板附加基础伤害', () => {
  const cfg = {
    element: 'Cryo', lead: member('Cryo'), params: { E3: 0.821808, Q2: 0.15 },
    hit: { kind: 'normal' }, options: { cast: 'hold' }
  }
  const shenhe = run('申鹤', cfg)
  close(shenhe('flat', 'final'), 1807.9776)
  assert.equal(shenhe('CryoShred'), 15)
  assert.equal(shenhe('normal'), 15)
  cfg.hit.element = 'Physical'
  assert.equal(run('申鹤', cfg)('flat'), 0)
  cfg.params.Q2 = 0.57888
  cfg.element = 'Geo'
  cfg.extra = [member('Pyro'), member('Hydro')]
  close(run('云堇', cfg)('flat', 'final'), 1387.76)
  cfg.hit.kind = 'charged'
  assert.equal(run('云堇', cfg)('flat'), 0)
})

test('胡桃转攻击取基础攻击力四倍上限，那维莱特分开计算倍率、暴伤与水伤', () => {
  const hu = run('胡桃', { panel: { hp: 60000 }, params: { E2: 0.06256 } })
  assert.equal(hu('atk', 'convert'), 3200)
  assert.equal(hu('Pyro'), 33)
  const neuv = run('那维莱特', {
    owner: { cons: 2 }, hit: { label: '重击·衡平推裁持续伤害' }, options: { reactions: 2, hp: 50 }
  })
  assert.equal(neuv('power'), 60)
  assert.equal(neuv('cd'), 42)
  assert.equal(neuv('Hydro'), 12)
})

test('雷电将军愿力加算取决于招式，玛薇卡二命加基础攻击力', () => {
  const cfg = {
    owner: { cons: 2 }, hit: { group: 'Q', label: '梦想一刀基础伤害' },
    params: { E4: 0.003, Q2: 0.069984, Q3: 0.013071 }, options: { resolve: 60 }
  }
  const raiden = run('雷电将军', cfg)
  close(raiden('atkRate'), 419.904)
  close(raiden('burst'), 24)
  close(raiden('Electro'), 60)
  close(raiden('ignore'), 60)
  cfg.hit.label = '一段伤害'
  close(run('雷电将军', cfg)('atkRate'), 78.426)
  cfg.hit.label = '坠日斩技能伤害'
  cfg.params = { Q3: 0.0288, Q9: 200 }
  cfg.options = { spirit: 200 }
  const mavuika = run('玛薇卡', cfg)
  close(mavuika('atkRate'), 696)
  close(mavuika('baseAtk'), 200)
  close(mavuika('defShred'), 0)
  close(mavuika('dmg'), 40)
})

test('纯队约束和生命上限换算', () => {
  const cfg = { element: 'Pyro', lead: member('Electro'), panel: { hp: 50000 } }
  assert.equal(run('夏沃蕾', cfg)('ElectroShred'), 40)
  assert.equal(run('夏沃蕾', cfg)('atkPct'), 40)
  cfg.extra = [member('Hydro')]
  assert.equal(run('夏沃蕾', cfg)('ElectroShred'), 0)
  cfg.lead.element = 'Dendro'
  cfg.element = 'Hydro'
  cfg.hit = { reaction: 'bloom' }
  assert.equal(run('妮露', cfg)('reaction'), 180)
  cfg.extra.push(member('Cryo'))
  assert.equal(run('妮露', cfg)('reaction'), 0)
})

test('招式原有提示不覆盖引擎的提示回调，低血量爆发独立决定胡桃火伤', () => {
  const cfg = {
    hit: { group: 'Q', label: '技能伤害', note: '原有提示' }, options: { low: true }, params: { E2: 0.06256 }
  }
  assert.equal(run('胡桃', cfg)('Pyro'), 0)
  cfg.hit.label = '低血量时技能伤害'
  cfg.options.low = false
  assert.equal(run('胡桃', cfg)('Pyro'), 33)
  cfg.ctx = { hexerei: false }
  let count = 0
  cfg.ctx.note = () => count++
  run('达达利亚', cfg)
  assert.equal(count, 1)
})

test('菈乌玛区分初辉剧变、满辉月绽放，按战技与爆发参数独立结算', () => {
  const cfg = {
    owner: { cons: 2 }, lead: member('Dendro'), hit: { reaction: 'bloom' },
    params: { E8: 0.25, Q3: 4.99968, Q4: 4.00032 }, ctx: { moonsign: 1 }
  }
  const normal = run('菈乌玛', cfg)
  assert.equal(normal('DendroShred'), 25)
  assert.equal(normal('HydroShred'), 25)
  assert.equal(normal('transformCr'), 15)
  assert.equal(normal('transformCd'), 100)
  close(normal('transformFlat'), 7999.744)
  cfg.ctx.moonsign = 2
  cfg.hit.reaction = 'lunarBloom'
  const moon = run('菈乌玛', cfg)
  close(moon('specialBase'), 14)
  close(moon('specialFlat'), 6400.256)
  assert.equal(moon('reaction'), 40)
  assert.equal(moon('cr'), 10)
  assert.equal(moon('cd'), 20)
  assert.equal(moon('transformCr'), 0)
})

test('哥伦比娅区分月曜类型并叠加各命座擢升，莉奈娅按月兆分配精通', () => {
  const cfg = {
    element: 'Hydro', owner: { cons: 6 }, lead: member('Geo', { moonsign: true }),
    hit: { reaction: 'lunarCrystallize' }, params: { Q2: 0.4 }, ctx: { moonsign: 2 }
  }
  const columbina = run('哥伦比娅', cfg)
  close(columbina('specialBase'), 6)
  close(columbina('def', 'convert'), 300)
  close(columbina('reaction'), 40)
  close(columbina('elevation'), 20)
  cfg.element = 'Geo'
  const linnea = run('莉奈娅', cfg)
  assert.equal(linnea('em', 'convert'), 100)
  assert.equal(linnea('GeoShred'), 30)
  assert.equal(linnea('specialFlat'), 2250)
  cfg.lead.moonsign = false
  assert.equal(run('莉奈娅', cfg)('em'), 0)
})

test('星烁分支使用独立的伤害基础、擢升和暴击属性', () => {
  const cfg = {
    element: 'Cryo', owner: { cons: 6 }, hit: { reaction: 'stellarSwirl', label: '聚能光束星扩散伤害' },
    options: { stacks: 7 }
  }
  const bonus = run('桑多涅', cfg)
  close(bonus('specialBase'), 14)
  close(bonus('em'), 160)
  close(bonus('power'), 70)
  close(bonus('reaction'), 30)
  close(bonus('elevation'), 20)
  cfg.hit = { group: 'Q', label: '星超导投矛单段伤害', reaction: 'stellarConduct' }
  cfg.params = { Q9: 0.033079 }
  const traveler = run('旅行者', cfg)
  close(traveler('specialBase'), 7)
  close(traveler('atkRate'), 23.1553)
})

test('尼可的攻击力加成截顶，只有升变角色的元素能减抗', () => {
  const cfg = {
    element: 'Pyro', owner: { cons: 2 }, lead: member('Electro'), panel: { atk: 4500 },
    params: { E5: 0.15, E6: 600 }, options: { observed: false, promoted: true }
  }
  const bonus = run('尼可', cfg)
  close(bonus('atk', 'convert'), 600)
  close(bonus('atk'), 1200)
  close(bonus('ElectroShred'), 25)
  close(bonus('PyroShred'), 0)
  cfg.lead.onField = false
  const off = run('尼可', cfg)
  close(off('atk'), 900)
  close(off('ElectroShred'), 0)
})

test('集成 · 纳西妲与菈乌玛的绽放暴击率可相加，暴击伤害仅取一次', () => {
  const { N, D } = require('./load.cjs')
  const state = N.defaultState()
  const ids = ['10000073', '10000119', '10000043', '10000089']
  ids.forEach((id, slot) => N.setMember(state, slot, id))
  const nahida = state.builds[ids[0]]
  nahida.cons = 2
  const hit = D.characters[ids[0]].hits.find(h => /灭净三业/.test(h.label))
  const row = { ...N.newRow(D.characters[ids[0]], hit.id), reaction: 'bloom' }
  const { lead, expected } = N.evaluate(state, row, 1)
  assert.ok(Number.isFinite(expected) && expected > 0)
  assert.equal(lead.panel.transformCr, 35)
  assert.equal(lead.panel.transformCd, 100)
})
