"use strict";
const $ = (sel) => document.querySelector(sel);
const icons = {
  Overview: "M3 20V9h4v11zM10 20V3h4v17zM17 20V6h4v14z",
  "Floor plan": "M3 3h18v18H3zM10 3v9h11M10 17v4",
  Orders: "M5 4h14v17l-3-2-4 2-4-2-3 2zM9 9h6M9 13h4",
  Menu: "M4 3v6c0 4 6 4 6 0V3M7 3v18m13 0V3q-6 4-5 12h5",
  Reservations: "M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2",
  Feedback: "M4 4h16v13H10l-6 4zM8 9h8m-8 4h5",
  refresh: "M20 10a8 8 0 1 0-1 7M20 4v6h-6",
  signout: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  eye: "M2 12q10-16 20 0-10 16-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  pin: "M19 10q0 4-7 12-7-8-7-12a7 7 0 1 1 14 0Zm-5 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const pages = [
  "Overview",
  "Floor plan",
  "Orders",
  "Menu",
  "Reservations",
  "Feedback",
];
const esc = (v = "") =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const displayDate = (d, opts) =>
  new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...opts });
const dateOnly = (d) =>
  displayDate(d, { day: "numeric", month: "short", year: "numeric" });
const timeOnly = (d) => displayDate(d, { hour: "numeric", minute: "2-digit" });
const code = (o) => "#" + o.ID.slice(-6).toUpperCase();
const status = (o) => o.Status.trim().toUpperCase();
const transitions = {
  PENDING: ["New", "Start preparing", "new"],
  PLACED: ["New", "Start preparing", "new"],
  PREPARING: ["Preparing", "Send for delivery", "prep"],
  OUT_FOR_DELIVERY: ["On the way", "Mark delivered", "out"],
  DELIVERED: ["Delivered", "", "done"],
  CANCELLED: ["Cancelled", "", ""],
};
const stage = (o) =>
  o.Table && status(o) === "PREPARING"
    ? ["Preparing", "Mark ready", "prep"]
    : o.Table && status(o) === "OUT_FOR_DELIVERY"
      ? ["Ready", "Mark served", "out"]
      : o.Table && status(o) === "DELIVERED"
        ? ["Served", "", "done"]
        : status(o) === "PAID"
          ? ["Paid", "", "done"]
          : Object.hasOwn(transitions, status(o))
            ? transitions[status(o)]
            : [o.Status, "", ""];
const open = (o) => !!stage(o)[1];
const photos = [
  "/assets/classic-burger.jpeg",
  "/assets/creamy-alfredo.jpeg",
  "/assets/fudge-brownie.jpeg",
  "/assets/margherita-pizza.jpeg",
  "/assets/uploads/3a58b324-ff34-4cfd-a2ab-aecfa65c9ffe.jpg",
];
const photo = (path) =>
  photos.includes(path)
    ? `<img src=".${path}" alt="">`
    : `<span class="art">${icon("Menu")}</span>`;
const client = window.urbanClient("owner"),
  api = () => window.go?.main?.App || client;
let data,
  owner = "",
  page = "Overview",
  filter = "Active",
  selected = "",
  loading = false,
  saving = false,
  timer,
  session = 0;
const search = (...args) =>
  args
    .join(" ")
    .toLowerCase()
    .includes($("#search").value.trim().toLowerCase());
function toast(text) {
  clearTimeout(timer);
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 2700);
}
function problem(message) {
  $("#problem").textContent = message;
  $("#problem").hidden = !message;
}
function reset() {
  Studio.reset();
  session++;
  data = null;
  owner = "";
  selected = "";
  page = "Overview";
  filter = "Active";
  $("#search").value = "";
  $("#modal").close();
  $("#edit").replaceChildren();
  $("#content").replaceChildren();
  $("#desk").hidden = true;
  $("#welcome").hidden = false;
  $("#login").reset();
  $("#loginError").textContent = "";
  $("#toast").hidden = true;
  $("#login input[name=password]").type = "password";
  $("#reveal").ariaLabel = "Show password";
}
async function refresh() {
  if (loading || !owner) return;
  loading = true;
  const key = session;
  $("#refresh").classList.add("spin");
  try {
    const next = await api().Workspace();
    if (key !== session) return;
    data = next;
    problem("");
    render();
  } catch (e) {
    if (key !== session) return;
    if (String(e).includes("sign in again")) {
      reset();
      $("#loginError").textContent = String(e);
    } else problem(String(e));
  } finally {
    loading = false;
    $("#refresh").classList.remove("spin");
  }
}
$("#login").onsubmit = async (e) => {
  e.preventDefault();
  const form = e.currentTarget,
    btn = form.querySelector(".primary");
  btn.disabled = true;
  $("#loginError").textContent = "";
  try {
    owner = await api().Login(form.email.value, form.password.value);
    form.password.value = "";
    $("#desk").hidden = false;
    $("#welcome").hidden = true;
    $("#logout").innerHTML =
      icon("signout") + `<span>Sign out<small>${esc(owner)}</small></span>`;
    problem("");
    render();
    await refresh();
  } catch (err) {
    $("#loginError").textContent = String(err);
  } finally {
    btn.disabled = false;
  }
};
$("#logout").onclick = async () => {
  if (!saving) {
    try {
      await api().Logout();
      reset();
    } catch (e) {
      problem(String(e));
    }
  }
};
$("#refresh").innerHTML = icon("refresh");
$("#refresh").onclick = refresh;
$("#lens").innerHTML = icon("search");
$("#reveal").innerHTML = icon("eye");
$("#reveal").onclick = (e) => {
  const field = $("#login input[name=password]");
  field.type = field.type === "password" ? "text" : "password";
  e.currentTarget.ariaLabel =
    field.type === "password" ? "Show password" : "Hide password";
};
$("#search").oninput = () => {
  selected = "";
  render();
};
setInterval(() => {
  if (owner && !saving && !document.hidden && !$("#modal").open) refresh();
}, 30000);
if (api() === client)
  client.watch(
    () => owner && !saving && !loading && !$("#modal").open,
    refresh,
    problem,
  );
function tabs(labels) {
  return `<div class="tabs">${labels.map((label) => `<button class="${filter === label ? "chosen" : ""}" data-filter="${label}">${label}</button>`).join("")}</div>`;
}
const empty = (text) => `<div class="empty">${icon(page)}<p>${text}</p></div>`;
function render() {
  $("#date").textContent = displayDate(new Date(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  $("#title").textContent =
    page === "Overview"
      ? "Sales overview"
      : page === "Floor plan"
        ? "Dinner service"
        : page;
  $(".search").hidden = ["Overview", "Floor plan"].includes(page);
  $("#search").placeholder = "Search " + page.toLowerCase();
  $("nav").innerHTML = pages
    .map(
      (p) =>
        `<button data-page="${p}" aria-current="${page === p}">${icon(p)}${p}${p === "Orders" && data ? `<b>${data.Orders.filter(open).length}</b>` : ""}</button>`,
    )
    .join("");
  if (!data) {
    $("#content").innerHTML = "<p>Loading workspace…</p>";
    return;
  }
  const views = {
    Overview: () => Studio.overview(data, photo),
    "Floor plan": () => Studio.floor(data),
    Orders: orders,
    Menu: menu,
    Reservations: bookings,
    Feedback: reviews,
  };
  const scroll = $(".list")?.scrollTop;
  $("#content").innerHTML = views[page]();
  if (scroll && $(".list")) $(".list").scrollTop = scroll;
}
function orders() {
  const all = data.Orders;
  const rows = all.filter(
    (o) =>
      (filter === "All" || open(o) === (filter === "Active")) &&
      search(
        code(o),
        stage(o)[0],
        o.Address,
        ...(o.Items || []).map((i) => i.Name),
      ),
  );
  const current = rows.find((o) => o.ID === selected) || rows[0];
  selected = current?.ID || "";
  const summary = ["New", "Preparing", "Ready", "On the way"]
    .map(
      (s, i) =>
        `<div><i class="dot ${["new", "prep", "done", "out"][i]}"></i>${s}<strong>${all.filter((o) => stage(o)[0] === s).length}</strong></div>`,
    )
    .join("");
  return `<div class="metrics">${summary}</div>
 <div class="orders">
 <section><div class="bar">${tabs(["Active", "Closed", "All"])}<small>${rows.length} orders</small></div>
 <div class="list">${
   rows
     .map(
       (
         o,
       ) => `<button class="row ${current === o ? "selected" : ""}" data-ticket="${o.ID}">
 <span class="spread"><strong>${code(o)}</strong><span class="badge ${stage(o)[2]}">${esc(stage(o)[0])}</span></span>
 <span class="ellipsis">${esc((o.Items || []).map((i) => i.Qty + "× " + i.Name).join(", "))}</span>
 <span class="spread"><small>${dateOnly(o.When)} · ${timeOnly(o.When)}</small><strong>${money(o.Total)}</strong></span>
 </button>`,
     )
     .join("") || empty("No matching orders")
 }</div></section>
 ${current ? receipt(current) : empty("Select an order for details")}
 </div>`;
}
function receipt(o) {
  const [label, action, cls] = stage(o);
  return `<article class="receipt">
 <div class="spread"><h2>Order ${code(o)}</h2><span class="badge ${cls}">${esc(label)}</span></div>
 <small>${dateOnly(o.When)} · ${timeOnly(o.When)}</small>
 <div class="lines">${(o.Items || [])
   .map(
     (i) => `<div class="line">
 ${photo(data.Menu.find((d) => d.Name === i.Name)?.Img)}
 <div><strong>${esc(i.Name)}</strong><small>${i.Qty} × ${money(i.Price)}${i.Options?.length ? " · " + esc(i.Options.join(", ")) : ""}</small>${i.Note ? `<small>${esc(i.Note)}</small>` : ""}</div>
 <strong>${money(i.Price * i.Qty)}</strong></div>`,
   )
   .join("")}</div>
 ${o.Note ? `<p class="notice">${esc(o.Note)}</p>` : ""}
 ${o.Address ? `<div class="address">${icon("pin")}${esc(o.Address)}</div>` : ""}
 <div class="spread total">Order total ${esc(o.Payment)}<h2>${money(o.Total)}</h2></div>
 ${action ? `<button class="primary" data-advance="${o.ID}">${action} <span>→</span></button>` : ""}</article>`;
}
function menu() {
  const rows = data.Menu.filter(
    (d) =>
      search(d.Name, d.Category) &&
      (filter === "All" ||
        (d.Available !== false) === (filter === "Available")),
  );
  return `<div class="bar">${tabs(["All", "Available", "Sold out"])}<button class="primary" data-dish="">＋ Add dish</button></div>
 <div class="grid">${
   rows
     .map(
       (d) => `<button class="dish" data-dish="${d.ID}">${photo(d.Img)}
 <div class="spread"><small>${esc(d.Category)} · ${d.Eta} min</small><span class="badge ${d.Available === false ? "" : "done"}">${d.Available === false ? "Sold out" : "Available"}</span></div>
 <div class="spread"><strong>${esc(d.Name)}</strong>${money(d.Price)}</div>
 </button>`,
     )
     .join("") || empty("No matching dishes")
 }</div>`;
}
function bookings() {
  const rows = data.Bookings.filter((b) =>
    search(code(b), b.Date, b.Status, b.Type, b.Hall, ...(b.Seats || [])),
  );
  return `<p>${rows.length} bookings · Latest dates first</p><table><thead><tr><th>Booking</th><th>Date & time</th><th>Type</th><th>Hall / seats</th><th>Status</th></tr></thead><tbody>${rows.map((b) => `<tr><td>${code(b)}</td><td>${esc(b.Date)} · ${esc(b.Time)}</td><td>${esc(b.Type)} ${b.Guests ? "· " + b.Guests + " guests" : ""}</td><td>${esc([b.Hall, ...(b.Seats || [])].filter(Boolean).join(", ")) || "—"}</td><td><span class="badge ${["CONFIRMED", "ACTIVE"].includes(status(b)) ? "done" : ""}">${esc(b.Status)}</span></td></tr>`).join("")}</tbody></table>${rows.length ? "" : empty("No matching reservations")}`;
}
function reviews() {
  const rows = data.Reviews.filter(
    (r) =>
      search(r.Name, r.Message, r.Reply) &&
      (filter === "All" || !!r.Reply === (filter === "Replied")),
  );
  return `<div class="bar">${tabs(["All", "Needs reply", "Replied"])}<small>${rows.length} reviews</small></div>
 ${
   rows
     .map(
       (
         r,
       ) => `<article class="review"><div class="spread"><strong>${esc(r.Name) || "Guest"}</strong><span class="stars">${"★".repeat(Math.min(5, Math.max(0, r.Rating)))}</span></div>
 <small>${dateOnly(r.When)}</small><p>${esc(r.Message)}</p>
 ${r.Reply ? `<div class="notice"><strong>Your reply</strong><p>${esc(r.Reply)}</p></div>` : `<button class="secondary" data-reply="${r.ID}">Write reply</button>`}</article>`,
     )
     .join("") || empty("No matching feedback")
 }`;
}

function dialog(title, fields, submit, action) {
  const form = $("#edit");
  form.innerHTML = `<h2 id="modalTitle">${esc(title)}</h2>${fields}<p id="editError" role="alert"></p>
 <div class="actions"><button class="secondary" type="button">Cancel</button><button class="primary">${esc(submit)}</button></div>`;
  form.querySelector(".secondary").onclick = () => $("#modal").close();
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    saving = true;
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      await action(new FormData(form));
      $("#modal").close();
      toast("Changes saved");
      await refresh();
    } catch (e) {
      $("#editError").textContent = String(e);
    } finally {
      saving = false;
      form.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }
  };
  $("#modal").showModal();
}
$("#modal").oncancel = (e) => {
  if (saving) e.preventDefault();
};
function dishForm(id) {
  const d = data.Menu.find((d) => d.ID === id) || {};
  dialog(
    id ? "Edit dish" : "Add dish",
    `
 <label>Dish name<input name="name" required maxlength="90" value="${esc(d.Name)}"></label>
 <label>Category<input name="category" required maxlength="50" value="${esc(d.Category)}"></label>
 <div class="pair"><label>Price (₹)<input name="price" type="number" min="0.01" max="100000" step="0.01" required value="${d.Price ?? ""}"></label>
 <label>Prep time (min)<input name="eta" type="number" min="1" max="360" required value="${d.Eta ?? 15}"></label></div>
 <div class="pair"><label><input type="checkbox" name="veg" ${d.Veg ? "checked" : ""}> Vegetarian</label>
 <label><input type="checkbox" name="available" ${d.Available === false ? "" : "checked"}> Available</label></div>`,
    "Save dish",
    (f) =>
      api().SaveDish(
        id,
        f.get("name"),
        f.get("category"),
        Number(f.get("price")),
        Number(f.get("eta")),
        f.has("veg"),
        f.has("available"),
        d.Revision || 0,
      ),
  );
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || !data || saving) return;
  const a = btn.dataset;
  if (a.page) {
    page = a.page;
    filter = page === "Orders" ? "Active" : "All";
    $("#search").value = "";
    selected = "";
    $("main").scrollTop = 0;
  } else if (a.filter) {
    filter = a.filter;
    selected = "";
    if ($(".list")) $(".list").scrollTop = 0;
  } else if (a.ticket) selected = a.ticket;
  else if (a.dish !== undefined) return dishForm(a.dish);
  else if (a.reply)
    return dialog(
      "Reply to guest",
      '<label>Reply<textarea name="reply" maxlength="1000" rows="5" required></textarea></label><p>This will be visible to the guest in Urban Eats.</p>',
      "Save reply",
      (f) => api().Reply(a.reply, f.get("reply")),
    );
  else if (a.advance) {
    const o = data.Orders.find((o) => o.ID === a.advance);
    return dialog(
      stage(o)[1] + "?",
      `<p>Update order ${code(o)} · ${money(o.Total)}</p>`,
      "Confirm",
      () => api().Advance(o.ID, o.Status),
    );
  } else return;
  render();
});

Studio.attach(() => {
  if (data) render();
});

if (location.protocol !== "file:" && api() === client)
  client.monitorLogin(() => !owner, $("#loginError"));
