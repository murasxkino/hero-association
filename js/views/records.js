/* ============================================================
   View: Achievement Board — club records + member benchmarks
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  HA.views = HA.views || {};
  const D = window.HA_DATA;

  function normType(t) { return (t || 'Other').trim(); }

  function render(el) {
    const h = HA.h, fmt = HA.fmt;
    el.appendChild(h('h1', { className: 'page-title' }, 'Achievement Board'));
    el.appendChild(h('p', { className: 'page-lede' },
      'Official club records with their evidence source, plus the standing bodyweight benchmarks for every member. ' +
      'Unclaimed records are open challenges — go take one.'));

    const types = [];
    D.records.forEach(function (r) {
      const t = normType(r.type);
      if (types.indexOf(t) < 0) types.push(t);
    });
    types.sort();

    let filter = null;
    const chipRow = h('div', { className: 'filter-row' }, types.map(function (t) {
      return h('button', {
        className: 'chip', type: 'button', dataset: { type: t },
        onclick: function () {
          filter = filter === t ? null : t;
          chipRow.querySelectorAll('.chip').forEach(function (c) {
            c.classList.toggle('active', c.dataset.type === filter);
          });
          draw();
        },
      }, t);
    }));
    el.appendChild(chipRow);

    const grid = h('div', { className: 'card-grid' });
    el.appendChild(grid);

    function draw() {
      grid.innerHTML = '';
      D.records
        .filter(function (r) { return !filter || normType(r.type) === filter; })
        .forEach(function (r) {
          const claimed = r.record != null && r.holder;
          grid.appendChild(h('div', { className: 'card' }, [
            h('div', { className: 'card-sub' }, normType(r.type) + (r.date ? ' · ' + fmt.date(r.date) : '')),
            h('h3', null, r.name.trim()),
            claimed
              ? h('p', null, [h('b', null, String(r.record)), ' — ' + r.holder])
              : h('p', null, [h('span', { className: 'badge badge-accent' }, 'Unclaimed'), ' Open challenge.']),
            claimed && r.evidence ? h('p', { className: 'footnote' }, 'Evidence: ' + r.evidence) : null,
          ]));
        });
      if (!grid.children.length) {
        grid.appendChild(h('p', { className: 'empty-note' }, 'No records of this type yet.'));
      }
    }
    draw();

    // benchmarks
    el.appendChild(h('h2', { className: 'section-title' }, 'Member benchmarks'));
    el.appendChild(h('p', { className: 'page-lede' },
      'Standing bodyweight test results. Blank cells are untested — log a result to fill your row.'));
    el.appendChild(HA.sortableTable([
      { key: 'member', label: 'Member' },
      { key: 'pullUps', label: 'Pull-Ups', num: true },
      { key: 'pushUps', label: 'Push-Ups', num: true },
      { key: 'muscleUps', label: 'Muscle-Ups', num: true },
      {
        key: 'mile', label: 'Mile',
        sortVal: function (r) {
          if (!r.mile) return null;
          const p = String(r.mile).split(':');
          return (+p[0]) * 60 + (+p[1] || 0);
        },
      },
    ], D.benchmarks, null));
  }

  HA.views.records = { render: render };
})();
