"""Builds index.html from index.template.html: pastes each kit fragment and rewrites its sample text to UNFOLD's."""
import json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
UI = ROOT / 'assets' / 'ui'
frag = lambda n: (UI / n / 'fragment.html').read_text(encoding='utf-8')


def sub(html, pairs):
    for a, b in pairs:
        if a not in html:
            raise SystemExit(f'not found in fragment: {a[:60]}')
        html = html.replace(a, b)
    return html


# --- window: the case list ---
win = frag('window')
win = re.sub(r'<svg class="ui-brand".*?</svg>', '', win, flags=re.S)
win = sub(win, [
    ('data-open="Open" data-work="Working" data-done="Replied"', 'data-open="New" data-work="In progress" data-done="Done"'),
    ('Support <i>/</i> <b>Open</b>', 'Cases <i>/</i> <b>All</b>'),
    ('Open<em>24</em>', 'All<em>10</em>'), ('Mine<em>6</em>', 'In progress<em>1</em>'), ('Waiting<em>3</em>', 'Done<em>2</em>'),
    ('</svg>Solved</span>', '</svg>Your cases</span>'), ('<span class="ui-win__label">Views</span>', '<span class="ui-win__label">Areas</span>'),
    ('#</span>Refunds', '#</span>Manufacturing'), ('#</span>Shipping', '#</span>Supply chain'),
    ('<span>Customer</span><span>Subject</span><span>Status</span><span>Age</span>', '<span>Case</span><span>Area</span><span>Status</span><span>Time</span>'),
])
rows = [
    ('MF', 1, 'When more production creates less output', 'Manufacturing, diagnostic', 'Done', ' is-done', '25 min'),
    ('IN', 3, 'Drowning in stock', 'Inventory, diagnostic', 'New', '', '30 min'),
    ('ST', 4, "How many ceiling fans does India buy?", 'Strategy, estimation', 'New', '', '15 min'),
    ('SC', 2, 'Sale day, and 800 orders miss the courier', 'Supply chain, decision', 'New', '', '25 min'),
    ('CM', 5, 'Revenue up 18%, profit down 84%', 'Commercial, diagnostic', 'New', '', '30 min'),
    ('PR', 3, 'The supplier is ₹40 cheaper. Or is it?', 'Procurement, decision', 'In progress', ' is-you', '20 min'),
    ('SO', 4, '“Fourteen agents is plenty”', 'Service operations, diagnostic', 'New', '', '30 min'),
    ('SC', 2, 'Should we open a warehouse in Bengaluru?', 'Supply chain, decision', 'New', '', '30 min'),
    ('MF', 1, "A line that's always running, and still 55% efficient", 'Manufacturing, diagnostic', 'Done', ' is-done', '20 min'),
    ('LD', 5, 'Day one as plant head', 'Leadership, open-ended', 'New', '', '40 min'),
]
li = ''.join(f'\n        <li class="ui-win__row" data-row><span class="ui-avatar" data-tone="{t}">{a}</span><span class="ui-win__who">{w}</span><span class="ui-win__sub">{s}</span><span class="ui-win__st{c}" data-st>{st}</span><span class="ui-win__age">{m}</span></li>' for a, t, w, s, st, c, m in rows)
win = re.sub(r'<ul class="ui-win__rows">.*?</ul>', '<ul class="ui-win__rows">' + li + '\n      </ul>', win, flags=re.S)

# --- doc: the open case's brief ---
doc = frag('doc')
doc = re.sub(r'<article class="ui-doc__page">.*?</article>', '''<article class="ui-doc__page">
    <div class="ui-doc__label">Case 06, procurement, 20 minutes</div>
    <div class="ui-doc__title">The supplier is ₹40 cheaper. Or is it?</div>
    <div class="ui-doc__text">Nila Pumps makes 50,000 impeller housings a year on its own casting line. The costing system says each one <mark class="ui-doc__mark is-on">costs ₹240</mark>.</div>
    <div class="ui-doc__text">A supplier has quoted ₹200 delivered on a two-year contract. The CFO wants to switch: <mark class="ui-doc__mark" data-kind="Question 1" data-msg="Is the supplier really cheaper? Count only the costs that go if you stop." data-where="Hint, question 1">“That’s ₹20 lakh a year saved.”</mark></div>
    <div class="ui-doc__text">Fixed overhead of ₹30 lakh a year is spread across the housings. Only a shift supervisor, at ₹7.5 lakh a year, would go if production stopped.</div>
    <div class="ui-doc__text">The freed line could make a new valve body, worth ₹8 lakh a year of contribution.</div>
    <div class="ui-doc__text">Exhibit 1 splits the ₹240 into material, labour, variable overhead and allocated fixed overhead.</div>
  </article>''', doc, flags=re.S)
doc = sub(doc, [
    ('<span data-doc-kind>Conflict</span>', '<span data-doc-kind>Exhibit 1</span>'),
    ('Clause 4 says 30 days; the FAQ says 14.', '₹60 of the ₹240 is allocated fixed overhead.'),
    ('Help center, Returns FAQ', 'In-house cost per housing'),
])

# --- search: step 1 ---
search = frag('search')
search = sub(search, [
    ('<span data-search-q>invoice march</span>', '<span data-search-q>inventory</span>'),
    ('<div class="ui-search__group">Files</div>', '<div class="ui-search__group">Cases and frameworks</div>'),
    ('<b>Invoice</b> 2041, <b>March</b></span><span class="ui-search__m">PDF', 'Drowning in stock</span><span class="ui-search__m">Case'),
    ('<b>Invoice</b>s sent in <b>March</b></span><span class="ui-search__m">Sheet', 'A warehouse in Bengaluru?</span><span class="ui-search__m">Case'),
    ('Re: <b>March</b> <b>invoice</b> from Holm</span><span class="ui-search__m">Mail', 'Reorder point</span><span class="ui-search__m">Framework'),
])

# --- checklist: step 2 ---
check = frag('checklist')
check = sub(check, [
    ('<div class="ui-title">Launch checklist</div>', '<div class="ui-title">Make or buy, 08:42 of 20:00</div>'),
    ('2 of 5', '2 of 4'), ('--k:0.4', '--k:0.5'),
    ('Connect your domain', 'Is the supplier really cheaper?'),
    ('Import 1,200 contacts', 'Does the valve body change it?'),
    ('Write the welcome email', 'Which risks would you weigh?'),
    ('Send a test to yourself', 'What do you tell the CFO?'),
])
check = re.sub(r'\s*<li class="ui-check">(?:(?!</li>).)*Schedule for Monday 9:00</span></li>', '', check, flags=re.S)

# --- stat: step 3 ---
stat = frag('stat')
stat = sub(stat, [
    ('data-from="61" data-to="68" data-suffix="%"', 'data-from="42" data-to="58" data-suffix="%"'),
    ('Solved without a person', 'Answers marked Nailed'),
    ('Last 14 days', 'Last 10 cases'),
    ('>68%<', '>58%<'), ('7 pts', '16 pts'), ('vs. the 14 days before', 'against your first ten'),
    ('<span>Oct 18</span><span>Oct 25</span><span>Today</span>', '<span>Case 1</span><span>Case 7</span><span>Case 14</span>'),
])

# --- chat: brain gym ---
chat = frag('chat')
chat = sub(chat, [
    ('<div class="ui-title">Relay</div>', '<div class="ui-title">Brain gym</div>'),
    ('<span class="ui-chat__online">Online</span>', '<span class="ui-chat__online">Unit economics set</span>'),
    ('<div class="ui-chat__day">Today, 9:41</div>', '<div class="ui-chat__day">Question 4 of 10: price ₹450, variable cost ₹270. What is the margin?</div>'),
    ('Can I change the address on order #4821?', '40%'),
    ('Yes, it has not shipped yet. I changed it to <b>14 Rue Oberkampf, Paris</b>.', 'Right, in 9 seconds. Contribution is ₹180 on a ₹450 price, so the margin is <b>40%</b>.'),
    ('Order #4821</span>', 'Contribution margin</span>'), ('Changing an order</span>', '4 of 4 so far</span>'),
    ('Great, thank you!', 'Next question'), ('Write a message', 'Type your answer'),
])

# --- files: studio ---
files = frag('files')
files = sub(files, [('data-reading="Reading {n} of {total}"', 'data-reading="Reading {n} of {total}"'), ('6 files read', '4 files read')])
pdf_icon = re.search(r'(<span class="ui-file__icon"><svg.*?</svg></span>)', files, flags=re.S).group(1)
check_icon = re.search(r'(<span class="ui-file__check">.*?</span>)', files, flags=re.S).group(1)
tiles = [('Canteen queue.docx', 'Word'), ('Pune DC delays.txt', 'Text'), ('Case template.docx', 'Word'), ('My cases.json', 'JSON')]
grid = ''.join(f'\n    <li class="ui-file is-done">\n      {pdf_icon}\n      <span class="ui-file__name">{n}</span>\n      <span class="ui-file__kind">{k}</span>\n      <span class="ui-file__bar"><i></i></span>\n      {check_icon}\n    </li>' for n, k in tiles)
files = re.sub(r'<ul class="ui-files__grid">.*</ul>', '<ul class="ui-files__grid">' + grid + '\n  </ul>', files, flags=re.S)

# --- notify: a case each day ---
note = frag('notify')
note = sub(note, [
    ('Relay handed you a conversation<time>now</time>', "Today's case<time>now</time>"),
    ('Tom Keller asks for a refund over &euro;500', 'The supplier is ₹40 cheaper. Or is it? 20 min'),
    ('<span class="ui-avatar ui-note__av" data-tone="5">AR</span>', '<span class="ui-avatar ui-note__av" data-tone="2">CM</span>'),
    ('Ana Ruiz took over<time>4m</time>', 'Yesterday<time>1d</time>'),
    ('Order #4790, arrived damaged', 'Revenue up 18%, profit down 84%'),
    ('18 conversations solved<time>12m</time>', 'Set finished<time>1d</time>'),
    ('In the last hour, none reopened', 'Mixed warm-up, 8 of 10 in 4 min 12 s'),
])

tree = {
    "layout": "tree", "motion": {"pulse": "none"},
    "alt": "A profit tree: profit fell from 5.0 to 0.79 crore rupees; volume added 4.2 crore, while price, variable cost and fixed cost took away 4.99, 1.92 and 1.5 crore.",
    "root": {"label": "Profit ₹5.0 to ₹0.79 Cr", "icon": "ui:layers", "children": [
        {"label": "Volume", "icon": "ui:package", "children": [{"label": "+₹4.2 Cr", "done": True}]},
        {"label": "Price", "icon": "ui:receipt", "children": [{"label": "−₹4.99 Cr", "done": True}]},
        {"label": "Costs", "icon": "ui:credit-card", "children": [{"label": "Variable −₹1.92 Cr", "done": True}, {"label": "Fixed −₹1.5 Cr", "done": True}]},
    ]},
}

css = ''.join(f'<link rel="stylesheet" href="assets/ui/{n}/fragment.css">\n' for n in ['window', 'doc', 'search', 'checklist', 'stat', 'chat', 'files', 'notify'])
page = (ROOT / '.taste-skill' / 'index.template.html').read_text(encoding='utf-8')
for k, v in {'FRAGMENT_CSS': css.rstrip(), 'WINDOW': win, 'DOC': doc, 'SEARCH': search, 'CHECKLIST': check, 'STAT': stat,
             'CHAT': chat, 'FILES': files, 'NOTIFY': note, 'TREE': json.dumps(tree, ensure_ascii=False)}.items():
    page = page.replace('{{' + k + '}}', v)
assert '{{' not in page, re.findall(r'\{\{\w+\}\}', page)
(ROOT / 'index.html').write_text(page, encoding='utf-8')
print('index.html written', len(page))
