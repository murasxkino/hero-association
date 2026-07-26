/* ============================================================
   Hero Association — App shell
   Hash router: '#/<tab>[/<param>]' -> HA.views[<tab>].render(el, param)
   Add a new tab by:
     1. creating js/views/<name>.js that registers HA.views.<name>
     2. adding a <script> tag in index.html
     3. adding a nav link with data-tab="<name>"
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  HA.views = HA.views || {};
  const D = window.HA_DATA;

  /* ---------- tiny DOM helper ---------- */
  // HA.h('div', {class: 'card', onclick: fn}, [childNode, 'text', ...])
  HA.h = function (tag, attrs, children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null) continue;
        if (k.slice(0, 2) === 'on' && typeof v === 'function') {
          el.addEventListener(k.slice(2), v);
        } else if (k === 'dataset') {
          for (const dk in v) el.dataset[dk] = v[dk];
        } else {
          el.setAttribute(k === 'className' ? 'class' : k, v);
        }
      }
    }
    (children == null ? [] : [].concat(children)).forEach(function (c) {
      if (c == null) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number'
        ? document.createTextNode(c) : c);
    });
    return el;
  };

  /* ---------- shared formatting helpers ---------- */
  HA.fmt = {
    num: function (v, digits) {
      if (v == null || typeof v !== 'number') return v == null ? '—' : String(v);
      return v.toLocaleString(undefined, { maximumFractionDigits: digits == null ? 2 : digits });
    },
    date: function (iso) {
      if (!iso) return '—';
      const p = iso.split('-');
      if (p.length < 3) return iso;
      return p[1] + '/' + p[2] + '/' + p[0].slice(2);
    },
    month: function (ym) {
      if (!ym || ym.indexOf('-') < 0) return ym || '—';
      const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const p = ym.split('-');
      return names[+p[1] - 1] + " '" + p[0].slice(2);
    },
  };

  // Epley estimated 1RM from a weight x reps set
  HA.e1rm = function (weight, reps) {
    if (!weight || !reps) return null;
    if (reps === 1) return weight;
    return weight * (1 + reps / 30);
  };

  // Roster lookup: '#001' -> athlete object
  HA.athleteById = function (id) {
    return D.roster.find(function (a) { return a.id === id; }) || null;
  };

  /* ---------- sortable table helper ---------- */
  // cols: [{key, label, num, sortVal(row), render(row) -> node|string, noSort}]
  HA.sortableTable = function (cols, rows, initialSort) {
    let sortKey = initialSort || null, sortDir = 1;
    const wrap = HA.h('div', { className: 'table-wrap' });
    const table = HA.h('table', { className: 'data' });
    wrap.appendChild(table);

    function build() {
      table.innerHTML = '';
      const thead = HA.h('thead');
      const tr = HA.h('tr');
      cols.forEach(function (c) {
        const th = HA.h('th', { className: c.noSort ? 'no-sort' : '' }, [
          c.label,
          sortKey === c.key ? HA.h('span', { className: 'sort-ind' }, sortDir > 0 ? ' ▲' : ' ▼') : null,
        ]);
        if (!c.noSort) {
          th.addEventListener('click', function () {
            if (sortKey === c.key) sortDir = -sortDir;
            else { sortKey = c.key; sortDir = 1; }
            build();
          });
        }
        tr.appendChild(th);
      });
      thead.appendChild(tr);
      table.appendChild(thead);

      let sorted = rows.slice();
      const col = cols.find(function (c) { return c.key === sortKey; });
      if (col) {
        sorted.sort(function (a, b) {
          let va = col.sortVal ? col.sortVal(a) : a[col.key];
          let vb = col.sortVal ? col.sortVal(b) : b[col.key];
          if (va == null) return 1;
          if (vb == null) return -1;
          if (typeof va === 'string') va = va.toLowerCase();
          if (typeof vb === 'string') vb = vb.toLowerCase();
          return (va < vb ? -1 : va > vb ? 1 : 0) * sortDir;
        });
      }

      const tbody = HA.h('tbody');
      sorted.forEach(function (row) {
        const tr = HA.h('tr');
        cols.forEach(function (c) {
          const td = HA.h('td', { className: c.num ? 'num' : (c.wrap ? 'wrap' : '') });
          const out = c.render ? c.render(row) : row[c.key];
          if (out == null) td.textContent = '—';
          else if (typeof out === 'object') td.appendChild(out);
          else td.textContent = out;
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
    }

    build();
    return wrap;
  };

  /* ---------- status pill ---------- */
  HA.statusPill = function (status) {
    const s = (status || '').toLowerCase();
    let cls = 'pill-notstarted';
    if (s.indexOf('completed') === 0) cls = 'pill-completed';
    else if (s.indexOf('in progress') === 0) cls = 'pill-progress';
    else if (s.indexOf('paused') === 0) cls = 'pill-paused';
    return HA.h('span', { className: 'pill ' + cls }, [
      HA.h('span', { className: 'dot' }), status || 'Not started',
    ]);
  };

  /* ---------- theme ---------- */
  function applyTheme(theme) {
    if (theme === 'light') document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('ha-theme', theme); } catch (e) { /* private mode */ }
  }

  function initTheme() {
    let theme = null;
    try { theme = localStorage.getItem('ha-theme'); } catch (e) { /* private mode */ }
    if (!theme) {
      theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light' : 'dark';
    }
    applyTheme(theme);
    document.getElementById('theme-toggle').addEventListener('click', function () {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      applyTheme(isLight ? 'dark' : 'light');
      route(); // re-render so SVG charts pick up new theme colors
    });
  }

  /* ---------- router ---------- */
  function route() {
    const hash = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const parts = hash.split('/');
    const tab = parts[0], param = parts.slice(1).join('/') || null;
    const view = HA.views[tab] || HA.views.dashboard;
    const el = document.getElementById('view');
    el.innerHTML = '';
    document.querySelectorAll('#main-nav a').forEach(function (a) {
      a.classList.toggle('active', a.dataset.tab === (HA.views[tab] ? tab : 'dashboard'));
    });
    view.render(el, param ? decodeURIComponent(param) : null);
    el.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  /* ---------- boot ---------- */
  window.addEventListener('hashchange', route);
  document.addEventListener('DOMContentLoaded', function () {
    initTheme();
    document.getElementById('footer-note').textContent =
      D.meta.clubName + ' — ' + (D.meta.archiveNote || '') +
      ' Data ported from ' + D.meta.sourceFile + ' (generated ' + D.meta.generated + ').';
    route();
  });
})();
