/* UNFOLD. content: cases, frameworks, method and glossary.
   Text fields support a tiny markdown: blank line = new paragraph,
   lines starting with "- " = bullet list, **bold**. */

const CASES = [
{
  id: 'fan-bottleneck',
  title: 'When more production creates less output',
  domain: 'Manufacturing',
  type: 'Diagnostic',
  level: 1,
  minutes: 25,
  hook: 'Demand is 1,000 fans a day. The plant ships 720 and the floor is full of half-built fans.',
  board: [['1,000', 'Fans a day demanded'], ['720', 'Fans shipped a day'], ['1,400', 'Fans stuck in WIP']],
  brief: `Breeze Electricals assembles ceiling fans in a single plant. Demand has risen to 1,000 fans a day, so the plant manager has pushed every stage to run flat out. Shipped output is still stuck at 720 a day, the floor is crowded with half-finished fans, and the owner wants to know why working harder isn't working.

There is no budget for new machines, extra people or overtime. You do have ₹50,000 for small improvements. Each fan shipped earns ₹450 of contribution.`,
  exhibits: [
    { title: 'Daily output by stage (one 480-minute shift)', columns: ['Stage', 'Output per day', 'Notes'], rows: [
      ['Winding', '1,100', 'Two machines'],
      ['Assembly', '1,050', 'Runs the whole shift'],
      ['Testing', '800 attempts', 'One test rig. 90% pass first time. Failures are reworked and tested again.'],
      ['Packing', '1,200 capacity', 'Idle about 40% of the shift']
    ]},
    { title: 'How the test rig spends its shift', columns: ['Item', 'Minutes'], rows: [
      ['Shift length', '480'], ['Rig stopped for operator breaks', '40'], ['Calibration at shift start', '20'], ['Running time', '420']
    ]},
    { title: 'Why fans fail the test', columns: ['Cause', 'Share of failures'], rows: [
      ['Wiring polarity reversed', '60%'], ['Noise or vibration', '25%'], ['Cosmetic damage', '15%']
    ], note: 'An error-proofing jig at assembly costs ₹30,000 and would stop polarity mistakes entirely. A pre-staged calibration kit costs ₹5,000 and cuts calibration to 10 minutes.' }
  ],
  questions: [
    { q: 'Where is the constraint, and how do you know?',
      hint: 'Multiply the test rig\'s attempts by its pass rate and compare with what ships.',
      answer: `**Testing is the constraint.** 800 attempts × 90% pass = 720 good fans, which is exactly what ships.

- Every stage before testing produces more than 720 a day.
- Packing, after testing, sits idle 40% of the time. Idle capacity downstream and a pile-up upstream is the signature of a bottleneck.
- Pushing assembly harder only makes the queue in front of the rig longer.` },
    { q: 'How fast is WIP growing, and how long does a fan sit on the floor?',
      hint: 'Use Little\'s Law: WIP = throughput × flow time.',
      answer: `Assembly sends 1,050 new fans a day to testing and only 720 leave as good fans. Failed fans are reworked and come back, so they never leave the system. **The test queue grows by about 330 fans a day.** Winding also overproduces by 50 a day.

Little's Law: flow time = WIP ÷ throughput = 1,400 ÷ 720 ≈ **1.9 days**, and rising. In five more working days WIP would be over 3,000 fans.` },
    { q: 'How many more test attempts could the rig make if it stopped less?',
      hint: 'Work out the rig\'s rate per running minute first.',
      answer: `Rate = 800 attempts ÷ 420 running minutes ≈ 1.9 attempts a minute.

- Cover operator breaks with someone from packing (packing is idle 40% of the time): +40 minutes.
- Pre-stage calibration so it takes 10 minutes instead of 20: +10 minutes.

Running time goes from 420 to 470 minutes: 470 × 1.9 ≈ **895 attempts a day**, about 95 more. An hour lost at the bottleneck is an hour lost for the whole plant.` },
    { q: 'You have ₹50,000. What is your plan and what output do you expect?',
      answer: `**Plan**
- Protect bottleneck time: break cover from packing (no cost) and the ₹5,000 calibration kit. 895 attempts a day.
- Fit the ₹30,000 polarity jig at assembly. Failures fall from 10% to 4%, so 96% pass.
- Release work to assembly at the pace of the test rig (drum-buffer-rope). Keep a buffer of about half a day (around 400 fans) in front of the rig and work the rest of the WIP down. This frees floor space and cash.

**Expected output:** 895 × 96% ≈ **860 good fans a day**, up 140 (+19%).

**Value:** 140 × ₹450 = ₹63,000 of extra contribution a day. The ₹35,000 spent pays back in less than a day.

The plant is still 140 fans short of demand. Use this data to make the case for a second test rig.` },
    { q: 'What do you tell the owner about running every stage flat out?',
      answer: `Busy stages are not the goal. Saleable output is. Running non-bottleneck stages at 100% only converts cash into WIP. Measure the plant by good fans shipped, schedule everything to the pace of the test rig, and protect every minute that rig runs.` }
  ],
  takeaways: [
    'Find the constraint where work piles up in front of a stage while the stage after it sits idle.',
    'Output = bottleneck capacity × yield. Fixing quality upstream of the bottleneck is the same as adding capacity.',
    'Little\'s Law turns a pile of WIP into a lead time anyone can understand.',
    'Count the payback in contribution per day, not in cost savings.'
  ],
  frameworks: ['toc', 'littles', 'smed', 'quality']
},
{
  id: 'spares-inventory',
  title: 'Drowning in stock, out of what customers want',
  domain: 'Inventory',
  type: 'Diagnostic',
  level: 2,
  minutes: 30,
  hook: '₹48 lakh of stock, ₹18 lakh of it barely moving, and 22% of order lines still go unfilled.',
  board: [['₹48L', 'Inventory on hand'], ['₹18L', 'Slow-moving stock'], ['22%', 'Order lines out of stock']],
  brief: `Kaveri Spares distributes 1,200 automotive spare-part SKUs to workshops across Kerala. The owner says the business is "drowning in stock but always out of what customers want". Annual cost of goods sold is ₹2.4 crore.

Every SKU is bought the same way: when the buyer thinks stock looks low, he orders about two months of average sales. Carrying stock costs about 24% of its value a year. Manufacturers will buy back unsold parts at 60% of cost.`,
  exhibits: [
    { title: 'ABC analysis', columns: ['Class', 'SKUs', 'Share of sales', 'Inventory value', 'Order lines out of stock'], rows: [
      ['A', '150', '70%', '₹12L', '31%'], ['B', '300', '20%', '₹10L', '18%'], ['C', '750', '10%', '₹26L', '9%'], ['Total', '1,200', '100%', '₹48L', '22%']
    ]},
    { title: 'A typical A item: front brake pad set', columns: ['Measure', 'Value'], rows: [
      ['Average demand', '40 sets a day'], ['Standard deviation of daily demand', '10 sets'], ['Supplier lead time', '7 days'], ['Target service level', '95% (z = 1.65)']
    ]}
  ],
  questions: [
    { q: 'What are inventory turns and days of inventory, overall and by class?',
      hint: 'Turns = annual COGS ÷ inventory. Assume each class\'s share of sales is its share of COGS.',
      answer: `- **Overall:** ₹2.4 crore ÷ ₹48 lakh = 5 turns, about 73 days.
- **A:** 70% × ₹2.4 crore = ₹1.68 crore ÷ ₹12 lakh = 14 turns, about 26 days.
- **B:** ₹48 lakh ÷ ₹10 lakh = 4.8 turns, about 76 days.
- **C:** ₹24 lakh ÷ ₹26 lakh ≈ 0.9 turns, about 395 days.

C items hold 54% of the money and earn 10% of sales. The overall figure of 73 days hides both problems.` },
    { q: 'Why does the business have too much stock and too many stockouts at the same time?',
      answer: `One rule for every SKU.

- "Two months of average sales" ignores how variable demand is and how long the supplier takes. Fast A items run out before the next delivery arrives.
- Slow C items sell in lumps. Two months of an inflated average sits on the shelf for a year.
- "When stock looks low" is not a reorder point. Nobody knows when to order until it's too late.

The money is in the wrong places: idle in C, missing in A.` },
    { q: 'What is the reorder point for the brake pad set?',
      hint: 'Safety stock = z × standard deviation of daily demand × √lead time.',
      answer: `- Demand during lead time = 40 × 7 = 280 sets.
- Safety stock = 1.65 × 10 × √7 ≈ 1.65 × 10 × 2.65 ≈ **44 sets**.
- Reorder point = 280 + 44 = **324 sets**.

Order when stock reaches 324, not when it "looks low".` },
    { q: 'How much cash can you release, and what will it cost?',
      answer: `Target C items at 120 days of cover: ₹24 lakh a year × 120 ÷ 365 ≈ ₹7.9 lakh. That leaves about **₹18 lakh of excess C stock**.

- Sell it back at 60%: about ₹10.9 lakh of cash, with a one-off write-down of about ₹7.2 lakh. The loss already happened when the stock was bought. Selling it back only puts it on paper.
- Holding cost saved: 24% × ₹18 lakh ≈ ₹4.3 lakh a year.
- Put about ₹3 lakh back into A safety stock.

**Net cash released now: about ₹8 lakh**, with fewer stockouts on the items that make 70% of sales.` },
    { q: 'What would you put in place so this doesn\'t come back?',
      answer: `- A items: reorder points with safety stock, reviewed weekly.
- B items: monthly review, smaller safety stock.
- C items: min–max with small quantities, or order against confirmed demand.
- Measure fill rate and turns **by class** every month, plus stock older than 180 days.
- Review the classes every quarter. SKUs move between them.` }
  ],
  takeaways: [
    'Averages hide the problem. Always split inventory by ABC before diagnosing it.',
    'Overstock and stockouts together usually mean one policy is being applied to very different items.',
    'Safety stock grows with the square root of lead time, not in line with it.',
    'A write-down is the recognition of an old loss, not a new one.'
  ],
  frameworks: ['abc', 'rop', 'workingcapital']
},
{
  id: 'fan-market-size',
  title: 'How many ceiling fans does India buy each year?',
  domain: 'Strategy',
  type: 'Estimation',
  level: 1,
  minutes: 15,
  hook: 'A classic interview estimate. No internet, just structure, assumptions and a sanity check.',
  board: [['320M', 'Households (approx.)'], ['?', 'Fans per home'], ['?', 'Fans sold a year']],
  brief: `A private-equity firm is looking at a ceiling-fan maker. In your interview the partner asks: "Roughly how many ceiling fans are sold in India every year?"

You have no internet. Talk through your structure, your assumptions and how you'd check the answer.`,
  exhibits: [
    { title: 'Anchors you may use', columns: ['Fact', 'Approximate value'], rows: [
      ['Population', '1.43 billion'], ['People per household', '4.5'], ['Urban share of households', '35%'], ['Households with electricity', 'about 97%']
    ]}
  ],
  questions: [
    { q: 'What structure would you use?',
      answer: `Annual sales = **replacement** of the installed base + **new installations**.

- Installed base = households × share that own fans × fans per household, plus commercial buildings.
- Replacement = installed base ÷ average life of a fan.
- New installations = new households and homes buying their first fan.

Say this out loud before calculating anything.` },
    { q: 'Estimate the installed base.',
      hint: 'Split urban and rural. Ownership and fans per home differ a lot.',
      answer: `Households ≈ 1,430M ÷ 4.5 ≈ 320M.

- Urban: 35% = 112M homes × 95% ownership × 3 fans ≈ 320M fans.
- Rural: 208M homes × 75% ownership × 1.5 fans ≈ 234M fans.
- Homes total ≈ 550M. Add about 15% for offices, shops and schools ≈ **630M fans**.` },
    { q: 'How many fans are sold a year?',
      answer: `- Replacement: a fan lasts about 12 years, so 630M ÷ 12 ≈ 52M a year.
- New homes: about 4–5M new households a year × 2.5 fans ≈ 11M.
- Rural homes buying a first fan: about 3M.

**Total ≈ 65–70 million fans a year.**` },
    { q: 'How would you sanity-check the answer?',
      answer: `- **Value check:** 65M × an average of ₹2,000 ≈ ₹13,000 crore a year. That is plausible for a large consumer-durable category, and published industry estimates are in a similar range.
- **Per-household check:** about one fan bought every five years per household. That feels right.
- **Sensitivity:** fan life matters most. At 10 years the answer is about 75M; at 15 years, about 55M. Say which assumption you'd test first.` }
  ],
  takeaways: [
    'Structure first, numbers second. Replacement plus new demand works for any durable product.',
    'Segment where behaviour differs, here urban and rural.',
    'Round hard and keep the maths easy to follow out loud.',
    'Always finish with a sanity check and name the assumption that moves the answer most.'
  ],
  frameworks: ['estimation', 'issuetree']
},
{
  id: 'warehouse-cutoff',
  title: 'Sale day, and 800 orders miss the courier',
  domain: 'Supply chain',
  type: 'Decision',
  level: 2,
  minutes: 25,
  hook: 'Pickers walk more than they pick. Fix the walk before you hire.',
  board: [['7,500', 'Orders on sale days'], ['6,720', 'Orders the team can pick'], ['55%', 'Picker time spent walking']],
  brief: `QuickKart runs one fulfilment centre for a regional e-commerce brand. On normal days it ships every order before the 6 pm courier cut-off. On sale days orders jump to 7,500, about 800 miss the cut-off, and complaints spike.

The next big sale is in six weeks. Permanent hiring is frozen. The ops head wants options.`,
  exhibits: [
    { title: 'Picking today', columns: ['Measure', 'Value'], rows: [
      ['Pickers', '40'], ['Productive hours per picker per day', '7'], ['Pick rate', '60 lines an hour'], ['Average lines per order', '2.5'],
      ['Picker time: walking', '55%'], ['Picker time: picking', '30%'], ['Picker time: scanning and other', '15%']
    ]},
    { title: 'Options on the table', columns: ['Option', 'Cost', 'Effect'], rows: [
      ['Agency temps', '₹900 per person per day', 'Pick at 70% of normal rate after one day of training'],
      ['Re-slot fast movers near packing', '₹2 lakh one-off', 'Cuts walking time by 40%'],
      ['Batch picking (several orders per walk)', '₹50,000 software change', 'With re-slotting, cuts walking time by 50% in total']
    ], note: 'The top 10% of SKUs account for 60% of order lines. Today SKUs are stored in order of SKU code.' }
  ],
  questions: [
    { q: 'What is the picking capacity in orders a day, and how big is the gap?',
      answer: `40 pickers × 7 hours × 60 lines = 16,800 lines a day ÷ 2.5 lines per order = **6,720 orders**.

Sale-day demand is 7,500, so the gap is about **780 orders**, which matches the ~800 that miss the cut-off. The data explains the problem.` },
    { q: 'What does re-slotting do to capacity?',
      hint: 'If walking time falls, the same lines get picked in less time.',
      answer: `Walking is 55% of the time. Cutting it by 40% saves 22% of each hour, so the same work takes 78% of the time.

- New pick rate = 60 ÷ 0.78 ≈ 77 lines an hour.
- Capacity = 40 × 7 × 77 ≈ 21,500 lines ≈ **8,600 orders a day**.

That covers the sale-day peak with room to spare.` },
    { q: 'Compare re-slotting plus batching with hiring temps.',
      answer: `- **Re-slot + batch:** walking down 50% saves 27.5% of time. Rate ≈ 83 lines an hour, capacity ≈ **9,250 orders**. One-off cost ₹2.5 lakh, and it helps every day, not just sale days.
- **Temps:** 1,950 extra lines ÷ (7 hours × 42 lines) ≈ 7 temps on sale days ≈ ₹6,300 a day plus training days. Cheap per day, but it adds people to crowded aisles and does nothing for the other 360 days.

On normal days, the faster layout means fewer picker hours for the same orders. That is where the ₹2.5 lakh earns its money back.` },
    { q: 'What is your recommendation and how do you de-risk it?',
      answer: `Re-slot the top 10% of SKUs into a golden zone near packing, then switch on batch picking. Book 7 temps for the first sale day as insurance.

- Do the re-slot in weeks 1–3 so the team is used to it before the sale.
- Re-slot promoted sale SKUs separately. Velocity changes on sale days.
- Track lines per picker-hour, the share of orders shipped before cut-off, and pick accuracy daily.` }
  ],
  takeaways: [
    'Break labour time into its parts before adding labour. Walking is usually the biggest waste in picking.',
    'Capacity fixes that help every day beat fixes that only help the peak.',
    'Use the data to reproduce the symptom (780 versus 800) before proposing a cure.'
  ],
  frameworks: ['capacity', 'process']
},
{
  id: 'revenue-up-profit-down',
  title: 'Revenue up 18%, profit down 84%',
  domain: 'Commercial',
  type: 'Diagnostic',
  level: 2,
  minutes: 30,
  hook: 'The sales team hit every target. The business nearly stopped making money.',
  board: [['+18%', 'Revenue growth'], ['−84%', 'Profit change'], ['280k', 'Boxes sold in the new region']],
  brief: `Sahyadri Packaging makes corrugated boxes. Last year the board set an aggressive growth target, and sales delivered: revenue rose 18%. Profit fell from ₹5.0 crore to under ₹0.8 crore.

During the year the company entered Tamil Nadu, opened a sales office there, and gave existing customers a small across-the-board discount "to defend share". Sales incentives are paid on revenue.`,
  exhibits: [
    { title: 'Profit and loss', columns: ['', 'Last year', 'This year'], rows: [
      ['Volume (thousand boxes)', '1,000', '1,280'], ['Average price per box', '₹500', '₹461'], ['Variable cost per box', '₹350', '₹365'],
      ['Revenue', '₹50.0 Cr', '₹59.0 Cr'], ['Fixed costs', '₹10.0 Cr', '₹11.5 Cr'], ['Profit', '₹5.0 Cr', '₹0.79 Cr']
    ]},
    { title: 'This year by region', columns: ['Region', 'Volume (thousand)', 'Price per box', 'Variable cost per box'], rows: [
      ['Existing customers', '1,000', '₹490', '₹350'], ['Tamil Nadu (new)', '280', '₹357', '₹419']
    ], note: 'Tamil Nadu variable cost includes about ₹70 a box of extra freight. Figures rounded.' }
  ],
  questions: [
    { q: 'Build the profit bridge from ₹5.0 crore to ₹0.79 crore.',
      hint: 'Split it into volume, price, variable cost and fixed cost effects. Use this year\'s volume for the price and cost effects.',
      answer: `- **Volume:** +280k boxes × last year's ₹150 margin = **+₹4.2 Cr**
- **Price:** (₹461 − ₹500) × 1,280k = **−₹4.99 Cr**
- **Variable cost:** (₹365 − ₹350) × 1,280k = **−₹1.92 Cr**
- **Fixed costs:** **−₹1.5 Cr**

₹5.0 + 4.2 − 4.99 − 1.92 − 1.5 ≈ ₹0.79 Cr. Price erosion wiped out all the volume growth on its own.` },
    { q: 'Which customers actually make money?',
      answer: `- **Existing customers:** ₹490 − ₹350 = ₹140 a box × 1,000k = ₹14.0 Cr of contribution.
- **Tamil Nadu:** ₹357 − ₹419 = **−₹62 a box** × 280k ≈ −₹1.7 Cr.

Every box sold in Tamil Nadu loses money before fixed costs. Add the ₹1.5 Cr sales office and the new region costs the company about **₹3.2 Cr a year**.` },
    { q: 'Why did this happen?',
      answer: `- Incentives paid on revenue reward volume at any price.
- The new region was entered on price, with freight left out of the quotes.
- The blanket discount to existing customers (₹10 a box, about ₹1 Cr) was given without evidence that they were about to leave.
- Nobody reviewed contribution by customer or region, only total revenue.` },
    { q: 'What do you recommend?',
      answer: `- **Tamil Nadu:** reprice to at least cover variable cost and freight (₹420+), or serve it through a local partner plant. If neither works, exit.
- **Discount:** withdraw it, except for named customers with a real threat of switching.
- **Incentives:** pay on contribution, not revenue.
- **Reporting:** contribution by customer and region every month.

Removing the Tamil Nadu loss (₹1.7 Cr) and most of the discount (₹1 Cr) puts profit back near ₹3.5 Cr, before deciding on the sales office.` }
  ],
  takeaways: [
    'Revenue is not the goal. Contribution is.',
    'Build a profit bridge: volume, price, cost and fixed effects, always in that order.',
    'Segment profitability. Averages hid a region that loses money on every box.',
    'People do what they are paid for. Check the incentives.'
  ],
  frameworks: ['profittree', 'unitecon']
},
{
  id: 'make-or-buy',
  title: 'The supplier is ₹40 cheaper. Or is it?',
  domain: 'Procurement',
  type: 'Decision',
  level: 2,
  minutes: 20,
  hook: 'A quote looks like ₹20 lakh of savings until you ask which costs actually go away.',
  board: [['₹240', 'In-house cost per unit'], ['₹200', 'Supplier quote'], ['50,000', 'Units a year']],
  brief: `Nila Pumps makes 50,000 impeller housings a year on its own casting line. The costing system says each one costs ₹240. A supplier has quoted ₹200 delivered on a two-year contract. The CFO wants to switch: "That's ₹20 lakh a year saved."`,
  exhibits: [
    { title: 'In-house cost per housing', columns: ['Cost element', '₹ per unit'], rows: [
      ['Material', '120'], ['Direct labour (contract workers, can be released)', '40'], ['Variable overhead (power, consumables)', '20'], ['Allocated fixed overhead', '60'], ['Total', '240']
    ], note: 'Fixed overhead of ₹30 lakh a year is allocated across the housings. It covers rent, depreciation and management. Only a dedicated shift supervisor (₹7.5 lakh a year) would go if production stopped.' },
    { title: 'Another use for the line', columns: ['Option', 'Effect'], rows: [
      ['Make a new valve body on the freed casting line', '₹8 lakh a year of contribution']
    ]}
  ],
  questions: [
    { q: 'Is the supplier really cheaper?',
      hint: 'Only count costs that disappear if you stop making the part.',
      answer: `Relevant (avoidable) cost per unit:
- Material ₹120 + labour ₹40 + variable overhead ₹20 = ₹180
- Supervisor: ₹7.5 lakh ÷ 50,000 = ₹15
- **Total ₹195**, against a quote of ₹200.

The other ₹45 of allocated overhead stays whether you make or buy. **Making is ₹5 a unit cheaper, about ₹2.5 lakh a year.** The "₹20 lakh saving" is an artefact of cost allocation.` },
    { q: 'Does the valve-body opportunity change the answer?',
      answer: `Yes. Buying costs ₹2.5 lakh a year more but frees the line to earn ₹8 lakh of contribution.

Net effect of buying: −₹2.5 lakh + ₹8 lakh = **+₹5.5 lakh a year**. The decision depends on the opportunity cost of the capacity, not the unit cost.` },
    { q: 'What non-financial risks would you weigh?',
      answer: `- Quality and consistency of the supplier's castings.
- Lead time and dependency on a single source.
- Price after the two-year contract ends, once you can't easily restart in-house.
- Know-how and IP leaving the business.
- What happens to the contract workers and the team's morale.

Mitigate with a qualification run, quality terms in the contract, a second source, and keeping the pattern and tooling.` },
    { q: 'What is your recommendation to the CFO?',
      answer: `Buy, **but only if the valve body goes onto the freed line**, for a net gain of about ₹5.5 lakh a year. Without the valve body, keep making the part. Correct the ₹20 lakh claim: the true saving from buying alone is negative.` }
  ],
  takeaways: [
    'Allocated fixed costs are not saved by stopping an activity. Use avoidable costs only.',
    'Capacity has an opportunity cost. Price it.',
    'A make-or-buy decision is also a risk and capability decision.'
  ],
  frameworks: ['makebuy', 'unitecon']
},
{
  id: 'contact-centre',
  title: '"Fourteen agents is plenty"',
  domain: 'Service operations',
  type: 'Diagnostic',
  level: 3,
  minutes: 30,
  hook: 'Customers hang up, management blames agent speed. The maths says otherwise.',
  board: [['1,200', 'Calls a day'], ['18%', 'Callers who hang up'], ['14', 'Agents on shift']],
  brief: `A home-appliance brand's service centre takes 1,200 calls a day between 9 am and 7 pm. 18% of callers hang up before they reach an agent, and customer satisfaction has fallen for three quarters in a row.

Management's view: "We have 14 agents for 1,200 calls. That's plenty. They need to work faster."`,
  exhibits: [
    { title: 'Workload', columns: ['Measure', 'Value'], rows: [
      ['Calls 10 am – 1 pm', '40% of the day'], ['Calls in the other 7 hours', '60% of the day'], ['Average handle time (talk + after-call work)', '6 minutes'],
      ['Shrinkage (breaks, training, meetings)', '25% of paid time'], ['Rostering', 'All 14 agents on one 9–7 shift']
    ]},
    { title: 'Why customers call', columns: ['Reason', 'Share of calls'], rows: [
      ['Where is my technician?', '35%'], ['Book a repair', '30%'], ['Product how-to', '15%'], ['Complaint', '20%']
    ]}
  ],
  questions: [
    { q: 'On a daily average, are 14 agents enough?',
      answer: `Workload = 1,200 × 6 minutes = 7,200 minutes = 120 agent-hours over 10 hours, so **12 agents busy every minute** of the day.

Available: 14 × (1 − 25%) = **10.5 effective agents**. The centre is under capacity even on average, before any peaks. Handle time would have to fall to 5.25 minutes just to reach 100% utilisation, which no centre can sustain.` },
    { q: 'How many agents does the 10 am – 1 pm peak need?',
      hint: 'Aim for about 85% occupancy, then add shrinkage.',
      answer: `Peak: 40% × 1,200 = 480 calls in 3 hours = 160 an hour × 6 min = 960 minutes an hour, so **16 agents busy**.

At 85% occupancy: 16 ÷ 0.85 ≈ 19 effective. With 25% shrinkage: 19 ÷ 0.75 ≈ **25 rostered at peak**.

Off-peak needs about 16 rostered. The gap is structural, and worst exactly when most customers call.` },
    { q: 'How would you close the gap without hiring 11 people?',
      answer: `- **Cut demand:** 35% of calls ask where the technician is. Send proactive SMS/WhatsApp updates with live tracking. If 70% of those calls go away, volume falls by about 25%, to roughly 900 calls.
- **Move shrinkage out of the peak:** no breaks or training between 10 and 1, so peak shrinkage drops to about 10%.
- **Offer a callback** at peak instead of a queue.

With those changes the peak is about 120 calls an hour = 12 agents busy, ÷ 0.85 ≈ 14, ÷ 0.9 ≈ **16 rostered**. Add 2 part-time agents for 10–1 and the gap is closed.` },
    { q: 'Which metrics would you manage, and which would you avoid as targets?',
      answer: `- **Manage:** service level (e.g. 80% answered in 30 seconds), abandonment rate, first-contact resolution, repeat calls.
- **Avoid as a target:** average handle time. Pushing it down makes agents rush, resolution falls and customers call back, which adds load.` }
  ],
  takeaways: [
    'Convert demand into workload (volume × handle time) before judging staffing.',
    'Plan for the peak, with realistic occupancy and shrinkage.',
    'The cheapest call is the one that never needs to be made.',
    'Targets on speed often create more work.'
  ],
  frameworks: ['capacity', 'littles', 'rootcause']
},
{
  id: 'second-warehouse',
  title: 'Should we open a warehouse in Bengaluru?',
  domain: 'Supply chain',
  type: 'Decision',
  level: 3,
  minutes: 30,
  hook: 'Freight savings look great. Then the inventory bill arrives.',
  board: [['12,000', 'South India orders a month'], ['4 days', 'Delivery time today'], ['₹60L', 'Set-up cost']],
  brief: `A D2C home-goods brand ships every order from one warehouse in Pune. 40% of its 30,000 monthly orders go to South India, where delivery takes four days and reviews complain about speed.

The founder wants a second warehouse in Bengaluru and asks you whether it pays.`,
  exhibits: [
    { title: 'Current and proposed costs', columns: ['Item', 'Today', 'With Bengaluru'], rows: [
      ['Freight per South India order', '₹180', '₹70'], ['Delivery time to South India', '4 days', '1.5 days'], ['Warehouse rent and staff', '—', '₹9 lakh a month'],
      ['One-off set-up', '—', '₹60 lakh'], ['Extra inventory needed', '—', '₹40 lakh']
    ], note: 'Carrying cost of inventory: 24% a year. Current safety stock is about ₹1 crore of the ₹2 crore total.' },
    { title: 'Marketing estimate', columns: ['Assumption', 'Value'], rows: [
      ['Lift in South India orders from faster delivery', '5%'], ['Contribution per order', '₹250']
    ]}
  ],
  questions: [
    { q: 'What is the monthly net benefit and payback, before any sales uplift?',
      answer: `- Freight saved: 12,000 × (₹180 − ₹70) = **₹13.2 lakh a month**.
- Running costs: ₹9 lakh + carrying cost of ₹40 lakh × 24% ÷ 12 = ₹0.8 lakh, so **₹9.8 lakh**.
- Net: **₹3.4 lakh a month**, ₹40.8 lakh a year.
- Payback on ₹60 lakh: about **18 months**.` },
    { q: 'Why does inventory go up by ₹40 lakh?',
      answer: `Splitting stock across locations needs more safety stock, because each warehouse has to buffer its own demand swings. A rule of thumb (the square-root law): safety stock rises with √(number of locations). Going from 1 to 2 warehouses: √2 ≈ 1.41 × ₹1 crore ≈ ₹1.41 crore, about **₹41 lakh more**. The ₹40 lakh estimate holds up.` },
    { q: 'How does the sales uplift change the picture?',
      answer: `5% more South India orders = 600 orders × ₹250 = **₹1.5 lakh a month**.

Net becomes about ₹4.9 lakh a month and payback falls to about **12 months**. But this is a marketing estimate: test it before you rely on it, for example with faster courier options in one city first.` },
    { q: 'What do you recommend?',
      answer: `Don't sign a lease yet. Start with a **3PL in Bengaluru** (pay per order, no set-up cost) stocking the top 20% of SKUs, which usually cover most orders.

- Measure actual freight per order, delivery time and conversion for 3–6 months.
- If the uplift is real and volume grows, move to your own warehouse with proven numbers.
- Risks to plan for: stock split badly between sites, transfers between warehouses, and two teams to manage.` }
  ],
  takeaways: [
    'Network decisions trade transport cost against inventory and fixed cost.',
    'Safety stock grows with the square root of the number of stocking points.',
    'Separate hard savings from estimated upside, and test the upside cheaply.'
  ],
  frameworks: ['network', 'unitecon', 'rop']
},
{
  id: 'packaging-oee',
  title: 'A line that\'s always running, and still 55% efficient',
  domain: 'Manufacturing',
  type: 'Diagnostic',
  level: 1,
  minutes: 20,
  hook: 'Everyone feels busy. OEE shows where nearly half the line\'s capacity goes.',
  board: [['900', 'Planned minutes'], ['100', 'Ideal packs a minute'], ['49,140', 'Good packs made']],
  brief: `A biscuit plant's packaging line runs two shifts. The plant manager says it's "always running" and wants a second line. The operations director asks you to measure how well the first line is used before anyone signs a purchase order.`,
  exhibits: [
    { title: 'Yesterday on the line', columns: ['Measure', 'Value'], rows: [
      ['Planned production time', '900 minutes'], ['Changeovers', '110 minutes'], ['Breakdowns', '50 minutes'], ['Waiting for material', '20 minutes'],
      ['Ideal rate', '100 packs a minute'], ['Packs produced', '50,400'], ['Packs rejected', '1,260']
    ]}
  ],
  questions: [
    { q: 'Calculate availability, performance, quality and OEE.',
      hint: 'Run time = planned time − all downtime.',
      answer: `- Run time = 900 − 180 = 720 minutes. **Availability** = 720 ÷ 900 = **80%**.
- **Performance** = 50,400 ÷ (720 × 100) = **70%**.
- **Quality** = (50,400 − 1,260) ÷ 50,400 = **97.5%**.
- **OEE** = 0.80 × 0.70 × 0.975 ≈ **54.6%**.` },
    { q: 'Turn the losses into packs. Which is biggest?',
      answer: `Ideal output = 900 × 100 = 90,000 packs. Good output = 49,140.

- Availability loss: 180 min × 100 = **18,000 packs**
- Performance loss: 72,000 − 50,400 = **21,600 packs**
- Quality loss: **1,260 packs**

Performance (slow running and minor stops) is the biggest loss, and it's the one nobody logs.` },
    { q: 'Where would you start, and what could it be worth?',
      answer: `- **Performance first:** watch the line for a full shift and log every minor stop and slow-down. Raising performance from 70% to 80% adds about 7,200 packs a day.
- **Changeovers next:** 110 minutes is large. SMED usually halves it, adding about 5,500 packs.

Together that's about 12,700 packs a day, roughly 25% more good output, before spending a rupee on a second line.` },
    { q: 'The plant manager wants to report changeovers as "planned" so OEE looks like 70%. Your response?',
      answer: `Excluding losses doesn't recover a single pack. OEE is for finding losses, not for scoring people. Keep changeovers inside the measure, agree one definition across plants, and track the trend, not the headline number.` }
  ],
  takeaways: [
    'OEE = availability × performance × quality. The lowest factor is the first place to look.',
    'Translate percentages into units. People act on packs, not percentages.',
    'Minor stops and slow running are usually invisible and usually the biggest loss.',
    'Prove the existing asset is well used before buying another one.'
  ],
  frameworks: ['oee', 'smed']
},
{
  id: 'plant-head-90-days',
  title: 'Day one as plant head',
  domain: 'Leadership',
  type: 'Open-ended',
  level: 3,
  minutes: 40,
  hook: 'OTIF is 68%, a customer has sent a formal warning, and the last plant head lasted eight months.',
  board: [['68%', 'OTIF against 95% contract'], ['34%', 'Operator attrition a year'], ['18%', 'Hours on overtime']],
  brief: `You have just been appointed plant head of a 400-person auto-components plant that supplies two car makers. On-time-in-full delivery is 68% against a contractual 95%. One customer has issued a formal warning. Overtime is 18% of hours and operator attrition is 34% a year. The previous plant head left after eight months.

The managing director wants your 90-day plan on Friday.`,
  exhibits: [
    { title: 'KPI snapshot', columns: ['KPI', 'Actual', 'Target'], rows: [
      ['OTIF', '68%', '95%'], ['First-pass yield', '91%', '97%'], ['OEE, press line (critical)', '49%', '75%'], ['Overtime', '18%', '5%'],
      ['Operator attrition', '34% a year', '15%'], ['Customer complaints last quarter', '23', 'Under 5']
    ]},
    { title: 'What people told you in week one', columns: ['Who', 'What they said'], rows: [
      ['Production manager', 'Planning changes the schedule every day.'], ['Planning', 'Sales confirms orders late and maintenance never tells us when presses are down.'],
      ['Quality', 'We find defects at final inspection, when it\'s too late.'], ['Operators (exit interviews)', 'Shifts change at short notice and no one listens.']
    ]}
  ],
  questions: [
    { q: 'What do you do in the first two weeks?',
      answer: `- **Contain the customer risk:** visit the customer who sent the warning in week one, agree a recovery plan and a weekly review.
- **See the work:** walk the floor on every shift, including nights. Talk to operators, not just managers.
- **Check the data:** split OTIF by customer, part and reason. Is it the press line, quality, planning or material?
- **Set a rhythm:** a short daily meeting at each level with the same few numbers.
- Make **no big structural changes** until you understand the plant.` },
    { q: 'Choose three priorities for 90 days and justify them.',
      answer: `- **Protect the customer:** dedicated capacity and 100% inspection on the warned customer's parts until OTIF recovers. Losing the account would end every other plan.
- **Stabilise the schedule:** freeze the plan 72 hours ahead, run a weekly sales and operations meeting, and plan maintenance windows into it. Schedule churn feeds overtime, missed deliveries and attrition at once.
- **Fix the press line:** at 49% OEE it is almost certainly the constraint behind OTIF. Basic maintenance routines and faster changeovers first.

Attrition is not a separate project: stable shifts and people being listened to come from the second priority.` },
    { q: 'What do you report to the MD every week?',
      answer: `Safety first, then:
- **Results:** OTIF by customer, complaints.
- **Drivers:** schedule adherence, press-line OEE, first-pass yield.
- **People:** overtime, absenteeism, attrition.

Show trends against a 90-day target path. Leading measures (schedule adherence, OEE) move before OTIF does, so they show whether the plan is working.` },
    { q: 'What would make you fail?',
      answer: `- Trying to fix everything at once.
- Spending all your time firefighting, with no time on the system.
- No visible quick wins, so the team decides you're just the next plant head passing through.
- Losing your managers by bypassing them.
- Surprising the MD. Manage expectations up as carefully as performance down.` }
  ],
  takeaways: [
    'Contain the customer risk first. Everything else needs the customer to stay.',
    'Many symptoms usually share a few root causes. Find them before acting.',
    'Pick three priorities and say no to the rest.',
    'Leading indicators show progress before the results do.'
  ],
  frameworks: ['rootcause', 'toc', 'issuetree']
}
];

// Label built-in practice cases transparently without modifying case content.
const BUILTIN_INDUSTRY = {
  'fan-bottleneck': 'Electrical Appliances',
  'spares-inventory': 'Automotive Aftermarket',
  'fan-market-size': 'Electrical Appliances',
  'warehouse-cutoff': 'E-commerce & Fulfilment',
  'revenue-up-profit-down': 'Consumer Goods',
  'make-or-buy': 'Industrial Manufacturing',
  'contact-centre': 'Financial Services / Ops',
  'second-warehouse': 'E-commerce & Logistics',
  'packaging-oee': 'FMCG Packaging',
  'plant-head-90-days': 'Industrial Manufacturing'
};
CASES.forEach(c => {
  if (!c.sourceType) c.sourceType = 'illustrative';
  if (!c.sourceNote) c.sourceNote = 'Illustrative practice case with constructed numbers for structured operations practice.';
  if (!c.industry) c.industry = BUILTIN_INDUSTRY[c.id] || c.domain;
});

const FRAMEWORKS = [
  { id: 'issuetree', name: 'Issue tree and MECE', when: 'Breaking any problem into parts you can analyse.',
    body: `Write the question at the top, then split it into branches that are **mutually exclusive** (no overlap) and **collectively exhaustive** (nothing missing).

- Profit = revenue − cost is a classic first split.
- Keep each level to 2–4 branches.
- Turn each branch into a hypothesis you can prove or disprove with data.

Watch out for branches that overlap, like "pricing" and "discounts" on the same level.` },
  { id: 'profittree', name: 'Profit tree and profit bridge', when: 'Profit moved and you need to know why.',
    body: `Profit = (price − variable cost) × volume − fixed cost.

To explain a change, build a bridge in this order:
- **Volume effect:** change in volume × old unit margin.
- **Price effect:** change in price × new volume.
- **Variable cost effect:** change in unit cost × new volume.
- **Fixed cost effect.**

Then segment it by customer, region or product. The average usually hides the answer.` },
  { id: 'unitecon', name: 'Unit economics and contribution', when: 'Pricing, customer, channel or investment decisions.',
    body: `Contribution per unit = price − variable cost. It is what each sale adds towards fixed costs and profit.

- Contribution margin % = contribution ÷ price.
- Break-even volume = fixed costs ÷ contribution per unit.
- Payback = investment ÷ extra contribution per period.

A customer with negative contribution loses more money the more you sell.` },
  { id: 'toc', name: 'Theory of Constraints', when: 'Output is too low and everyone looks busy.',
    body: `Five focusing steps:
- **Identify** the constraint: where work piles up and what's idle after it.
- **Exploit** it: never let it stop, never let it work on bad parts.
- **Subordinate** everything else to its pace (drum-buffer-rope).
- **Elevate** it: add capacity only once the first three are done.
- **Repeat:** the constraint will move.

An hour lost at the bottleneck is lost for the whole system. An hour saved elsewhere is a mirage.` },
  { id: 'littles', name: 'Little\'s Law', when: 'Linking WIP, throughput and lead time.',
    body: `**WIP = throughput × flow time**, on average and under stable conditions.

- 1,400 units in WIP at 720 a day = 1.9 days of flow time.
- Cut WIP and lead time falls, without anyone working faster.

It works for factories, warehouses, hospital wards and support tickets alike.` },
  { id: 'oee', name: 'OEE', when: 'Measuring how well a machine or line is used.',
    body: `OEE = availability × performance × quality.

- **Availability** = run time ÷ planned time (breakdowns, changeovers, waiting).
- **Performance** = actual output ÷ (run time × ideal rate) (slow running, minor stops).
- **Quality** = good units ÷ total units.

Convert each loss into units. World-class is often quoted around 85%. Many plants are at 40–60%.` },
  { id: 'smed', name: 'SMED (quick changeover)', when: 'Changeovers eat capacity or force big batches.',
    body: `- Film a changeover and list every step.
- Separate **internal** steps (machine must be stopped) from **external** ones (can be done while it runs).
- Move everything possible to external: pre-stage tools, materials and settings.
- Simplify what's left: quick clamps, standard heights, no adjustments.

Halving changeover time is common, and it lets you run smaller batches.` },
  { id: 'quality', name: 'Built-in quality (poka-yoke, jidoka)', when: 'Defects are found late or keep coming back.',
    body: `- **Poka-yoke:** design the process so the mistake can't be made (a jig that only fits one way).
- **Jidoka:** detect the abnormality and stop the process so the problem is fixed at source.
- Inspect at the point the defect is created, not at the end.

A defect removed before the bottleneck is the same as extra bottleneck capacity.` },
  { id: 'abc', name: 'ABC segmentation', when: 'Too many items to manage the same way.',
    body: `Rank items by annual value (or volume). Typically:
- **A:** ~10–20% of items, ~70–80% of value. Manage tightly.
- **B:** the middle.
- **C:** most of the items, a small share of value. Keep it simple and lean.

Combine with variability (XYZ) for a sharper policy. Review classes regularly.` },
  { id: 'rop', name: 'Reorder point and safety stock', when: 'Deciding when to order and how much buffer to hold.',
    body: `- **Reorder point** = demand during lead time + safety stock.
- **Safety stock** ≈ z × σ(daily demand) × √(lead time in days).
- z = 1.65 for about 95% service, 2.05 for about 98%.

Higher service costs disproportionately more stock. Shorter, more reliable lead times are often cheaper than buffers.` },
  { id: 'workingcapital', name: 'Working capital and inventory turns', when: 'Cash is tight or stock is piling up.',
    body: `- **Inventory turns** = annual COGS ÷ average inventory.
- **Days of inventory** = 365 ÷ turns.
- **Cash conversion cycle** = inventory days + receivable days − payable days.

Releasing stock frees cash once. Fixing the policy stops it coming back.` },
  { id: 'capacity', name: 'Capacity and utilisation', when: 'Staffing, queues and "can we handle the peak?"',
    body: `- **Workload** = volume × time per unit.
- **Capacity** = resources × available time × rate.
- Plan for the **peak**, not the average.
- Add **shrinkage** (breaks, training, absence) and leave headroom: queues explode as utilisation approaches 100%. About 80–85% is a common target where waiting matters.

Break labour time into its parts (walking, waiting, working) before adding labour.` },
  { id: 'makebuy', name: 'Make or buy (relevant cost)', when: 'Outsourcing, insourcing or dropping a product.',
    body: `- Compare the supplier price with **avoidable** costs only. Allocated fixed overhead usually stays.
- Add the **opportunity cost** of the capacity you free up.
- Weigh risk: quality, lead time, dependency, IP and the future price.

The costing system's "full cost" is rarely the decision cost.` },
  { id: 'network', name: 'Network design', when: 'Adding, closing or moving warehouses or plants.',
    body: `Trade-offs to quantify:
- **Transport:** shorter last mile versus more inbound transfers.
- **Inventory:** safety stock rises roughly with √(number of locations) (the square-root law).
- **Fixed cost:** rent, staff, systems.
- **Service:** delivery time and its effect on sales.

Pilot with a third-party warehouse before committing capital.` },
  { id: 'estimation', name: 'Market sizing and estimation', when: '"How many…?" questions in interviews and early analysis.',
    body: `- Choose a structure: top-down (population → users → units) or bottom-up (outlets × sales per outlet).
- For durables: replacement of installed base + new buyers.
- Segment where behaviour differs. Round hard so the maths stays easy.
- Sanity-check with a second method or a value check, and name the assumption that moves the answer most.` },
  { id: 'rootcause', name: 'Root cause: 5 whys and fishbone', when: 'A problem keeps coming back after it\'s "fixed".',
    body: `- **5 whys:** keep asking why until you reach a cause you can act on, usually a process or system, rarely a person.
- **Fishbone:** brainstorm causes under people, method, machine, material, measurement and environment, then test the likely ones with data.

Many symptoms often share a few root causes.` },
  { id: 'process', name: 'Process mapping and value stream', when: 'Understanding where time and effort go.',
    body: `- Walk the process and map every step, queue and handover.
- Record time per step and waiting time between steps.
- Mark each step as value-adding, necessary or waste.

In most processes the work itself is a small fraction of the total lead time. The rest is waiting.` }
];

const METHOD = [
  ['U', 'Understand', 'Business context, situation, constraints and objectives.'],
  ['N', 'Narrow', 'Problem statement and identification of the central business challenge.'],
  ['F', 'Find', 'Data analysis, findings, initial hypotheses and root cause analysis.'],
  ['O', 'Options', 'Alternative solutions, evaluation and trade-offs.'],
  ['L', 'Lay Out', 'Recommended solution, implementation plan and expected impact.'],
  ['D', 'Debrief', 'Key learnings, operational frameworks and reflections.']
];

const TERMS = [
  ['Throughput', 'Completed output per unit of time. Specify the system boundary and whether output is saleable.'],
  ['WIP', 'Work in progress: units started but not completed.'],
  ['Takt time', 'Available production time divided by customer demand.'],
  ['Cycle time', 'Time between successive completed units at a process, or time to complete a defined operation. State the convention.'],
  ['Lead time', 'Elapsed time from request to fulfilment.'],
  ['OEE', 'Availability × performance × quality.'],
  ['OTIF', 'Share of orders delivered on time and in full.'],
  ['Little\'s Law', 'Average WIP = average throughput × average flow time, under stable conditions.'],
  ['Safety stock', 'Inventory buffer against demand or replenishment uncertainty.'],
  ['Reorder point', 'Expected demand during lead time plus safety stock.'],
  ['SMED', 'A method to reduce changeover time by separating internal and external setup.'],
  ['Kanban', 'A signal controlling replenishment or work release.'],
  ['Jidoka', 'Detect abnormalities and stop or contain the process to build quality at source.'],
  ['Cost to serve', 'Cost of fulfilling a customer or channel\'s requirements.'],
  ['Contribution margin', 'Revenue less variable costs.'],
  ['Bottleneck', 'A resource or process limiting system throughput.'],
  ['First-pass yield', 'Proportion passing a process without rework.'],
  ['Pareto analysis', 'Prioritise categories by their contribution to a measured problem.'],
  ['Inventory turns', 'Annual cost of goods sold divided by average inventory.'],
  ['Shrinkage', 'Paid time when staff are unavailable for the core work: breaks, training, meetings, absence.'],
  ['Drum-buffer-rope', 'Scheduling to the pace of the constraint (drum), protecting it with a buffer, and releasing work at that pace (rope).'],
  ['S&OP', 'Sales and operations planning: a regular process that balances demand and supply plans.']
];
