"use strict";
window.Studio = (() => {
  const capacities = [2, 2, 4, 4, 4, 6, 6, 8, 8, 12];
  const pad = (n) => String(n).padStart(2, "0");
  const money = (n) =>
    "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const safe = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const day = (v) =>
    new Date(+new Date(v) + 19800000).toISOString().slice(0, 10);
  const dateLabel = (d) =>
    new Date(d + "T12:00Z").toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const stamp = (v) =>
    new Date(v).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      day: "numeric",
      month: "short",
    });
  const label = (o) => (o.Table ? "Table " + pad(o.Table) : "Delivery");
  const status = (o) => String(o.Status).toUpperCase();
  const completed = (o) =>
    o.Table ? status(o) === "PAID" : status(o) === "DELIVERED";
  const stage = (o) =>
    o.Table
      ? { DELIVERED: "Served", OUT_FOR_DELIVERY: "Ready" }[status(o)] ||
        o.Status
      : o.Status;
  let until = "",
    selected = 0,
    channel = "All",
    active = null;
  const locationCode = (o) => String(o.ID).slice(-6).toUpperCase();
  function overview(data, photo) {
    const all = data.Orders,
      today = day(Date.now());
    const last = all.length ? day(all[0].When) : today;
    const end =
      until ||
      (Date.parse(today) - Date.parse(last) >= 7 * 86400000 ? last : today);
    const dates = Array.from({ length: 7 }, (_, i) =>
      new Date(Date.parse(end) - (6 - i) * 86400000).toISOString().slice(0, 10),
    );
    const recent = all.filter((o) => dates.includes(day(o.When)));
    const sold = recent.filter(completed),
      dishes = new Map();
    for (const o of sold)
      for (const item of o.Items || [])
        dishes.set(item.Name, (dishes.get(item.Name) || 0) + item.Qty);
    const top = [...dishes].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const sum = (arr) => arr.reduce((s, o) => s + o.Total, 0);
    const series = dates.map((d) => {
      const rows = sold.filter((o) => day(o.When) === d);
      return [
        sum(rows.filter((o) => o.Table)),
        sum(rows.filter((o) => !o.Table)),
      ];
    });
    const max = Math.max(1, ...series.map(([a, b]) => a + b));
    const rows = recent.filter(
      (o) => channel === "All" || (channel === "Dine-in") === !!o.Table,
    );
    active = { rows, dates };
    return `<div class="studio signal">
 <div class="stbar"><span>${dateLabel(dates[0])} – ${dateLabel(end)}, ${end.slice(0, 4)}</span>
 <label>Week ending <input type="date" id="weekEnd" min="2000-01-01" max="${today}" value="${end}"></label><button data-st="today">Today</button><button data-st="export">Export CSV ↓</button></div>
 <div class="signal-top"><article><div class="stline"><div><small>Completed sales</small><h2>${money(sum(sold))}</h2></div><div class="key"><i></i>Dine-in <i></i>Delivery</div></div>
 <div class="chart">${series.map(([a, b], i) => `<div class="column" title="${dateLabel(dates[i])} — Dine-in ${money(a)}, Delivery ${money(b)}"><strong>${money(a + b)}</strong><div class="bar-stack" style="height:${((a + b) / max) * 77}%"><div style="height:${(b / (a + b || 1)) * 100}%"></div></div><small>${new Date(dates[i]).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}</small></div>`).join("")}</div></article>
 <article><h3>Best sellers</h3><div class="stline sub"><small>Dish</small><small>Qty sold</small></div>
 ${top.map(([name, n]) => `<div class="seller">${photo(data.Menu.find((m) => m.Name === name)?.Img)}<strong>${safe(name)}</strong><b>${n}</b></div>`).join("") || "<p>No completed sales this week.</p>"}</article></div>
 <article class="recent"><div class="stline"><h3>Recent orders</h3><div>${["All", "Dine-in", "Delivery"].map((v) => `<button data-channel="${v}" aria-pressed="${v === channel}">${v}</button>`).join("")}</div></div>
 <table><thead><tr><th>Order</th><th>Time</th><th>Service</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>
 ${rows
   .slice(0, 20)
   .map(
     (o) =>
       `<tr><td>#${safe(locationCode(o))}</td><td>${stamp(o.When)}</td><td>${label(o)}</td><td>${safe((o.Items || []).map((i) => i.Name).join(", "))}</td><td>${money(o.Total)}</td><td><span class="stat ${completed(o) ? "paid" : ""}">${safe(stage(o))}</span></td></tr>`,
   )
   .join(
     "",
   )}</tbody></table>${rows.length ? "" : "<p>No matching orders.</p>"}</article></div>`;
  }
  function floor(data) {
    const now = Date.now(),
      today = day(now);
    const tickets = data.Orders.filter(
      (o) => o.Table && !["PAID", "CANCELLED", "EXPIRED"].includes(status(o)),
    );
    const seats = new Set(tickets.map((o) => o.Table));
    const upcoming = data.Bookings.filter(
      (b) =>
        ["CONFIRMED", "ACTIVE"].includes(String(b.Status).toUpperCase()) &&
        b.Date === today,
    );
    const bookings = (n) =>
      upcoming.filter((b) =>
        (b.Seats || []).some(
          (s) => Number(/^T?(\d+)(?:-S\d+)?$/i.exec(s)?.[1]) === n,
        ),
      );
    const visible = tickets.filter((t) => !selected || t.Table === selected);
    const groups = selected ? bookings(selected) : upcoming;
    return `<div class="studio shift"><div class="stbar"><strong>${seats.size} / 10 tables in use</strong><span>${tickets.length} open tickets</span><span>${upcoming.length} bookings today</span><button data-table="0">Show all</button></div>
 <div class="floor-grid"><article><div class="stline"><h3>Dining room</h3><small>56 seats</small></div><div class="plan"><div class="counter">Bar</div>
 ${capacities
   .map((n, i) => {
     const id = i + 1;
     const used = seats.has(id),
       held = bookings(id).length;
     return `<button aria-pressed="${selected === id}" aria-label="Table ${id}, ${n} seats" data-table="${id}" class="spot ${used ? "busy" : held ? "reserved" : ""} ${n >= 8 ? "wide" : ""}"><span>${pad(id)}<small>${n} seats</small></span>${Array.from({ length: n }, (_, c) => `<i style="--x:${(c % 2 === 0 ? 1 : -1) * Math.sin(((Math.floor(c / 2) + 1) * Math.PI) / (n / 2 + 1))};--y:${Math.cos(((Math.floor(c / 2) + 1) * Math.PI) / (n / 2 + 1))}"></i>`).join("")}</button>`;
   })
   .join("")}
 <span class="door">Entrance</span><i class="plant"></i><i class="plant"></i><i class="plant"></i></div><div class="legend">○ Free　 ● Occupied　 <em>● Selected</em>　 ◉ Booked today</div></article>
 <article><h3>${selected ? "Table " + pad(selected) : "Service queue"}</h3>
 ${visible.map((o) => `<div class="queue"><b>${pad(o.Table)}</b><div>${safe((o.Items || []).map((i) => i.Name).join(", "))}<small>${stamp(o.When)} · ${money(o.Total)}</small></div><strong>${safe(stage(o))}</strong></div>`).join("") || "<p>No open tickets.</p>"}
 <h4>Today’s bookings</h4>${groups.map((b) => `<p>${safe(b.Time)}　${safe((b.Seats || []).join(", ") || b.Hall || b.Type)}</p>`).join("") || "<p>No bookings today.</p>"}</article></div></div>`;
  }
  function attach(render) {
    document.addEventListener("change", (e) => {
      if (
        e.target.id === "weekEnd" &&
        e.target.value &&
        e.target.validity.valid
      ) {
        until = e.target.value;
        render();
      }
    });
    document.addEventListener("click", (e) => {
      const b = e.target.closest(".studio button");
      if (!b) return;
      if (b.dataset.st === "export" && active) {
        const csv = [
          "Order,Date,Service,Total,Completed",
          ...active.rows.map((o) =>
            [
              locationCode(o),
              day(o.When),
              label(o),
              o.Total,
              completed(o),
            ].join(","),
          ),
        ].join("\r\n");
        const a = document.createElement("a");
        a.download = "urban-eats-" + active.dates[6] + ".csv";
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        return;
      }
      if (b.dataset.st === "today") until = day(Date.now());
      if (b.dataset.table != null) selected = Number(b.dataset.table);
      if (b.dataset.channel) channel = b.dataset.channel;
      render();
    });
  }
  return {
    overview,
    floor,
    attach,
    reset() {
      until = "";
      selected = 0;
      channel = "All";
      active = null;
    },
  };
})();
