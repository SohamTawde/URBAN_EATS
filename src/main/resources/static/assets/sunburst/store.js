"use strict";
window.openStore = ({ showMenu, money, closeNav }) => {
  const api = window.urbanClient("customer"),
    $ = (s) => document.querySelector(s);
  const escape = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const id = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
  const istDay = (days = 0) =>
    new Date(Date.now() + 19800000 + 86400000 * days)
      .toISOString()
      .slice(0, 10);
  const short = (o) => "#" + o.ID.slice(-6).toUpperCase();
  const stage = (o) =>
    ({
      OUT_FOR_DELIVERY: "On the way",
      PLACED: "Order received",
      PREPARING: "Preparing",
      DELIVERED: "Delivered",
      CANCELLED: "Cancelled",
    })[o.Status] || o.Status;
  let meals = [],
    mine = null,
    busy = false,
    view = "",
    basket = [],
    online = false,
    unavailable = false,
    serial = 0;
  try {
    const saved = JSON.parse(sessionStorage.getItem("ue-cart") || "[]");
    if (Array.isArray(saved))
      basket = saved.filter(
        (d) =>
          /^[a-f0-9]{24}$/.test(d.ID) &&
          Number.isInteger(d.Qty) &&
          d.Qty > 0 &&
          d.Qty <= 50 &&
          Number.isFinite(d.Price),
      );
  } catch {}
  const save = () => {
    $("#count").textContent = basket.reduce((n, d) => n + d.Qty, 0);
    try {
      sessionStorage.setItem("ue-cart", JSON.stringify(basket));
    } catch {}
  };
  save();
  const cart = $("#cart"),
    book = $("#book");
  const panel = document.createElement("dialog");
  panel.id = "storePanel";
  document.body.append(panel);
  for (const d of [cart, book, panel]) {
    d.addEventListener("cancel", (e) => {
      if (busy) e.preventDefault();
    });
    d.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]")) {
        view = "";
        panel.replaceChildren();
      }
    });
  }
  function open(d, title, content, key) {
    closeNav();
    for (const el of document.querySelectorAll("dialog[open]"))
      if (el !== d) el.close();
    view = key;
    d.innerHTML =
      '<div class="dialogbar"><strong>' +
      escape(title) +
      '</strong><button aria-label="Close" class="close">×</button></div>' +
      content +
      '<div class="warn" role="alert"></div>';
    d.querySelector(".close").onclick = () => {
      if (!busy) d.close();
    };
    if (!d.open) d.showModal();
    d.scrollTop = 0;
  }
  function warn(msg) {
    const el = $("dialog[open] .warn");
    if (el) {
      el.textContent = msg;
      el.scrollIntoView({ block: "nearest" });
    }
  }
  function submit(form, action) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      serial++;
      const controls = Array.from(
        form.querySelectorAll("input,textarea,select"),
      );
      const values = new FormData(form);
      controls.forEach((el) => (el.disabled = true));
      const button = form.querySelector("[type=submit]");
      button.disabled = true;
      try {
        await action(values);
      } catch (e) {
        warn(e.message);
        if (e.message.includes("sign in again")) {
          mine = null;
          account();
          login(view === "cart" ? bag : booking);
        }
      } finally {
        busy = false;
        button.disabled = false;
        controls.forEach((el) => (el.disabled = false));
      }
    };
  }
  const nav = $("nav"),
    historyLink = $('a[href="orders.html"]');
  if (!$("#account"))
    nav.insertAdjacentHTML(
      "beforeend",
      '<button id="account">Sign in</button>',
    );
  const user = $("#account");
  function account() {
    user.textContent = mine ? "Sign out" : "Sign in";
    user.onclick = async (e) => {
      e.preventDefault();
      closeNav();
      if (!mine) return login(() => panel.close());
      try {
        await api.Logout();
        serial++;
        mine = null;
        basket = [];
        save();
        clearChat();
        sessionStorage.removeItem("ue-order");
        sessionStorage.removeItem("ue-visit");
        account();
        panel.replaceChildren();
        cart.replaceChildren();
        book.replaceChildren();
      } catch (e) {
        open(
          panel,
          "Sign out",
          "<p>Couldn't sign out. Please reconnect and retry.</p>",
          "error",
        );
      }
    };
  }
  historyLink.onclick = (e) => {
    e.preventDefault();
    gate(activity);
  };
  function mountHome() {
    const bookingLink = $('a[href="my-bookings.html"]');
    bookingLink.onclick = (e) => {
      e.preventDefault();
      gate(() => activity(true));
    };
    for (const a of document.querySelectorAll("footer .links a"))
      if (a !== bookingLink) a.remove();
    $(".fullmenu")?.remove();
    $(".reserve p").textContent = "Reserve a table for up to twelve guests.";
    if (online || meals.length) showMenu(meals);
    else if (unavailable) offline();
  }
  function login(next) {
    open(
      panel,
      "Welcome back",
      `<p class="sub">Use your verified Urban Eats customer account.</p><form id="customerLogin">
 <label>Email address<input name="email" type="email" autocomplete="username" required></label>
 <label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="72"></label>
 <button class="cta" type="submit">Sign in</button></form>`,
      "login",
    );
    submit($("#customerLogin"), async (f) => {
      await api.Login(f.get("email"), f.get("password"));
      mine = await api.call("history");
      account();
      next();
    });
  }
  function gate(next) {
    if (mine) next();
    else login(next);
  }
  function receipts() {
    const orders = mine.Orders.map(
      (o) =>
        `<article><div class="spread"><b>${short(o)}</b><strong>${escape(stage(o))}</strong></div><p>${(o.Items || []).map((d) => d.Qty + " × " + escape(d.Name)).join(", ")}</p><small>${new Date(o.When).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} · ${money(o.Total)} · ${escape(o.Payment)}</small></article>`,
    ).join("");
    const visits = mine.Bookings.map(
      (b) =>
        `<article><div class="spread"><b>${escape((b.Seats || []).join(", ") || b.Hall)}</b><strong>${escape(b.Status)}</strong></div><p>${escape(b.Date)} · ${escape(b.Time)} IST ${b.Guests ? " · " + b.Guests + " guests" : ""}</p>${b.Guests && b.Status === "CONFIRMED" && Date.parse(b.Date + "T" + b.Time + ":00+05:30") > Date.now() ? '<button class="under" data-cancel="' + b.ID + '">Cancel reservation</button>' : ""}</article>`,
    ).join("");
    const ordersHTML = "<h3>Orders</h3>" + (orders || "<p>No orders yet.</p>"),
      visitsHTML = "<h3>Bookings</h3>" + (visits || "<p>No bookings yet.</p>");
    $("#receipts").innerHTML =
      view === "visits" ? visitsHTML + ordersHTML : ordersHTML + visitsHTML;
    for (const b of document.querySelectorAll("[data-cancel]"))
      b.onclick = () => {
        open(
          panel,
          "Cancel this reservation?",
          '<form id="cancelVisit"><p>Your table will be released immediately.</p><button type="submit" class="cta">Yes, cancel reservation</button></form>',
          "cancel",
        );
        submit($("#cancelVisit"), async () => {
          await api.call("cancel", { ID: b.dataset.cancel });
          await reloadActivity(true);
        });
      };
  }
  function activity(first = false, message = "") {
    open(
      panel,
      "Your activity",
      '<div class="sub">' +
        escape(message || mine.Name) +
        '</div><section id="receipts"></section>',
      first ? "visits" : "orders",
    );
    receipts();
  }
  async function reloadActivity(first) {
    mine = await api.call("history");
    activity(first);
  }
  function success(first, label) {
    open(
      panel,
      label,
      `<p class="sub">${first ? "We’ll hold your table for 90 minutes." : "Pay cash when your food arrives."}</p><button class="cta" id="trackOrder">View ${first ? "bookings" : "orders"}</button>`,
      "success",
    );
    $("#trackOrder").onclick = () =>
      reloadActivity(first).catch((e) => warn(e.message));
  }
  function add(m) {
    const d = basket.find((x) => x.ID === m.id);
    if (!d) basket.push({ ID: m.id, Qty: 1, Price: m.price, Name: m.name });
    else if (d.Qty < 50) {
      d.Qty++;
      d.Price = m.price;
      d.Name = m.name;
    }
    save();
    bag();
  }
  function total() {
    const sub = basket.reduce(
      (sum, d) => sum + Math.round(d.Price * 100) * d.Qty,
      0,
    );
    const fee = sub >= 50000 ? 0 : 4000,
      tax = 2 * Math.round(sub / 40);
    return { sub, fee, tax, due: sub + fee + tax };
  }
  function requestId(kind, data) {
    const signature = JSON.stringify(data);
    let last;
    try {
      last = JSON.parse(sessionStorage.getItem(kind) || "null");
    } catch {}
    if (last?.signature === signature) return last.key;
    const key = id();
    sessionStorage.setItem(kind, JSON.stringify({ signature, key }));
    return key;
  }
  function bag() {
    const address = cart.querySelector("textarea")?.value || "";
    const { sub, fee, tax, due } = total();
    const rows = basket
      .map(
        (d, i) =>
          `<div class="bagrow"><span>${escape(d.Name)}</span><button data-step="-1" data-i="${i}" aria-label="Remove one">−</button><b>${d.Qty}</b><button data-step="1" data-i="${i}" aria-label="Add one" ${d.Qty === 50 ? "disabled" : ""}>+</button><b>${money(d.Qty * d.Price)}</b></div>`,
      )
      .join("");
    open(
      cart,
      "Your bag",
      rows
        ? rows +
            `<div class="totals"><div class="spread">Subtotal <b>${money(sub / 100)}</b></div><div class="spread">Delivery <b>${fee ? money(fee / 100) : "Free"}</b></div><div class="spread">GST <b>${money(tax / 100)}</b></div></div>
 ${mine ? '<form id="checkout"><label>Delivery address<textarea required name="address" minlength="8" maxlength="300" autocomplete="street-address" placeholder="Flat, building, street and postcode"></textarea></label><small>Cash on delivery · Free delivery from ₹500</small><button type="submit" class="cta">Place order · ' + money(due / 100) + "</button></form>" : '<button id="gateOrder" class="cta">Sign in to order · ' + money(due / 100) + "</button>"}`
        : '<p class="sub">Your bag is empty.</p>',
      "cart",
    );
    cart.insertAdjacentHTML(
      "beforeend",
      '<button id="keep" class="under">Keep exploring</button>',
    );
    $("#keep").onclick = () => {
      if (!busy) cart.close();
    };
    for (const b of cart.querySelectorAll("[data-step]"))
      b.onclick = () => {
        if (busy) return;
        const d = basket[+b.dataset.i];
        d.Qty += +b.dataset.step;
        basket = basket.filter((x) => x.Qty > 0);
        save();
        bag();
      };
    if ($("#gateOrder")) $("#gateOrder").onclick = () => login(bag);
    if ($("#checkout")) $("#checkout textarea").value = address;
    if ($("#checkout"))
      submit($("#checkout"), async (f) => {
        const data = {
          Lines: basket.map(({ ID, Qty, Price }) => ({ ID, Qty, Price })),
          Address: f.get("address"),
          Total: due,
        };
        const ID = requestId("ue-order", data);
        await api.call("order", { ...data, ID });
        basket = [];
        save();
        sessionStorage.removeItem("ue-order");
        cart.replaceChildren();
        success(false, "Order received · #" + ID.slice(-6).toUpperCase());
      });
  }
  $("#bag").onclick = bag;
  function booking() {
    const times = Array.from(
      { length: 22 },
      (_, n) => Math.floor(11 + n / 2) + (n % 2 ? ":30" : ":00"),
    );
    const date = istDay(),
      afterDinner = Date.parse(date + "T19:30:00+05:30") <= Date.now();
    open(
      book,
      "Book a table",
      `<form id="reserve">
 <p class="sub">Vashi · 90 minutes · No advance payment</p>
 <label>Guests<input id="guests" type="number" min="1" max="12" required value="2"></label>
 <label>Date<input type="date" required id="date" min="${date}" max="${istDay(90)}" value="${istDay(afterDinner ? 1 : 0)}"></label>
 <label>Time (IST)<select id="clock">${times.map((t) => "<option " + (t === "19:30" ? "selected" : "") + ">" + t + "</option>").join("")}</select></label>
 <div class="spread"><b>Available tables</b><small>Seats per table</small></div>
 <div id="choices" aria-live="polite"></div>
 <button type="submit" class="cta" disabled>Confirm reservation</button>
 </form>`,
      "book",
    );
    const form = $("#reserve");
    form.oninput = () => options(false);
    options(false);
    submit(form, async () => {
      const data = { ...slot(), Table: selected };
      await api.call("book", { ...data, ID: requestId("ue-visit", data) });
      sessionStorage.removeItem("ue-visit");
      success(true, "Table " + selected + " confirmed");
    });
  }
  let selected = 0,
    lookup = 0;
  function slot() {
    return {
      Date: $("#date").value,
      Time: $("#clock").value,
      Guests: Number($("#guests").value),
    };
  }
  async function options(keep) {
    const seq = ++lookup,
      choices = $("#choices"),
      button = $("#reserve [type=submit]");
    if (!keep) {
      selected = 0;
      button.disabled = true;
      choices.textContent = "Checking availability…";
      book.querySelector(".warn").textContent = "";
    }
    try {
      const result = await api.call("options", slot());
      if (seq !== lookup || view !== "book" || (busy && keep)) return;
      if (!result[selected]) selected = 0;
      choices.replaceChildren();
      for (const [key, cap] of Object.entries(result)) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "seat";
        b.dataset.seat = key;
        b.innerHTML = "<b>T" + key + "</b><small>" + cap + " seats</small>";
        b.setAttribute("aria-pressed", Number(key) === selected);
        b.onclick = () => {
          if (busy) return;
          selected = Number(key);
          button.disabled = false;
          for (const s of choices.children)
            s.setAttribute("aria-pressed", s === b);
        };
        choices.append(b);
      }
      if (!choices.childElementCount)
        choices.textContent = "No tables available. Try a different time.";
      button.disabled = !selected;
    } catch (e) {
      if (seq === lookup) {
        button.disabled = true;
        choices.textContent = e.message;
      }
    }
  }
  document
    .querySelectorAll("[data-book]")
    .forEach((b) => (b.onclick = () => gate(booking)));

  // The assistant works locally and never submits a cart or reservation.
  document.body.insertAdjacentHTML(
    "beforeend",
    `<button id="ask" aria-label="Open Urban Eats assistant"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 4h10a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5H10l-6 3v-4a5 5 0 0 1-2-4V9a5 5 0 0 1 5-5Z"/><path d="M7 11h2m2 0h2m2 0h2"/></svg></button>`,
  );
  const chat = [];
  function clearChat() {
    chat.length = 0;
  }
  function answer(text) {
    const q = text.toLowerCase();
    if (/reserv|table|book|seat/.test(q)) {
      if (/my|when|status/.test(q) && mine) {
        const next = mine.Bookings.filter(
          (b) =>
            ["ACTIVE", "CONFIRMED"].includes(b.Status) &&
            Date.parse(b.Date + "T" + b.Time + ":00+05:30") > Date.now(),
        ).reverse()[0];
        return next
          ? "Your next booking is " +
              next.Date +
              " at " +
              next.Time +
              " IST, " +
              (next.Seats || []).join(", ") +
              "."
          : "You have no upcoming table bookings.";
      }
      return "Choose Book a table for 1–12 guests in Vashi. Each visit lasts 90 minutes. Start times run from 11 am to 9:30 pm IST.";
    }
    if (/status|track|my order|latest order/.test(q)) {
      const o = mine?.Orders[0];
      return !mine
        ? "Sign in to see your latest order."
        : o
          ? short(o) + " · " + stage(o) + " · " + money(o.Total)
          : "You haven’t placed an order yet.";
    }
    if (/deliver|fee|charge|pay|cash/.test(q))
      return "Pay cash on delivery. Delivery is ₹40, or free when your subtotal reaches ₹500. GST is added at checkout.";
    if (!online)
      return "I can’t reach the menu right now. Try again when the service reconnects.";
    const terms = q
      .split(/[^a-z0-9]+/)
      .filter(
        (w) =>
          w.length > 2 &&
          ![
            "show",
            "the",
            "can",
            "you",
            "have",
            "and",
            "for",
            "any",
            "with",
            "please",
          ].includes(w),
      );
    const choices = meals.filter(
      (m) =>
        /menu|special|recommend/.test(q) ||
        terms.some((w) =>
          (m.name + " " + m.category)
            .toLowerCase()
            .includes(w.replace(/s$/, "")),
        ),
    );
    if (choices.length)
      return choices
        .slice(0, 5)
        .map((m) => m.name + " · " + money(m.price))
        .join("\n");
    return "I can look up a dish, explain delivery fees, check your latest order or help with reservations.";
  }
  function assistant() {
    open(
      panel,
      "Urban Eats Assistant",
      `<div id="messages" role="log"></div><div class="prompts"><button>Menu</button><button>My order</button><button>Delivery</button><button>My bookings</button></div><form id="question"><input aria-label="Ask a question" placeholder="Ask about a dish…" maxlength="150" required autocomplete="off"><button class="cta">Send</button></form><button class="under" id="chatBook">Book a table</button>`,
      "chat",
    );
    function paint() {
      const list = $("#messages");
      list.innerHTML =
        "<p>Hi! What would you like to know?</p>" +
        chat
          .map(
            ([q, a]) =>
              '<p class="me">' + escape(q) + "</p><p>" + escape(a) + "</p>",
          )
          .join("");
      list.scrollTop = list.scrollHeight;
    }
    function ask(q) {
      if (q.trim()) {
        chat.push([q, answer(q)]);
        if (chat.length > 20) chat.shift();
        paint();
      }
    }
    paint();
    $("#question").onsubmit = (e) => {
      e.preventDefault();
      const input = $("#question input");
      ask(input.value);
      input.value = "";
    };
    document
      .querySelectorAll(".prompts button")
      .forEach((b) => (b.onclick = () => ask(b.textContent)));
    $("#chatBook").onclick = () => gate(booking);
  }
  $("#ask").onclick = assistant;
  function offline() {
    online = false;
    unavailable = true;
    if ($("#home")) {
      if (!meals.length)
        $("#empty").textContent =
          "Menu offline. Start UrbanEats-API to reconnect.";
    }
  }
  async function refresh() {
    const seq = ++serial;
    const [raw, userData] = await Promise.all([
      api.call("menu"),
      api.call("session"),
    ]);
    if (seq !== serial || busy) return;
    online = true;
    unavailable = false;
    if (!userData && mine) {
      basket = [];
      save();
      sessionStorage.removeItem("ue-order");
      sessionStorage.removeItem("ue-visit");
      cart.replaceChildren();
      clearChat();
      if (["orders", "visits", "cancel", "chat"].includes(view)) panel.close();
      if (view === "book") book.close();
      if (view === "cart") cart.close();
    }
    mine = userData;
    account();
    const next = raw
      .sort(
        (a, b) =>
          Number(!a.Img?.startsWith("/assets/")) -
            Number(!b.Img?.startsWith("/assets/")) ||
          a.Name.localeCompare(b.Name),
      )
      .map((d) => ({
        name: d.Name,
        id: d.ID,
        price: d.Price,
        category: d.Category?.trim() || "Other",
        img: d.Img,
      }));
    if ($("#home")) {
      if (!meals.length || JSON.stringify(meals) !== JSON.stringify(next))
        showMenu(next);
    }
    meals = next;
    if (view === "book" && $("#reserve")) await options(true);
    if (mine && ["orders", "visits"].includes(view)) receipts();
  }
  account();
  window.addEventListener(
    "load",
    () => api.watch(() => !busy, refresh, offline),
    { once: true },
  );
  setInterval(() => {
    if (!busy && !document.hidden) refresh().catch(offline);
  }, 30000);
  return { add, mountHome };
};
