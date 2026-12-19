(() => {
  const byId = id => document.getElementById(id);
  const form = byId("editForm");
  const status = byId("saveStatus");
  const token = localStorage.getItem("jwt");
  document.addEventListener("DOMContentLoaded", () => {
    const chat = byId("chatbotToggleBtn");
    if (chat) {
      chat.setAttribute("aria-label","Open chat");
      document.querySelector(".profile-title").append(chat);
    }
  });
  const login = () => {
    byId("profilePage").hidden = true;
    location.replace("auth.html?next=profile#login");
  };
  if (!token) return login();
  let details;
  async function request(path, body) {
    const res = await fetch("/api/" + path, {
      method: body ? "PUT" : "GET",
      cache: "no-store",
      headers: {Authorization: "Bearer " + token, "Content-Type": "application/json"},
      body: body ? JSON.stringify(body) : undefined
    });
    if (token !== localStorage.getItem("jwt")) throw Error("Session changed");
    if ([401,403].includes(res.status)) {
      for (const key of ["jwt","userEmail","userRole","userName"]) localStorage.removeItem(key);
      login();
      throw Error("Session expired");
    }
    if (!res.ok) throw Error("Request failed");
    return res.json();
  }
  function display(data) {
    details = data;
    const name = data.name?.trim() || "Customer";
    byId("fullName").textContent = name;
    byId("monogram").textContent = name.split(/\s+/).filter((_,i,a)=>i===0 || i===a.length-1).map(s=>s[0]).join("").toUpperCase();
    byId("email").textContent = data.email;
    byId("phoneValue").textContent = data.phone || "Not added";
    byId("addressValue").textContent = data.deliveryAddress || "Not added";
    byId("editDetails").disabled = false;
    localStorage.setItem("userName",name);
    window.dispatchEvent(new Event("urban-auth"));
    const welcome = byId("welcomeUser");
    if (welcome) welcome.textContent = "Hi, " + name;
  }
  function edit(open) {
    byId("summary").hidden = open;
    byId("editDetails").hidden = open;
    form.hidden = !open;
    status.textContent = "";
    if (open) {
      for (const key of ["name","phone","deliveryAddress"]) form.elements[key].value = details[key] || "";
      form.elements.name.focus();
    } else byId("editDetails").focus({preventScroll:true});
  }
  byId("editDetails").onclick = () => edit(true);
  byId("cancelEdit").onclick = () => edit(false);
  form.onsubmit = async e => {
    e.preventDefault();
    const changes = Object.fromEntries(new FormData(form));
    if (!changes.name.trim() || /[<>]/.test(changes.name)) {
      status.textContent = "Enter your name without angle brackets.";
      return;
    }
    const phone = changes.phone.trim();
    if (phone && (!/^\+?[0-9() -]{7,25}$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g,"")))) {
      status.textContent = "Enter a phone number with 7 to 15 digits.";
      return;
    }
    status.textContent = "Saving…";
    form.inert = true;
    try {
      display(await request("profile",changes));
      edit(false);
      status.textContent = "Changes saved.";
    } catch {
      status.textContent = "Couldn't save your changes. Please try again.";
    } finally { form.inert = false; }
  };
  function entry(href,title,detail,badge) {
    const row = document.createElement("a");
    row.href = href;
    row.className = "history-entry";
    row.innerHTML = "<div><strong></strong><small></small></div><b></b>";
    row.querySelector("strong").textContent = title;
    row.querySelector("small").textContent = detail;
    row.querySelector("b").textContent = badge;
    return row;
  }
  const stage = value => String(value || "Pending").replaceAll("_"," ").toLowerCase();
  function historyRows(id,records,empty,render) {
    const list = byId(id);
    list.replaceChildren(...records.slice(0,3).map(render));
    if (!records.length) list.textContent = empty;
  }
  function load() {
    if (!details) request("profile").then(display).catch(() => {
      byId("fullName").textContent = "Profile unavailable";
      status.textContent = "Refresh the page to try again.";
    });
    request("loyalty/coins").then(data => {
      byId("coinBalance").textContent = data.coins.toLocaleString("en-IN");
    }).catch(()=>byId("coinBalance").textContent="Unavailable");
    request("orders/me").then(orders => {
      orders.sort((a,b)=>Date.parse(b.when)-Date.parse(a.when));
      historyRows("orderHistory",orders,"No orders yet.",o => entry(
        "order-details.html?id="+encodeURIComponent(o.id),
        o.items?.map(i=>i.qty+" × "+i.name).join(", ") || "Order #"+o.id.slice(-6),
        new Date(o.when).toLocaleDateString("en-IN",{dateStyle:"medium"})+" · "+stage(o.status),
        "₹"+Number(o.total).toLocaleString("en-IN")));
    }).catch(()=>byId("orderHistory").textContent="Orders unavailable. Refresh to retry.");
    request("seat-bookings/my").then(bookings => {
      bookings.sort((a,b)=>Date.parse(b.createdAt || b.date)-Date.parse(a.createdAt || a.date));
      historyRows("bookingHistory",bookings,"No reservations yet.",b => entry(
        "my-bookings.html", b.hall || b.seats?.map(s => s.replace(/^T([0-9]+)-S([0-9]+)$/, "Table $1 · Seat $2")).join(", ") || "Table reservation",
        [b.date && new Date(b.date+"T12:00:00").toLocaleDateString("en-IN",{dateStyle:"medium"}),b.time].filter(Boolean).join(" · "), stage(b.status)));
    }).catch(()=>byId("bookingHistory").textContent="Reservations unavailable. Refresh to retry.");
  }
  addEventListener("storage", () => {
    if (localStorage.getItem("jwt") !== token) location.reload();
  });
  addEventListener("pagehide", () => { byId("profilePage").hidden = true; });
  addEventListener("pageshow", e => {
    if (!e.persisted) return;
    if (token !== localStorage.getItem("jwt")) return login();
    byId("profilePage").hidden = false;
    if (form.hidden) details = null;
    load();
  });
  load();
})();
