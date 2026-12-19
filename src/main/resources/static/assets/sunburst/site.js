// Shared customer navigation. The packaged apps retain their native controls.
(() => {
  const body = document.body;
  if (body.hasAttribute("data-connected") || body.hasAttribute("data-preview") || location.protocol === "file:") return;
  const header = document.querySelector("header");
  const sun = body.dataset.mode === "sun";
  const current = location.pathname.split("/").pop();
  const link = (page, label, attributes = "") =>
    `<a href="${page}.html" ${attributes}${current === page + ".html" ? ' aria-current="page"' : ""}>${label}</a>`;
  const mark = '<a class="ue-logo" href="landing.html" aria-label="Urban Eats landing page">URBAN<span>EATS</span></a>';
  if (!sun) header.classList.add("sun-header");
  header.innerHTML = `
    ${mark}
    <nav id="customerLinks" aria-label="Main">
      ${link("index", "Home", sun ? 'data-go="top"' : "")}
      ${link("menu", "Menu")}
      ${link("book-table", "Book a table", sun ? "data-book" : "")}
      ${link("orders", "My orders")}
    </nav>
    <div class="ue-actions">
      ${sun ? '<button id="account" type="button" hidden>Login</button>' : ""}
      <div class="ue-profile" hidden>
        <a class="ue-avatar" id="customerLoginLink" href="auth.html#login" aria-label="Login" title="Login">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.75"/><path d="M4.5 20a7.5 6 0 0 1 15 0"/></svg>
        </a>
        <button class="ue-avatar" type="button" id="customerAccount" aria-controls="accountPanel" aria-expanded="false" hidden></button>
        <div id="accountPanel" hidden>
          <strong></strong>
          <a href="profile.html">My profile</a>
          <a href="orders.html">My orders</a>
          <a href="my-bookings.html">Reservations</a>
          <a href="owner.html" id="accountOwner" hidden>Owner dashboard</a>
          <a id="signOut" href="auth.html#login">Sign out</a>
        </div>
      </div>
      <button id="bag" type="button">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16l1 14H3zM8 10V6a4 4 0 0 1 8 0v4"/></svg>
        Bag <b id="${sun ? "count" : "cartBadge"}">0</b>
      </button>
      <button id="mobileNav" aria-controls="customerLinks" aria-label="Navigation" aria-expanded="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
      </button>
    </div>`;

  const profile = header.querySelector(".ue-profile");
  const avatar = profile.querySelector("#customerAccount");
  const panel = profile.querySelector("#accountPanel");
  function showProfile(open) {
    panel.hidden = !open;
    avatar.setAttribute("aria-expanded", String(open));
    if (open) setOpen(false);
  }
  avatar.onclick = () => showProfile(panel.hidden);
  profile.addEventListener("focusout", e => {
    if (e.relatedTarget && !profile.contains(e.relatedTarget)) showProfile(false);
  });
  document.addEventListener("click", e => {
    if (!profile.contains(e.target) || e.target.closest("a")) showProfile(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !panel.hidden) {
      showProfile(false);
      avatar.focus();
    }
  });
  profile.querySelector("#signOut").onclick = logout;
  addEventListener("pagehide", () => showProfile(false));

  // Landing and Home reuse the same document during animated navigation.
  if (sun) {
    function updateHeader() {
      const landing = body.dataset.page === "landing";
      header.classList.toggle("sun-header", !landing);
      header.querySelector(".ue-logo").classList.toggle("logo", landing);
      header.querySelector(".ue-actions").classList.toggle("side", landing);
      header.querySelector("#bag").hidden = landing;
      syncAccount();
      const primary = header.querySelector("[data-go]");
      primary.textContent = landing ? "Go to home" : "Home";
      primary.dataset.go = landing ? "home" : "top";
    }
    header.addEventListener("urban-screen", updateHeader);
    updateHeader();
  }

  const nav = header.querySelector("nav");
  const toggle = header.querySelector("#mobileNav");
  function setOpen(open) {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.onclick = () => setOpen(!nav.classList.contains("open"));
  document.addEventListener("click", e => {
    if (!header.contains(e.target) || e.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      setOpen(false);
      toggle.focus();
    }
  });
  header.addEventListener("focusout", e => {
    if (e.relatedTarget && !header.contains(e.relatedTarget)) setOpen(false);
  });

  function logout() {
    for (const key of ["jwt", "userEmail", "userRole", "userName"]) localStorage.removeItem(key);
  }
  function syncAccount() {
    const signedIn = !!localStorage.getItem("jwt");
    const landing = body.dataset.page === "landing";
    const name = localStorage.getItem("userName")?.trim() || localStorage.getItem("userEmail")?.split("@")[0] || "Account";
    const words = name.split(/\s+/);
    const initials = words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0][0];
    showProfile(false);
    profile.hidden = landing && !signedIn;
    profile.querySelector("#customerLoginLink").hidden = signedIn;
    avatar.hidden = !signedIn;
    avatar.textContent = signedIn ? initials.toUpperCase() : "";
    avatar.title = signedIn ? name : "";
    avatar.setAttribute("aria-label", signedIn ? "Account for " + name : "Account");
    panel.querySelector("strong").textContent = signedIn ? name : "";
    panel.querySelector("#accountOwner").hidden = !signedIn || localStorage.getItem("userRole") !== "OWNER";
    if (sun) {
      const account = header.querySelector("#account");
      account.hidden = !landing || signedIn;
      account.onclick = () => location.assign("auth.html#login");
    }
  }
  function syncHeader() {
    syncAccount();
    if (!sun) {
      try {
        const cart = JSON.parse(localStorage.getItem("cart") || "{}");
        header.querySelector("#cartBadge").textContent = Object.values(cart).reduce((n,item) => n + (Number(item?.qty) || 0),0);
      } catch { /* Keep a usable empty bag for malformed legacy carts. */ }
    }
  }
  syncHeader();
  addEventListener("pageshow",syncHeader);
  addEventListener("storage", e => {
    if (!e.key || ["jwt","userName","userEmail","userRole","cart"].includes(e.key)) syncHeader();
  });
  addEventListener("urban-auth", syncAccount);
  if (sun) return;
  header.querySelector("#bag").onclick = () => location.assign("cart.html");

  const root = document.documentElement;
  function syncTheme() {
    const dark = localStorage.getItem("theme") === "dark";
    root.classList.toggle("dark",dark);
    const button = document.getElementById("themeToggle");
    if (button) button.textContent = dark ? "Light mode" : "Dark mode";
  }
  syncTheme();
  addEventListener("pageshow",syncTheme);
  document.addEventListener("DOMContentLoaded", () => {
    const footer = document.querySelector(".sun-footer");
    if (!footer) return;
    footer.innerHTML = mark + '<div>' +
      link("my-bookings","Reservations") + link("about","About") +
      link("careers","Careers") + link("contact","Contact") + link("feedback","Feedback") +
      '<a id="ownerNavLink" class="hidden" href="owner.html">Owner</a>' +
      '<span id="welcomeUser" class="hidden"></span>' +
      '<button id="themeToggle" type="button"></button></div><a href="#top">Back to top ↑</a>';
    syncTheme();
    document.getElementById("themeToggle").onclick = () => {
      localStorage.setItem("theme",root.classList.contains("dark") ? "light" : "dark");
      syncTheme();
    };
  });
})();
