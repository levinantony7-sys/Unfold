/* UNFOLD. brain gym: generated quick-maths questions operators meet every day. */
const DRILLS = (() => {
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const n = x => Number(x).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  const G = {
    pct() {
      const p = pick([5, 8, 12, 15, 18, 20, 25, 30, 35, 40, 45, 60, 75]);
      const b = ri(12, 96) * pick([10, 50, 100, 250]);
      const a = p * b / 100;
      return { topic: 'Percentages', q: `What is ${p}% of ${n(b)}?`, answer: a,
        explain: `${n(b)} × ${p} ÷ 100 = ${n(a)}. Shortcut: 10% is ${n(b / 10)}, then scale.` };
    },
    growth() {
      const a = ri(5, 45) * 20, g = pick([-25, -20, -15, -10, -5, 5, 10, 15, 20, 25, 30, 40, 50]), b = a * (1 + g / 100);
      return { topic: 'Growth', q: `Monthly sales moved from ₹${n(a)} lakh to ₹${n(b)} lakh. What is the change in %?`, answer: g, unit: '%',
        explain: `(${n(b)} − ${n(a)}) ÷ ${n(a)} = ${g}%. Always divide by the starting value.` };
    },
    mult() {
      const a = ri(12, 98), b = ri(120, 980), x = a * b, r = Math.round(b / 100) * 100, d = b - r;
      return { topic: 'Estimation', q: `Estimate ${a} × ${b}. Within 5% counts as right.`, answer: x, tol: 0.05,
        explain: `Exact answer: ${n(x)}. Quick route: ${a} × ${r} = ${n(a * r)}, then ${d >= 0 ? 'add' : 'subtract'} ${a} × ${Math.abs(d)} = ${n(a * Math.abs(d))}.` };
    },
    perunit() {
      const p = ri(40, 900), u = pick([2500, 4000, 5000, 8000, 12500, 20000]);
      return { topic: 'Unit costs', q: `Overheads of ₹${n(p * u)} are shared across ${n(u)} units. What is the cost per unit?`, answer: p, unit: 'rupees per unit',
        explain: `₹${n(p * u)} ÷ ${n(u)} = ₹${n(p)}.` };
    },
    margin() {
      const p = ri(10, 60) * 20, m = pick([10, 15, 20, 25, 30, 35, 40, 45, 50]), c = p * (1 - m / 100);
      return { topic: 'Contribution', q: `A product sells for ₹${n(p)} and its variable cost is ₹${n(c)}. What is the contribution margin in %?`, answer: m, unit: '%',
        explain: `(₹${n(p)} − ₹${n(c)}) ÷ ₹${n(p)} = ${m}%.` };
    },
    breakeven() {
      const cm = ri(4, 30) * 10, u = ri(2, 40) * 500, v = ri(10, 60) * 10, F = cm * u;
      return { topic: 'Break-even', q: `Fixed costs are ₹${n(F)} a month. Price is ₹${n(v + cm)} and variable cost is ₹${n(v)} per unit. How many units a month to break even?`, answer: u, unit: 'units',
        explain: `Contribution per unit = ₹${n(cm)}. ₹${n(F)} ÷ ₹${n(cm)} = ${n(u)} units.` };
    },
    wip() {
      const t = ri(4, 40) * 25, d = pick([1.5, 2, 2.5, 3, 4, 5, 6]), w = t * d;
      if (Math.random() < 0.5) return { topic: 'Little\'s Law', q: `A line completes ${n(t)} units a day and each unit spends ${d} days in the system. How many units are in WIP on average?`, answer: w, unit: 'units',
        explain: `WIP = throughput × flow time = ${n(t)} × ${d} = ${n(w)}.` };
      return { topic: 'Little\'s Law', q: `There are ${n(w)} orders in process and the team completes ${n(t)} a day. How many days does an order take on average?`, answer: d, unit: 'days',
        explain: `Flow time = WIP ÷ throughput = ${n(w)} ÷ ${n(t)} = ${d} days.` };
    },
    takt() {
      let a, s, t, dem;
      do { a = pick([420, 450, 480]); s = pick([1, 2]); t = pick([20, 24, 30, 36, 40, 45, 48, 60, 72, 90]); dem = a * s * 60 / t; } while (!Number.isInteger(dem));
      return { topic: 'Takt time', q: `A plant runs ${s} shift${s > 1 ? 's' : ''} with ${a} available minutes each. Customers need ${n(dem)} units a day. What is the takt time in seconds?`, answer: t, unit: 'seconds',
        explain: `Available time ${n(a * s * 60)} seconds ÷ ${n(dem)} units = ${t} seconds per unit.` };
    },
    oee() {
      const A = pick([70, 75, 80, 85, 90]), P = pick([70, 75, 80, 85, 90, 95]), Q = pick([90, 95, 98, 99]);
      const ans = Math.round(A * P * Q / 1000) / 10;
      return { topic: 'OEE', q: `Availability is ${A}%, performance ${P}% and quality ${Q}%. What is the OEE in %?`, answer: ans, unit: '%', tolAbs: 0.5,
        explain: `${A}% × ${P}% × ${Q}% ≈ ${ans}%. The lowest factor is where to look first.` };
    },
    turns() {
      const tr = pick([3, 4, 5, 6, 8, 10, 12]), inv = ri(5, 60) * 5, cogs = inv * tr;
      const cogsTxt = cogs >= 100 ? `₹${n(cogs / 100)} crore` : `₹${n(cogs)} lakh`;
      if (Math.random() < 0.5) return { topic: 'Inventory', q: `Inventory is ₹${inv} lakh and annual cost of goods sold is ${cogsTxt}. How many inventory turns a year?`, answer: tr, unit: 'turns',
        explain: `${cogsTxt} ÷ ₹${inv} lakh = ${tr} turns.` };
      const d = Math.round(365 / tr);
      return { topic: 'Inventory', q: `Inventory is ₹${inv} lakh and annual cost of goods sold is ${cogsTxt}. How many days of inventory is that, to the nearest day?`, answer: d, unit: 'days', tolAbs: 1,
        explain: `Turns = ${cogsTxt} ÷ ₹${inv} lakh = ${tr}, so days = 365 ÷ ${tr} ≈ ${d}.` };
    },
    rop() {
      const d = ri(2, 30) * 5, L = ri(2, 14), ss = ri(1, 10) * 10;
      return { topic: 'Reorder point', q: `Daily demand is ${d} units, supplier lead time is ${L} days and safety stock is ${ss} units. What is the reorder point?`, answer: d * L + ss, unit: 'units',
        explain: `Lead-time demand ${d} × ${L} = ${n(d * L)}, plus ${ss} safety stock = ${n(d * L + ss)}.` };
    },
    util() {
      const m = ri(2, 8), r = ri(4, 20) * 5, h = pick([8, 16, 20]), cap = m * r * h, u = pick([60, 65, 70, 75, 80, 85, 90, 95, 110, 120]);
      const dem = Math.round(cap * u / 100), ans = Math.round(dem / cap * 1000) / 10;
      const note = ans > 100 ? ' Over 100% means demand can\'t be met without more time or machines.' : ans > 85 ? ' Above about 85%, queues and missed dates usually start to grow.' : '';
      return { topic: 'Utilisation', q: `${m} machines each make ${r} parts an hour and run ${h} hours a day. Daily demand is ${n(dem)} parts. What utilisation in % does that need?`, answer: ans, unit: '%', tolAbs: 0.5,
        explain: `Capacity = ${m} × ${r} × ${h} = ${n(cap)} parts. ${n(dem)} ÷ ${n(cap)} = ${ans}%.${note}` };
    }
  };

  const SETS = [
    { id: 'mixed', name: 'Mixed warm-up', desc: 'A bit of everything. The best daily habit.', gens: Object.keys(G) },
    { id: 'numbers', name: 'Number sense', desc: 'Percentages, growth, quick multiplication and per-unit costs.', gens: ['pct', 'growth', 'mult', 'perunit'] },
    { id: 'money', name: 'Unit economics', desc: 'Contribution margins, break-even and per-unit costs.', gens: ['margin', 'breakeven', 'perunit', 'growth'] },
    { id: 'flow', name: 'Flow and capacity', desc: 'Little\'s Law, takt time, OEE and utilisation.', gens: ['wip', 'takt', 'oee', 'util'] },
    { id: 'stock', name: 'Inventory', desc: 'Turns, days of cover, reorder points and WIP.', gens: ['turns', 'rop', 'wip'] }
  ];

  function make(setId, avoid) {
    const s = SETS.find(x => x.id === setId) || SETS[0];
    let g; do { g = pick(s.gens); } while (s.gens.length > 1 && g === avoid);
    return { gen: g, unit: '', tol: 0.005, tolAbs: 0, ...G[g]() };
  }

  function makeSet(setId, count = 10) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(make(setId, out[i - 1] && out[i - 1].gen));
    return out;
  }

  // Returns true/false, or null when the input isn't a number.
  function check(q, raw) {
    const clean = String(raw).replace(/[₹,%\s]/g, '').replace(/[a-z]+$/i, '');
    if (!clean) return null;
    const v = Number(clean);
    if (!isFinite(v)) return null;
    const lim = Math.max(q.tolAbs || 0, (q.tol || 0) * Math.abs(q.answer));
    return Math.abs(v - q.answer) <= lim + 1e-9;
  }

  return { SETS, make, makeSet, check, fmt: n };
})();
