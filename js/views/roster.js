/* ============================================================
   View: Roster — searchable, sortable member table
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  HA.views = HA.views || {};
  const D = window.HA_DATA;
  const RANKS = ['S', 'A', 'B', 'C'];

  function render(el) {
    const h = HA.h, fmt = HA.fmt;
    el.appendChild(h('h1', { className: 'page-title' }, 'Roster'));
    el.appendChild(h('p', { className: 'page-lede' },
      'Every athlete registered with the Association. Hero Rank reflects standing within the club; ' +
      'platforms are where their training is tracked (B = Boostcamp, SP = Sprint Project, TF = TrainingFlow).'));

    let query = '', rankFilter = null;
    const tableHolder = h('div');

    // filter row
    const chips = RANKS.map(function (r) {
      return h('button', {
        className: 'chip', type: 'button', dataset: { rank: r },
        onclick: function (e) {
          rankFilter = rankFilter === r ? null : r;
          filterRow.querySelectorAll('.chip[data-rank]').forEach(function (c) {
            c.classList.toggle('active', c.dataset.rank === rankFilter);
          });
          draw();
        },
      }, r + '-Rank');
    });
    const search = h('input', {
      className: 'control search-box', type: 'search',
      placeholder: 'Search name, school, program…',
      oninput: function (e) { query = e.target.value.toLowerCase(); draw(); },
    });
    const filterRow = h('div', { className: 'filter-row' }, [search].concat(chips));
    el.appendChild(filterRow);
    el.appendChild(tableHolder);

    function rankBadge(rank) {
      if (!rank) return null;
      return h('span', { className: 'badge rank-' + rank }, rank);
    }

    function draw() {
      tableHolder.innerHTML = '';
      const rows = D.roster.filter(function (a) {
        if (rankFilter && a.rank !== rankFilter) return false;
        if (!query) return true;
        const hay = [a.name, a.school, a.programs, a.goals, a.position, a.id]
          .filter(Boolean).join(' ').toLowerCase();
        return hay.indexOf(query) >= 0;
      });
      if (!rows.length) {
        tableHolder.appendChild(h('p', { className: 'empty-note' }, 'No athletes match that filter.'));
        return;
      }
      tableHolder.appendChild(HA.sortableTable([
        { key: 'id', label: 'ID', render: function (a) { return a.id || 'pending'; } },
        {
          key: 'name', label: 'Athlete',
          render: function (a) {
            const hasLog = a.id && D.e1rmLogs[a.id.replace('#', '')];
            return hasLog
              ? h('a', { href: '#/progress/' + a.id.replace('#', '') }, a.name)
              : document.createTextNode(a.name);
          },
        },
        { key: 'rank', label: 'Hero Rank', render: function (a) { return rankBadge(a.rank); } },
        { key: 'position', label: 'Position' },
        { key: 'goals', label: 'Goals / Sports', wrap: true },
        {
          key: 'hoursLogged', label: 'Hours', num: true,
          render: function (a) { return typeof a.hoursLogged === 'number' ? fmt.num(a.hoursLogged, 0) : '—'; },
        },
        { key: 'startDate', label: 'Start', render: function (a) { return fmt.date(a.startDate); } },
        { key: 'classYear', label: 'Class', render: function (a) { return a.classYear == null ? '—' : String(a.classYear); } },
        { key: 'school', label: 'School' },
        { key: 'programs', label: 'Programs', wrap: true, noSort: true },
      ], rows, 'id'));
      tableHolder.appendChild(h('p', { className: 'footnote' },
        'Athletes whose names link through have a growth report on the Athlete Progress tab. ' +
        'Members without an ID are pending intake — complete their row in js/data.js (roster section) to onboard them.'));
    }

    draw();
  }

  HA.views.roster = { render: render };
})();
