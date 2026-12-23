// Energy is checked against the requested casts. A failed cast is flagged,
// then the next interval starts empty. Never borrow particles from a later Q.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;

  function particleEnergy(element, particle, onField, size = 4) {
    const unit = particle === 'clear' ? 2 : particle === element ? 3 : 1;
    return unit * (onField ? 1 : 1 - .1 * size);
  }

  function auditEnergy(score, rotation) {
    const { casts, gains, swaps, limit, config } = rotation;
    const requests = casts.filter(c => c.cost).map(c => ({ at: c.at, request: c }));
    // At an exact tie the button must already be available to the player.
    const events = requests.concat(gains).sort((a, b) => a.at - b.at || !!b.request - !!a.request);
    const energy = [];
    for (const m of score.members) {
      const { id, name } = m;
      const { energy: cap, element } = D.characters[id];
      const er = Math.max(0, m.rows[0].lead.panel.er);
      const checks = [], receipts = [];
      let current = cap * config.initial / 100, opening = current;
      let raw = 0, flat = 0, overflow = 0, required = 0, start = 0;
      let active = '', entered = 0, next = 0, handoff;
      let full = current === cap ? { at: 0, label: '开局满能量' } : null;
      for (const event of events) {
        const { at, request } = event;
        while (swaps[next]?.at <= at) {
          const swap = swaps[next++];
          active = swap.id;
          entered = swap.at;
          if (active !== id) handoff = null;
        }
        if (request) {
          if (request.id !== id) continue;
          const missing = Math.max(0, request.cost - current);
          const need = Math.max(0, request.cost - opening - flat);
          const threshold = !need ? 0 : raw ? need * 100 / raw : Infinity;
          required = Math.max(required, threshold);
          const check = { at, start, round: request.round, forecast: at >= limit,
            cost: request.cost, before: current, opening, missing, threshold, raw, flat, overflow, full };
          if (active === id) check.entered = entered;
          if (missing > 1e-7 && handoff && handoff.extra + 1e-7 >= missing) check.handoff = handoff;
          checks.push(check);
          request.energy = check;
          start = at;
          current = opening = raw = flat = overflow = 0;
          full = null;
          handoff = null;
          continue;
        }
        if (event.target && event.target !== id) continue;
        const base = event.particles ? event.particles *
          particleEnergy(element, event.element, active === id, score.members.length) : 0;
        const add = base * er / 100 + (event.flat || 0);
        const excess = Math.max(0, current + add - cap);
        raw += base;
        flat += event.flat || 0;
        overflow += excess;
        current = Math.min(cap, current + add);
        if (!full && current >= cap - 1e-7) {
          full = { at, label: event.label, active: event.particles ? active : '' };
        }
        receipts.push({ at, created: event.created, label: event.label, particles: event.particles, element: event.element,
          active, base, add, excess, after: current });
        // A particle caught just before the swap can explain a shortfall.
        // Report only the difference for this batch, without changing events.
        const swap = swaps[next];
        if (event.particles && active !== id && swap?.id === id && swap.at - at <= 500) {
          const extra = (event.particles * particleEnergy(element, event.element, true) - base) * er / 100;
          if (!handoff || extra > handoff.extra)
            handoff = { label: event.label, active, early: swap.at - at, extra };
        }
        // Identify a near miss without moving the button press or counting
        // the late particle a second time. A wait still needs a fresh run.
        const prev = checks.at(-1);
        if (prev?.missing > 1e-7 && !prev.late && event.particles && event.created < prev.at &&
            at - prev.at <= 500 && add + 1e-7 >= prev.missing) {
          prev.late = { at, label: event.label, add, delay: at - prev.at };
        }
      }
      const worst = checks.reduce((max, c) => Math.max(max, c.missing), 0);
      energy.push({ id, name, cap, er, required, worst, checks, receipts });
    }
    return energy;
  }

  Object.assign(N, { particleEnergy, auditEnergy });
})();
