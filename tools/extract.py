#!/usr/bin/env python3
"""Extract Hero Association workbook data into js/data.js for the club website.

Usage:
    pip install openpyxl
    python3 tools/extract.py path/to/HA_PORTING_VERSION.xlsx

Re-run whenever the workbook changes; it rewrites js/data.js in place.
The calculator templates near the bottom of this script (RSI tiers, split
factors, bench program percentages) are maintained here by hand — update
them if the workbook's tool sheets change.
"""
import json, datetime, collections, os, sys
import openpyxl

if len(sys.argv) < 2:
    sys.exit('usage: python3 tools/extract.py <workbook.xlsx>')
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'js', 'data.js')

wb = openpyxl.load_workbook(SRC, data_only=True)

def cell(ws, coord):
    return ws[coord].value

def fmt_time(t):
    # Race times entered as m:ss land in Excel as time(h=minutes, m=seconds)
    return '%d:%02d' % (t.hour, t.minute) if t.second == 0 else \
           '%d:%02d:%02d' % (t.hour, t.minute, t.second)

def clean(v):
    if v is None: return None
    if isinstance(v, datetime.datetime): return v.strftime('%Y-%m-%d')
    if isinstance(v, datetime.time): return fmt_time(v)
    if isinstance(v, str): return v.strip()
    if isinstance(v, float) and v == int(v): return int(v)
    return v

# ---------- Roster (Homepage) ----------
hp = wb['Homepage']
roster = []
for r in range(5, 21):
    name = clean(cell(hp, f'A{r}'))
    if not name: continue
    roster.append({
        'name': name,
        'id': clean(cell(hp, f'B{r}')),
        'goals': clean(cell(hp, f'C{r}')),
        'position': clean(cell(hp, f'E{r}')),
        'rank': clean(cell(hp, f'F{r}')),
        'startDate': clean(cell(hp, f'G{r}')),
        'hoursLogged': clean(cell(hp, f'H{r}')),
        'platforms': clean(cell(hp, f'I{r}')),
        'programs': clean(cell(hp, f'J{r}')),
        'classYear': clean(cell(hp, f'K{r}')),
        'school': clean(cell(hp, f'L{r}')),
    })

motto = clean(cell(hp, 'A2'))

# ---------- Records (Achievement Board) ----------
records = []
for r in range(33, 61):
    name = clean(cell(hp, f'A{r}'))
    if not name: continue
    rec_val = cell(hp, f'B{r}')
    if isinstance(rec_val, datetime.time):
        rec_val = fmt_time(rec_val)
    date = cell(hp, f'F{r}')
    date = date.strftime('%Y-%m-%d') if isinstance(date, datetime.datetime) else None
    records.append({
        'name': name,
        'record': clean(rec_val),
        'holder': clean(cell(hp, f'C{r}')),
        'type': (clean(cell(hp, f'D{r}')) or 'Other').strip(),
        'evidence': clean(cell(hp, f'E{r}')),
        'date': date,
    })

# ---------- Member benchmarks ----------
benchmarks = []
for r in range(33, 45):
    m = clean(cell(hp, f'I{r}'))
    if not m: continue
    mile = cell(hp, f'M{r}')
    mile = fmt_time(mile) if isinstance(mile, datetime.time) else clean(mile)
    benchmarks.append({
        'member': m,
        'pullUps': clean(cell(hp, f'J{r}')),
        'pushUps': clean(cell(hp, f'K{r}')),
        'muscleUps': clean(cell(hp, f'L{r}')),
        'mile': mile,
    })

# ---------- Programs ----------
pg = wb['Official Programs in Use']
programs = []
for r in range(3, 20):
    name = clean(cell(pg, f'A{r}'))
    if not name: continue
    programs.append({
        'name': name,
        'origin': clean(cell(pg, f'B{r}')),
        'link': clean(cell(pg, f'C{r}')),
        'purpose': clean(cell(pg, f'D{r}')),
        'creator': clean(cell(pg, f'E{r}')),
        'trainers': clean(cell(pg, f'F{r}')),
        'notes': clean(cell(pg, f'G{r}')),
        'monsterRank': clean(cell(pg, f'H{r}')),
        'finalized': clean(cell(pg, f'I{r}')),
        'estHours': clean(cell(pg, f'J{r}')),
        'abbr': clean(cell(pg, f'K{r}')),
    })
programsNote = clean(cell(pg, 'A20'))

# ---------- 001 Progress Page ----------
pp = wb['C. TORREZ | Progress Page']
progress001 = []
for r in range(2, 15):
    name = clean(cell(pp, f'A{r}'))
    if not name: continue
    progress001.append({
        'program': name,
        'status': clean(cell(pp, f'B{r}')),
        'hours': clean(cell(pp, f'C{r}')),
        'startDate': clean(cell(pp, f'F{r}')),
        'endDate': clean(cell(pp, f'G{r}')),
        'favorite': clean(cell(pp, f'H{r}')),
        'summary': clean(cell(pp, f'I{r}')),
    })

# ---------- E1RM logs ----------
def extract_e1rm(sheet, metrics, notes_rows=(2, 25)):
    ws = wb[sheet]
    entries = []
    r = 2
    empties = 0
    while r <= ws.max_row and empties < 3:
        label = cell(ws, f'A{r}')
        if label is None:
            empties += 1; r += 1; continue
        empties = 0
        if isinstance(label, datetime.datetime):
            key = label.strftime('%Y-%m')
        else:
            key = str(label).strip()
        vals = {}
        for col, mkey in metrics:
            v = cell(ws, f'{col}{r}')
            if v is not None:
                vals[mkey] = clean(v)
        entries.append({'month': key, **vals})
        r += 1
    notes = []
    for rr in range(notes_rows[0], notes_rows[1]):
        v = clean(cell(ws, f'J{rr}'))
        if v and v != 'Notes:': notes.append(v)
    return entries, notes

METRIC_DEFS = {
    '001': {
        'sheet': '001 E1RM Log ',
        'metrics': [('B', 'bench'), ('C', 'squat'), ('D', 'deadlift'), ('E', 'fly10m'), ('F', 'vert'), ('G', 'topSpeed')],
        'metricMeta': {
            'bench':    {'label': 'Bench Press', 'unit': 'lb', 'betterIs': 'up'},
            'squat':    {'label': 'Squat', 'unit': 'lb', 'betterIs': 'up'},
            'deadlift': {'label': 'Deadlift', 'unit': 'lb', 'betterIs': 'up'},
            'fly10m':   {'label': '10m Fly', 'unit': 's', 'betterIs': 'down'},
            'vert':     {'label': 'Vertical Jump', 'unit': 'in', 'betterIs': 'up'},
            'topSpeed': {'label': 'Top Speed', 'unit': 'mph', 'betterIs': 'up'},
        },
    },
    '002': {
        'sheet': '002 E1RM Log ',
        'metrics': [('B', 'bench'), ('C', 'squat'), ('D', 'deadlift'), ('E', 'fly10m')],
        'metricMeta': {
            'bench':    {'label': 'Bench Press', 'unit': 'lb', 'betterIs': 'up'},
            'squat':    {'label': 'Squat', 'unit': 'lb', 'betterIs': 'up'},
            'deadlift': {'label': 'Deadlift', 'unit': 'lb', 'betterIs': 'up'},
            'fly10m':   {'label': '10m Fly', 'unit': 's', 'betterIs': 'down'},
        },
    },
    '009': {
        'sheet': '009 E1RM Log ',
        'metrics': [('B', 'bench'), ('C', 'squat'), ('D', 'deadlift')],
        'metricMeta': {
            'bench':    {'label': 'Bench Press', 'unit': 'lb', 'betterIs': 'up'},
            'squat':    {'label': 'Squat', 'unit': 'lb', 'betterIs': 'up'},
            'deadlift': {'label': 'Deadlift', 'unit': 'lb', 'betterIs': 'up'},
        },
    },
    '014': {
        'sheet': '014 E1RM Log ',
        'metrics': [('B', 'fvp30m'), ('C', 'dash40y'), ('D', 'vert')],
        'metricMeta': {
            'fvp30m':  {'label': '30m FVP', 'unit': 's', 'betterIs': 'down'},
            'dash40y': {'label': '40y Dash', 'unit': 's', 'betterIs': 'down'},
            'vert':    {'label': 'Vertical Jump', 'unit': 'in', 'betterIs': 'up'},
        },
    },
}

e1rmLogs = {}
for aid, spec in METRIC_DEFS.items():
    entries, notes = extract_e1rm(spec['sheet'], spec['metrics'])
    # drop trailing all-empty date rows
    while entries and all(k == 'month' for k in entries[-1]):
        entries.pop()
    e1rmLogs[aid] = {'metricMeta': spec['metricMeta'], 'entries': entries, 'notes': notes}

# ---------- Training history (compact) ----------
def extract_history(sheet):
    ws = wb[sheet]
    progs, exs, units = [], [], []
    pidx, eidx, uidx = {}, {}, {}
    rows = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        prog, date, week, day, ex, st, wt, unit, reps = row[:9]
        if prog is None and ex is None: continue
        prog = (str(prog).strip() if prog else '?')
        ex = (str(ex).strip() if ex else '?')
        unit = (str(unit).strip() if unit else 'lb')
        if prog not in pidx: pidx[prog] = len(progs); progs.append(prog)
        if ex not in eidx: eidx[ex] = len(exs); exs.append(ex)
        if unit not in uidx: uidx[unit] = len(units); units.append(unit)
        d = date.strftime('%Y-%m-%d') if isinstance(date, datetime.datetime) else None
        wk = int(str(week).replace('Week', '').strip()) if week and 'Week' in str(week) else None
        dy = int(str(day).replace('Day', '').strip()) if day and 'Day' in str(day) else None
        rows.append([pidx[prog], d, wk, dy, eidx[ex], clean(st), clean(wt), uidx[unit], clean(reps)])
    rows.sort(key=lambda x: (x[1] or ''))
    return {'programs': progs, 'exercises': exs, 'units': units,
            'columns': ['program', 'date', 'week', 'day', 'exercise', 'set', 'weight', 'unit', 'reps'],
            'rows': rows}

history = {
    '001': extract_history('001 HISTORY COMPLETE'),
    '002': extract_history('002 HISTORY COMPLETE'),
}

# ---------- RSI example ----------
rsiExample = []
ws = wb['RSI ']
for r in range(3, 13):
    ct, at = cell(ws, f'E{r}'), cell(ws, f'F{r}')
    if ct and at: rsiExample.append({'contact': clean(ct), 'air': clean(at)})

data = {
    'meta': {
        'clubName': 'Hero Association',
        'motto': motto,
        'archiveNote': clean(cell(wb['Navigation Panel'], 'B19')),
        'sourceFile': 'HA_PORTING_VERSION.xlsx',
        'generated': datetime.date.today().isoformat(),
    },
    'roster': roster,
    'records': records,
    'benchmarks': benchmarks,
    'programs': programs,
    'programsNote': programsNote,
    'progressPages': {'001': progress001},
    'e1rmLogs': e1rmLogs,
    'history': history,
    'tools': {
        'oneRepMax': {
            'title': '1RM Calculator',
            'intro': "Enter a set you actually completed — the weight and how many reps you got — "
                     "to estimate your one-rep max. Epley is the club's primary formula and matches "
                     'the estimate on the Athlete Progress tab. Use the percentage table to set '
                     'working weights for our percentage-based programs.',
            'emptyNote': 'Enter the weight and reps you lifted to estimate your 1RM.',
            # Above this rep count the view flags the estimate as NRE.
            'repLimit': 10,
            'caveatNote': 'Past 10 reps the rep-max formulas drift apart and lose accuracy. '
                          'Treat this as NRE — no reliable estimate — the same flag the E1RM '
                          'archive uses. Retest with a heavier set of 5 reps or fewer for a '
                          'number you can program against.',
            # Training percentages off the estimate, with the rep range each
            # is typically programmed for. Tune to club standards as needed.
            'percentages': [
                {'pct': 1.00, 'reps': '1'},
                {'pct': 0.95, 'reps': '2'},
                {'pct': 0.90, 'reps': '3-4'},
                {'pct': 0.85, 'reps': '5-6'},
                {'pct': 0.80, 'reps': '7-8'},
                {'pct': 0.75, 'reps': '8-10'},
                {'pct': 0.70, 'reps': '10-12'},
                {'pct': 0.65, 'reps': '12-15'},
                {'pct': 0.60, 'reps': '15-20'},
            ],
        },
        'rpe': {
            'title': 'RPE Calculator',
            'intro': 'RPE is how hard a set felt: 10 means nothing left in the tank, 8 means about two '
                     "more reps were available. The club's reference scale maps each reps-and-RPE pair "
                     'to a percentage of your 1RM. Pick a direction below.',
            'emptyNoteEstimate': 'Enter the weight you lifted, then pick the reps and RPE of that set.',
            'emptyNotePrescribe': 'Enter your 1RM, then pick the reps and RPE you want to train at.',
            'nreNote': 'The printed scale stops short there. Choose a lower rep count or a higher RPE.',
            'epleyNote': 'Expect this to differ by a few percent from the Epley estimates on the Athlete '
                         'Progress tab and in the 1RM calculator above. RPE and Epley are different '
                         'models, so they will not agree exactly — neither tab is wrong when they disagree.',
            'roundNote': 'Rounded to the nearest 5 lb for plate loading. The 10-week bench program tells '
                         'lifters to round up to the next available plate at their gym.',
            'chartNote': 'Percentages are reproduced exactly as printed on the club reference scale, '
                         'including its quirks: RPE 5 and 5.5 are identical rows, and RPE 8 at 7 reps '
                         'reads 78% — above RPE 8.5’s 77% at the same reps. Values are club-configurable '
                         'in js/data.js.',
            'roundTo': 5,
            # Percentage of 1RM indexed by reps 1-12; None = the scale prints no
            # value there and the view reports NRE. Transcribed from the club's
            # printed RPE reference scale — reproduced as-is, quirks included.
            'scale': [
                {'rpe': 10,  'pct': [100, 96, 92, 89, 86, 84, 81, 79, 76, 74, 72, 70]},
                {'rpe': 9.5, 'pct': [98, 94, 91, 88, 85, 82, 80, 77, 75, 73, 71, None]},
                {'rpe': 9,   'pct': [96, 92, 89, 86, 84, 81, 79, 76, 74, 72, 70, None]},
                {'rpe': 8.5, 'pct': [94, 91, 88, 85, 82, 80, 77, 75, 73, 71, None, None]},
                {'rpe': 8,   'pct': [92, 89, 86, 84, 81, 79, 78, 74, 72, 70, None, None]},
                {'rpe': 7.5, 'pct': [91, 88, 85, 82, 80, 77, 75, 73, 71, 69, None, None]},
                {'rpe': 7,   'pct': [89, 86, 84, 81, 79, 76, 74, 72, 70, 68, None, None]},
                {'rpe': 6.5, 'pct': [88, 85, 82, 80, 77, 75, 74, 72, 69, 67, None, None]},
                {'rpe': 6,   'pct': [86, 84, 81, 79, 76, 74, 73, 71, 68, 66, None, None]},
                {'rpe': 5.5, 'pct': [85, 82, 80, 77, 75, 73, 72, 70, 67, 65, None, None]},
                {'rpe': 5,   'pct': [85, 82, 80, 77, 75, 73, 72, 70, 67, 65, None, None]},
                {'rpe': 4.5, 'pct': [84, 81, 79, 76, 74, 72, 71, 69, 67, 65, None, None]},
                {'rpe': 4,   'pct': [83, 81, 79, 75, 74, 71, 71, 69, 66, 64, None, None]},
            ],
        },
        'rsi': {
            'example': rsiExample,
            # Score tiers for the 5-10 RSI test (air time / contact time).
            # Tune these thresholds to club standards as needed.
            'tiers': [
                {'max': 2.0, 'label': 'Low'},
                {'max': 2.5, 'label': 'Moderate'},
                {'max': 3.0, 'label': 'Good'},
                {'max': None, 'label': 'Amazing'},
            ],
        },
        'splitTimes': {
            # factor: multiply PB by factor; divisor: divide PB
            'calcs': [
                {'id': '150', 'title': '150m Reps', 'input': 'Current 100m PB',
                 'output': 'Your 100m split of your 150m should be', 'factor': 1.03},
                {'id': '250', 'title': '250m Reps', 'input': 'Current 200m PB',
                 'output': 'Your 200m split of your 250m should be', 'factor': 1.03},
                {'id': '200', 'title': '200m Reps', 'input': 'Current 400m PB',
                 'output': 'Your 200m sprint should be faster than', 'factor': 0.5},
                {'id': '50', 'title': '50m Reps', 'input': 'Current 100m PB',
                 'output': 'Your 50m sprints should be faster than', 'factor': 0.5},
            ],
            'faq': [
                ['How much rest time?', 'Enough to run splits above. The rest time will be VERY long.'],
                ['What day of the week?', "Towards the end of the week, AFTER you've already done Top Speed work."],
                ['When to start?', '6 weeks before your final competition.'],
                ['How many?', 'Start with one rep at first. You can do 2-3 for most people.'],
                ['How often?', 'Once per week, working on Top Speed is more important.'],
            ],
        },
        'benchProgram': {
            'title': '10-Week Bench Program',
            'credit': 'Cooper Torrez, Roberto Zoni, Joseph Tumbarello',
            'goalNote': 'Goal should be 10-15 lbs more than your current max! Round all weight up to the next available plate at your gym.',
            'heavyWeeks': [
                {'week': 1,  'sets': [[0.75, 5, 3], [0.63, 10, 2]]},
                {'week': 2,  'sets': [[0.775, 5, 3], [0.65, 10, 2]]},
                {'week': 3,  'sets': [[0.80, 4, 3], [0.67, 8, 2]]},
                {'week': 4,  'sets': [[0.825, 4, 3], [0.69, 8, 2]]},
                {'week': 5,  'sets': [[0.85, 3, 3], [0.71, 5, 3]]},
                {'week': 6,  'sets': [[0.875, 3, 3], [0.73, 5, 3]]},
                {'week': 7,  'sets': [[0.90, 2, 2], [0.75, 3, 3]]},
                {'week': 8,  'sets': [[0.925, 2, 2], [0.77, 3, 3]]},
                {'week': 9,  'sets': [[0.95, 1, 2], [0.79, 2, 3]]},
                {'week': 10, 'sets': [[0.85, 1, 1], [0.93, 1, 1], [1.0, 1, 1]], 'peaking': True},
            ],
            'volumeWeeks': [
                {'week': 1,  'sets': [[0.57, 15, 1], [0.43, 20, 2]]},
                {'week': 2,  'sets': [[0.59, 15, 1], [0.45, 20, 2]]},
                {'week': 3,  'sets': [[0.61, 15, 1], [0.47, 20, 2]]},
                {'week': 4,  'sets': [[0.63, 15, 1], [0.49, 20, 2]]},
                {'week': 5,  'sets': [[0.65, 15, 1], [0.51, 20, 2]]},
                {'week': 6,  'sets': [[0.67, 12, 1], [0.53, 15, 3]]},
                {'week': 7,  'sets': [[0.69, 12, 1], [0.55, 15, 3]]},
                {'week': 8,  'sets': [[0.71, 10, 1], [0.57, 15, 2]]},
                {'week': 9,  'sets': [[0.73, 10, 1], [0.59, 15, 2]]},
                {'week': 10, 'sets': [[0.75, 8, 1], [0.61, 15, 2]]},
            ],
            'peakingNote': 'If you have one more rep left in the tank, feel free to take a 4th single 15 lbs higher.',
            'accessories': {
                'Heavy Day Bench Accessories': [
                    ['Tricep Pushdowns', 12, 4, '1 min'],
                    ['Rear Delt Pec Dec', 12, 4, '1 min'],
                    ['Incline Y Delt Raise', 12, 4, '1 min'],
                ],
                'Higher-Rep Day Accessories': [
                    ['Incline Dumbbell Press', 12, 4, '1 min'],
                    ['Dumbbell Skull Crushers', 12, 4, '1 min'],
                    ['Incline Side Delt Raise', 12, 4, '1 min'],
                ],
                'Back Day': [
                    ['Chest Supported Row Machine', 6, 6, '75 seconds'],
                    ['— then 70% of your top set to failure', None, 1, 'as needed'],
                    ['Neutral Grip Pulldowns', 15, 4, '1 min'],
                    ['Seated Cable Row (straight bar, bench grip)', 10, 4, '1 min'],
                    ['Straight Arm Pulldowns', 15, 4, '1 min'],
                    ['Kelso Shrugs', 10, 4, '1-2 mins'],
                    ['Dumbbell Hammer Curls', 12, 4, '1-2 mins'],
                ],
            },
            'rpeNote': 'Accessories: Set 1 is 6/10 difficulty, Set 2 is 7/10, Set 3 is 8/10, Set 4 is 9/10. Chest Supported Row: Sets 1-6 climb from 4/10 to 9/10, then Set 6 weight x 70% for the final.',
        },
    },
}

with open(OUT, 'w') as f:
    f.write('/* ============================================================\n')
    f.write('   Hero Association - Data Module (generated from %s)\n' % data['meta']['sourceFile'])
    f.write('   Regenerate with tools/extract.py, or edit sections by hand.\n')
    f.write('   Everything the site renders comes from window.HA_DATA.\n')
    f.write('   ============================================================ */\n')
    f.write('window.HA_DATA = {\n')
    keys = list(data.keys())
    for i, k in enumerate(keys):
        f.write('"%s": ' % k)
        if k == 'history':
            # compact: one line per set row to keep the file diff-able but small
            f.write('{\n')
            for j, (aid, h) in enumerate(data['history'].items()):
                f.write(' "%s": {\n' % aid)
                for fld in ('programs', 'exercises', 'units', 'columns'):
                    f.write('  "%s": %s,\n' % (fld, json.dumps(h[fld], ensure_ascii=False)))
                f.write('  "rows": [\n')
                f.write(',\n'.join('   ' + json.dumps(r, separators=(',', ':')) for r in h['rows']))
                f.write('\n  ]\n }%s\n' % (',' if j < len(data['history']) - 1 else ''))
            f.write('}')
        else:
            json.dump(data[k], f, indent=1, ensure_ascii=False)
        f.write(',\n' if i < len(keys) - 1 else '\n')
    f.write('};\n')

import os
print('written', OUT, os.path.getsize(OUT), 'bytes')
print('roster:', len(roster), 'records:', len(records), 'programs:', len(programs))
for k, v in e1rmLogs.items():
    print('e1rm', k, len(v['entries']), 'entries')
for k, v in history.items():
    print('history', k, len(v['rows']), 'rows')
