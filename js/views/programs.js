/* ============================================================
   View: Programs — official program catalogue
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  HA.views = HA.views || {};
  const D = window.HA_DATA;

  // Monster Rank ladder, hardest first (club convention)
  const RANK_ORDER = ['God+', 'God', 'Demon', 'Tiger', 'Wolf'];

  function rankIndex(r) {
    const i = RANK_ORDER.indexOf((r || '').trim());
    return i < 0 ? RANK_ORDER.length : i;
  }

  function render(el) {
    const h = HA.h;
    el.appendChild(h('h1', { className: 'page-title' }, 'Official Programs'));
    el.appendChild(h('p', { className: 'page-lede' },
      'The training programs sanctioned by the Association, ranked by Monster Rank (difficulty). ' +
      'Programs marked "trainer required" should never be run without guidance from a qualified trainer.'));

    let rankFilter = null;
    const chipRow = h('div', { className: 'filter-row' }, RANK_ORDER.map(function (r) {
      return h('button', {
        className: 'chip', type: 'button', dataset: { rank: r },
        onclick: function () {
          rankFilter = rankFilter === r ? null : r;
          chipRow.querySelectorAll('.chip').forEach(function (c) {
            c.classList.toggle('active', c.dataset.rank === rankFilter);
          });
          draw();
        },
      }, r);
    }));
    el.appendChild(chipRow);

    const grid = h('div', { className: 'card-grid' });
    el.appendChild(grid);

    function linkNode(link) {
      if (!link) return null;
      if (/^https?:\/\//.test(link)) {
        return h('a', { href: link, target: '_blank', rel: 'noopener' }, 'Program link ↗');
      }
      return h('span', { className: 'footnote' }, 'Access: ' + link);
    }

    function draw() {
      grid.innerHTML = '';
      D.programs
        .slice()
        .sort(function (a, b) { return rankIndex(a.monsterRank) - rankIndex(b.monsterRank); })
        .filter(function (p) { return !rankFilter || (p.monsterRank || '').trim() === rankFilter; })
        .forEach(function (p) {
          grid.appendChild(h('div', { className: 'card' }, [
            h('h3', null, [
              p.name + ' ',
              p.abbr ? h('span', { className: 'badge' }, p.abbr) : null,
              ' ',
              p.monsterRank ? h('span', { className: 'badge badge-accent' }, (p.monsterRank || '').trim() + ' rank') : null,
            ]),
            h('div', { className: 'card-sub' },
              (p.origin || '—') + (p.finalized ? ' · Finalized: ' + p.finalized : '') +
              (typeof p.estHours === 'number' ? ' · ~' + p.estHours + ' hrs'
                : (p.estHours ? ' · ' + p.estHours + ' hrs' : ''))),
            p.purpose ? h('p', null, [h('b', null, 'Purpose: '), p.purpose]) : null,
            p.creator ? h('div', { className: 'kv' }, [h('b', null, 'Creator'), p.creator]) : null,
            p.trainers ? h('div', { className: 'kv' }, [h('b', null, 'Trainers'), p.trainers]) : null,
            p.notes ? h('p', { className: 'footnote' }, p.notes) : null,
            linkNode(p.link),
          ]));
        });
      if (!grid.children.length) {
        grid.appendChild(h('p', { className: 'empty-note' }, 'No programs at this rank.'));
      }
    }
    draw();

    if (D.programsNote) {
      el.appendChild(h('p', { className: 'footnote', style: 'margin-top:18px' }, D.programsNote));
    }
  }

  HA.views.programs = { render: render };
})();
