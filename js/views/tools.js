/* ============================================================
   View: Tools — interactive calculators ported from the workbook
     1. 1RM Calculator
     2. RPE Calculator
     3. 5-10 RSI Calculator
     4. Speed Endurance (Split Times) Calculator
     5. 10-Week Bench Program generator
   Each tool is its own function; add new tools to the TOOLS list.
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  HA.views = HA.views || {};
  const D = window.HA_DATA;

  /* ---------- 1. 1RM calculator ---------- */
  function oneRmTool() {
    const h = HA.h, fmt = HA.fmt;
    const cfg = D.tools.oneRepMax;
    const panel = h('div', { className: 'card tool-panel' });
    panel.appendChild(h('h3', null, cfg.title));
    panel.appendChild(h('p', null, cfg.intro));

    const wInput = h('input', { className: 'control', type: 'number', min: '1', step: '5', placeholder: 'e.g. 225' });
    const rInput = h('input', { className: 'control', type: 'number', min: '1', step: '1', placeholder: 'e.g. 5' });
    panel.appendChild(h('div', { className: 'filter-row' }, [
      h('label', null, ['Weight lifted (lb) ', wInput]),
      h('label', null, ['Reps completed ', rInput]),
    ]));
    const out = h('div');
    panel.appendChild(out);
    wInput.addEventListener('input', draw);
    rInput.addEventListener('input', draw);

    // Secondary comparison formulas only — Epley stays the headline via
    // HA.e1rm so this agrees with the Progress tab's history explorer.
    // Brzycki divides by (37 - reps), so it has no meaning at 37+ reps.
    function brzycki(w, reps) { return reps < 37 ? w * 36 / (37 - reps) : null; }
    function lombardi(w, reps) { return w * Math.pow(reps, 0.10); }

    function pctTable(est) {
      const wrap = h('div', { style: 'margin-top:14px' });
      wrap.appendChild(h('h2', { className: 'section-title' }, 'Training percentages'));
      const tw = h('div', { className: 'table-wrap' });
      const table = h('table', { className: 'data' });
      table.appendChild(h('thead', null, h('tr', null, [
        h('th', { className: 'no-sort' }, '% of 1RM'),
        h('th', { className: 'no-sort' }, 'Weight'),
        h('th', { className: 'no-sort' }, 'Typical reps'),
      ])));
      const tbody = h('tbody');
      cfg.percentages.forEach(function (p) {
        tbody.appendChild(h('tr', null, [
          h('td', { className: 'num' }, Math.round(p.pct * 1000) / 10 + '%'),
          h('td', { className: 'num' }, fmt.num(Math.round(p.pct * est), 0) + ' lb'),
          h('td', null, p.reps),
        ]));
      });
      table.appendChild(tbody);
      tw.appendChild(table);
      wrap.appendChild(tw);
      return wrap;
    }

    function draw() {
      const w = parseFloat(wInput.value) || 0;
      const reps = parseInt(rInput.value, 10) || 0;
      out.innerHTML = '';
      if (!(w > 0) || !(reps > 0)) {
        out.appendChild(h('p', { className: 'empty-note' }, cfg.emptyNote));
        return;
      }
      const epley = HA.e1rm(w, reps);
      const brz = brzycki(w, reps), lom = lombardi(w, reps);

      out.appendChild(h('div', { className: 'result-line' }, [
        h('div', null, ['Estimated 1RM (Epley) — ', h('b', null, fmt.num(epley, 0) + ' lb')]),
        h('div', { className: 'footnote', style: 'margin-top:6px' },
          'For comparison: Brzycki ' + (brz ? fmt.num(brz, 0) + ' lb' : '—') +
          ' · Lombardi ' + fmt.num(lom, 0) + ' lb. ' +
          'The club programs off the Epley number above.'),
      ]));

      if (reps > cfg.repLimit) {
        out.appendChild(h('div', { className: 'result-line' }, [
          h('div', null, [h('b', null, 'NRE'), ' — no reliable estimate']),
          h('div', { className: 'footnote', style: 'margin-top:6px' }, cfg.caveatNote),
        ]));
      }

      out.appendChild(pctTable(epley));
      out.appendChild(h('p', { className: 'footnote' },
        'Round to the nearest plate your gym has. Percentages and rep ranges are club-configurable in js/data.js.'));
    }

    draw();
    return panel;
  }

  /* ---------- 2. RPE calculator ---------- */
  function rpeTool() {
    const h = HA.h, fmt = HA.fmt;
    const cfg = D.tools.rpe;
    const MAX_REPS = cfg.scale[0].pct.length;
    const panel = h('div', { className: 'card tool-panel' });
    panel.appendChild(h('h3', null, cfg.title));
    panel.appendChild(h('p', null, cfg.intro));

    let mode = 'estimate';
    const MODES = [
      { id: 'estimate', label: 'Estimate 1RM from a set', weightLabel: 'Weight lifted (lb) ', ph: 'e.g. 300' },
      { id: 'prescribe', label: 'Prescribe a working weight', weightLabel: 'Your 1RM (lb) ', ph: 'e.g. 400' },
    ];

    const modeRow = h('div', { className: 'filter-row' }, MODES.map(function (m) {
      return h('button', {
        className: 'chip' + (m.id === mode ? ' active' : ''),
        type: 'button', dataset: { mode: m.id },
        onclick: function () {
          mode = m.id;
          modeRow.querySelectorAll('.chip').forEach(function (c) {
            c.classList.toggle('active', c.dataset.mode === mode);
          });
          const cur = MODES.find(function (x) { return x.id === mode; });
          wLabel.textContent = cur.weightLabel;
          wInput.setAttribute('placeholder', cur.ph);
          draw();
        },
      }, m.label);
    }));
    panel.appendChild(modeRow);

    const wLabel = h('span', null, MODES[0].weightLabel);
    // Keep the number field narrow so weight/reps/RPE stay on one row in a
    // tool-grid column instead of wrapping the RPE picker onto its own line.
    const wInput = h('input', {
      className: 'control', type: 'number', min: '1', step: '5',
      placeholder: MODES[0].ph, style: 'width:110px',
    });
    // Reps and RPE are pickers, not free entry — the chart is a discrete grid,
    // so anything off the grid is unanswerable by construction.
    const repSel = h('select', { className: 'control' });
    for (let r = 1; r <= MAX_REPS; r++) {
      repSel.appendChild(h('option', { value: String(r), selected: r === 5 ? 'selected' : null }, String(r)));
    }
    const rpeSel = h('select', { className: 'control' });
    cfg.scale.forEach(function (row, i) {
      rpeSel.appendChild(h('option', { value: String(i), selected: row.rpe === 8 ? 'selected' : null }, String(row.rpe)));
    });
    wInput.addEventListener('input', draw);
    repSel.addEventListener('change', draw);
    rpeSel.addEventListener('change', draw);
    panel.appendChild(h('div', { className: 'filter-row' }, [
      h('label', null, [wLabel, wInput]),
      h('label', null, ['Reps ', repSel]),
      h('label', null, ['RPE ', rpeSel]),
    ]));

    const out = h('div');
    panel.appendChild(out);
    panel.appendChild(h('p', { className: 'footnote' }, cfg.epleyNote));

    function chartTable(activeRow, activeReps) {
      const wrap = h('div', { style: 'margin-top:14px' });
      wrap.appendChild(h('h2', { className: 'section-title' }, 'Reference scale'));
      const tw = h('div', { className: 'table-wrap' });
      const table = h('table', { className: 'data' });
      const head = [h('th', { className: 'no-sort' }, 'RPE')];
      for (let r = 1; r <= MAX_REPS; r++) head.push(h('th', { className: 'no-sort' }, String(r)));
      table.appendChild(h('thead', null, h('tr', null, head)));
      const tbody = h('tbody');
      cfg.scale.forEach(function (row) {
        const cells = [h('td', null, String(row.rpe))];
        row.pct.forEach(function (v, i) {
          const isActive = row === activeRow && i + 1 === activeReps;
          cells.push(h('td', { className: 'num' },
            v == null ? '—' : (isActive ? h('b', null, v + '%') : v + '%')));
        });
        tbody.appendChild(h('tr', null, cells));
      });
      table.appendChild(tbody);
      tw.appendChild(table);
      wrap.appendChild(tw);
      wrap.appendChild(h('p', { className: 'footnote' }, cfg.chartNote));
      return wrap;
    }

    function draw() {
      const val = parseFloat(wInput.value) || 0;
      const row = cfg.scale[parseInt(rpeSel.value, 10)];
      const reps = parseInt(repSel.value, 10);
      const pct = row.pct[reps - 1];
      out.innerHTML = '';

      if (!(val > 0)) {
        out.appendChild(h('p', { className: 'empty-note' },
          mode === 'estimate' ? cfg.emptyNoteEstimate : cfg.emptyNotePrescribe));
        out.appendChild(chartTable(null, null));
        return;
      }

      if (pct == null) {
        out.appendChild(h('div', { className: 'result-line' }, [
          h('div', null, [h('b', null, 'NRE'), ' — no reliable estimate']),
          h('div', { className: 'footnote', style: 'margin-top:6px' },
            'The chart gives no percentage for ' + reps + ' reps @ RPE ' + row.rpe + '. ' + cfg.nreNote),
        ]));
        out.appendChild(chartTable(row, reps));
        return;
      }

      const frac = pct / 100;
      const lines = [];
      if (mode === 'estimate') {
        const oneRm = val / frac;
        lines.push(h('div', null, ['Estimated 1RM — ', h('b', null, fmt.num(oneRm, 0) + ' lb')]));
        lines.push(h('div', { className: 'footnote', style: 'margin-top:6px' },
          'Chart: ' + reps + ' reps @ RPE ' + row.rpe + ' = ' + pct + '% of 1RM. ' +
          fmt.num(val) + ' ÷ ' + frac.toFixed(2) + ' = ' + fmt.num(oneRm, 1) + ' lb.'));
      } else {
        const exact = val * frac;
        const step = cfg.roundTo;
        const rounded = Math.round(exact / step) * step;
        lines.push(h('div', null, ['Working weight — ', h('b', null, fmt.num(rounded, 0) + ' lb')]));
        lines.push(h('div', { className: 'footnote', style: 'margin-top:6px' },
          'Chart: ' + reps + ' reps @ RPE ' + row.rpe + ' = ' + pct + '% of 1RM. ' +
          fmt.num(val) + ' × ' + frac.toFixed(2) + ' = ' + fmt.num(exact, 1) + ' lb exact, ' +
          'rounded to ' + fmt.num(rounded, 0) + ' lb. ' + cfg.roundNote));
      }
      out.appendChild(h('div', { className: 'result-line' }, lines));
      out.appendChild(chartTable(row, reps));
    }

    draw();
    return panel;
  }

  /* ---------- 3. RSI calculator ---------- */
  function rsiTool() {
    const h = HA.h;
    const cfg = D.tools.rsi;
    const panel = h('div', { className: 'card tool-panel' });
    panel.appendChild(h('h3', null, '5-10 RSI Calculator'));
    panel.appendChild(h('p', null,
      'Perform 10 maximal pogo jumps. Enter contact time (ms your feet spend on the ground) and air time (ms in the air) ' +
      'for each jump — e.g. 184 = 0.184 seconds. RSI = air ÷ contact. Your 5-10 score averages your 5 best jumps ' +
      'with the average of all 10.'));

    const grid = h('div', { className: 'rsi-grid' }, [
      h('span', { className: 'rsi-head' }, '#'),
      h('span', { className: 'rsi-head' }, 'Contact (ms)'),
      h('span', { className: 'rsi-head' }, 'Air (ms)'),
      h('span', { className: 'rsi-head', style: 'text-align:right' }, 'RSI'),
    ]);
    const inputs = [];
    for (let i = 0; i < 10; i++) {
      const ex = cfg.example[i] || {};
      const c = h('input', { className: 'control', type: 'number', min: '1', placeholder: String(ex.contact || '') });
      const a = h('input', { className: 'control', type: 'number', min: '1', placeholder: String(ex.air || '') });
      const out = h('span', { className: 'rsi-out' }, '—');
      c.addEventListener('input', calc);
      a.addEventListener('input', calc);
      inputs.push({ c: c, a: a, out: out });
      grid.appendChild(h('span', null, String(i + 1)));
      grid.appendChild(c);
      grid.appendChild(a);
      grid.appendChild(out);
    }
    panel.appendChild(grid);

    const result = h('div', { className: 'result-line' }, 'Enter all 10 jumps to get your 5-10 RSI score.');
    panel.appendChild(result);
    panel.appendChild(h('p', { className: 'footnote' },
      'Tiers: ' + cfg.tiers.map(function (t) {
        return t.label + (t.max ? ' < ' + t.max : ' ≥ ' + cfg.tiers[cfg.tiers.length - 2].max);
      }).join(' · ') + '. Thresholds are club-configurable in js/data.js.'));

    function tierFor(score) {
      for (const t of cfg.tiers) {
        if (t.max == null || score < t.max) return t.label;
      }
      return cfg.tiers[cfg.tiers.length - 1].label;
    }

    function calc() {
      const rsis = [];
      inputs.forEach(function (row) {
        const c = parseFloat(row.c.value), a = parseFloat(row.a.value);
        if (c > 0 && a > 0) {
          const r = a / c;
          rsis.push(r);
          row.out.textContent = r.toFixed(2);
        } else {
          row.out.textContent = '—';
        }
      });
      if (rsis.length < 10) {
        result.textContent = rsis.length
          ? 'Some values are missing — add all 10 jumps (' + rsis.length + '/10 entered).'
          : 'Enter all 10 jumps to get your 5-10 RSI score.';
        return;
      }
      const avg10 = rsis.reduce(function (s, v) { return s + v; }, 0) / 10;
      const best5 = rsis.slice().sort(function (a, b) { return b - a; }).slice(0, 5);
      const avg5 = best5.reduce(function (s, v) { return s + v; }, 0) / 5;
      const score = (avg5 + avg10) / 2;
      result.innerHTML = '';
      result.appendChild(h('span', null, ['5-10 RSI score: ', h('b', null, score.toFixed(2)),
        ' — ' + tierFor(score) + ' (best-5 avg ' + avg5.toFixed(2) + ', 10-jump avg ' + avg10.toFixed(2) + ')']));
    }

    return panel;
  }

  /* ---------- 4. Split times calculator ---------- */
  function splitTool() {
    const h = HA.h;
    const cfg = D.tools.splitTimes;
    const panel = h('div', { className: 'card tool-panel' });
    panel.appendChild(h('h3', null, 'Speed Endurance Calculator'));
    panel.appendChild(h('p', null,
      'For sprinters running the 100m, 200m, or 400m. Enter your current PB and the calculator gives the split ' +
      'to hit on speed-endurance reps. A 100m sprinter runs 150s, a 200m sprinter runs 250s, and a 400m sprinter ' +
      'runs 200s at their 400m race pace.'));

    cfg.calcs.forEach(function (c) {
      const input = h('input', { className: 'control', type: 'number', step: '0.01', min: '0', placeholder: 'seconds' });
      const out = h('b', null, '—');
      input.addEventListener('input', function () {
        const v = parseFloat(input.value);
        out.textContent = v > 0 ? (v * c.factor).toFixed(2) + 's' : '—';
      });
      panel.appendChild(h('div', { className: 'result-line' }, [
        h('div', null, [h('b', null, c.title + ': '), c.input + ' ']),
        h('div', { style: 'display:flex;gap:10px;align-items:center;margin-top:6px;flex-wrap:wrap' }, [
          input, h('span', null, [c.output + ' → ', out]),
        ]),
      ]));
    });

    const dl = h('dl', { className: 'faq' });
    cfg.faq.forEach(function (qa) {
      dl.appendChild(h('dt', null, qa[0]));
      dl.appendChild(h('dd', null, qa[1]));
    });
    panel.appendChild(h('h2', { className: 'section-title' }, 'Common questions'));
    panel.appendChild(dl);
    return panel;
  }

  /* ---------- 5. Bench program generator ---------- */
  function benchTool() {
    const h = HA.h, fmt = HA.fmt;
    const cfg = D.tools.benchProgram;
    const panel = h('div', { className: 'card tool-panel' });
    panel.appendChild(h('h3', null, cfg.title));
    panel.appendChild(h('p', { className: 'card-sub' }, 'By ' + cfg.credit));
    panel.appendChild(h('p', null, cfg.goalNote));

    const input = h('input', { className: 'control', type: 'number', min: '45', step: '5', placeholder: 'e.g. 235' });
    panel.appendChild(h('div', { className: 'filter-row' }, [
      h('label', null, ['Bench goal (lb) ', input]),
    ]));
    const out = h('div');
    panel.appendChild(out);
    input.addEventListener('input', draw);

    function weekTable(title, weeks, goal) {
      const wrap = h('div', { style: 'margin-top:14px' });
      wrap.appendChild(h('h2', { className: 'section-title' }, title));
      const tw = h('div', { className: 'table-wrap' });
      const table = h('table', { className: 'data' });
      table.appendChild(h('thead', null, h('tr', null, [
        h('th', { className: 'no-sort' }, 'Week'),
        h('th', { className: 'no-sort' }, '% of goal'),
        h('th', { className: 'no-sort' }, 'Weight'),
        h('th', { className: 'no-sort' }, 'Reps × Sets'),
        h('th', { className: 'no-sort' }, 'Rest'),
      ])));
      const tbody = h('tbody');
      weeks.forEach(function (w) {
        w.sets.forEach(function (s, i) {
          const pct = s[0], reps = s[1], sets = s[2];
          tbody.appendChild(h('tr', null, [
            h('td', null, i === 0 ? 'Week ' + w.week + (w.peaking ? ' (peak)' : '') : ''),
            h('td', { className: 'num' }, Math.round(pct * 1000) / 10 + '%'),
            h('td', { className: 'num' }, goal ? fmt.num(Math.round(pct * goal * 100) / 100) + ' lb' : '—'),
            h('td', null, reps + ' × ' + sets),
            h('td', null, '5-10 minutes'),
          ]));
        });
      });
      table.appendChild(tbody);
      tw.appendChild(table);
      wrap.appendChild(tw);
      return wrap;
    }

    function draw() {
      const goal = parseFloat(input.value) || 0;
      out.innerHTML = '';
      if (!goal) {
        out.appendChild(h('p', { className: 'empty-note' }, 'Enter your bench goal to generate the full 10-week plan.'));
        return;
      }
      out.appendChild(weekTable('Heavy bench day', cfg.heavyWeeks, goal));
      out.appendChild(h('p', { className: 'footnote' }, cfg.peakingNote));
      out.appendChild(weekTable('Higher-rep bench day', cfg.volumeWeeks, goal));

      Object.keys(cfg.accessories).forEach(function (day) {
        const wrap = h('div', { style: 'margin-top:14px' });
        wrap.appendChild(h('h2', { className: 'section-title' }, day));
        const tw = h('div', { className: 'table-wrap' });
        const table = h('table', { className: 'data' });
        table.appendChild(h('thead', null, h('tr', null, [
          h('th', { className: 'no-sort' }, 'Exercise'),
          h('th', { className: 'no-sort' }, 'Reps'),
          h('th', { className: 'no-sort' }, 'Sets'),
          h('th', { className: 'no-sort' }, 'Rest'),
        ])));
        const tbody = h('tbody');
        cfg.accessories[day].forEach(function (a) {
          tbody.appendChild(h('tr', null, [
            h('td', { className: 'wrap' }, a[0]),
            h('td', { className: 'num' }, a[1] == null ? '—' : String(a[1])),
            h('td', { className: 'num' }, String(a[2])),
            h('td', null, a[3]),
          ]));
        });
        table.appendChild(tbody);
        tw.appendChild(table);
        wrap.appendChild(tw);
        out.appendChild(wrap);
      });
      out.appendChild(h('p', { className: 'footnote' }, cfg.rpeNote));
    }
    draw();
    return panel;
  }

  /* ---------- registry ---------- */
  const TOOLS = [oneRmTool, rpeTool, rsiTool, splitTool, benchTool];

  function render(el) {
    const h = HA.h;
    el.appendChild(h('h1', { className: 'page-title' }, 'Useful Tools'));
    el.appendChild(h('p', { className: 'page-lede' },
      'The club’s training calculators, ported from the workbook and made interactive. ' +
      'All math runs in your browser — nothing is stored or sent anywhere.'));
    const grid = h('div', { className: 'tool-grid' });
    TOOLS.forEach(function (t) { grid.appendChild(t()); });
    el.appendChild(grid);
  }

  HA.views.tools = { render: render };
})();
