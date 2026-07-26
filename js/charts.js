/* ============================================================
   Hero Association — Chart library (dependency-free SVG)
   HA.charts.lineChart(el, opts)
     opts = {
       labels:  ['2024-05', ...],          // shared x categories
       series:  [{ name, colorVar, values: [num|null, ...] }],
       unit:    'lb',                       // appended in tooltip
       height:  220,
       yFmt:    fn(value) -> string         // optional
     }
   Lines break on null gaps. Hover shows a crosshair + tooltip.
   ============================================================ */
(function () {
  'use strict';
  window.HA = window.HA || {};
  const NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
  }

  function niceTicks(min, max, count) {
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    const step0 = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    let step = mag;
    for (const m of [1, 2, 2.5, 5, 10]) {
      if (step0 <= m * mag) { step = m * mag; break; }
    }
    const ticks = [];
    const start = Math.floor(min / step) * step;
    for (let v = start; v <= max + step * 0.5; v += step) ticks.push(+v.toFixed(10));
    return ticks;
  }

  function defaultFmt(v) {
    if (v == null) return '—';
    return (Math.round(v * 100) / 100).toLocaleString();
  }

  function lineChart(el, opts) {
    el.classList.add('ha-chart');
    el.innerHTML = '';
    const labels = opts.labels || [];
    const series = (opts.series || []).filter(function (s) {
      return s.values.some(function (v) { return v != null; });
    });
    if (!labels.length || !series.length) {
      el.innerHTML = '<p class="empty-note">No data logged yet.</p>';
      return;
    }
    const yFmt = opts.yFmt || defaultFmt;
    const W = 640, H = opts.height || 220;
    const PAD = { l: 46, r: 14, t: 12, b: 26 };
    const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;

    let min = Infinity, max = -Infinity;
    series.forEach(function (s) {
      s.values.forEach(function (v) {
        if (v == null) return;
        if (v < min) min = v;
        if (v > max) max = v;
      });
    });
    const spanPad = (max - min) * 0.08 || Math.abs(max) * 0.08 || 1;
    let lo = min - spanPad, hi = max + spanPad;
    if (min >= 0 && lo < 0) lo = 0;
    const ticks = niceTicks(lo, hi, 4);
    lo = Math.min(lo, ticks[0]);
    hi = Math.max(hi, ticks[ticks.length - 1]);

    const x = function (i) {
      return labels.length === 1 ? PAD.l + iw / 2 : PAD.l + (i / (labels.length - 1)) * iw;
    };
    const y = function (v) { return PAD.t + ih - ((v - lo) / (hi - lo)) * ih; };

    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    if (opts.ariaLabel) svg.setAttribute('aria-label', opts.ariaLabel);

    // gridlines + y labels
    ticks.forEach(function (t) {
      if (t < lo - 1e-9 || t > hi + 1e-9) return;
      svg.appendChild(svgEl('line', {
        x1: PAD.l, x2: W - PAD.r, y1: y(t), y2: y(t),
        stroke: cssVar('--gridline'), 'stroke-width': 1
      }));
      const lbl = svgEl('text', {
        x: PAD.l - 7, y: y(t) + 3.5, 'text-anchor': 'end',
        'font-size': 10.5, fill: cssVar('--text-muted'),
        'font-family': 'system-ui, sans-serif'
      });
      lbl.textContent = yFmt(t);
      svg.appendChild(lbl);
    });

    // baseline
    svg.appendChild(svgEl('line', {
      x1: PAD.l, x2: W - PAD.r, y1: PAD.t + ih, y2: PAD.t + ih,
      stroke: cssVar('--baseline'), 'stroke-width': 1
    }));

    // x labels (thinned)
    const every = Math.max(1, Math.ceil(labels.length / 8));
    labels.forEach(function (lab, i) {
      if (i % every !== 0 && i !== labels.length - 1) return;
      const t = svgEl('text', {
        x: x(i), y: H - 8, 'text-anchor': 'middle',
        'font-size': 10.5, fill: cssVar('--text-muted'),
        'font-family': 'system-ui, sans-serif'
      });
      t.textContent = lab;
      svg.appendChild(t);
    });

    // crosshair (behind marks)
    const crosshair = svgEl('line', {
      y1: PAD.t, y2: PAD.t + ih, stroke: cssVar('--baseline'),
      'stroke-width': 1, 'stroke-dasharray': '3,3', visibility: 'hidden'
    });
    svg.appendChild(crosshair);

    // series paths + dots
    const hoverDots = [];
    series.forEach(function (s) {
      const color = cssVar(s.colorVar || '--series-1');
      let d = '', pen = false;
      s.values.forEach(function (v, i) {
        if (v == null) { pen = false; return; }
        d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1);
        pen = true;
      });
      svg.appendChild(svgEl('path', {
        d: d, fill: 'none', stroke: color, 'stroke-width': 2,
        'stroke-linejoin': 'round', 'stroke-linecap': 'round'
      }));
      const dots = [];
      s.values.forEach(function (v, i) {
        if (v == null) { dots.push(null); return; }
        const c = svgEl('circle', {
          cx: x(i), cy: y(v), r: 2.5, fill: color,
          stroke: cssVar('--surface-1'), 'stroke-width': 1
        });
        svg.appendChild(c);
        dots.push(c);
      });
      hoverDots.push({ color: color, dots: dots });
    });

    el.appendChild(svg);

    // legend (only for >= 2 series; a single series is named by the card title)
    if (series.length >= 2) {
      const leg = document.createElement('div');
      leg.className = 'chart-legend';
      series.forEach(function (s) {
        const item = document.createElement('span');
        item.className = 'legend-item';
        const sw = document.createElement('span');
        sw.className = 'legend-swatch';
        sw.style.background = cssVar(s.colorVar || '--series-1');
        item.appendChild(sw);
        item.appendChild(document.createTextNode(s.name));
        leg.appendChild(item);
      });
      el.appendChild(leg);
    }

    // tooltip + hover
    const tip = document.createElement('div');
    tip.className = 'chart-tooltip';
    el.appendChild(tip);

    function onMove(evt) {
      const rect = svg.getBoundingClientRect();
      const px = (evt.clientX - rect.left) * (W / rect.width);
      if (px < PAD.l - 10 || px > W - PAD.r + 10) { onLeave(); return; }
      let idx = 0;
      if (labels.length > 1) {
        idx = Math.round(((px - PAD.l) / iw) * (labels.length - 1));
        idx = Math.max(0, Math.min(labels.length - 1, idx));
      }
      crosshair.setAttribute('x1', x(idx));
      crosshair.setAttribute('x2', x(idx));
      crosshair.setAttribute('visibility', 'visible');
      hoverDots.forEach(function (hs) {
        hs.dots.forEach(function (dot, i) {
          if (dot) dot.setAttribute('r', i === idx ? 4.5 : 2.5);
        });
      });
      let html = '<div class="tt-title">' + labels[idx] + '</div>';
      let any = false;
      series.forEach(function (s, si) {
        const v = s.values[idx];
        if (v == null) return;
        any = true;
        html += '<div class="tt-row"><span class="tt-swatch" style="background:' +
          hoverDots[si].color + '"></span>' + s.name + ': <b>' + yFmt(v) +
          (opts.unit ? ' ' + opts.unit : '') + '</b></div>';
      });
      if (!any) { tip.style.display = 'none'; return; }
      tip.innerHTML = html;
      tip.style.display = 'block';
      const contRect = el.getBoundingClientRect();
      let left = ((x(idx) / W) * rect.width) + rect.left - contRect.left + 12;
      tip.style.top = '8px';
      if (left + tip.offsetWidth > contRect.width - 4) left -= tip.offsetWidth + 24;
      tip.style.left = Math.max(0, left) + 'px';
    }

    function onLeave() {
      tip.style.display = 'none';
      crosshair.setAttribute('visibility', 'hidden');
      hoverDots.forEach(function (hs) {
        hs.dots.forEach(function (dot) { if (dot) dot.setAttribute('r', 2.5); });
      });
    }

    svg.addEventListener('mousemove', onMove);
    svg.addEventListener('mouseleave', onLeave);
  }

  HA.charts = { lineChart: lineChart };
})();
