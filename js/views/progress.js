/* ============================================================
   View: Athlete Progress — growth reports, E1RM charts,
   program journey, and the full training-history explorer.
   Route: #/progress/<athleteNumber>  e.g. #/progress/001
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  HA.views = HA.views || {};
  const D = window.HA_DATA;

  function metricSeries(log, key) {
    const labels = [], values = [];
    log.entries.forEach(function (e) {
      labels.push(e.month === 'Initial Testing' ? 'Start' : HA.fmt.month(e.month));
      values.push(typeof e[key] === 'number' ? e[key] : null);
    });
    return { labels: labels, values: values };
  }

  function firstLast(values) {
    let first = null, last = null;
    values.forEach(function (v) {
      if (v == null) return;
      if (first == null) first = v;
      last = v;
    });
    return { first: first, last: last };
  }

  function render(el, param) {
    const h = HA.h, fmt = HA.fmt;
    const ids = Object.keys(D.e1rmLogs);
    const aid = ids.indexOf(param) >= 0 ? param : ids[0];
    const athlete = HA.athleteById('#' + aid);
    const log = D.e1rmLogs[aid];

    el.appendChild(h('h1', { className: 'page-title' }, 'Athlete Progress'));
    el.appendChild(h('p', { className: 'page-lede' },
      'Monthly growth reports built from each athlete’s E1RM log — a combination of estimated and tested maxes.'));

    // athlete switcher
    el.appendChild(h('div', { className: 'filter-row' }, ids.map(function (id) {
      const a = HA.athleteById('#' + id);
      return h('a', {
        className: 'chip' + (id === aid ? ' active' : ''),
        href: '#/progress/' + id,
      }, '#' + id + (a ? ' · ' + a.name : ''));
    })));

    // athlete header card
    if (athlete) {
      el.appendChild(h('div', { className: 'card', style: 'margin-bottom:16px' }, [
        h('h3', null, [
          athlete.name + ' ',
          athlete.rank ? h('span', { className: 'badge rank-' + athlete.rank }, athlete.rank + '-Rank') : null,
        ]),
        h('div', { className: 'card-sub' }, (athlete.id || '') + ' · ' + (athlete.position || '') +
          ' · ' + (athlete.school || '')),
        h('div', { className: 'kv' }, [h('b', null, 'Goals'), athlete.goals || '—']),
        h('div', { className: 'kv' }, [h('b', null, 'Since'), fmt.date(athlete.startDate)]),
        typeof athlete.hoursLogged === 'number'
          ? h('div', { className: 'kv' }, [h('b', null, 'Hours'), fmt.num(athlete.hoursLogged, 0)]) : null,
        athlete.programs ? h('div', { className: 'kv' }, [h('b', null, 'Programs'), athlete.programs]) : null,
      ]));
    }

    if (!log.entries.length) {
      el.appendChild(h('p', { className: 'empty-note' },
        'Log initialized — no testing entries recorded yet. Add monthly rows to the e1rmLogs section of js/data.js.'));
    } else {
      // stat row: latest + delta for each metric
      const kpi = h('div', { className: 'kpi-row' });
      Object.keys(log.metricMeta).forEach(function (key) {
        const meta = log.metricMeta[key];
        const s = metricSeries(log, key);
        const fl = firstLast(s.values);
        if (fl.last == null) return;
        let deltaNode = null;
        if (fl.first != null && fl.first !== fl.last) {
          const diff = fl.last - fl.first;
          const improved = meta.betterIs === 'down' ? diff < 0 : diff > 0;
          deltaNode = h('span', { className: improved ? 'delta-up' : 'delta-down' },
            (improved ? '▲ ' : '▼ ') + (diff > 0 ? '+' : '') + fmt.num(diff) + ' ' + meta.unit + ' since start');
        }
        kpi.appendChild(h('div', { className: 'stat-tile' }, [
          h('div', { className: 'stat-label' }, meta.label),
          h('div', { className: 'stat-value' }, fmt.num(fl.last) + ' ' + meta.unit),
          h('div', { className: 'stat-note' }, [deltaNode || 'baseline']),
        ]));
      });
      el.appendChild(kpi);

      // per-metric charts (small multiples, one hue)
      el.appendChild(h('h2', { className: 'section-title' }, 'Growth report'));
      const grid = h('div', { className: 'chart-grid' });
      Object.keys(log.metricMeta).forEach(function (key) {
        const meta = log.metricMeta[key];
        const s = metricSeries(log, key);
        if (!s.values.some(function (v) { return v != null; })) return;
        const card = h('div', { className: 'chart-card' }, [
          h('h4', null, meta.label + ' (' + meta.unit + ')'),
          h('div', { className: 'chart-sub' },
            meta.betterIs === 'down' ? 'Lower is better.' : 'Higher is better.'),
        ]);
        const cEl = h('div');
        card.appendChild(cEl);
        grid.appendChild(card);
        HA.charts.lineChart(cEl, {
          labels: s.labels, unit: meta.unit, height: 190,
          ariaLabel: meta.label + ' by month for athlete ' + aid,
          series: [{ name: meta.label, colorVar: '--series-1', values: s.values }],
        });
      });
      el.appendChild(grid);

      if (log.notes.length) {
        el.appendChild(h('h2', { className: 'section-title' }, 'Log notes'));
        el.appendChild(h('div', { className: 'card' },
          log.notes.map(function (n) { return h('p', null, n); })));
      }
    }

    // program journey (progress page)
    const journey = D.progressPages[aid];
    if (journey && journey.length) {
      el.appendChild(h('h2', { className: 'section-title' }, 'Program journey'));
      el.appendChild(HA.sortableTable([
        { key: 'program', label: 'Program' },
        { key: 'status', label: 'Status', render: function (r) { return HA.statusPill(r.status); } },
        {
          key: 'hours', label: 'Hours', num: true,
          render: function (r) { return typeof r.hours === 'number' ? fmt.num(r.hours, 0) : '—'; },
        },
        { key: 'startDate', label: 'Start', render: function (r) { return fmt.date(r.startDate); } },
        { key: 'endDate', label: 'End', render: function (r) { return fmt.date(r.endDate); } },
        { key: 'favorite', label: 'Favorite accomplishment', wrap: true },
        { key: 'summary', label: 'Results summary', wrap: true, noSort: true },
      ], journey, null));
    }

    // training history explorer
    const hist = D.history[aid];
    if (hist && hist.rows.length) {
      el.appendChild(h('h2', { className: 'section-title' }, 'Training history explorer'));
      el.appendChild(h('p', { className: 'page-lede' },
        fmt.num(hist.rows.length, 0) + ' logged sets across ' + hist.programs.length +
        ' programs. Pick an exercise to chart every top set and its estimated 1RM (Epley).'));
      renderExplorer(el, hist, aid);
    }
  }

  function renderExplorer(el, hist, aid) {
    const h = HA.h, fmt = HA.fmt;
    const COL = { prog: 0, date: 1, week: 2, day: 3, ex: 4, set: 5, weight: 6, unit: 7, reps: 8 };

    // rank exercises by frequency so the select leads with the staples
    const freq = {};
    hist.rows.forEach(function (r) { freq[r[COL.ex]] = (freq[r[COL.ex]] || 0) + 1; });
    const exOrder = Object.keys(freq).map(Number).sort(function (a, b) { return freq[b] - freq[a]; });

    let exIdx = exOrder[0], progIdx = null;

    const progSel = h('select', { className: 'control' }, [
      h('option', { value: '' }, 'All programs'),
    ].concat(hist.programs.map(function (p, i) {
      return h('option', { value: String(i) }, p);
    })));
    const exSel = h('select', { className: 'control' }, exOrder.map(function (i) {
      return h('option', { value: String(i) }, hist.exercises[i] + ' (' + freq[i] + ' sets)');
    }));
    progSel.addEventListener('change', function () {
      progIdx = progSel.value === '' ? null : +progSel.value;
      draw();
    });
    exSel.addEventListener('change', function () { exIdx = +exSel.value; draw(); });

    el.appendChild(h('div', { className: 'filter-row' }, [
      h('label', null, ['Exercise ', exSel]),
      h('label', null, ['Program ', progSel]),
    ]));

    const chartCard = h('div', { className: 'chart-card' });
    const chartEl = h('div');
    const chartTitle = h('h4', null, '');
    chartCard.appendChild(chartTitle);
    chartCard.appendChild(h('div', { className: 'chart-sub' }, 'Best set of each session, with its Epley-estimated 1RM.'));
    chartCard.appendChild(chartEl);
    el.appendChild(chartCard);

    const tableHolder = h('div', { style: 'margin-top:14px' });
    el.appendChild(tableHolder);

    function draw() {
      const rows = hist.rows.filter(function (r) {
        return r[COL.ex] === exIdx && (progIdx == null || r[COL.prog] === progIdx) && r[COL.date];
      });
      // group by session date, keep best (heaviest, then most reps) set
      const byDate = {};
      rows.forEach(function (r) {
        const d = r[COL.date];
        const cur = byDate[d];
        const w = r[COL.weight] || 0, reps = r[COL.reps] || 0;
        if (!cur || w > cur.w || (w === cur.w && reps > cur.reps)) {
          byDate[d] = { w: w, reps: reps, prog: r[COL.prog], sets: 0, unit: hist.units[r[COL.unit]] };
        }
      });
      rows.forEach(function (r) { byDate[r[COL.date]].sets++; });
      const dates = Object.keys(byDate).sort();

      chartTitle.textContent = hist.exercises[exIdx] + ' — ' + dates.length + ' sessions';

      const labels = [], top = [], est = [];
      dates.forEach(function (d) {
        const s = byDate[d];
        labels.push(fmt.date(d));
        top.push(s.w || null);
        const e = HA.e1rm(s.w, s.reps);
        est.push(e ? Math.round(e * 10) / 10 : null);
      });

      chartEl.innerHTML = '';
      HA.charts.lineChart(chartEl, {
        labels: labels, unit: 'lb', height: 230,
        ariaLabel: 'Top set weight and estimated one-rep max per session for ' + hist.exercises[exIdx],
        series: [
          { name: 'Top set weight', colorVar: '--series-1', values: top },
          { name: 'Estimated 1RM', colorVar: '--series-2', values: est },
        ],
      });

      // recent sessions table (latest 15)
      tableHolder.innerHTML = '';
      const recent = dates.slice(-15).reverse().map(function (d) {
        const s = byDate[d];
        return {
          date: d, program: hist.programs[s.prog], sets: s.sets,
          best: (s.w || 0) + ' ' + s.unit + ' × ' + s.reps,
          e1rm: HA.e1rm(s.w, s.reps),
        };
      });
      tableHolder.appendChild(h('h2', { className: 'section-title' }, 'Recent sessions'));
      tableHolder.appendChild(HA.sortableTable([
        { key: 'date', label: 'Date', render: function (r) { return fmt.date(r.date); } },
        { key: 'program', label: 'Program' },
        { key: 'sets', label: 'Sets', num: true },
        { key: 'best', label: 'Best set', noSort: true },
        {
          key: 'e1rm', label: 'Est. 1RM', num: true,
          render: function (r) { return r.e1rm ? fmt.num(r.e1rm, 0) + ' lb' : '—'; },
        },
      ], recent, null));
    }

    draw();
  }

  HA.views.progress = { render: render };
})();
