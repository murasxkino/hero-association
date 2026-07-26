/* ============================================================
   View: Dashboard — club-wide overview
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  HA.views = HA.views || {};
  const D = window.HA_DATA;

  function render(el) {
    const h = HA.h, fmt = HA.fmt;

    el.appendChild(h('h1', { className: 'page-title' }, 'Dashboard'));
    el.appendChild(h('p', { className: 'page-lede' },
      'The Hero Association archive at a glance — membership, logged work, and club standards.'));

    // motto hero
    el.appendChild(h('div', { className: 'hero' }, [
      h('blockquote', null, D.meta.motto),
      h('p', { className: 'hero-sub' }, D.meta.archiveNote),
    ]));

    // KPIs
    const activeRoster = D.roster.filter(function (a) { return a.id; });
    const totalHours = D.roster.reduce(function (s, a) {
      return s + (typeof a.hoursLogged === 'number' ? a.hoursLogged : 0);
    }, 0);
    const totalSets = Object.keys(D.history).reduce(function (s, k) {
      return s + D.history[k].rows.length;
    }, 0);
    const sRank = D.roster.filter(function (a) { return a.rank === 'S'; }).length;

    el.appendChild(h('div', { className: 'kpi-row' }, [
      tile('Athletes on roster', activeRoster.length, D.roster.length - activeRoster.length + ' more pending intake'),
      tile('Hours logged', fmt.num(totalHours, 0), 'across all tracked athletes'),
      tile('Sets in the archive', fmt.num(totalSets, 0), 'full training history (IDs 001 & 002)'),
      tile('Club records held', D.records.length, sRank + ' S-rank heroes on roster'),
    ]));

    function tile(label, value, note) {
      return h('div', { className: 'stat-tile' }, [
        h('div', { className: 'stat-label' }, label),
        h('div', { className: 'stat-value' }, String(value)),
        note ? h('div', { className: 'stat-note' }, note) : null,
      ]);
    }

    // flagship chart: 001 big-3 progression
    el.appendChild(h('h2', { className: 'section-title' }, 'Flagship progression — C. Torrez (#001) big three'));
    const log = D.e1rmLogs['001'];
    const labels = [], bench = [], squat = [], dead = [];
    log.entries.forEach(function (e) {
      labels.push(e.month === 'Initial Testing' ? 'Start' : fmt.month(e.month));
      bench.push(typeof e.bench === 'number' ? e.bench : null);
      squat.push(typeof e.squat === 'number' ? e.squat : null);
      dead.push(typeof e.deadlift === 'number' ? e.deadlift : null);
    });
    const chartCard = h('div', { className: 'chart-card' }, [
      h('h4', null, 'Estimated / tested 1RM by month (lb)'),
      h('div', { className: 'chart-sub' }, 'Gaps are months with no reliable estimate (NRE) or a held lift.'),
    ]);
    const chartEl = h('div');
    chartCard.appendChild(chartEl);
    el.appendChild(chartCard);
    HA.charts.lineChart(chartEl, {
      labels: labels,
      unit: 'lb',
      height: 240,
      ariaLabel: 'Line chart of bench, squat and deadlift one-rep max by month for athlete 001',
      series: [
        { name: 'Bench Press', colorVar: '--series-1', values: bench },
        { name: 'Squat', colorVar: '--series-2', values: squat },
        { name: 'Deadlift', colorVar: '--series-3', values: dead },
      ],
    });

    // recent record highlights
    el.appendChild(h('h2', { className: 'section-title' }, 'Board highlights'));
    const highlights = ['Bench Press (Gym)', 'Squat ', 'Deadlift (Trap)', '100m Dash', 'Top Speed ', 'Pull-Ups'];
    const cards = h('div', { className: 'card-grid' });
    highlights.forEach(function (name) {
      const r = D.records.find(function (x) { return x.name === name; });
      if (!r || r.record == null) return;
      cards.appendChild(h('div', { className: 'card' }, [
        h('div', { className: 'card-sub' }, r.type),
        h('h3', null, r.name.trim()),
        h('p', null, [h('b', null, String(r.record)), ' — ' + (r.holder || 'Unclaimed')]),
      ]));
    });
    el.appendChild(cards);
    el.appendChild(h('p', { className: 'footnote' }, [
      'See the full ', h('a', { href: '#/records' }, 'Achievement Board'), ' for every club record, or jump to ',
      h('a', { href: '#/progress' }, 'Athlete Progress'), ' for individual growth reports.',
    ]));
  }

  HA.views.dashboard = { render: render };
})();
