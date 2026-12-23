/* ==========================================================================
   analytics.js  —  Menu analytics dashboard (Chart.js)

   IMPORTANT: Most numbers here are SIMULATED sample data (created when the
   app is first opened) so that the charts have something to show. Real
   activity is added on top whenever a guest opens a dish or places a demo
   order on the Digital Menu page.  The banner at the top of the page
   always shows how much of the data is simulated.
   ========================================================================== */

const Analytics = {
  days: 14,

  /* Collect everything the page needs for the last `days` days */
  data(days) {
    const to = Utils.today(), from = Utils.addDays(to, -(days - 1));
    const byItem = Utils.statsByItem(from, to);
    const items = Store.db.items.map(i => ({ item: i, ...byItem[i.id] }));
    const total = items.reduce((s, x) => ({ views: s.views + x.views, orders: s.orders + x.orders, revenue: s.revenue + x.revenue }), { views: 0, orders: 0, revenue: 0 });
    total.revenue = Utils.round2(total.revenue);

    const labels = [], revenueByDay = [], ordersByDay = [];
    const dayMap = {};
    Store.db.analytics.forEach(r => {
      if (r.date < from || r.date > to) return;
      const d = dayMap[r.date] || (dayMap[r.date] = { orders: 0, revenue: 0 });
      d.orders += r.orders; d.revenue += r.revenue;
    });
    for (let k = days - 1; k >= 0; k--) {
      const date = Utils.addDays(to, -k);
      labels.push(new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }));
      revenueByDay.push(Utils.round2((dayMap[date] || { revenue: 0 }).revenue));
      ordersByDay.push((dayMap[date] || { orders: 0 }).orders);
    }

    const cats = Utils.sortedCategories().map(c => {
      const mine = items.filter(x => x.item.category_id === c.id);
      const o = mine.reduce((s, x) => s + x.orders, 0), v = mine.reduce((s, x) => s + x.views, 0);
      return { cat: c, items: mine.length, views: v, orders: o, revenue: Utils.round2(mine.reduce((s, x) => s + x.revenue, 0)), conversion: v ? Math.round(o / v * 1000) / 10 : 0 };
    });
    const ranked = [...items].sort((a, b) => b.orders - a.orders || b.views - a.views);
    return { from, to, days, items, total, labels, revenueByDay, ordersByDay, cats, ranked };
  },

  /* Performance label from rank (top 25% / bottom 25%) */
  rating(rankIndex, count) {
    if (rankIndex < Math.ceil(count * 0.25)) return '<span class="badge s-available">Top performer</span>';
    if (rankIndex >= Math.floor(count * 0.75)) return '<span class="badge s-limited">Needs attention</span>';
    return '<span class="badge s-new">Steady</span>';
  },

  simShare() {
    const rows = Store.db.analytics;
    const tot = rows.reduce((s, r) => s + r.orders + r.views, 0) || 1;
    const sim = rows.filter(r => r.simulated).reduce((s, r) => s + r.orders + r.views, 0);
    return Math.round(sim / tot * 100);
  },

  render() {
    const canManage = Auth.can('analytics.manage');
    document.getElementById('page-content').innerHTML = `
      <div class="page-head">
        <div><h2>Menu Analytics</h2><p class="muted">See which dishes guests view and order, and how each category performs.</p></div>
        <div class="head-actions">
          <select class="input select-sm" onchange="Analytics.days=+this.value;Analytics.render()">
            ${[7, 14, 30].map(d => `<option value="${d}" ${Analytics.days === d ? 'selected' : ''}>Last ${d} days</option>`).join('')}</select>
          ${canManage ? `<button class="btn btn-outline" onclick="Analytics.confirmRegenerate()">${icon('refresh')} New sample data</button>` : ''}
        </div>
      </div>
      <div class="notice">${icon('alert')}<div><b>Simulated statistics.</b> About <b>${Analytics.simShare()}%</b> of the views and orders below are generated sample data so the charts have something to show.
        Real activity from the Digital Menu (dish views and demo orders) is added automatically and updates these charts.</div></div>
      <div id="an-body"></div>`;
    Analytics.renderBody();
  },

  renderBody() {
    const d = Analytics.data(Analytics.days);
    const aov = d.total.orders ? Utils.round2(d.total.revenue / d.total.orders) : 0;
    const conv = d.total.views ? Math.round(d.total.orders / d.total.views * 1000) / 10 : 0;
    const top5 = d.ranked.slice(0, 5), bottom5 = d.ranked.slice(-5).reverse();
    const row = (x, i, showRank) => `<tr><td>${showRank ? '<b>#' + (i + 1) + '</b>' : ''}</td><td><div class="mini-item">${Utils.imgTag(x.item, 'thumb')}<span><b>${Utils.esc(x.item.name)}</b><br><small class="muted">${Utils.esc((Utils.category(x.item.category_id) || {}).name || '')}</small></span></div></td>
      <td>${Utils.num(x.views)}</td><td>${Utils.num(x.orders)}</td><td>${Utils.money(x.revenue)}</td></tr>`;
    document.getElementById('an-body').innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-ico">${icon('eye', 22)}</div><div><span class="stat-label">Item views</span><b class="stat-num">${Utils.num(d.total.views)}</b></div></div>
        <div class="stat-card"><div class="stat-ico">${icon('cart', 22)}</div><div><span class="stat-label">Orders</span><b class="stat-num">${Utils.num(d.total.orders)}</b></div></div>
        <div class="stat-card"><div class="stat-ico ok">${icon('pricing', 22)}</div><div><span class="stat-label">Revenue</span><b class="stat-num">${Utils.money(d.total.revenue)}</b></div></div>
        <div class="stat-card"><div class="stat-ico">${icon('analytics', 22)}</div><div><span class="stat-label">Avg. order value · conversion</span><b class="stat-num sm">${Utils.money(aov)} · ${conv}%</b></div></div>
      </div>
      <div class="chart-grid">
        <div class="card"><div class="card-head"><h3>Sales trend</h3><span class="badge s-limited">Simulated + real</span></div><div class="chart-box"><canvas id="ch-trend"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Revenue by category</h3></div><div class="chart-box"><canvas id="ch-cat"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>Most ordered items</h3></div><div class="chart-box"><canvas id="ch-top"></canvas></div></div>
        <div class="card"><div class="card-head"><h3>View-to-order conversion by category (%)</h3></div><div class="chart-box"><canvas id="ch-conv"></canvas></div></div>
      </div>
      <div class="two-col-grid">
        <div class="card"><div class="card-head"><h3>Most popular items</h3></div><div class="table-wrap"><table class="table"><thead><tr><th></th><th>Item</th><th>Views</th><th>Orders</th><th>Revenue</th></tr></thead><tbody>${top5.map((x, i) => row(x, i, true)).join('')}</tbody></table></div></div>
        <div class="card"><div class="card-head"><h3>Least popular items</h3></div><div class="table-wrap"><table class="table"><thead><tr><th></th><th>Item</th><th>Views</th><th>Orders</th><th>Revenue</th></tr></thead><tbody>${bottom5.map((x, i) => row(x, i, false)).join('')}</tbody></table></div></div>
      </div>
      <h3 class="section-title">Menu performance</h3>
      <div class="card"><div class="table-wrap scroll-y"><table class="table"><thead><tr><th>Item</th><th>Category</th><th>Views</th><th>Orders</th><th>Conversion</th><th>Revenue</th><th>Performance</th></tr></thead><tbody>
        ${d.ranked.map((x, i) => `<tr><td><b>${Utils.esc(x.item.name)}</b></td><td>${Utils.esc((Utils.category(x.item.category_id) || {}).name || '—')}</td>
          <td>${Utils.num(x.views)}</td><td>${Utils.num(x.orders)}</td><td>${x.views ? Math.round(x.orders / x.views * 1000) / 10 : 0}%</td><td>${Utils.money(x.revenue)}</td>
          <td>${Analytics.rating(i, d.ranked.length)}</td></tr>`).join('')}</tbody></table></div></div>`;

    const P = Charts.palette;
    Charts.render('ch-trend', {
      type: 'line',
      data: { labels: d.labels, datasets: [
        { label: `Revenue (${CURRENCY})`, data: d.revenueByDay, borderColor: P[0], backgroundColor: 'rgba(225,29,72,.12)', fill: true, tension: .35, yAxisID: 'y' },
        { label: 'Orders', data: d.ordersByDay, borderColor: P[3], borderDash: [5, 4], tension: .35, yAxisID: 'y1', pointRadius: 2 }] },
      options: { interaction: { mode: 'index', intersect: false }, scales: { y: { beginAtZero: true, position: 'left' }, y1: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false } } } }
    });
    Charts.render('ch-cat', {
      type: 'doughnut',
      data: { labels: d.cats.map(c => c.cat.name), datasets: [{ data: d.cats.map(c => c.revenue), backgroundColor: P, borderWidth: 0 }] },
      options: { plugins: { legend: { position: 'right', labels: { boxWidth: 12 } } }, cutout: '62%' }
    });
    Charts.render('ch-top', {
      type: 'bar',
      data: { labels: d.ranked.slice(0, 8).map(x => x.item.name), datasets: [{ label: 'Orders', data: d.ranked.slice(0, 8).map(x => x.orders), backgroundColor: P[0], borderRadius: 6 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } } }
    });
    Charts.render('ch-conv', {
      type: 'bar',
      data: { labels: d.cats.map(c => c.cat.name), datasets: [{ label: 'Conversion %', data: d.cats.map(c => c.conversion), backgroundColor: P[2], borderRadius: 6 }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
  },

  /* ---------- Generate fresh simulated data (keeps real activity) ---------- */
  confirmRegenerate() {
    UI.confirm({
      title: 'Generate new sample data', confirmText: 'Generate',
      message: 'This replaces the <b>simulated</b> views and orders of the last 30 days with new random sample data. Real activity recorded from the Digital Menu is kept.',
      onConfirm: () => { Analytics.simulate(Date.now() % 100000); UI.closeModal(); Analytics.render(); UI.toast('New sample analytics generated.'); }
    });
  },
  simulate(seed) {
    const rnd = mulberry32(seed);
    const db = Store.db;
    db.analytics = db.analytics.filter(r => !r.simulated);
    db.items.forEach(it => {
      let weight = 0.35 + rnd() * 1.3;
      const chef = db.tags.find(t => t.name === "Chef's Special");
      if (chef && it.dietary_tags.includes(chef.id)) weight *= 1.3;
      if (it.status === 'out') weight *= 0.6;
      for (let d = 29; d >= 0; d--) {
        const date = Utils.addDays(Utils.today(), -d);
        const wd = new Date(date + 'T00:00:00').getDay();
        const views = Math.round(35 * weight * ((wd === 0 || wd === 6) ? 1.45 : 1) * (0.7 + rnd() * 0.6));
        const orders = Math.round(views * (0.08 + rnd() * 0.14));
        db.analytics.push({ id: Store.nextId('AN', 4), item_id: it.id, views, orders, revenue: Utils.round2(orders * it.price), date, simulated: true });
      }
    });
    Store.save();
  }
};
