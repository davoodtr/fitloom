// Insights page: the return on investment, the fair test over time, use, cost, products, sizes and
// questions, from /api/insights. Store data (product names, questions) goes in as escaped text or
// textContent, never as markup.
(() => {
  const params = new URLSearchParams(location.search);
  const isSample = params.get('sample') === '1';
  const days = params.has('days') ? Number(params.get('days')) : 30;
  const out = document.getElementById('out');
  // Violet marks visitors with the agent, gray the comparison group, coral the cost. The three
  // pass the colour-blind separation check and 3:1 contrast on white.
  const C = { on: '#5b47fb', off: '#8c8896', cost: '#e8553a', rest: '#dddae5', grid: '#ecebef', base: '#c9c7d0', text: '#6b6875', wash: 'rgba(29,27,34,0.04)' };
  const canEdit = !!(window.FITLOOM && FITLOOM.storeConnected !== false && ['owner', 'admin'].includes(FITLOOM.role));
  // A running gap is drawn only once each group has this many orders: earlier points are mostly noise.
  const MIN_PLOT_ORDERS = 10;
  let currency = 'GBP';
  let d = null;
  let assume = null;
  let metric = 'net';
  let charts = [];

  // ---------- filters: one row, above everything they scope ----------
  const link = (changes) => {
    const q = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(changes)) v === null ? q.delete(k) : q.set(k, v);
    const s = q.toString();
    return s ? `?${s}` : location.pathname;
  };
  const notConnected = !!(window.FITLOOM && FITLOOM.storeConnected === false);
  document.getElementById('filters').innerHTML =
    '<span class="lab">Period</span><span class="seg">' +
    [[7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'All time']]
      .map(([v, l]) => `<a href="${link({ days: v })}" class="${days === v ? 'on' : ''}">${l}</a>`)
      .join('') +
    '</span><span class="lab">Data</span><span class="seg">' +
    (notConnected
      ? '<a aria-disabled="true" title="Connect your Shopify store first" style="opacity:.45;pointer-events:none">Your store</a>'
      : `<a href="${link({ sample: null })}" class="${isSample ? '' : 'on'}">Your store</a>`) +
    `<a href="${link({ sample: 1 })}" class="${isSample ? 'on' : ''}">Sample data</a></span>`;

  // ---------- formats ----------
  const ok = (x) => x != null && isFinite(x);
  const n0 = (x) => (ok(x) ? Math.round(x).toLocaleString('en-GB') : '-');
  const pc = (x, dg = 1) => (ok(x) ? `${(x * 100).toFixed(dg)}%` : '-');
  const pp = (x) => (ok(x) ? `${x >= 0 ? '+' : '-'}${Math.abs(x * 100).toFixed(2)} pp` : '-');
  const dpp = (a, b) => (ok(a) && ok(b) ? pp(a - b) : '');
  const fmtMoney = (x, dg) => new Intl.NumberFormat('en-GB', { style: 'currency', currency, minimumFractionDigits: dg, maximumFractionDigits: dg }).format(x);
  const money = (x, dg = 2) => (ok(x) ? fmtMoney(x, dg) : '-');
  const signed = (x, dg = 2) => (ok(x) ? `${x >= 0 ? '+' : '-'}${fmtMoney(Math.abs(x), dg)}` : '-');
  // Amounts under 100 keep their pence, so a small cost never reads as zero.
  const sAmt = (x) => signed(x, ok(x) && Math.abs(x) < 100 ? 2 : 0);
  const amt = (x) => money(x, ok(x) && Math.abs(x) < 100 ? 2 : 0);
  // Axis ticks: in full under 10,000, compact above.
  const axisMoney = (x) =>
    Math.abs(x) >= 10000
      ? new Intl.NumberFormat('en-GB', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(x)
      : fmtMoney(x, Math.abs(x) < 10 && x !== 0 ? 2 : 0);
  const usd = (x, dg = 2) => (ok(x) ? `$${Number(x).toFixed(dg)}` : '-');
  const symbol = () => new Intl.NumberFormat('en-GB', { style: 'currency', currency }).formatToParts(0).find((p) => p.type === 'currency').value;
  const dayName = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const sized = (u, w) => (u ? `${u}${u.includes('?') ? '&' : '?'}width=${w}` : '');
  const sum = (xs) => xs.reduce((a, x) => a + x, 0);
  const SECTION = { women: "Women's", men: "Men's", unisex: 'Unisex', other: 'Section not set' };
  const WOMEN_BAND = { XXS: 'UK 4', XS: 'UK 6', S: 'UK 8-10', M: 'UK 12-14', L: 'UK 16-18', XL: 'UK 20-22', XXL: 'UK 24-26', '3XL': 'UK 28-30', '4XL': 'UK 32' };
  const FEATURE_NAMES = {
    'try-on': 'Try-on',
    'outfit try-on': 'Outfit try-on',
    'size, colour and shape': 'Size and colour check',
    'goes with this': 'Goes with this',
    'similar to this': 'Similar to this',
    chat: 'Questions',
    tone: 'Skin tone from photo',
    'tone from photo': 'Skin tone from photo',
  };

  // ---------- building blocks ----------
  const card = (title, body, note = '') => `<section class="card"><h2>${title}</h2>${note ? `<p class="sub">${note}</p>` : ''}${body}</section>`;
  const row = (cells, head = false) => `<tr>${cells.map((c, i) => (head ? `<th${i ? ' class="num"' : ''}>${c}</th>` : `<td${i ? ' class="num"' : ''}>${c}</td>`)).join('')}</tr>`;
  const table = (head, rows) => `<div class="scroll"><table>${row(head, true)}${rows.map((r) => row(r)).join('')}</table></div>`;
  const kv = (pairs) => `<table class="kv">${pairs.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num"><b>${esc(v)}</b></td></tr>`).join('')}</table>`;
  const tableView = (head, rows) => `<details class="tv"><summary>Show as a table</summary>${table(head, rows)}</details>`;
  // Direction drives the arrow, the verdict drives the colour: a drop in refunds is good news.
  const badge = (tone, dir, text) => `<span class="badge ${tone}"><i aria-hidden="true">${dir === 'up' ? '▲' : dir === 'down' ? '▼' : '≈'}</i>${esc(text)}</span>`;
  // Where a 95% range sits: above zero, below zero, or across it.
  const side = (ci) => (!ci ? 'none' : ci.low > 0 ? 'up' : ci.high < 0 ? 'down' : 'chance');
  // Ranked or ordered bars: one hue, the value at the bar's end, the share in the hover title.
  function bars(rows, total) {
    if (!rows.length) return '<div class="muted small">Nothing yet.</div>';
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return `<div class="rows">${rows
      .map(
        ([label, v]) =>
          `<div class="r" title="${esc(label)}: ${n0(v)}${total ? ` (${pc(v / total)})` : ''}"><span>${esc(label)}</span>` +
          `<span class="track"><span class="barbox"><span class="fill" style="width:${((100 * v) / max).toFixed(1)}%"></span></span><span class="num">${n0(v)}</span></span></div>`
      )
      .join('')}</div>`;
  }

  // ---------- charts: SVG drawn at the card's real width, so text stays 11px ----------
  const niceStep = (x) => {
    if (!(x > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(x)));
    const f = x / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  };
  function scale(min, max, count = 4) {
    if (max - min < 1e-9) max = min + (Math.abs(min) || 1);
    const step = niceStep((max - min) / count);
    const lo = Math.floor(min / step + 1e-9) * step;
    const hi = Math.ceil(max / step - 1e-9) * step;
    const list = [];
    for (let v = lo; v <= hi + step / 2; v += step) list.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return { lo, hi, list };
  }
  const labelEvery = (n, width) => Math.max(1, Math.ceil(n / Math.max(2, Math.floor(width / 90))));
  const textNode = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = text;
    return el;
  };
  function tipRow(color, value, label, extra) {
    const div = document.createElement('div');
    const key = document.createElement('i');
    key.className = 'k';
    key.style.background = color;
    div.append(key, textNode('b', '', value), document.createTextNode(label));
    if (extra) div.append(textNode('span', 'r', ` ${extra}`));
    return div;
  }
  function placeTip(el, tip, px) {
    tip.hidden = false;
    const w = el.clientWidth;
    let left = px + 14;
    if (left + tip.offsetWidth > w) left = px - 14 - tip.offsetWidth;
    tip.style.left = `${Math.max(0, left)}px`;
    tip.style.top = '4px';
  }
  function mount(id, draw) {
    const el = out.querySelector(`#${id}`);
    if (!el) return;
    const run = () => draw(el);
    charts.push(run);
    run();
  }
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => charts.forEach((f) => f()), 150);
  });

  // Lines over days with a crosshair: series = [{ name, color, values, band?, fmt }].
  function lineChart(el, o) {
    const width = Math.max(260, el.clientWidth || 600);
    const H = o.height || 250, R = 12, T = 12, B = 28;
    const n = o.dates.length;
    const vals = [];
    for (const s of o.series) {
      s.values.forEach((v, i) => {
        if (ok(v)) vals.push(v);
        if (s.band && s.band[i]) vals.push(s.band[i][0], s.band[i][1]);
      });
    }
    if (!vals.length) {
      el.innerHTML = `<div class="empty">${esc(o.empty || 'Not enough data in this period yet.')}</div>`;
      return;
    }
    let min = Math.min(...vals), max = Math.max(...vals);
    if (o.zero) {
      min = Math.min(min, 0);
      max = Math.max(max, 0);
    }
    const sc = scale(min, max, 4);
    const L = Math.max(...sc.list.map((v) => o.axis(v).length)) * 6.6 + 14;
    const pw = width - L - R, ph = H - T - B;
    const x = (i) => L + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
    const y = (v) => T + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph;
    let svg = `<svg width="${width}" height="${H}" role="img" aria-label="${esc(o.label)}">`;
    for (const v of sc.list) {
      svg += `<line x1="${L}" x2="${width - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 && sc.lo < 0 ? C.base : C.grid}" stroke-width="1"/>`;
      svg += `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.text}">${esc(o.axis(v))}</text>`;
    }
    svg += `<line x1="${L}" x2="${width - R}" y1="${y(Math.max(sc.lo, 0))}" y2="${y(Math.max(sc.lo, 0))}" stroke="${C.base}" stroke-width="1"/>`;
    // Bands first, then lines, so lines sit on top.
    for (const s of o.series) {
      if (!s.band) continue;
      let run = [];
      const flush = () => {
        if (run.length > 1) {
          const top = run.map((i) => `${x(i)},${y(s.band[i][1])}`);
          const bottom = run.map((i) => `${x(i)},${y(s.band[i][0])}`).reverse();
          svg += `<polygon points="${top.concat(bottom).join(' ')}" fill="${s.color}" fill-opacity="0.1"/>`;
        }
        run = [];
      };
      s.band.forEach((b, i) => (b ? run.push(i) : flush()));
      flush();
    }
    for (const s of o.series) {
      let path = '';
      let pen = false;
      s.values.forEach((v, i) => {
        if (!ok(v)) return (pen = false);
        path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
        pen = true;
      });
      if (path) svg += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const lastI = s.values.map((v, i) => (ok(v) ? i : -1)).filter((i) => i >= 0).pop();
      if (lastI != null) svg += `<circle cx="${x(lastI)}" cy="${y(s.values[lastI])}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`;
    }
    const every = labelEvery(n, pw);
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      if (last || (i % every === 0 && n - 1 - i >= every * 0.8)) {
        svg += `<text x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : last ? 'end' : 'middle'}" font-size="11" fill="${C.text}">${esc(o.labels ? o.labels[i] : dayName(o.dates[i]))}</text>`;
      }
    }
    svg += `<g class="xh" visibility="hidden"><line y1="${T}" y2="${T + ph}" stroke="${C.text}" stroke-width="1" stroke-opacity="0.5"/>${o.series
      .map((s) => `<circle r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`)
      .join('')}</g>`;
    svg += `<rect class="hit" x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent" tabindex="0" aria-label="${esc(o.label)}. Use the arrow keys to read each day."/>`;
    el.innerHTML = `${svg}</svg><div class="tip" hidden></div>`;

    const hit = el.querySelector('.hit');
    const xh = el.querySelector('.xh');
    const tip = el.querySelector('.tip');
    const dots = xh.querySelectorAll('circle');
    let at = n - 1;
    const show = (i) => {
      at = Math.max(0, Math.min(n - 1, i));
      xh.setAttribute('visibility', 'visible');
      xh.querySelector('line').setAttribute('x1', x(at));
      xh.querySelector('line').setAttribute('x2', x(at));
      o.series.forEach((s, k) => {
        const v = s.values[at];
        dots[k].setAttribute('visibility', ok(v) ? 'visible' : 'hidden');
        if (ok(v)) {
          dots[k].setAttribute('cx', x(at));
          dots[k].setAttribute('cy', y(v));
        }
      });
      tip.replaceChildren(
        textNode('div', 'd', o.tipLabels ? o.tipLabels[at] : dayName(o.dates[at])),
        ...o.series.map((s) => {
          const v = s.values[at];
          const b = s.band && s.band[at];
          return tipRow(s.color, ok(v) ? s.fmt(v) : '-', ` ${s.name}`, b ? `(95% range ${s.fmt(b[0])} to ${s.fmt(b[1])})` : '');
        })
      );
      placeTip(el, tip, x(at));
    };
    const hide = () => {
      xh.setAttribute('visibility', 'hidden');
      tip.hidden = true;
    };
    hit.addEventListener('pointermove', (e) => {
      const box = hit.getBoundingClientRect();
      show(Math.round(((e.clientX - box.left) / box.width) * (n - 1)));
    });
    hit.addEventListener('pointerleave', hide);
    hit.addEventListener('focus', () => show(at));
    hit.addEventListener('blur', hide);
    hit.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        show(at + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });
  }

  // Stacked columns, one per day or week: stacks = [{ name, color, values }], bottom first.
  function columnChart(el, o) {
    const width = Math.max(260, el.clientWidth || 600);
    const H = o.height || 220, R = 8, T = 12, B = 28;
    const n = o.labels.length;
    const totals = o.labels.map((_, i) => sum(o.stacks.map((s) => s.values[i] || 0)));
    if (!n || !totals.some((v) => v > 0)) {
      el.innerHTML = `<div class="empty">${esc(o.empty || 'Nothing in this period yet.')}</div>`;
      return;
    }
    const sc = scale(0, Math.max(...totals), 4);
    const L = Math.max(...sc.list.map((v) => o.axis(v).length)) * 6.6 + 14;
    const pw = width - L - R, ph = H - T - B;
    const y = (v) => T + ph - (v / sc.hi) * ph;
    const band = pw / n;
    const bw = Math.max(2, Math.min(24, band * 0.66));
    let svg = `<svg width="${width}" height="${H}" role="img" aria-label="${esc(o.label)}">`;
    for (const v of sc.list) {
      svg += `<line x1="${L}" x2="${width - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? C.base : C.grid}" stroke-width="1"/>`;
      svg += `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.text}">${esc(o.axis(v))}</text>`;
    }
    const every = labelEvery(n, pw);
    for (let i = 0; i < n; i++) {
      const x0 = L + i * band + (band - bw) / 2;
      svg += `<rect class="wash" data-i="${i}" x="${L + i * band}" y="${T}" width="${band}" height="${ph}" fill="transparent"/>`;
      const parts = o.stacks.map((s) => s.values[i] || 0);
      const topK = parts.map((v, k) => (v > 0 ? k : -1)).filter((k) => k >= 0).pop();
      let base = y(0);
      parts.forEach((v, k) => {
        if (v <= 0) return;
        const top = y(sum(parts.slice(0, k + 1)));
        // A 2px surface gap between stacked parts.
        const h = base - top - (k > 0 && base < y(0) ? 2 : 0);
        if (h > 0.5) {
          const r = k === topK ? Math.min(4, bw / 2, h) : 0;
          const yy = base - h - (k > 0 && base < y(0) ? 2 : 0);
          svg += `<path d="M${x0},${yy + h}V${yy + r}Q${x0},${yy} ${x0 + r},${yy}H${x0 + bw - r}Q${x0 + bw},${yy} ${x0 + bw},${yy + r}V${yy + h}Z" fill="${o.stacks[k].color}"/>`;
        }
        base = top;
      });
      const last = i === n - 1;
      if (last || (i % every === 0 && n - 1 - i >= every * 0.8)) {
        svg += `<text x="${x0 + bw / 2}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : last ? 'end' : 'middle'}" font-size="11" fill="${C.text}">${esc(o.labels[i])}</text>`;
      }
      svg += `<rect class="hit" data-i="${i}" x="${L + i * band}" y="${T}" width="${band}" height="${ph}" fill="transparent" tabindex="0" aria-label="${esc(o.aria(i))}"/>`;
    }
    el.innerHTML = `${svg}</svg><div class="tip" hidden></div>`;
    const tip = el.querySelector('.tip');
    el.querySelectorAll('.hit').forEach((h) => {
      const i = Number(h.dataset.i);
      const wash = el.querySelector(`.wash[data-i="${i}"]`);
      const show = () => {
        wash.setAttribute('fill', C.wash);
        tip.replaceChildren(textNode('div', 'd', o.tipLabels ? o.tipLabels[i] : o.labels[i]), ...o.tip(i));
        placeTip(el, tip, L + i * band + band / 2);
      };
      const hide = () => {
        wash.setAttribute('fill', 'transparent');
        tip.hidden = true;
      };
      h.addEventListener('pointerenter', show);
      h.addEventListener('focus', show);
      h.addEventListener('pointerleave', hide);
      h.addEventListener('blur', hide);
    });
  }

  // A small trend line for a tile: the period in gray, today's point in violet.
  function sparkChart(el, values) {
    const width = Math.max(120, el.clientWidth || 200);
    const H = 36;
    const vs = values.filter(ok);
    if (vs.length < 2) {
      el.innerHTML = '';
      return;
    }
    const min = Math.min(...vs), max = Math.max(...vs);
    const x = (i) => 4 + (i / (values.length - 1)) * (width - 8);
    const y = (v) => 4 + (H - 8) * (1 - (max === min ? 0.5 : (v - min) / (max - min)));
    let path = '';
    let pen = false;
    values.forEach((v, i) => {
      if (!ok(v)) return (pen = false);
      path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    const li = values.map((v, i) => (ok(v) ? i : -1)).filter((i) => i >= 0).pop();
    el.innerHTML = `<svg width="${width}" height="${H}" aria-hidden="true"><path d="${path}" fill="none" stroke="${C.off}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${x(li)}" cy="${y(values[li])}" r="4" fill="${C.on}" stroke="#fff" stroke-width="2"/></svg>`;
  }

  // Long periods read better by week.
  function byWeek(dates, arrays) {
    const weekOf = (iso) => {
      const t = Date.parse(`${iso}T00:00:00Z`);
      return new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
    };
    if (dates.length <= 62) return { labels: dates.map(dayName), tipLabels: dates.map(dayName), ...arrays };
    const keys = [...new Set(dates.map(weekOf))];
    const at = new Map(keys.map((k, i) => [k, i]));
    const res = { labels: keys.map(dayName), tipLabels: keys.map((k) => `Week of ${dayName(k)}`) };
    for (const [name, arr] of Object.entries(arrays)) {
      res[name] = keys.map(() => 0);
      dates.forEach((iso, i) => (res[name][at.get(weekOf(iso))] += arr[i]));
    }
    return res;
  }

  // ---------- the return on investment ----------
  const toLocal = (u) => (!ok(u) ? null : d.fx && d.fx.rate ? u * d.fx.rate : currency === 'USD' ? u : null);
  // From running totals r (visitors, orders, the two gaps), the model cost so far and the days so far.
  function roiAt(r, costUsd, dayCount) {
    const models = toLocal(costUsd) ?? 0;
    const plan = (assume.planFee * dayCount) / 30.4375;
    const cost = models + plan;
    const pv = r.perVisitor;
    if (!pv) return { models, plan, cost };
    const m = assume.marginPct / 100;
    const rf = r.refunds;
    const extra = pv.diff * r.on.visitors;
    const extraSe = ((pv.high - pv.low) / 3.92) * r.on.visitors;
    const avoided = rf ? rf.diff * r.on.orders : 0;
    const avoidedSe = rf ? ((rf.high - rf.low) / 3.92) * r.on.orders : 0;
    const profit = extra * m;
    const saving = avoided * assume.returnCost;
    const value = profit + saving;
    const se = Math.sqrt((extraSe * m) ** 2 + (avoidedSe * assume.returnCost) ** 2);
    return {
      models, plan, cost, extra, profit, avoided, saving, value,
      valueLow: value - 1.96 * se, valueHigh: value + 1.96 * se,
      net: value - cost, netLow: value - 1.96 * se - cost, netHigh: value + 1.96 * se - cost,
    };
  }
  const costToDate = () => {
    let c = 0;
    return d.series.days.map((_, i) => (c += d.series.imageUsd[i] + d.series.textUsd[i]));
  };
  const periodName = () => (days ? `last ${days} days` : 'all time');
  // Days from the start of the period to the end of day i (or to now), for the plan fee.
  const DAY_MS = 86400000;
  const elapsed = (i) => (Math.min(d.period.end, Date.parse(`${d.series.days[i]}T00:00:00Z`) + DAY_MS) - d.period.start) / DAY_MS;

  function roiBody() {
    const t = d.test;
    const last = d.series.running[d.series.running.length - 1];
    const r = last ? roiAt(last, d.cost.total, (d.period.end - d.period.start) / DAY_MS) : null;
    const br = (label, value, hint = '', total = false) =>
      `<div class="r${total ? ' total' : ''}"><span>${esc(label)}</span><span class="n">${esc(value)}</span>${hint ? `<span class="h">${esc(hint)}</span>` : ''}</div>`;
    let head;
    if (!t.enough || !r || r.net == null) {
      head =
        `<div class="eyebrow">Net gain from the agent, ${periodName()}</div><div class="hero-num quiet">Too early to tell</div>` +
        `<p class="range">The fair test needs ${d.minOrders} orders in each group. So far: ${n0(t.on.orders)} with the agent and ${n0(t.off.orders)} without.</p>` +
        (r ? `<p class="small muted" style="margin-top:12px">Agent cost so far: ${esc(money(r.cost))}.</p>` : '');
    } else {
      const v = r.netLow > 0 ? 'up' : r.netHigh < 0 ? 'down' : 'chance';
      const word = { up: 'The agent pays for itself', down: 'The agent costs more than it earns', chance: 'Not proven yet' }[v];
      head =
        `<div class="eyebrow">Net gain from the agent, ${periodName()}</div>` +
        `<div class="hero-num">${esc(sAmt(r.net))}</div>` +
        `<p class="range">95% range ${esc(sAmt(r.netLow))} to ${esc(sAmt(r.netHigh))}</p>` +
        badge(v === 'up' ? 'good' : v === 'down' ? 'bad' : '', v === 'chance' ? 'flat' : v, word) +
        `<p class="small muted" style="margin:12px 0 0">` +
        (v === 'up' && r.cost > 0 ? `${esc(money(r.value / r.cost))} back for every ${esc(fmtMoney(1, 0))} spent, at the best estimate. ` : '') +
        (v === 'chance' ? 'The range includes a loss, so chance can still explain the gap.' : '') +
        (v === 'chance' && t.detectable ? ` The test finds a conversion gap of about ${(t.detectable * 100).toFixed(1)} pp or more today. A smaller gap needs more visitors.` : '') +
        '</p>';
    }
    const bridge =
      r && r.net != null
        ? `<div class="bridge">` +
          br('Extra revenue after refunds', sAmt(r.extra), `${signed(last.perVisitor.diff)} per visitor × ${n0(last.on.visitors)} visitors with the agent`) +
          br(`Gross profit at ${assume.marginPct}% margin`, sAmt(r.profit)) +
          br('Returns avoided', sAmt(r.saving), `${n0(Math.abs(r.avoided))} ${r.avoided >= 0 ? 'fewer' : 'more'} returns × ${money(assume.returnCost)} each`) +
          br('Agent cost', sAmt(-r.cost), `Model calls ${money(r.models)}${assume.planFee ? ` + plan fee ${money(r.plan)}` : ', no plan fee set'}`) +
          br('Net gain', sAmt(r.net), '', true) +
          '</div>'
        : `<div class="bridge">${r ? br('Agent cost so far', sAmt(-r.cost), `Model calls ${money(r.models)}${assume.planFee ? ` + plan fee ${money(r.plan)}` : ''}`, true) : ''}</div>`;
    return `<div class="roi-grid"><div>${head}</div>${bridge}</div>`;
  }

  function roiChart(el) {
    const s = d.series;
    const cum = costToDate();
    const pts = s.running.map((r, i) => {
      const x = roiAt(r, cum[i], elapsed(i));
      const enough = r.on.orders >= MIN_PLOT_ORDERS && r.off.orders >= MIN_PLOT_ORDERS && x.value != null;
      return { value: enough ? x.value : null, band: enough ? [x.valueLow, x.valueHigh] : null, cost: x.cost };
    });
    lineChart(el, {
      dates: s.days,
      zero: true,
      axis: axisMoney,
      label: 'Extra profit from the agent and the agent cost, running total by day',
      empty: 'No visits in this period yet.',
      series: [
        { name: 'Extra profit and savings', color: C.on, values: pts.map((p) => p.value), band: pts.map((p) => p.band), fmt: sAmt },
        { name: 'Agent cost', color: C.cost, values: pts.map((p) => p.cost), fmt: amt },
      ],
    });
  }

  function roiCard() {
    const sym = symbol();
    return (
      `<section class="card" id="roi"><div class="chead"><div><h2>Return on investment</h2>` +
      `<p class="sub" style="margin:0">What the agent adds after refunds, margin and returns, minus what it costs. From the fair test: one visitor in ten never sees the agent.</p></div></div>` +
      `<div id="roiBody">${roiBody()}</div>` +
      `<h3 style="margin:24px 0 2px">Extra profit and cost, running total</h3>` +
      `<div class="legend"><span><i class="k" style="background:${C.on}"></i>Extra profit and savings, best estimate</span><span><i class="k band" style="background:${C.on};opacity:.18;width:14px"></i>95% range</span><span><i class="k" style="background:${C.cost}"></i>Agent cost</span></div>` +
      `<div class="chart" id="roiChart"></div>` +
      `<p class="small muted" style="margin:8px 0 0">The estimate starts once each group has ${MIN_PLOT_ORDERS} orders. The range narrows as visits add up. When the whole range sits above the cost line, the agent has paid for itself.</p>` +
      `<form class="assume" id="assume" onsubmit="return false">` +
      `<label>Gross margin<span class="inp"><input type="number" name="marginPct" min="0" max="100" step="1" value="${assume.marginPct}"> %</span></label>` +
      `<label>Cost to handle one return<span class="inp">${esc(sym)} <input type="number" name="returnCost" min="0" max="1000" step="0.5" value="${assume.returnCost}"></span></label>` +
      `<label>Fitloom plan fee per month<span class="inp">${esc(sym)} <input type="number" name="planFee" min="0" step="1" value="${assume.planFee}"></span></label>` +
      (canEdit && !isSample ? '<button type="button" class="ghost" id="saveRoi">Save</button>' : '') +
      `<span class="small muted" id="roiMsg">${assume.saved ? 'Your figures.' : 'Example figures. Set your own.'}${canEdit && !isSample ? '' : ' Changes here are not saved.'}</span></form>` +
      `<details class="tv"><summary>How this is worked out</summary><div class="small muted" style="max-width:820px">` +
      '<p>Extra revenue = revenue after refunds per visitor with the agent, minus the same without it, times the visitors who had the agent. Visitors are picked at random for the comparison group, so the gap is the agent\'s effect.</p>' +
      '<p>Gross profit = extra revenue × your margin. Returns avoided = (refund rate without the agent − with it) × orders with the agent × your cost per return.</p>' +
      `<p>Agent cost = model calls at Google's list prices${currency !== 'USD' ? ', converted at the day\'s exchange rate' : ''}, plus your plan fee for the days in the period. The one-time catalogue set-up is not included.</p>` +
      '<p>The 95% range shows how far chance alone could move the estimate.</p></div></details></section>'
    );
  }

  function wireRoi() {
    const form = out.querySelector('#assume');
    if (!form) return;
    const msg = form.querySelector('#roiMsg');
    form.addEventListener('input', () => {
      const f = new FormData(form);
      assume = {
        ...assume,
        marginPct: Math.max(0, Math.min(100, Number(f.get('marginPct')) || 0)),
        returnCost: Math.max(0, Number(f.get('returnCost')) || 0),
        planFee: Math.max(0, Number(f.get('planFee')) || 0),
      };
      out.querySelector('#roiBody').innerHTML = roiBody();
      roiChart(out.querySelector('#roiChart'));
      msg.textContent = canEdit && !isSample ? 'Not saved yet.' : 'Changes here are not saved.';
    });
    const save = form.querySelector('#saveRoi');
    if (save) {
      save.addEventListener('click', async () => {
        save.disabled = true;
        try {
          const r = await api('/api/admin/roi', { marginPct: assume.marginPct, returnCost: assume.returnCost, planFee: assume.planFee });
          assume = r.roi;
          msg.textContent = 'Saved.';
        } catch (e) {
          msg.textContent = e.message;
        }
        save.disabled = false;
      });
    }
  }

  // ---------- agent on vs agent off, running totals ----------
  const METRICS = {
    net: { tab: 'Revenue per visitor', label: 'Revenue per visitor, after refunds', get: (g) => (g.visitors >= 50 ? g.net / g.visitors : null), fmt: (v) => money(v), axis: (v) => fmtMoney(v, 2) },
    conv: { tab: 'Conversion', label: 'Conversion per visitor', get: (g) => (g.visitors >= 50 ? g.buyers / g.visitors : null), fmt: (v) => pc(v, 2), axis: (v) => pc(v, 1) },
    aov: { tab: 'Order value', label: 'Average order value', get: (g) => (g.orders >= 5 ? g.gross / g.orders : null), fmt: (v) => money(v), axis: (v) => fmtMoney(v, 0) },
    refund: { tab: 'Refunds', label: 'Orders refunded', get: (g) => (g.orders >= 5 ? g.refunded / g.orders : null), fmt: (v) => pc(v), axis: (v) => pc(v, 0) },
  };
  function testChart(el) {
    const m = METRICS[metric];
    const run = d.series.running;
    const on = run.map((r) => m.get(r.on));
    const off = run.map((r) => m.get(r.off));
    lineChart(el, {
      dates: d.series.days,
      axis: m.axis,
      label: `${m.label}, with and without the agent, running total by day`,
      empty: 'Each group needs 50 visitors (or 5 orders) before a line starts.',
      series: [
        { name: 'With the agent', color: C.on, values: on, fmt: m.fmt },
        { name: 'Without the agent', color: C.off, values: off, fmt: m.fmt },
      ],
    });
    const last = run[run.length - 1];
    out.querySelector('#testLegend').innerHTML =
      `<span><i class="k" style="background:${C.on}"></i>With the agent<b>${last ? esc(m.fmt(m.get(last.on))) : '-'}</b></span>` +
      `<span><i class="k" style="background:${C.off}"></i>Without the agent (comparison group)<b>${last ? esc(m.fmt(m.get(last.off))) : '-'}</b></span>`;
    out.querySelectorAll('#metricTabs button').forEach((b) => b.classList.toggle('on', b.dataset.m === metric));
  }

  // ---------- the page ----------
  function render() {
    charts = [];
    const u = d.usage;
    const t = d.test;
    const c = d.cost;
    const s = d.series;
    const local = (x) => toLocal(x);
    const share = local(c.total) != null && c.revenueFromUsedVisits > 0 ? local(c.total) / c.revenueFromUsedVisits : null;

    const banner = isSample
      ? '<div class="sample">Sample data: 30,000 made-up visits over 30 days, with this store\'s products, prices and sizes. None of these numbers are results. Switch to "Your store" for real visits.</div>'
      : d.totals.visits < 200
        ? `<div class="sample">Your store has ${n0(d.totals.visits)} ${d.totals.visits === 1 ? 'visit' : 'visits'} in this period, so most numbers are still empty. They fill in as shoppers visit. Choose "Sample data" to see the page at scale.</div>`
        : '';

    // Tiles: use, conversion, revenue per visitor, cost.
    const convSide = side(t.conversion);
    const netSide = side(t.netPerVisitor);
    const chanceWord = (sd) => (t.enough ? (sd === 'chance' ? 'could be chance' : 'larger than chance') : 'too few orders to tell');
    const tile = (label, value, vs, badgeHtml, sub, sparkId) =>
      `<div class="card tile"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div>${vs ? `<div class="vs">${esc(vs)}</div>` : ''}${badgeHtml || ''}` +
      `${sparkId ? `<div class="spark" id="${sparkId}"></div>` : ''}${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>`;
    const tiles =
      tile('Visitors who used the agent', pc(u.visitors ? u.usedVisitors / u.visitors : null), `${n0(u.usedVisitors)} of ${n0(u.visitors)} visitors`, '', `The line shows the share by day. ${u.actionsPerUsedVisit ? u.actionsPerUsedVisit.toFixed(1) : '-'} actions per visit that used it.`, 'sparkUse') +
      tile(
        'Conversion per visitor',
        pc(t.on.conversionVisitor, 2),
        `vs ${pc(t.off.conversionVisitor, 2)} without the agent`,
        t.conversion ? badge(convSide === 'up' ? 'good' : convSide === 'down' ? 'bad' : '', t.conversion.diff >= 0 ? 'up' : 'down', `${pp(t.conversion.diff)} · ${chanceWord(convSide)}`) : '',
        `${n0(t.on.orders)} and ${n0(t.off.orders)} orders`
      ) +
      tile(
        'Revenue per visitor, after refunds',
        money(t.on.netPerVisitor),
        `vs ${money(t.off.netPerVisitor)} without the agent`,
        t.netPerVisitor ? badge(netSide === 'up' ? 'good' : netSide === 'down' ? 'bad' : '', t.netPerVisitor.diff >= 0 ? 'up' : 'down', `${signed(t.netPerVisitor.diff)} · ${chanceWord(netSide)}`) : '',
        `Average order ${money(t.on.aov)} vs ${money(t.off.aov)}`
      ) +
      tile('Agent cost', usd(c.total), local(c.total) != null && currency !== 'USD' ? `about ${money(local(c.total))}` : '', '', `The line shows the cost by day. ${usd(c.perUsedVisit, 3)} per visit that used it${share != null ? `, ${pc(share, 2)} of their revenue` : ''}.`, 'sparkCost');

    // The fair test: words, then the numbers.
    let verdict;
    const tone = t.verdict === 'better' ? 'good' : t.verdict === 'worse' ? 'bad' : '';
    if (t.verdict === 'too-few') {
      verdict = `Too few orders to tell yet: ${n0(t.on.orders)} with the agent and ${n0(t.off.orders)} without. The test needs at least ${d.minOrders} orders in each group.`;
    } else {
      const range = `${pp(t.conversion.low)} to ${pp(t.conversion.high)}`;
      verdict =
        t.verdict === 'unclear'
          ? `No clear difference yet. Conversion per visitor differs by ${pp(t.conversion.diff)}, and the 95% range runs from ${range}, so chance can explain it.`
          : t.verdict === 'better'
            ? `The agent lifts conversion by ${pp(t.conversion.diff)} per visitor (95% range ${range}).`
            : `Visitors with the agent convert less: ${pp(t.conversion.diff)} per visitor (95% range ${range}). Read the agent's answers in Conversations.`;
      if (t.verdict !== 'better' && t.detectable) verdict += ` With today's numbers, the test can find a gap of about ${(t.detectable * 100).toFixed(1)} pp or more. A smaller gap needs more visitors.`;
    }
    const testTable = table(
      ['', 'With the agent', 'Without the agent', 'Difference'],
      [
        ['Visitors', n0(t.on.visitors), n0(t.off.visitors), ''],
        ['Visits', n0(t.on.visits), n0(t.off.visits), ''],
        ['Visits that added to bag', pc(t.on.addRate), pc(t.off.addRate), dpp(t.on.addRate, t.off.addRate)],
        ['Orders', n0(t.on.orders), n0(t.off.orders), ''],
        ['<b>Conversion per visitor</b>', `<b>${pc(t.on.conversionVisitor, 2)}</b>`, `<b>${pc(t.off.conversionVisitor, 2)}</b>`, `<b>${dpp(t.on.conversionVisitor, t.off.conversionVisitor)}</b>`],
        ['Conversion per visit', pc(t.on.conversionVisit, 2), pc(t.off.conversionVisit, 2), dpp(t.on.conversionVisit, t.off.conversionVisit)],
        ['Average order value', money(t.on.aov), money(t.off.aov), ok(t.on.aov) && ok(t.off.aov) ? signed(t.on.aov - t.off.aov) : ''],
        ['Revenue per visitor, after refunds', money(t.on.netPerVisitor), money(t.off.netPerVisitor), t.netPerVisitor ? signed(t.netPerVisitor.diff) : ''],
        ['Orders refunded', pc(t.on.refundRate), pc(t.off.refundRate), dpp(t.on.refundRate, t.off.refundRate)],
      ]
    );
    const testCard =
      `<section class="card"><div class="chead"><div><h2>With the agent vs without it, over time</h2>` +
      '<p class="sub" style="margin:0">Running totals from the start of the period. One visitor in ten never sees the agent, picked at random, so the gap between the lines is the agent\'s effect.</p></div>' +
      `<span class="seg" id="metricTabs">${Object.entries(METRICS).map(([k, m]) => `<button type="button" data-m="${k}" class="${k === metric ? 'on' : ''}">${m.tab}</button>`).join('')}</span></div>` +
      '<div class="legend" id="testLegend" style="margin-top:14px"></div><div class="chart" id="testChart"></div>' +
      `<div class="verdict ${tone}">${esc(verdict)}</div>` +
      `<details class="tv"><summary>Show all the numbers</summary>${testTable}</details></section>`;

    // Daily use and daily cost.
    const useData = byWeek(s.days, { used: s.usedOn, rest: s.visitsOn.map((v, i) => v - s.usedOn[i]) });
    const costData = byWeek(s.days, { image: s.imageUsd, text: s.textUsd });
    const useCard =
      card(
        'Visits that used the agent',
        `<div class="legend"><span><i class="k box" style="background:${C.on}"></i>Used the agent</span><span><i class="k box" style="background:${C.rest}"></i>Did not use it</span></div>` +
          '<div class="chart" id="useChart"></div>' +
          tableView(['Day', 'Visits', 'Used the agent', 'Share'], useData.labels.map((_, i) => [useData.tipLabels[i], n0(useData.used[i] + useData.rest[i]), n0(useData.used[i]), pc(useData.used[i] + useData.rest[i] ? useData.used[i] / (useData.used[i] + useData.rest[i]) : null)])),
        `Visits that could see the agent, by ${s.days.length > 62 ? 'week' : 'day'}.`
      );
    const first = u.funnel[0][1];
    const funnelCard = card('From visit to order', bars(u.funnel.map(([label, v]) => [label, v]), first), 'Visits that could see the agent.');
    const costChartCard = card(
      'Model cost',
      `<div class="legend"><span><i class="k box" style="background:${C.on}"></i>Try-on images</span><span><i class="k box" style="background:${C.cost}"></i>Text answers</span></div>` +
        '<div class="chart" id="costChart"></div>' +
        tableView(['Day', 'Try-on images', 'Text answers', 'Total'], costData.labels.map((_, i) => [costData.tipLabels[i], usd(costData.image[i]), usd(costData.text[i]), usd(costData.image[i] + costData.text[i])])),
      `Estimated from list prices for each model call, by ${s.days.length > 62 ? 'week' : 'day'}, in US dollars.`
    );
    const fx = d.fx;
    const fxNote = fx && fx.rate && currency !== 'USD' ? `Exchange rate: 1 USD = ${fx.rate} ${currency}, ${fx.source}${fx.date ? `, ${dayName(fx.date)}` : ''}. ` : '';
    const costTable = table(
      ['Feature', 'Calls', 'Cost', 'Average time', 'Failed'],
      c.byFeature.map((f) => [esc(FEATURE_NAMES[f.feature] || f.feature), n0(f.calls), usd(f.usd), f.avgSeconds != null ? `${f.avgSeconds.toFixed(1)} s` : '-', n0(f.failed)])
    );
    const costCard = card(
      'What the agent costs',
      kv([
        ['Total', `${usd(c.total)}${local(c.total) != null && currency !== 'USD' ? ` (about ${money(local(c.total))})` : ''}`],
        ['Per visit that used the agent', usd(c.perUsedVisit, 3)],
        ['Per order from those visits', usd(c.perAgentOrder)],
        ['Per 1,000 visits', usd(c.per1000Visits)],
        ['Share of the revenue from those visits', pc(share, 2)],
        ...(c.setupCost != null ? [['Catalogue set-up, one time', usd(c.setupCost)]] : []),
      ]) + `<div style="margin-top:14px">${costTable}</div>`,
      `${fxNote}Your model provider's bill is the final figure.`
    );

    // What shoppers used.
    const un = d.users.notUsed;
    const us = d.users.used;
    const tr = u.tryon;
    const tryLine = `Try-on: ${n0(tr.started)} started, ${n0(tr.finished)} finished, ${n0(tr.failed)} failed${tr.avgSeconds ? `, ready in ${tr.avgSeconds.toFixed(1)} s on average` : ''}. ${n0(tr.savedImages)} saved images shown again at no cost.`;
    const featureCard = card(
      'What shoppers used',
      table(['Feature', 'Visits', 'Times used', 'Added to bag after', 'Ordered after'], u.features.map((f) => [esc(f.label), n0(f.visits), n0(f.uses), pc(f.addRate), pc(f.orderRate)])) +
        `<p class="small muted" style="margin:12px 0 0">${esc(tryLine)} ${n0(u.returningUsers)} visitors used the agent on more than one visit. Visits that did not use the agent: ${pc(un.addRate)} added to bag.</p>`,
      'Visits that could see the agent. One visit can use several features.'
    );

    // Products, sizes, questions, AI arrivals.
    const productCard = card(
      'Products shoppers explored with the agent',
      d.products.length
        ? table(
            ['Product', 'Size checks', 'Try-ons', 'Added from the agent', 'Orders', 'Orders after the agent'],
            d.products.map((p) => [
              `<span class="prod">${p.image ? `<img class="thumb" src="${esc(sized(p.image, 120))}" alt="">` : ''}<span><b>${esc(p.title)}</b><span class="small muted">${SECTION[p.section] || ''}</span></span></span>`,
              n0(p.checks), n0(p.tryons), n0(p.agentAdds), n0(p.orders), n0(p.ordersAfterAgent),
            ])
          )
        : '<div class="muted small">No product has had a size check or try-on in this period.</div>',
      'The 12 products with the most size checks, try-ons and adds from the agent.'
    );
    const sizeBlocks = ['women', 'men', 'unisex', 'other']
      .filter((sec) => d.sizes.recommended[sec]?.length)
      .map((sec) => {
        const list = d.sizes.recommended[sec];
        const letters = list.filter(([k]) => !/^\d+$/.test(k));
        const waists = list.filter(([k]) => /^\d+$/.test(k));
        const total = (rows) => rows.reduce((a, [, v]) => a + v, 0);
        const label = ([k, v]) => [sec === 'women' && WOMEN_BAND[k] ? `${k} (${WOMEN_BAND[k]})` : k, v];
        return (
          `<div><h3>${SECTION[sec]}</h3>` +
          (letters.length ? bars(letters.map(label), total(letters)) : '') +
          (waists.length ? `<div class="small muted" style="margin:10px 0 4px">Waist (trousers and jeans)</div>${bars(waists.map(([k, v]) => [`${k} in`, v]), total(waists))}` : '') +
          '</div>'
        );
      });
    const conf = d.sizes.confidence;
    const confTotal = (conf.high || 0) + (conf.medium || 0) + (conf.low || 0);
    const sizesCard = card(
      'Sizes the agent recommended',
      `<div class="two">${sizeBlocks.join('') || '<div class="muted small">No size checks yet.</div>'}</div>` +
        `<p class="small muted" style="margin:14px 0 0">${n0(d.sizes.checks)} size checks. Confidence: high ${pc(confTotal ? (conf.high || 0) / confTotal : null)}, medium ${pc(confTotal ? (conf.medium || 0) / confTotal : null)}, low ${pc(confTotal ? (conf.low || 0) / confTotal : null)}. Average colour match ${d.sizes.avgColour ? d.sizes.avgColour.toFixed(1) : '-'} of 5, shape match ${d.sizes.avgShape ? d.sizes.avgShape.toFixed(1) : '-'} of 5.</p>`,
      "Women's UK sizes are grouped into letter sizes. Sizes come from the agent's advice, never from shoppers' profiles, which stay on their devices."
    );
    const soldOut = d.sizes.soldOut.length
      ? table(['Product', 'Size', 'Times'], d.sizes.soldOut.map((x) => [esc(x.title), esc(x.size), n0(x.n)]))
      : '<div class="muted small">No shopper was told their size was sold out in this period.</div>';
    const unsure = d.sizes.lowConfidence.length
      ? `<ol>${d.sizes.lowConfidence.map((x) => `<li>${esc(x.title)} <span class="muted">(${n0(x.n)})</span></li>`).join('')}</ol>`
      : '<div class="muted small">None.</div>';
    const soldCard = card(
      'Sizes shoppers needed that were sold out',
      `${soldOut}<h3 style="margin-top:18px">Products where size advice was unsure</h3><p class="sub">Low-confidence advice. A size guide or a size chart in Fitloom makes it surer.</p>${unsure}`,
      'Each shopper was told this is their size, and it was sold out. Restock these sizes first.'
    );
    // The learning loop: what buyers said about the fit, and the pages with no size guide.
    const fit = d.fit || { answers: 0, products: [] };
    const fitCard = card(
      `How it fitted, from buyers (${n0(fit.answers)})`,
      fit.products.length
        ? table(
            ['Product', 'Answers', 'Too small', 'Just right', 'Too big'],
            fit.products.map((x) => [esc(x.title), n0(x.n), pc(x.n ? x.small / x.n : null), pc(x.n ? x.right / x.n : null), pc(x.n ? x.large / x.n : null)])
          ) + '<p class="small muted" style="margin:10px 0 0">From 5 answers on, Fitloom tells every shopper on that product page how it runs, and the size advice moves with it.</p>'
        : '<div class="muted small">No answers yet. Fitloom asks "How did it fit?" a few days after a shopper buys an item it added to the bag.</div>',
      'Shoppers answer on their next visit: too small, just right or too big.'
    );
    const noGuide = (d.sizes.noGuide || []).length
      ? `<ol>${d.sizes.noGuide.map((x) => `<li>${esc(x.title)} <span class="muted">(${n0(x.n)})</span></li>`).join('')}</ol>`
      : '<div class="muted small">None in this period.</div>';
    const guideCard = card(
      'Product pages with no size guide',
      `${noGuide}<p class="small muted" style="margin:10px 0 0"><a href="${location.pathname.replace(/\/insights$/, '')}/catalogue#charts">Add a size chart</a> for the section and category. Fitloom uses it on pages without their own guide.</p>`,
      'Size checks on these pages had no size guide to read, so the advice was less sure.'
    );
    const ct = d.copyTest;
    const copyCard = ct
      ? card(
          'Button text test',
          table(
            ['Text', 'Product-page visits', 'Opened Fitloom', 'Share'],
            [
              [`A: ${esc(ct.a.label || 'text A')}`, n0(ct.a.visits), n0(ct.a.opens), pc(ct.a.rate)],
              [`B: ${esc(ct.b.label || 'text B')}`, n0(ct.b.visits), n0(ct.b.opens), pc(ct.b.rate)],
            ]
          ) +
            `<div class="verdict">${
              !ct.enough || !ct.diff
                ? 'Too few visits to call it. Each text needs 200 product-page visits.'
                : ct.diff.low > 0
                  ? `Text B wins: ${pp(ct.diff.diff)} more visits open Fitloom (95% range ${pp(ct.diff.low)} to ${pp(ct.diff.high)}).`
                  : ct.diff.high < 0
                    ? `Text A wins: ${pp(-ct.diff.diff)} more visits open Fitloom (95% range ${pp(-ct.diff.high)} to ${pp(-ct.diff.low)}).`
                    : `No clear winner yet: the gap is ${pp(ct.diff.diff)}, inside chance.`
            }</div>`,
          'Each browser keeps one text. Set the texts on the Setup page.'
        )
      : '';
    const list = (rows) => (rows.length ? `<ol>${rows.map((r) => `<li>${r}</li>`).join('')}</ol>` : '<div class="muted small">None yet.</div>');
    const askedCard = card(`What shoppers asked (${n0(d.questions.total)})`, list(d.questions.top.map((q) => `${esc(q.text)} <span class="muted">(${q.n})</span>`)));
    const passedCard = card(`Questions the agent passed to the team (${n0(d.questions.passedTotal)})`, list(d.questions.passedOn.map((q) => `${esc(q.text)} <span class="muted">(${q.n})</span>`)), "Gaps to fill in the store's help pages.");
    const aiCard = card(
      'Visitors sent by AI assistants',
      d.ai.length
        ? table(['Assistant', 'Visits', 'Used the agent', 'Orders', 'Conversion per visit'], d.ai.map((a) => [esc(a.source), n0(a.visits), pc(a.usedShare), n0(a.orders), pc(a.conversionVisit, 2)])) +
            `<p class="small muted" style="margin:10px 0 0">All visits: ${pc(d.allVisitsConversion, 2)} conversion per visit.</p>`
        : '<div class="muted small">No visits from AI assistants in this period.</div>',
      'Visits that arrived from ChatGPT, Perplexity, Gemini or Copilot links.'
    );
    const usersCard =
      `<details class="card"><summary><h2>Visitors who used the agent vs visitors who did not</h2></summary>` +
      "<p class=\"sub\" style=\"margin-top:6px\">Only visitors who could see the agent. Shoppers choose to use it, and keen shoppers use it more, so this gap is larger than the agent's real effect. The comparison with the random group above gives the real effect.</p>" +
      table(
        ['', 'Used the agent', 'Did not use it', 'Difference'],
        [
          ['Visitors', n0(us.visitors), n0(un.visitors), ''],
          ['Visits that added to bag', pc(us.addRate), pc(un.addRate), dpp(us.addRate, un.addRate)],
          ['Conversion per visitor', pc(us.conversionVisitor, 2), pc(un.conversionVisitor, 2), dpp(us.conversionVisitor, un.conversionVisitor)],
          ['Average order value', money(us.aov), money(un.aov), ok(us.aov) && ok(un.aov) ? signed(us.aov - un.aov) : ''],
          ['Revenue per visitor, after refunds', money(us.netPerVisitor), money(un.netPerVisitor), ok(us.netPerVisitor) && ok(un.netPerVisitor) ? signed(us.netPerVisitor - un.netPerVisitor) : ''],
          ['Orders refunded', pc(us.refundRate), pc(un.refundRate), dpp(us.refundRate, un.refundRate)],
        ]
      ) +
      '</details>';

    out.innerHTML =
      banner +
      roiCard() +
      `<div class="tiles">${tiles}</div>` +
      testCard +
      `<div class="grid">${useCard}${funnelCard}</div>` +
      featureCard +
      copyCard +
      `<div class="grid">${costChartCard}${costCard}</div>` +
      productCard +
      `<div class="grid">${sizesCard}${soldCard}</div>` +
      `<div class="grid">${fitCard}${guideCard}</div>` +
      `<div class="grid">${askedCard}${passedCard}</div>` +
      aiCard +
      usersCard;

    // Charts mount after the markup, at the cards' real widths.
    mount('roiChart', roiChart);
    mount('testChart', testChart);
    mount('useChart', (el) =>
      columnChart(el, {
        labels: useData.labels,
        tipLabels: useData.tipLabels,
        axis: n0,
        label: 'Visits that used the agent and visits that did not',
        stacks: [
          { name: 'Used the agent', color: C.on, values: useData.used },
          { name: 'Did not use it', color: C.rest, values: useData.rest },
        ],
        aria: (i) => `${useData.tipLabels[i]}: ${useData.used[i]} of ${useData.used[i] + useData.rest[i]} visits used the agent`,
        tip: (i) => {
          const all = useData.used[i] + useData.rest[i];
          return [tipRow(C.on, n0(useData.used[i]), ` used the agent (${pc(all ? useData.used[i] / all : null)})`), tipRow(C.rest, n0(useData.rest[i]), ' did not use it')];
        },
      })
    );
    mount('costChart', (el) =>
      columnChart(el, {
        labels: costData.labels,
        tipLabels: costData.tipLabels,
        axis: (v) => `$${v < 10 && v !== 0 ? v.toFixed(2) : Math.round(v)}`,
        label: 'Model cost by day',
        stacks: [
          { name: 'Try-on images', color: C.on, values: costData.image },
          { name: 'Text answers', color: C.cost, values: costData.text },
        ],
        aria: (i) => `${costData.tipLabels[i]}: ${usd(costData.image[i] + costData.text[i])}`,
        tip: (i) => [tipRow(C.on, usd(costData.image[i]), ' try-on images'), tipRow(C.cost, usd(costData.text[i]), ' text answers'), textNode('div', 'r', `Total ${usd(costData.image[i] + costData.text[i])}`)],
      })
    );
    mount('sparkUse', (el) => sparkChart(el, s.visitsOn.map((v, i) => (v ? s.usedOn[i] / v : null))));
    mount('sparkCost', (el) => sparkChart(el, s.days.map((_, i) => s.imageUsd[i] + s.textUsd[i])));
    wireRoi();
    out.querySelector('#metricTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-m]');
      if (!b) return;
      metric = b.dataset.m;
      testChart(out.querySelector('#testChart'));
    });
  }

  async function load() {
    if (out.dataset.loaded) out.style.opacity = '0.5';
    try {
      d = await api(`/api/insights?sample=${isSample ? 1 : 0}&days=${days}`);
      currency = d.currency || 'GBP';
      assume = d.roi;
      render();
      out.dataset.loaded = '1';
    } catch (e) {
      out.textContent = e.message;
    }
    out.style.opacity = '1';
  }
  load();
})();
