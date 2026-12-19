"use strict";
const $ = (s) => document.querySelector(s),
  client = window.urbanClient("waiter"),
  api = () => window.go?.main?.Waiter || client;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, "0");
const stages = {
  PLACED: "Pending",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Ready",
  DELIVERED: "Served",
};
let table = 0,
  tab = "tables",
  cat = "All",
  data = { Menu: [], Tickets: [] },
  drafts = {},
  busy = false,
  loading = false,
  logged = false,
  session = 0;
const orders = (n) => data.Tickets.filter((o) => o.Table === n);
const draft = () => (drafts[table] ??= { lines: [], id: "" });
const total = (items) => items.reduce((s, d) => s + d.Price * d.Qty, 0);
const openBill = (items) => items.reduce((s, o) => s + o.Total, 0);
const key = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
function notice(message = "") {
  $("#notice").textContent = message;
  $("#notice").hidden = !message;
}
function reset() {
  logged = false;
  session++;
  data = { Menu: [], Tickets: [] };
  drafts = {};
  cat = "All";
  table = 0;
  tab = "tables";
  $("#modal").close();
  $("#pos").hidden = true;
  $("#access").hidden = false;
  $("#search").value = "";
  for (const s of ["#results", "#receipt", "#user", "#detail", "#cats"])
    $(s).replaceChildren();
  $("#signin").reset();
  $("#error").textContent = "";
  notice();
}
$("#signin").onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  try {
    const f = e.currentTarget;
    const name = await api().Login(f.email.value, f.password.value);
    f.reset();
    logged = true;
    $("#user").textContent = name;
    $("#access").hidden = true;
    $("#pos").hidden = false;
    render();
    await refresh();
  } catch (e) {
    $("#error").textContent = String(e);
  } finally {
    busy = false;
  }
};
async function refresh() {
  if (!logged || loading) return;
  loading = true;
  const token = session;
  try {
    const snapshot = await api().Service();
    if (token !== session) return;
    data = snapshot;
    notice();
    render();
  } catch (e) {
    if (token !== session) return;
    if (String(e).includes("sign in again")) {
      reset();
      $("#error").textContent = String(e);
    } else notice(String(e));
  } finally {
    loading = false;
  }
}
setInterval(() => {
  if (!busy && !$("#modal").open && !document.hidden) refresh();
}, 7000);
if (api() === client)
  client.watch(
    () => logged && !busy && !loading && !$("#modal").open,
    refresh,
    notice,
  );
function show(title, html, yes, fn) {
  $("#confirm h2").textContent = title;
  $("#detail").innerHTML = html;
  $("#failure").textContent = "";
  $("#yes").textContent = yes;
  $("#confirm").onsubmit = async (e) => {
    e.preventDefault();
    if (busy || loading) return;
    busy = true;
    $("#yes").disabled = true;
    try {
      await fn(new FormData(e.currentTarget));
      $("#modal").close();
      render();
      await refresh();
    } catch (e) {
      $("#failure").textContent = String(e);
    } finally {
      busy = false;
      $("#yes").disabled = false;
    }
  };
  $("#modal").showModal();
}
$("#modal").oncancel = (e) => {
  if (busy) e.preventDefault();
};
$("#close").onclick = () => {
  if (!busy) $("#modal").close();
};
$("#logout").onclick = () => {
  if (busy) return;
  const logout = async () => {
    try {
      await api().Logout();
      reset();
    } catch (e) {
      notice(String(e));
    }
  };
  if (Object.values(drafts).some((d) => d.lines.length))
    show(
      "Discard unsent dishes?",
      "<p>Your kitchen tickets will stay open.</p>",
      "Sign out",
      logout,
    );
  else logout();
};
function ticket(o) {
  return `<section class="ticket"><div class="between"><b>Table ${pad(o.Table)}</b><small>${esc(stages[o.Status])}</small></div>${(o.Items || []).map((d) => `<p>${d.Qty} × ${esc(d.Name)} ${d.Note ? `<em>${esc(d.Note)}</em>` : ""}</p>`).join("")}<div class="between"><strong>${money(o.Total)}</strong>${o.Status === "OUT_FOR_DELIVERY" ? `<button data-serve="${o.ID}">Mark served</button>` : ""}</div></section>`;
}
function receipt() {
  if (!table)
    return '<div class="yellow"><h2>Select a table</h2></div><p class="pad">Choose a table to see the bill and take an order.</p>';
  const lines = draft().lines,
    sent = orders(table);
  const amount = total(lines),
    tax = (2 * Math.round(amount * 2.5)) / 100;
  return `<div class="yellow between"><h2>Table ${pad(table)}</h2><button data-tab="tables">Change</button></div>
 <div class="body"><h3>New items</h3>${lines.map((d, i) => `<div class="line"><div>${esc(d.Name)}<em>${esc(d.Note)}</em></div><div class="counter"><button data-step="-1" data-i="${i}">−</button>${d.Qty}<button data-step="1" data-i="${i}">+</button></div><b>${money(d.Price * d.Qty)}</b></div>`).join("") || "<p>Choose a dish from the menu.</p>"}
 ${sent.length ? "<h3>Sent to kitchen</h3>" + sent.map(ticket).join("") : ""}</div>
 <div class="foot"><div class="between"><b>Total incl. tax</b><h2>${money(amount + tax + openBill(sent))}</h2></div><button id="send" class="action" ${lines.length ? "" : "disabled"}>Send to kitchen</button><button id="bill" ${sent.length ? "" : "disabled"}>View bill</button></div>`;
}
function photo(d) {
  if (
    /^\/assets\/(classic-burger|margherita-pizza|creamy-alfredo|fudge-brownie)\.jpeg$/.test(
      d.Img,
    )
  )
    return `<img src=".${d.Img}" alt="">`;
  if (/^https:\/\/[a-z0-9.-]+\/[^"<> ]+$/i.test(d.Img))
    return `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(d.Img)}" alt="">`;
  return "";
}
$("#results").addEventListener(
  "error",
  (e) => {
    if (e.target.tagName === "IMG") e.target.remove();
  },
  true,
);
function render() {
  if (!logged) return;
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === tab));
  $("#heading").textContent = {
    take: "Menu",
    tables: "Tables",
    kitchen: "Kitchen",
  }[tab];
  $("#search").hidden = tab !== "take";
  $("#cats").innerHTML =
    tab === "take"
      ? [
          ...new Set([
            "All",
            ...data.Menu.map((m) => m.Category.trim() || "Other"),
          ]),
        ]
          .map(
            (c) =>
              `<button data-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c)}</button>`,
          )
          .join("")
      : "";
  const out = $("#results");
  out.className = tab;
  if (tab === "tables")
    out.innerHTML = Array.from({ length: 10 }, (_, i) => {
      const n = i + 1,
        rows = orders(n),
        held = (data.Bookings || [])
          .filter((b) =>
            (b.Seats || []).some(
              (v) => Number(/^T?(\d+)(?:-S\d+)?$/i.exec(v)?.[1]) === n,
            ),
          )
          .map((b) => esc(b.Time))
          .sort();
      return `<button class="table" aria-pressed="${table === n}" data-table="${n}"><h2>Table ${pad(n)}</h2><small>${rows.length ? money(openBill(rows)) + " open" : held.length ? "Reserved today" : "Free"}</small>${held.length ? "<em>" + held.join(" · ") + "</em>" : ""}${drafts[n]?.lines.length ? "<em>Draft saved</em>" : ""}</button>`;
    }).join("");
  if (tab === "kitchen")
    out.innerHTML =
      data.Tickets.filter((o) => o.Status !== "DELIVERED")
        .map(ticket)
        .join("") || "<p>No active tickets.</p>";
  if (tab === "take")
    out.innerHTML =
      data.Menu.filter(
        (d) =>
          d.Available !== false &&
          (cat === "All" || (d.Category.trim() || "Other") === cat) &&
          d.Name.toLowerCase().includes(
            $("#search").value.trim().toLowerCase(),
          ),
      )
        .map(
          (d) =>
            `<button class="dish" data-add="${d.ID}"><div class="pic"><span>${esc(d.Category)}</span>${photo(d)}</div><div class="between"><div><strong>${esc(d.Name)}</strong><div>${money(d.Price)}</div></div><b>+</b></div></button>`,
        )
        .join("") || "<p>No matching dishes.</p>";
  const scroll = $(".body")?.scrollTop || 0;
  $("#receipt").innerHTML = receipt();
  if ($(".body")) $(".body").scrollTop = scroll;
}
$("#search").oninput = render;
$("#pos").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || busy || !logged) return;
  const x = b.dataset;
  if (x.tab) {
    tab = x.tab;
    if (tab === "take" && !table) {
      notice("Select a table first.");
      tab = "tables";
    }
  } else if (x.table) {
    table = +x.table;
    tab = "take";
    cat = "All";
    $("#search").value = "";
    notice();
  } else if (x.cat) cat = x.cat;
  else if (x.add) {
    const dish = data.Menu.find((m) => m.ID === x.add);
    show(
      dish.Name,
      `<label>Quantity<input type="number" min="1" max="50" required name="qty" value="1"></label><label>Kitchen note<input maxlength="200" name="note" placeholder="e.g. No onions"></label>`,
      "Add to order",
      (form) => {
        const d = draft();
        d.id = "";
        d.lines.push({
          ID: dish.ID,
          Name: dish.Name,
          Price: dish.Price,
          Qty: Number(form.get("qty")),
          Note: form.get("note").trim(),
        });
      },
    );
    return;
  } else if (x.step) {
    const d = draft();
    d.id = "";
    const line = d.lines[x.i];
    line.Qty = Math.min(50, line.Qty + Number(x.step));
    if (!line.Qty) d.lines.splice(x.i, 1);
  } else if (x.serve) {
    const o = data.Tickets.find((t) => t.ID === x.serve);
    return show(
      "Mark served?",
      `<p>Table ${pad(o.Table)} · ${money(o.Total)}</p>`,
      "Served",
      () => api().Serve(o.Table, o.ID),
    );
  } else if (b.id === "send") {
    const d = draft();
    d.id ||= key();
    return show(
      "Send to table " + pad(table) + "?",
      d.lines
        .map((l) => `<p>${l.Qty} × ${esc(l.Name)} ${esc(l.Note)}</p>`)
        .join(""),
      "Send to kitchen",
      async () => {
        await api().Send(
          table,
          d.id,
          d.lines.map(({ ID, Qty, Price, Note }) => ({ ID, Qty, Price, Note })),
        );
        delete drafts[table];
      },
    );
  } else if (b.id === "bill") {
    const rows = orders(table),
      clear =
        rows.every((o) => o.Status === "DELIVERED") && !draft().lines.length;
    return show(
      "Table " + pad(table) + " · " + money(openBill(rows)),
      rows
        .map((o) => `<p>${esc(stages[o.Status])} · ${money(o.Total)}</p>`)
        .join("") +
        (clear
          ? "<p>Confirm only after receiving cash. This closes the table.</p>"
          : "<p>Finish all dishes before collecting cash.</p>"),
      clear ? "Confirm cash received" : "Back",
      () =>
        clear
          ? api().Cash(
              table,
              rows.map((o) => o.ID),
            )
          : undefined,
    );
  } else return;
  render();
});

if (location.protocol !== "file:" && api() === client)
  client.monitorLogin(() => !logged, $("#error"));
