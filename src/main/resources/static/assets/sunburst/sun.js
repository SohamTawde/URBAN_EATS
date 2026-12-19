"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const connected =
  document.body.hasAttribute("data-connected") && location.protocol !== "file:";
const demo =
  document.body.hasAttribute("data-preview") || location.protocol === "file:";
$$("[data-live]").forEach((el) => (el.hidden = demo));
let isHome = document.body.dataset.page === "home";
const meals = [
  ["Margherita Pizza", "Pizza", 299, "margherita-pizza.jpeg"],
  ["Classic Burger", "Burgers", 199, "classic-burger.jpeg"],
  ["Creamy Alfredo", "Pasta", 249, "creamy-alfredo.jpeg"],
  ["Fudge Brownie", "Desserts", 159, "fudge-brownie.jpeg"],
].map(([name, category, price, img]) => ({
  name,
  category,
  price,
  img: "assets/" + img,
}));
let list = [],
  filter = "All";
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const node = (tag, label, cls) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (label != null) n.textContent = label;
  return n;
};
function menu() {
  const rows = $("#dishes"),
    query = $("#search").value.trim().toLowerCase();
  rows.replaceChildren();
  list
    .filter(
      (m) =>
        (filter === "All" || m.category === filter) &&
        m.name.toLowerCase().includes(query),
    )
    .forEach((m) => {
      const el = node(demo || connected ? "button" : "a", null, "item");
      if (connected) el.onclick = () => store.add(m);
      else if (demo) el.onclick = () => put(m.name, m.price);
      else el.href = "menu.html?dish=" + encodeURIComponent(m.name);
      const image = node("img");
      image.alt = "";
      image.loading = "lazy";
      const fallback = () =>
        image.replaceWith(node("span", m.category, "placeholder"));
      image.onerror = fallback;
      const info = node("div", null, "prices"),
        copy = node("div");
      copy.append(node("h3", m.name), node("b", money(m.price)));
      const icon = node("span", demo || connected ? "+" : "↗", "plus");
      icon.setAttribute("aria-hidden", "true");
      info.append(copy, icon);
      el.append(image, info);
      rows.append(el);
      if (
        typeof m.img === "string" &&
        /^(?:\/?assets\/|https:\/\/)/i.test(m.img)
      )
        image.src = m.img;
      else fallback();
    });
  $("#empty").textContent = rows.children.length
    ? ""
    : list.length
      ? "No dishes match. Try a different search."
      : connected
        ? "No dishes are available right now."
        : "Menu unavailable. Open the full menu to retry.";
  $("#empty").hidden = !!rows.children.length;
}
function showMenu(results) {
  list = results;
  $("#cats").replaceChildren();
  if (!list.some((m) => m.category === filter)) filter = "All";
  for (const title of new Set(["All", ...list.map((m) => m.category)])) {
    const button = node("button", title);
    button.setAttribute("aria-pressed", title === filter);
    button.onclick = () => {
      filter = title;
      $$("#cats button").forEach((b) =>
        b.setAttribute("aria-pressed", b === button),
      );
      menu();
    };
    $("#cats").append(button);
  }
  menu();
}
async function loadMenu() {
  try {
    let results;
    if (!demo) results = await (await fetch("/api/menu")).json();
    else results = meals;
    if (!Array.isArray(results)) throw Error();
    list = results
      .filter(
        (d) =>
          d.available !== false && d.name && Number.isFinite(Number(d.price)),
      )
      .map((d) => ({ ...d, category: d.category?.trim() || "Other" }));
    list.sort(
      (a, b) =>
        Number(!a.img?.startsWith("/assets/")) -
        Number(!b.img?.startsWith("/assets/")),
    );
  } catch {
    list = [];
  }
  if (isHome) {
    showMenu(list);
    restoreMenuScroll();
  }
}
function readDraft() {
  try {
    return new Map(JSON.parse(sessionStorage.getItem("ue-demo") || "[]"));
  } catch {
    return new Map();
  }
}
const basket = demo ? readDraft() : new Map(),
  sauces = ["Mint", "Chilli", "Garlic"];
let sauce = 0;
function put(name, price) {
  const old = basket.get(name);
  basket.set(name, { price, qty: (old?.qty || 0) + 1 });
  $("#bag").click();
}
function updateBag() {
  if (!demo) {
    try {
      $("#count").textContent = Object.values(
        JSON.parse(localStorage.getItem("cart") || "{}"),
      ).reduce((n, it) => n + (Number(it?.qty) || 0), 0);
    } catch {}
    return;
  }
  const lines = $("#lines");
  lines.replaceChildren();
  let total = 0,
    count = 0;
  for (const [name, item] of basket) {
    const row = node("div", null, "flex"),
      less = node("button", "−"),
      more = node("button", "+");
    less.ariaLabel = "Remove one " + name;
    more.ariaLabel = "Add one " + name;
    less.onclick = () => {
      if (--item.qty === 0) basket.delete(name);
      updateBag();
    };
    more.onclick = () => {
      item.qty++;
      updateBag();
    };
    row.append(
      node("span", name),
      less,
      node("b", item.qty),
      more,
      node("b", money(item.qty * item.price)),
    );
    lines.append(row);
    count += item.qty;
    total += item.qty * item.price;
  }
  try {
    sessionStorage.setItem("ue-demo", JSON.stringify([...basket]));
  } catch {}
  $("#count").textContent = count;
  lines.append(
    node(
      "div",
      count ? "Total  " + money(total) : "Your bag is empty.",
      "flex",
    ),
  );
}
if (!connected) {
  $("#bag").onclick = () => {
    if (!demo) {
      location.href = "cart.html";
      return;
    }
    updateBag();
    $("#cart").showModal();
  };
  $("#keep").onclick = () => $("#cart").close();
  updateBag();
  addEventListener("pageshow", updateBag);
  $$("dialog").forEach(
    (d) => (d.querySelector(".close").onclick = () => d.close()),
  );
  const now = new Date();
  $("#date").min = $("#date").value = new Date(
    now - now.getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 10);
  $$("[data-book]").forEach(
    (b) =>
      (b.onclick = () => {
        closeNav();
        if (demo) $("#book").showModal();
        else if (b.tagName !== "A") location.href = "book-table.html";
      }),
  );
  $("#booking").onsubmit = (e) => {
    e.preventDefault();
    $("#quote").textContent =
      "Estimated booking fee including GST · " +
      money(Number($("#guests").value) * 59 * 1.03);
  };
  $("#booking").oninput = () => ($("#quote").textContent = "");
}
const nav = $("nav");
function closeNav() {
  nav.classList.remove("open");
  $("#mobileNav").setAttribute("aria-expanded", "false");
}
$("#mobileNav").onclick = () =>
  $("#mobileNav").setAttribute("aria-expanded", nav.classList.toggle("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeNav();
});
document.addEventListener("click", (e) => {
  if (!e.target.closest("header")) closeNav();
});
const mobile = matchMedia("(max-width:810px) and (orientation:portrait)"),
  reduce = matchMedia("(prefers-reduced-motion:reduce)");
let stack, hero, first, last, mid, price, hint, parts, track, blob, shadow;
function burgerLayers() {
  return [
    [0, 375, 19.5, -4, -6],
    [375, 638, 12.2, 9, 12],
    [638, 929, 2, -9, -10],
    [929, 1280, -11.5, 6, 8],
    [1280, 1536, -19.5, -2, -4],
  ].map(([top, bot, closed, x, angle], i) => {
    const el = document.createElement("div");
    el.className = "piece";
    el.style.zIndex = 6 - i;
    el.style.clipPath =
      "inset(" + top / 15.36 + "% 0 " + (1536 - bot) / 15.36 + "% 0)";
    el.style.transformOrigin = "50% " + (top + bot) / 30.72 + "%";
    stack.appendChild(el);
    return { el, closed, x, angle };
  });
}
const clamp = (v) => Math.min(1, Math.max(0, v));
function ease(a, b, v) {
  const p = clamp((v - a) / (b - a));
  return p * p * (3 - 2 * p);
}

let height,
  limit,
  detail,
  small,
  scheduled = false;
function measure() {
  height = hero.offsetHeight;
  limit = Math.max(0, track.offsetHeight - height);
  detail = height * 1.9;
  small = mobile.matches;
  display();
}
function display() {
  const narrow = small,
    reduced = reduce.matches;
  const p = isHome ? 1 : reduced ? 0 : clamp(scrollY / detail);
  const q = isHome ? 1 : 0;
  const t = ease(0.08, 0.88, p),
    flight = Math.sin(t * Math.PI);
  const pos = narrow ? 50 - 26 * q : 73 - 47 * t + 1 * q;
  const widthScale = narrow ? 1 - 0.4 * q : 1 - 0.22 * flight - 0.35 * q;
  const top = narrow ? 72 - flight * 8 - 45 * q : 49 - 20 * q;
  stack.style.left = blob.style.left = shadow.style.left = pos + "%";
  stack.style.top = blob.style.top = top + "%";
  stack.style.transform =
    "translate(-50%,-50%) scale(" +
    widthScale +
    ") rotate(" +
    (-8 * (1 - t) + 3 * t + flight * 6 - 8 * q) +
    "deg)";
  blob.style.transform =
    "translate(-50%,-50%) scale(" + (1 - 0.24 * flight - 0.37 * q) + ")";
  shadow.style.opacity = (1 - 0.75 * flight) * (1 - q);
  parts.forEach(({ el, closed, x, angle }, i) => {
    const spread = reduced
      ? 0
      : 0.47 +
        0.53 * ease(0.02, 0.43, p) -
        ease(0.54 + i * 0.026, 0.79 + i * 0.034, p);
    const wiggle = Math.sin(Math.PI * ease(0.12, 0.8, p));
    const dy = closed * (1 - spread) - closed * 0.16 * wiggle;
    el.style.transform =
      "translate3d(" +
      x * (spread + wiggle * 1.2) +
      "%," +
      dy +
      "%,0) rotate(" +
      angle * (spread + wiggle * 0.55) +
      "deg)";
  });
  if (isHome) {
    last.inert = false;
    last.classList.add("compact");
    last.style.opacity = 1;
    return;
  }
  const begin = 1 - ease(0.035, 0.27, p),
    end = ease(0.62, 0.89, p),
    middle = ease(0.25, 0.43, p) * (1 - ease(0.51, 0.69, p));
  first.style.opacity = price.style.opacity = $("#fly").style.opacity = begin;
  first.style.transform = "translateY(" + -45 * (1 - begin) + "px)";
  first.inert = begin < 0.25;
  mid.style.opacity = middle;
  mid.style.transform = "translateY(" + 28 * (1 - middle) + "px)";

  // Crossfade between the full-height finish and the narrower home feature.
  const fade = 1 - ease(0.25, 0.49, q) + ease(0.5, 0.8, q);
  last.classList.toggle("compact", q >= 0.5);
  last.style.opacity = end * fade;
  last.style.transform =
    q >= 0.5
      ? "translateY(-50%) scale(" + (narrow ? 1 : 0.86) + ")"
      : "translateY(" + 50 * (1 - end) + "px)";
  if (!narrow) last.style.top = q >= 0.5 ? "29%" : "";
  else last.style.top = "";
  last.inert = end * fade < 0.25;
  hero.style.background =
    "color-mix(in srgb,var(--second) " + 100 * t * (1 - q) + "%,var(--paper))";
  $(".progress").style.transform = "scaleX(" + p + ")";
  $(".foot").style.opacity = 1 - ease(0, 0.25, q);
  $(".foot").inert = q > 0.2;
  $("header").style.setProperty(
    "--white",
    Math.max(q, ease(0, height * 0.4, scrollY - limit)),
  );
  const label = reduced || p > 0.64 ? "Go to home" : "Scroll to explore";
  if (hint.firstElementChild.textContent !== label)
    hint.firstElementChild.textContent = label;
}
function menuOffset() {
  return (
    $("#menu").getBoundingClientRect().top +
    scrollY -
    $("header").getBoundingClientRect().bottom -
    12
  );
}
let pendingScroll = null;
function restoreMenuScroll() {
  if (pendingScroll == null) return;
  restorePosition(pendingScroll);
  pendingScroll = null;
}

const store = connected
  ? window.openStore({
      showMenu: (meals) => {
        showMenu(meals);
        restoreMenuScroll();
      },
      money,
      closeNav,
    })
  : null;

function mountHome() {
  $("#preview").hidden = !demo;
  $("#add").hidden = $("#sauce").hidden = !demo;
  if (!demo) {
    $("#final .description").textContent = "Explore what’s available today.";
  } else {
    $("#sauce").onclick = () => {
      sauce = (sauce + 1) % 3;
      $("#sauce").textContent = sauces[sauce] + " sauce";
    };
    $("#add").onclick = () => put("Crispy Paneer · " + sauces[sauce], 240);
  }
  $("#search").oninput = menu;
  if (store) store.mountHome();
  else if (list.length) showMenu(list);
  else loadMenu();
}

function mountScreen() {
  track = $("#track");
  hero = $(".hero");
  stack = $("#stack");
  parts = partsByStack.get(stack) || burgerLayers();
  partsByStack.set(stack, parts);
  first = $("#first");
  last = $("#final");
  mid = $("#middle");
  price = $("#price");
  hint = $("#scrollHint");
  blob = $(".blob");
  shadow = $("#shadow");
  $("header").style.removeProperty("--white");
  const primary = $("nav [data-go]");
  primary.dataset.go = isHome ? "top" : "home";
  primary.textContent = isHome ? "Home" : "Go to home";
  $("header").dispatchEvent(new Event("urban-screen"));
  $$("[data-live]").forEach((el) => (el.hidden = demo));
  if (demo || connected) $("#account").hidden = demo;
  // Keep the shared header, store, dialogs and native window alive across routes.
  for (const button of $$("#track [data-book], #home [data-book]"))
    button.onclick = () => $("nav [data-book]").click();
  if (isHome) mountHome();
  else {
    price.hidden = !demo;
    hint.onclick = () =>
      to(!reduce.matches && scrollY < detail * 0.64 ? "detail" : "home");
  }
  measure();
}

// Only the route-specific nodes move. Each screen keeps its forms, image
// layers and listeners, and Back/Forward never has to rebuild the document.
const partsByStack = new WeakMap();
const routes = new Map();
function readScreen(doc) {
  const page = doc.body.dataset.page;
  const track = doc.querySelector("#track");
  const main = doc.querySelector("#home");
  if (!track || (page === "home" && !main)) throw Error("Incomplete screen");
  return { page, title: doc.title, track, main, y: 0 };
}
let current = readScreen(document);
routes.set(current.page, current);
const packaged =
  document.body.hasAttribute("data-preview") ||
  document.body.hasAttribute("data-connected");
const landingURL = packaged ? "index.html" : "landing.html";
const homeURL =
  connected && window.go?.bridge?.Client
    ? "index.html?page=home"
    : packaged
      ? "home.html"
      : "index.html";

async function getScreen(page) {
  if (routes.has(page)) return routes.get(page);
  const url = page === "home" ? homeURL : landingURL;
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw Error("Screen unavailable");
  const doc = new DOMParser().parseFromString(
    await response.text(),
    "text/html",
  );
  const screen = readScreen(doc);
  // A browser can evict the previous document after visiting the full menu.
  // Recover the scroll offset belonging to that specific history entry.
  if (history.state?.urbanPage === page) screen.y = history.state.urbanY ?? 0;
  if (screen.page !== page) throw Error("Unexpected destination");
  routes.set(page, screen);
  return screen;
}
function schedule() {
  if (isHome || scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    display();
  });
}
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", measure);
reduce.onchange = measure;
mountScreen();

const root = document.documentElement;
let run = 0;
let moving = false;
function resetMotion() {
  root.classList.remove("leaving", "return-cover", "return-reveal");
  moving = false;
}
function restorePosition(y) {
  scrollTo({ top: y, behavior: "instant" });
  display();
}
const canSwap = location.protocol !== "file:";
if (canSwap) {
  history.scrollRestoration = "manual";
  history.replaceState(
    { ...history.state, urbanPage: current.page },
    "",
    location.href,
  );
}

async function changeScreen(page, url, traversal = false) {
  if (moving && !traversal) return;
  root.classList.remove("history-back", "history-fallback");
  const token = ++run;
  resetMotion();
  if (current.page === page) return;
  if (!canSwap) {
    if (!reduce.matches && page === "home") {
      root.classList.add("leaving");
      await new Promise((resolve) => setTimeout(resolve, 280));
    }
    location.assign(url);
    return;
  }
  moving = true;
  closeNav();
  const returning = page === "landing";
  try {
    const screen = await getScreen(page);
    if (token !== run) return;
    if (!reduce.matches) {
      root.classList.add(returning ? "return-cover" : "leaving");
      await new Promise((resolve) =>
        setTimeout(resolve, returning ? 165 : 280),
      );
    }
    if (token !== run) return;
    pendingScroll = null;
    current.y = scrollY;
    if (!traversal) {
      history.replaceState({ ...history.state, urbanY: current.y }, "");
      history.pushState({ urbanPage: page, from: current.page }, "", url);
    }
    current.main?.remove();
    current.track.replaceWith(screen.track);
    if (screen.main) screen.track.after(screen.main);
    current = screen;
    isHome = page === "home";
    document.body.dataset.page = page;
    document.title = screen.title;
    mountScreen();
    resetMotion();
    if (returning && !reduce.matches) root.classList.add("return-reveal");
    const y = traversal
      ? screen.y
      : location.hash === "#menu"
        ? menuOffset()
        : 0;
    restorePosition(y);
    const target =
      isHome && location.hash === "#menu" ? screen.main : screen.track;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  } catch (err) {
    if (token !== run) return;
    resetMotion();
    // Preserve real deep links when a host cannot serve the HTML fragment.
    if (traversal || current.page === page) location.replace(url);
    else location.assign(url);
  }
}

function to(where) {
  closeNav();
  if (!isHome && (where === "home" || where === "menu")) {
    changeScreen("home", homeURL + (where === "menu" ? "#menu" : ""));
    return;
  }
  const top = where === "menu" ? menuOffset() : where === "detail" ? detail : 0;
  scrollTo({ top, behavior: reduce.matches ? "instant" : "smooth" });
}
document.addEventListener("click", (e) => {
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  )
    return;
  if (e.target.closest("header .logo, header .ue-logo")) {
    e.preventDefault();
    if (!isHome) to("top");
    else if (history.state?.from === "landing") history.back();
    else changeScreen("landing", landingURL);
    return;
  }
  const button = e.target.closest("[data-go]");
  if (button) {
    e.preventDefault();
    to(button.dataset.go);
  }
});

addEventListener("popstate", (e) => {
  const page = e.state?.urbanPage;
  if (page === "home" || page === "landing")
    changeScreen(page, location.href, true);
});
addEventListener("pagehide", () => {
  ++run;
  resetMotion();
  if (canSwap)
    history.replaceState(
      {
        ...history.state,
        urbanY: scrollY,
        search: $("#search")?.value,
        category: filter,
      },
      "",
      location.href,
    );
});
addEventListener("pageshow", (e) => {
  resetMotion();
  if (demo || connected) $("#account").hidden = demo;
  const state = history.state;
  if (canSwap && state?.urbanY != null) {
    if (isHome && !e.persisted) {
      $("#search").value = state.search || "";
      filter = state.category || "All";
      if (list.length) showMenu(list);
      else pendingScroll = state.urbanY;
    }
    restorePosition(state.urbanY);
  } else if (isHome && location.hash === "#menu" && !e.persisted) {
    requestAnimationFrame(() => restorePosition(menuOffset()));
  } else measure();
});
