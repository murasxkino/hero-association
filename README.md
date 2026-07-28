# Hero Association — Club Website

A static, dependency-free website for the Hero Association strength & speed club.
It organizes everything from the club workbook (`HA_PORTING_VERSION.xlsx`) into
a tabbed interface: roster, athlete growth reports, the achievement board, the
official program catalogue, and interactive training calculators.

> *"Powers are earned, not given. Strength is used responsibly and in service of others."*

## Running it

No build step, no server-side code, no external dependencies. Either:

- open `index.html` directly in a browser, or
- serve the folder statically (`python3 -m http.server` from this directory), or
- point GitHub Pages at this folder.

## Tabs

| Tab | What it shows |
|---|---|
| **Dashboard** | Club KPIs, the motto, #001's big-three progression chart, record highlights |
| **Roster** | Searchable/sortable member table with Hero Rank filters; names link to progress pages |
| **Athlete Progress** | Per-athlete monthly E1RM charts, deltas since baseline, program journey, and a full training-history explorer (5,600+ logged sets) |
| **Achievement Board** | Every club record filterable by type, plus member bodyweight benchmarks |
| **Programs** | The official program catalogue, filterable by Monster Rank |
| **Tools** | Five calculators: 1RM estimator with training percentages, RPE calculator (1RM from a set, or a working weight from a target RPE), 5-10 RSI calculator, speed-endurance split calculator, 10-week bench program generator |

## Project structure

```
hero-association repo root
├── index.html            # shell: header, tab nav, script includes
├── css/styles.css        # all styling; theme tokens at the top
├── js/
│   ├── data.js           # ALL club data (generated — see below)
│   ├── charts.js         # dependency-free SVG line charts w/ tooltips
│   ├── app.js            # hash router, DOM helpers, theme toggle
│   └── views/            # one file per tab
│       ├── dashboard.js
│       ├── roster.js
│       ├── progress.js
│       ├── records.js
│       ├── programs.js
│       └── tools.js
└── tools/extract.py      # regenerates js/data.js from the workbook
```

## Making changes

**Everything the site renders comes from `window.HA_DATA` in `js/data.js`.**
There are two ways to update it:

1. **Regenerate from the workbook** (preferred when the spreadsheet is the
   source of truth):
   ```bash
   pip install openpyxl
   python3 tools/extract.py path/to/HA_PORTING_VERSION.xlsx
   ```
2. **Edit `js/data.js` by hand** — the roster, records, programs, and tool
   sections are formatted for readability. Add a roster row, a record card, or
   a program entry by copying an existing object.

Common tasks:

- **Add an athlete**: add a row to `roster`. To give them a progress page, add
  an entry under `e1rmLogs` keyed by their number (e.g. `"005"`) with
  `metricMeta` (which metrics they track) and `entries` (one object per month).
  The Progress tab picks them up automatically.
- **Add a new tab**: create `js/views/<name>.js` registering
  `HA.views.<name> = { render: fn }`, add its `<script>` tag to `index.html`,
  and add a nav link with `data-tab="<name>"`. The router handles the rest.
- **Add a tool**: write a function in `js/views/tools.js` that returns a panel
  element and append it to the `TOOLS` list.
- **Tune calculators**: 1RM training percentages, the RPE reference scale, RSI
  tiers, split-time factors, and the bench program percentages all live under
  `tools` in `js/data.js`.
- **Theme**: colors are CSS custom properties at the top of `css/styles.css`
  (dark is default; light mode via the ◐ toggle or OS preference).

## Data notes

- E1RM logs mix estimated and tested maxes; `NRE` (no reliable estimate) and
  `HOLD` months render as gaps in the charts.
- The training-history explorer and the Tools tab's 1RM calculator both estimate
  with the Epley formula (`weight × (1 + reps/30)`) via the shared `HA.e1rm`
  helper, so the two tabs always agree on the same lift. The 1RM calculator also
  shows Brzycki and Lombardi as secondary comparison values.
- The RPE calculator reads from the club's reference scale (`tools.rpe.scale`),
  not a formula, so its 1RMs differ from the Epley numbers by a few percent.
  That is expected — they are different models. The stored scale diverges from
  the printed sheet in two ways: rows below RPE 6 are omitted, and the 7-rep
  column at RPE 8.5/8 is corrected to 78%/77% (the print has them the other way
  round, which inverts that column). Blank cells are `null` and render as `NRE`.
- History rows are stored compactly (indexed program/exercise names) to keep
  `data.js` small; see the `columns` array for the row layout.
