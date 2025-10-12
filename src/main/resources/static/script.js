// JAVADINE - script.js (fixed / consolidated)
// Demo delivery delay (ms)
const DELIVERY_DELAY_MS = 5000;

// --------------------
// API FETCH HELPER (JWT aware)
// --------------------
async function apiFetch(url, options = {}) {
    const token = localStorage.getItem("jwt");
    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(options.headers || {}),
    };

    let res;
    try {
        res = await fetch(url, { ...options, headers });
    } catch (err) {
        console.error("[apiFetch] network error", err);
        return null;
    }

    if (res.status === 401) {
        alert("Session expired. Please login again.");
        localStorage.removeItem("jwt");
        localStorage.removeItem("userEmail");
        localStorage.removeItem("userName");
        window.location.href = "/auth.html#login";
        return null;
    }

    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
        try {
            return await res.json();
        } catch (e) {
            console.warn("[apiFetch] failed to parse JSON", e);
            return null;
        }
    }

    // 204 No Content or other non-JSON but successful
    if (res.ok) return {};
    // otherwise try json then null
    try {
        return await res.json();
    } catch (e) {
        return null;
    }
}

// --------------------
// Image helpers & placeholder
// --------------------
// ===== Image path normalizer + placeholder setup =====

// Define the function first
function normalizeImgPath(img) {
    if (!img) return "/assets/no-image.jpeg"; // fallback if nothing passed

    img = String(img).trim();

    // Allow full URLs or already-correct absolute paths
    if (/^https?:\/\//i.test(img) || img.startsWith("/")) return img;

    // Handle cases like "assets/images/pizza.jpeg" or "images/pizza.jpeg"
    img = img.replace(/^assets[./\\]*images?[./\\]*/i, "");

    // Prepend your static folder
    return "/assets/" + img;
}

// Expose globally for inline handlers and other functions
window.normalizeImgPath = normalizeImgPath;

// Create a global placeholder image (used when onerror fires)
window.placeholder = normalizeImgPath("no-image.jpeg");

// --------------------
// THEME
// --------------------
(function initTheme() {
    const root = document.documentElement;
    const stored = localStorage.getItem("theme");
    if (
        stored === "dark" ||
        (!stored &&
            window.matchMedia &&
            window.matchMedia("(prefers-color-scheme: dark)").matches)
    ) {
        root.classList.add("dark");
    }
    const btn = document.getElementById("themeToggle");
    if (btn) {
        btn.textContent = root.classList.contains("dark") ? "🌞" : "🌙";
        btn.addEventListener("click", () => {
            root.classList.toggle("dark");
            localStorage.setItem(
                "theme",
                root.classList.contains("dark") ? "dark" : "light"
            );
            btn.textContent = root.classList.contains("dark") ? "🌞" : "🌙";
        });
    }
})();

// --------------------
// NAVBAR / AUTH STATE
// --------------------
function updateNavbarAuthState() {
    const name = localStorage.getItem("userName");
    const role = localStorage.getItem("userRole"); // expected values: "USER", "OWNER", "ADMIN"
    const authLink = document.getElementById("authLink");
    const welcomeUser = document.getElementById("welcomeUser");
    const logoutBtn = document.getElementById("logoutBtn");

    // Ensure there's a place to show an owner nav link — create it once if not present
    // (we attach it to the navbar; adjust selector if your navbar markup differs)
    (function ensureOwnerNavLink() {
        if (document.getElementById("ownerNavLink")) return;
        const nav = document.querySelector("nav");
        if (!nav) return;
        const a = document.createElement("a");
        a.id = "ownerNavLink";
        a.href = "/owner.html";
        a.className = "hidden rounded-xl px-4 py-2 border"; // hidden by default; similar styling to other nav links
        a.textContent = "Owner";
        // append near the end of nav (adjust placement as desired)
        nav.appendChild(a);
    })();

    const ownerNavLink = document.getElementById("ownerNavLink");

    if (name && name.trim() !== "") {
        // hide auth (login) link
        if (authLink) {
            authLink.classList.add("hidden");
            authLink.style.display = "none";
        }

        // show welcome
        if (welcomeUser) {
            const displayName = name.charAt(0).toUpperCase() + name.slice(1);
            welcomeUser.textContent = `Hi, ${displayName}`;
            welcomeUser.classList.remove("hidden");
        }

        // show logout and wire behavior
        if (logoutBtn) {
            logoutBtn.classList.remove("hidden");
            logoutBtn.style.display = "";
            logoutBtn.onclick = () => {
                localStorage.removeItem("jwt");
                localStorage.removeItem("userName");
                localStorage.removeItem("userEmail");
                localStorage.removeItem("userRole");         // important: clear role too
                if (window.updateCartBadge) window.updateCartBadge();
                window.location.href = "index.html";
            };
        }

        // show owner link only for OWNER role
        if (ownerNavLink) {
            if (role && role.toUpperCase() === "OWNER") {
                ownerNavLink.classList.remove("hidden");
                ownerNavLink.style.display = "";
            } else {
                ownerNavLink.classList.add("hidden");
                ownerNavLink.style.display = "none";
            }
        }
    } else {
        // no logged in user: show login, hide welcome/logout/owner
        if (authLink) {
            authLink.classList.remove("hidden");
            authLink.style.display = "";
        }
        if (welcomeUser) {
            welcomeUser.textContent = "";
            welcomeUser.classList.add("hidden");
        }
        if (logoutBtn) {
            logoutBtn.classList.add("hidden");
            logoutBtn.style.display = "none";
            logoutBtn.onclick = null;
        }
        if (ownerNavLink) {
            ownerNavLink.classList.add("hidden");
            ownerNavLink.style.display = "none";
        }
    }
}
window.updateNavbarAuthState = updateNavbarAuthState;

// --------------------
// USER / ORDERS KEY HELPERS
// --------------------
function getCurrentUserEmail() {
    return localStorage.getItem("userEmail") || null;
}
function ordersKeyFor(email) {
    return "orders_" + String(email).toLowerCase();
}

// --------------------
// CART HELPERS (robust for map-based cart: id -> item)
// --------------------
function getCart() {
    // Returns the cart as an object map: { id: {id,name,price,img,qty}, ... }
    try {
        const raw = localStorage.getItem("cart");
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        // If it's an object map already, return as-is
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
        // If it's an array (older format), convert to map by id
        if (Array.isArray(parsed)) {
            const map = {};
            parsed.forEach((it) => {
                if (!it) return;
                const id = it.id || it._id || (typeof it === "string" ? it : null);
                if (!id) return;
                map[id] = {
                    id,
                    name: it.name || it.title || it.productName || id,
                    price: Number(it.price || it.cost || 0),
                    img: it.img || it.image || "",
                    qty: Number(it.qty || it.quantity || 1),
                };
            });
            return map;
        }
        // If it's something else, return empty
        return {};
    } catch (e) {
        console.warn("[getCart] parse error:", e);
        return {};
    }
}

function setCart(c) {
    // expects an object map; writes to localStorage and updates badge
    try {
        localStorage.setItem("cart", JSON.stringify(c || {}));
        updateCartBadge();
        // trigger storage event-like behavior for same-tab listeners
        try { window.dispatchEvent(new Event("storage")); } catch (_) {}
    } catch (e) {
        console.error("[setCart] error writing cart", e);
    }
}

function updateCartBadge() {
    try {
        const b = document.getElementById("cartBadge");
        if (!b) return;
        const c = getCart();
        const count = Object.values(c).reduce((s, i) => s + (Number(i.qty) || 0), 0);
        b.textContent = String(count);
        b.style.display = count > 0 ? "" : "none";
    } catch (e) {
        console.warn("[updateCartBadge] error", e);
    }
}
window.updateCartBadge = updateCartBadge;

// convenience: addOrUpdateCartItem (keeps map form)
function addOrUpdateCartItem(itemId, { id, name, price, img } = {}, delta = 1) {
    const cart = getCart();
    const key = itemId || (id || null);
    if (!key) return;
    cart[key] = cart[key] || { id: key, name: name || key, price: Number(price || 0), img: img || "", qty: 0 };
    cart[key].qty = Number(cart[key].qty || 0) + Number(delta || 0);
    if (cart[key].qty <= 0) delete cart[key];
    setCart(cart);
    return cart;
}

// convenience: remove item completely
function removeCartItem(itemId) {
    const cart = getCart();
    if (!cart[itemId]) return;
    delete cart[itemId];
    setCart(cart);
    return cart;
}

// --------------------
// PRODUCTS (loaded from backend)
// --------------------
let PRODUCTS = [];

// load menu from server (or fallback)
async function loadMenuFromServer() {
    try {
        const data = await apiFetch("/api/menu");
        console.log("[script] /api/menu ->", data);
        if (data && Array.isArray(data) && data.length > 0) {
            PRODUCTS = data.map((it) => ({ ...it, img: normalizeImgPath(it.img) }));
        } else {
            // fallback demo items
            PRODUCTS = [
                { id: "burger_classic", name: "Classic Burger", price: 199, rating: 4.5, eta: 20, category: "Burgers", veg: false, img: normalizeImgPath("classic-burger.jpeg") },
                { id: "pizza_margherita", name: "Margherita Pizza", price: 299, rating: 4.7, eta: 30, category: "Pizza", veg: true, img: normalizeImgPath("margherita-pizza.jpeg") },
                { id: "pasta_alfredo", name: "Creamy Alfredo", price: 249, rating: 4.3, eta: 25, category: "Pasta", veg: true, img: normalizeImgPath("creamy-alfredo.jpeg") },
                { id: "dessert_brownie", name: "Fudge Brownie", price: 159, rating: 4.5, eta: 15, category: "Desserts", veg: true, img: normalizeImgPath("fudge-brownie.jpeg") },
            ];
        }
        // render if pages present
        if (document.getElementById("menuGrid")) renderMenu();
        if (document.getElementById("homeCards")) renderHomeCards();
    } catch (e) {
        console.error("[loadMenuFromServer] error", e);
    }
}

// --------------------
// Add / quantity controls
// --------------------
function renderAddControls(container, id, name, price, img) {
    const c = getCart();
    const qty = c[id]?.qty || 0;

    if (qty <= 0) {
        container.innerHTML = `<button type="button" class="add-btn" data-action="add">Add</button>`;
    } else {
        container.innerHTML = `
      <div class="qty-wrap">
        <button type="button" class="qty-btn" data-action="dec">−</button>
        <span class="qty-count">${qty}</span>
        <button type="button" class="qty-btn" data-action="inc">+</button>
      </div>`;
    }

    container.onclick = (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const action = btn.dataset.action;

        const cart = getCart();
        cart[id] = cart[id] || { id, name, price: Number(price), img, qty: 0 };

        if (action === "add" || action === "inc") cart[id].qty += 1;
        if (action === "dec") cart[id].qty -= 1;

        if (cart[id].qty <= 0) delete cart[id];

        setCart(cart);
        renderAddControls(container, id, name, price, img);
    };
}

// --------------------
// MENU RENDER
// --------------------
function renderMenu(filterText, filterVeg, sort) {
    const host = document.getElementById("menuGrid");
    if (!host) return;
    let items = PRODUCTS.slice();
    if (filterText) items = items.filter((i) => i.name.toLowerCase().includes(filterText.toLowerCase()));
    if (filterVeg === "veg") items = items.filter((i) => i.veg);
    if (filterVeg === "nonveg") items = items.filter((i) => !i.veg);
    if (sort === "price_asc") items.sort((a, b) => a.price - b.price);
    if (sort === "price_desc") items.sort((a, b) => b.price - a.price);
    if (sort === "rating") items.sort((a, b) => b.rating - a.rating);

    const placeholder = PLACEHOLDER_IMG;
    let html = "";
    const favs = JSON.parse(localStorage.getItem("favs") || "[]");
    items.forEach((it) => {
        const imgSrc = normalizeImgPath(it.img);
        html += `<div class="card" data-id="${it.id}">
      <img loading="lazy" decoding="async" src="${imgSrc}" class="card-img" alt="${it.name}" onerror="this.onerror=null;this.src='${placeholder}'">
      <div class="card-body">
        <div class="flex items-start justify-between gap-3">
          <div><h4 class="card-title">${it.name}</h4><p class="card-desc">${it.category} · ⭐ ${it.rating} · ${it.eta} mins</p></div>
          <div><button class="fav-btn" data-id="${it.id}">${favs.indexOf(it.id) !== -1 ? "❤️" : "🤍"}</button></div>
        </div>
        <div class="card-bottom"><span class="price">₹${it.price}</span>
          <div class="add-wrap" data-id="${it.id}" data-name="${it.name}" data-price="${it.price}" data-img="${imgSrc}"></div>
        </div>
      </div>
    </div>`;
    });
    host.innerHTML = html;

    // attach add controls & fav buttons
    document.querySelectorAll(".add-wrap").forEach((w) => {
        const card = w.closest("[data-id]");
        if (!card) return;
        const id = card.getAttribute("data-id");
        const name = w.getAttribute("data-name");
        const price = w.getAttribute("data-price");
        const img = w.getAttribute("data-img");
        renderAddControls(w, id, name, price, img);
    });
    document.querySelectorAll(".fav-btn").forEach((b) => {
        b.onclick = () => {
            const id = b.getAttribute("data-id");
            let favs = JSON.parse(localStorage.getItem("favs") || "[]");
            if (favs.indexOf(id) !== -1) {
                favs = favs.filter((x) => x !== id);
                b.textContent = "🤍";
            } else {
                favs.push(id);
                b.textContent = "❤️";
            }
            localStorage.setItem("favs", JSON.stringify(favs));
        };
    });
}


// --------------------
// CART RENDER (interactive, uses same container IDs as before)
// --------------------
(function renderCartInteractiveIIFE() {
    const list = document.getElementById("cartList");
    if (!list) return; // not a cart page

    // helper: produce html for a single item (keeps your glass classes)
    function cartItemHtml(it) {
        const safeImg = it.img || (window.PLACEHOLDER_IMG || window.placeholder || "/assets/no-image.jpeg");
        return `<div class="glass p-4 rounded-2xl flex items-center gap-4 cart-row" data-id="${escapeHtml(it.id)}">
          <img src="${escapeHtml(safeImg)}" class="w-20 h-16 object-cover rounded-xl" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${escapeHtml(window.PLACEHOLDER_IMG || window.placeholder || '/assets/no-image.jpeg')}'">
          <div class="flex-1">
            <div class="font-semibold">${escapeHtml(it.name)}</div>
            <div class="text-sm text-zinc-500">₹${Number(it.price).toFixed(0)} each</div>
          </div>
          <div class="qty-wrap">
            <button type="button" class="qty-btn" data-id="${escapeHtml(it.id)}" data-action="dec">−</button>
            <span class="qty-count" data-id="${escapeHtml(it.id)}">${escapeHtml(String(it.qty))}</span>
            <button type="button" class="qty-btn" data-id="${escapeHtml(it.id)}" data-action="inc">+</button>
          </div>
          <div class="w-24 text-right font-semibold">₹${(Number(it.price) * Number(it.qty)).toFixed(0)}</div>
        </div>`;
    }

    // draw function: reads cart and renders UI
    function draw() {
        try {
            const c = getCart();
            const items = Object.values(c);
            if (!items || items.length === 0) {
                list.innerHTML = '<div class="glass p-6 rounded-2xl text-center">Your cart is empty.</div>';
                const totalEl = document.getElementById("cartTotal");
                if (totalEl) totalEl.textContent = "₹0";
                updateCartBadge();
                return;
            }

            let html = "";
            items.forEach((it) => {
                html += cartItemHtml(it);
            });
            list.innerHTML = html;

            const totalEl = document.getElementById("cartTotal");
            if (totalEl) totalEl.textContent = "₹" + items.reduce((s, i) => s + i.price * i.qty, 0);

            updateCartBadge();
        } catch (e) {
            console.error("[draw cart] error", e);
        }
    }

    // Listen for custom repaint events (used elsewhere in your code)
    window.addEventListener("repaintCart", function () {
        try { draw(); } catch (e) { console.warn("repaintCart failed", e); }
    });

    // Delegated click handler for qty + removal
    list.addEventListener("click", function (e) {
        const btn = e.target.closest("button.qty-btn");
        if (btn) {
            e.preventDefault();
            const id = btn.getAttribute("data-id");
            const action = btn.getAttribute("data-action");
            const cart = getCart();
            if (!cart[id]) return;
            if (action === "inc") {
                cart[id].qty = Number(cart[id].qty || 0) + 1;
            } else if (action === "dec") {
                cart[id].qty = Number(cart[id].qty || 0) - 1;
            }
            if (cart[id].qty <= 0) delete cart[id];
            setCart(cart);
            draw();
            return;
        }

        // If removal button exists in future, handle via selector
        const rem = e.target.closest(".remove-btn");
        if (rem) {
            const id = rem.getAttribute("data-id");
            if (!id) return;
            const cart = getCart();
            if (!cart[id]) return;
            delete cart[id];
            setCart(cart);
            draw();
            return;
        }
    });

    // Initial draw
    draw();

    // expose draw for dev/debug if needed
    window._drawCart = draw;
})();

// --------------------
// CHECKOUT (localStorage-based demo)
// --------------------
(function initCheckout() {
    const box = document.getElementById("checkoutItems");
    if (!box) return;
    const subtotalEl = document.getElementById("checkoutSubtotal");
    const totalEl = document.getElementById("checkoutTotal");
    const deliveryEl = document.getElementById("checkoutDelivery");
    const upiBox = document.getElementById("upiBox");
    const simulateUpi = document.getElementById("simulateUpi");
    const addressEl = document.getElementById("deliveryAddress");

    if (addressEl) {
        const last = localStorage.getItem("lastAddress") || "";
        if (last) addressEl.value = last;
    }

    function render() {
        const c = getCart();
        const items = Object.values(c);
        if (items.length === 0) {
            box.innerHTML = '<div class="p-4">No items in cart.</div>';
            if (subtotalEl) subtotalEl.textContent = "₹0";
            if (totalEl) totalEl.textContent = "₹0";
            if (deliveryEl) deliveryEl.textContent = "₹0";
            updateCartBadge();
            return;
        }
        let html = "";
        items.forEach((it) => {
            html += `<div class="flex justify-between"><div>${it.name} x ${it.qty}</div><div>₹${it.price * it.qty}</div></div>`;
        });
        box.innerHTML = html;
        const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
        const delivery = 0;
        if (subtotalEl) subtotalEl.textContent = "₹" + subtotal;
        if (deliveryEl) deliveryEl.textContent = "₹" + delivery;
        if (totalEl) totalEl.textContent = "₹" + (subtotal + delivery);
    }
    render();

    document.querySelectorAll('input[name="pay"]').forEach((r) =>
        r.addEventListener("change", () => {
            if (r.checked && r.value === "upi") upiBox.classList.remove("hidden");
            else upiBox.classList.add("hidden");
        })
    );

    if (simulateUpi)
        simulateUpi.addEventListener("click", () => {
            simulateUpi.disabled = true;
            simulateUpi.textContent = "Processing...";
            setTimeout(() => {
                simulateUpi.disabled = false;
                simulateUpi.textContent = "Simulate Payment";
                placeOrder("UPI");
            }, 1400);
        });

    const placeBtn = document.getElementById("placeOrder");
    if (placeBtn)
        placeBtn.addEventListener("click", () => {
            const methodNodeList = Array.from(document.getElementsByName("pay"));
            const checked = methodNodeList.find((r) => r.checked);
            const method = checked ? checked.value : "CASH";
            placeOrder(method);
        });

    window.placeOrder = function placeOrder(method) {
        const cart = getCart();
        if (Object.keys(cart).length === 0) {
            alert("Cart is empty");
            return;
        }
        const items = Object.values(cart);
        const total = items.reduce((s, i) => s + i.price * i.qty, 0);

        const address = (addressEl && addressEl.value && addressEl.value.trim()) || localStorage.getItem("lastAddress") || "";

        if (!address) {
            alert("Please enter your delivery address");
            if (addressEl) addressEl.focus();
            return;
        }
        localStorage.setItem("lastAddress", address);

        const userEmail = getCurrentUserEmail();
        if (!userEmail) {
            alert("Please login to place an order.");
            window.location.href = "auth.html#login";
            return;
        }

        const orderId = "ORD" + Date.now().toString().slice(-6);
        const order = {
            id: orderId,
            when: new Date().toISOString(),
            items,
            total,
            method,
            status: "Ongoing",
            address,
        };

        const key = ordersKeyFor(userEmail);
        const userOrders = JSON.parse(localStorage.getItem(key) || "[]");
        userOrders.unshift(order);
        localStorage.setItem(key, JSON.stringify(userOrders));
        localStorage.removeItem("cart");
        updateCartBadge();
        alert("Order placed! ID: " + order.id);

        setTimeout(() => {
            try {
                const all = JSON.parse(localStorage.getItem(key) || "[]");
                const idx = all.findIndex((o) => o.id === orderId);
                if (idx !== -1) {
                    all[idx].status = "Delivered";
                    localStorage.setItem(key, JSON.stringify(all));
                    localStorage.setItem(key + "_last_update", Date.now().toString());
                    const host = document.getElementById("ordersList");
                    if (host && window.renderOrdersWithAddress) {
                        window.renderOrdersWithAddress();
                    }
                }
            } catch (e) {
                console.warn("Failed to auto-update order status", e);
            }
        }, DELIVERY_DELAY_MS);

        window.location.href = "orders.html";
    };
})();

// --------------------
// ORDERS RENDER + POLLING
// --------------------
(function renderOrdersWithAddressIIFE() {
    let pollTimer = null;

    function stopPolling() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    function startPollingIfNeeded(userEmail) {
        stopPolling();
        pollTimer = setInterval(() => {
            const key = ordersKeyFor(userEmail);
            const orders = JSON.parse(localStorage.getItem(key) || "[]");
            const now = Date.now();
            let changed = false;
            let anyOngoing = false;

            const updated = orders.map((o) => {
                if (o.status === "Ongoing" && o.when) {
                    const placedAt = new Date(o.when).getTime();
                    if (now - placedAt >= DELIVERY_DELAY_MS) {
                        changed = true;
                        return Object.assign({}, o, { status: "Delivered" });
                    } else {
                        anyOngoing = true;
                    }
                }
                return o;
            });

            if (changed) {
                localStorage.setItem(key, JSON.stringify(updated));
            }

            if (changed || anyOngoing) {
                try {
                    renderOrdersWithAddress();
                } catch (e) {
                    console.warn("orders re-render failed", e);
                }
            }

            if (!anyOngoing) {
                stopPolling();
            }
        }, 1000);
    }

    function renderOrdersWithAddress() {
        const host = document.getElementById("ordersList");
        if (!host) return;

        const userEmail = getCurrentUserEmail();
        if (!userEmail) {
            host.innerHTML = '<div class="glass p-6 rounded-2xl text-center">Please <a href="/auth.html#login" class="text-primary">login</a> to view your orders.</div>';
            stopPolling();
            return;
        }

        const key = ordersKeyFor(userEmail);
        let orders = JSON.parse(localStorage.getItem(key) || "[]");

        const now = Date.now();
        let changed = false;
        let anyOngoing = false;
        orders = orders.map((o) => {
            if (o.status === "Ongoing" && o.when) {
                const placedAt = new Date(o.when).getTime();
                if (now - placedAt >= DELIVERY_DELAY_MS) {
                    changed = true;
                    return Object.assign({}, o, { status: "Delivered" });
                } else {
                    anyOngoing = true;
                }
            }
            return o;
        });
        if (changed) localStorage.setItem(key, JSON.stringify(orders));

        if (orders.length === 0) {
            host.innerHTML = '<div class="glass p-6 rounded-2xl text-center">No orders yet.</div>';
            stopPolling();
            return;
        }

        const svgPlaceholder = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='80' height='64'><rect fill='#f3f4f6' width='100%' height='100%'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#9ca3af' font-size='10'>No image</text></svg>`);
        const placeholderDataUrl = `data:image/svg+xml;utf8,${svgPlaceholder}`;

        let html = "";
        orders.forEach((o, idx) => {
            const when = o.when ? new Date(o.when).toLocaleString() : "";
            const itemsText = (o.items || []).map((it) => `${it.name} × ${it.qty}`).join(", ");
            let thumb = "";
            if (o.items && o.items[0] && o.items[0].img) thumb = o.items[0].img;
            else if (o.items && o.items[0] && o.items[0].id) {
                const p = PRODUCTS.find((p) => p.id === o.items[0].id);
                if (p) thumb = p.img || "";
            }
            if (!thumb) thumb = placeholderDataUrl;

            const addressSafe = o.address ? o.address : "—";

            html += `
      <div class="glass p-4 rounded-2xl">
        <div class="flex justify-between items-start">
          <div>
            <div class="font-semibold">${o.id}</div>
            <div class="text-sm text-zinc-500">${when}</div>
            <div class="text-sm text-zinc-500 mt-1">Address: <span class="font-medium text-zinc-700 dark:text-zinc-200">${addressSafe}</span></div>
          </div>
          <div class="text-right">
            <div class="text-sm text-zinc-500">₹${o.total}</div>
            <div class="mt-2"><span class="inline-block px-2 py-1 rounded-full text-xs font-semibold" style="background:${ o.status === "Delivered" ? "#00c853" : o.status === "Ongoing" ? "#ffb300" : "#e53935" };color:white">${o.status}</span></div>
          </div>
        </div>

        <div class="flex items-center gap-4 mt-3">
          <img src="${thumb}" alt="thumb" class="orders-thumb" onerror="this.onerror=null;this.src='${placeholderDataUrl}'">
          <div class="flex-1">
            <div class="text-sm text-zinc-700 dark:text-zinc-200">${itemsText}</div>
          </div>
        </div>

        <div class="mt-4 flex items-center gap-3">
          <button type="button" class="orders-btn reorder" data-idx="${idx}">Reorder</button>
          <a href="order-details.html?id=${o.id}" class="orders-btn view">View Details</a>
        </div>
      </div>
      `;
        });

        host.innerHTML = html;

        host.querySelectorAll(".reorder").forEach((btn) => {
            btn.addEventListener("click", (ev) => {
                ev.preventDefault();
                const idx = Number(btn.getAttribute("data-idx"));
                const orders = JSON.parse(localStorage.getItem(key) || "[]");
                const order = orders[idx];
                if (!order) return;
                const cart = JSON.parse(localStorage.getItem("cart") || "{}");
                (order.items || []).forEach((it) => {
                    cart[it.id] = cart[it.id] || {
                        id: it.id,
                        name: it.name,
                        price: it.price,
                        img: it.img,
                        qty: 0,
                    };
                    cart[it.id].qty += it.qty;
                });
                localStorage.setItem("cart", JSON.stringify(cart));
                if (window.updateCartBadge) window.updateCartBadge();
                const t = document.createElement("div");
                t.textContent = "Added items to cart ✅";
                t.style.position = "fixed";
                t.style.right = "20px";
                t.style.bottom = "20px";
                t.style.background = "var(--primary)";
                t.style.color = "#fff";
                t.style.padding = "10px 14px";
                t.style.borderRadius = "8px";
                t.style.zIndex = "9999";
                document.body.appendChild(t);
                setTimeout(() => {
                    t.style.opacity = "0";
                    setTimeout(() => t.remove(), 300);
                }, 1300);
            });
        });

        if (anyOngoing) startPollingIfNeeded(getCurrentUserEmail());
        else stopPolling();
    }

    window.renderOrdersWithAddress = renderOrdersWithAddress;

    try {
        renderOrdersWithAddress();
    } catch (e) {
        console.warn(e);
    }
})();

// --------------------
// PAGESHOW & BFCache RESYNC + STORAGE SYNC
// --------------------
window.addEventListener("pageshow", (event) => {
    if (typeof window.updateNavbarAuthState === 'function') {
        try { window.updateNavbarAuthState(); } catch (e) { console.warn(e); }
    }
    if (window.updateCartBadge) window.updateCartBadge();

    if (typeof renderAddControls === "function") {
        document.querySelectorAll(".add-wrap").forEach((w) => {
            const card = w.closest("[data-id]");
            if (!card) return;
            const id = card.getAttribute("data-id");
            const name = w.getAttribute("data-name") || w.dataset.name;
            const price = w.getAttribute("data-price") || w.dataset.price;
            const img = w.getAttribute("data-img") || w.dataset.img;
            try {
                renderAddControls(w, id, name, price, img);
            } catch (e) {}
        });
    }

    if (document.getElementById("cartList")) {
        window.dispatchEvent(new Event("repaintCart"));
    }

    if (document.getElementById("ordersList") && window.renderOrdersWithAddress) {
        try {
            window.renderOrdersWithAddress();
        } catch (e) {}
    }
});

// storage sync
window.addEventListener("storage", (ev) => {
    if (!ev.key) return;
    if (ev.key === "cart" || ev.key.startsWith("orders_") || ev.key.endsWith("_last_update")) {
        if (window.updateCartBadge) window.updateCartBadge();
        if (document.getElementById("cartList")) window.dispatchEvent(new Event("repaintCart"));
        document.querySelectorAll(".add-wrap").forEach((w) => {
            const card = w.closest("[data-id]");
            if (!card) return;
            try {
                renderAddControls(
                    w,
                    card.getAttribute("data-id"),
                    w.getAttribute("data-name"),
                    w.getAttribute("data-price"),
                    w.getAttribute("data-img")
                );
            } catch (e) {}
        });
        if (document.getElementById("ordersList") && window.renderOrdersWithAddress) {
            try {
                window.renderOrdersWithAddress();
            } catch (e) {}
        }
    }
});

// Robust renderHomeCards() — paste above initControls()
// ===== Compatibility shim: provide renderHomeCards if missing =====
// This ensures old callers won't throw and both index.html and menu.html render products.
// It reuses normalizeProduct + renderMenuCards (if available) or renders a simple home-style card list.

(function installRenderHomeCardsShim() {
    // If a real renderHomeCards already exists, do nothing.
    if (typeof window.renderHomeCards === "function" || typeof renderHomeCards === "function") {
        // ensure global alias exists
        if (typeof window.renderHomeCards !== "function" && typeof renderHomeCards === "function") {
            window.renderHomeCards = renderHomeCards;
        }
        return;
    }

    // Helper to generate simple home-card HTML (keeps behavior consistent with your menu cards)
    function buildHomeCardsHtml(products, placeholderImg) {
        placeholderImg = placeholderImg || (window.placeholder || "/assets/no-image.jpeg");
        const normalizeImg = (p) => (typeof window.normalizeImgPath === "function" ? window.normalizeImgPath(p) : (p || placeholderImg));
        return (products || []).slice(0, 6).map(it => {
            const imgSrc = normalizeImg(it.img);
            return `
        <div class="card" data-id="${it.id}">
          <img loading="lazy" decoding="async" src="${imgSrc}" class="card-img" alt="${escapeHtml(it.name)}"
               onerror="this.onerror=null;this.src='${placeholderImg}'" />
          <div class="card-body">
            <h4 class="card-title">${escapeHtml(it.name)}</h4>
            <p class="card-desc">${escapeHtml(it.category)} · ⭐ ${it.rating} · ${it.eta} mins</p>
            <div class="card-bottom">
              <span class="price">₹${Number(it.price || 0).toFixed(0)}</span>
              <div class="add-wrap" data-id="${it.id}" data-name="${escapeHtml(it.name)}" data-price="${it.price}" data-img="${imgSrc}"></div>
            </div>
          </div>
        </div>`;
        }).join("");
    }

    // small HTML-escape helper used above (safe to include even if already defined)
    function escapeHtml(str) {
        if (typeof str !== "string") return str ?? "";
        return str.replace(/[&<>"']/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    // The shim function that will be exposed globally
    function shimRenderHomeCards() {
        const host = document.getElementById("homeCards");
        if (!host) {
            // nothing to do on pages without the section
            return;
        }

        // prefer any global window.PRODUCTS (already normalized)
        let products = Array.isArray(window.PRODUCTS) && window.PRODUCTS.length > 0 ? window.PRODUCTS
            : (Array.isArray(window._rawProducts) ? window._rawProducts.map(normalizeProduct) : []);

        // if no PRODUCTS yet, try to fetch quickly from API (non-blocking)
        if (!products || products.length === 0) {
            // fire-and-forget fetch (we still render fallback immediately if nothing)
            fetch("/api/menu").then(r => r.ok ? r.json() : Promise.reject(r.status))
                .then(data => {
                    const normalized = Array.isArray(data) ? data.map(normalizeProduct) : [];
                    window.PRODUCTS = normalized;
                    host.innerHTML = buildHomeCardsHtml(normalized, window.placeholder);
                    // attach add/qty controls if available
                    attachAddControlsToHost(host);
                }).catch(() => {
                // ignore fetch failure here; we'll render fallback below
            });
        }

        // If products already available, render them
        if (products && products.length > 0) {
            host.innerHTML = buildHomeCardsHtml(products, window.placeholder);
            attachAddControlsToHost(host);
            return;
        }

        // Last resort: render fallback demo items (keeps UI usable)
        const fallbacks = [
            { id: "fallback_p1", name: "Margherita Pizza", price: 299, rating: 4.5, eta: 30, category: "Pizza", veg: true, img: "static/assets/margherita-pizza.jpeg" },
            { id: "fallback_p2", name: "cheese Burger", price: 149, rating: 4.2, eta: 20, category: "Burger", veg: true, img: "static/assets/classic-burger.jpeg" },
            { id: "fallback_p3", name: "fudge brownie", price: 349, rating: 4.7, eta: 40, category: "Desert", veg: true, img: "static/assets/fudge-brownie.jpeg" },
            { id: "fallback_p4", name: "Creamy Alfredo", price: 259, rating: 4.3, eta: 25, category: "Pasta", veg: true, img: "static/assets/creamy-alfredo.jpeg" },

        ];
        host.innerHTML = buildHomeCardsHtml(fallbacks, window.placeholder);
        attachAddControlsToHost(host);
    }

    // small helper to attach add/qty controls if renderAddControls exists
    function attachAddControlsToHost(host) {
        try {
            host.querySelectorAll(".add-wrap").forEach((w) => {
                const card = w.closest("[data-id]");
                if (!card) return;
                const id = card.getAttribute("data-id");
                const name = w.getAttribute("data-name") || w.dataset.name;
                const price = w.getAttribute("data-price") || w.dataset.price;
                const img = w.getAttribute("data-img") || w.dataset.img;
                if (typeof renderAddControls === "function") renderAddControls(w, id, name, price, img);
            });
        } catch (e) {
            console.warn("attachAddControlsToHost failed:", e);
        }
    }

    // Expose shim as global
    window.renderHomeCards = shimRenderHomeCards;
})();


// safe placeholder for broken images
const placeholder = (typeof normalizeImgPath === "function")
    ? normalizeImgPath("no-image.jpeg")
    : "/assets/no-image.jpeg";

// Normalize a server product into the client-friendly shape
function normalizeProduct(item) {
    return {
        id: item.id ?? item._id ?? item.uuid ?? `p_${Math.random().toString(36).slice(2,9)}`,
        name: item.name ?? item.title ?? item.productName ?? "Unnamed",
        price: Number(item.price ?? item.cost ?? 0),
        rating: Number(item.rating ?? item.avgRating ?? 4.0),
        eta: Number(item.eta ?? item.prepTime ?? 30),
        category: item.category ?? item.type ?? "Food",
        veg: (typeof item.veg === "boolean") ? item.veg : Boolean(item.isVegetarian),
        img: item.img
            ? (typeof normalizeImgPath === "function" ? normalizeImgPath(item.img) : item.img)
            : placeholder
    };
}

// Render cards into #menuGrid (simple layout similar to home cards)
function renderMenuCards(products) {
    const host = document.getElementById("menuGrid");
    if (!host) {
        console.warn("renderMenuCards: #menuGrid not found on this page.");
        return;
    }


    const cardsHtml = (products || []).map(it => {
        const imgSrc = it.img || placeholder;
        return `
      <div class="card" data-id="${it.id}">
        <img loading="lazy" decoding="async" src="${imgSrc}" class="card-img" alt="${escapeHtml(it.name)}"
             onerror="this.onerror=null;this.src='${placeholder}'" />
        <div class="card-body">
          <h4 class="card-title">${escapeHtml(it.name)}</h4>
          <p class="card-desc">${escapeHtml(it.category)} · ⭐ ${it.rating} · ${it.eta} mins</p>
          <div class="card-bottom">
            <span class="price">₹${Number(it.price).toFixed(0)}</span>
            <div class="add-wrap" data-id="${it.id}" data-name="${escapeHtml(it.name)}" data-price="${it.price}" data-img="${imgSrc}"></div>
          </div>
        </div>
      </div>
    `;
    }).join("");

    host.innerHTML = cardsHtml;

    // attach add/qty controls (reuse your existing helper)
    host.querySelectorAll(".add-wrap").forEach((w) => {
        const card = w.closest("[data-id]");
        if (!card) return;
        const id = card.getAttribute("data-id");
        const name = w.getAttribute("data-name") || w.dataset.name;
        const price = w.getAttribute("data-price") || w.dataset.price;
        const img = w.getAttribute("data-img") || w.dataset.img;
        try {
            if (typeof renderAddControls === "function") {
                renderAddControls(w, id, name, price, img);
            }
        } catch (e) {
            console.warn("renderAddControls missing or failed for", id, e);
        }
    });
}



// simple HTML-escape helper for safety when injecting names/categories
function escapeHtml(str) {
    if (typeof str !== "string") return str ?? "";
    return str.replace(/[&<>"']/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}

// Load products from server (or fallback to window.PRODUCTS)
async function loadAndRenderMenu() {
    try {
        // If PRODUCTS already exists and looks valid use it
        if (Array.isArray(window.PRODUCTS) && window.PRODUCTS.length > 0) {
            console.log("loadAndRenderMenu: using existing window.PRODUCTS");
            const normalized = window.PRODUCTS.map(normalizeProduct);
            renderMenuCards(normalized);
            return;
        }

        // Try to fetch from API
        const res = await fetch("/api/menu", { method: "GET", headers: { "Accept": "application/json" } });
        if (!res.ok) {
            console.warn("loadAndRenderMenu: /api/menu returned", res.status);
            // fallback to empty or any existing PRODUCTS (render fallback list if you have one)
            renderMenuCards([]);
            return;
        }

        const data = await res.json();
        if (!Array.isArray(data)) {
            console.warn("loadAndRenderMenu: unexpected payload", data);
            renderMenuCards([]);
            return;
        }

        const normalized = data.map(normalizeProduct);
        // expose globally for other pages or debugging
        window.PRODUCTS = normalized;
        renderMenuCards(normalized);
        console.log("loadAndRenderMenu: rendered", normalized.length, "items");
    } catch (err) {
        console.error("loadAndRenderMenu error:", err);
        renderMenuCards([]);
    }
}

// Auto-run on pages with #menuGrid
(function initMenuPage() {
    try {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", loadAndRenderMenu, { once: true });
        } else {
            loadAndRenderMenu();
        }
    } catch (e) {
        console.error("initMenuPage:", e);
    }
})();



// --------------------
// Initialize controls + load menu from server
// --------------------
(function initControls() {
    // wire search / sort / filters (if present)
    const menuSearch = document.getElementById("menuSearch");
    const sortSelect = document.getElementById("sortSelect");
    const filterVeg = document.getElementById("filterVeg");
    let vegState = "all";
    if (menuSearch)
        menuSearch.addEventListener("input", () =>
            renderMenu(menuSearch.value, vegState, sortSelect ? sortSelect.value : "")
        );
    if (sortSelect)
        sortSelect.addEventListener("change", () =>
            renderMenu(menuSearch ? menuSearch.value : "", vegState, sortSelect.value)
        );
    if (filterVeg)
        filterVeg.addEventListener("click", () => {
            vegState = vegState === "all" ? "veg" : vegState === "veg" ? "nonveg" : "all";
            filterVeg.textContent = vegState === "all" ? "All" : vegState === "veg" ? "Veg" : "Non-Veg";
            renderMenu(menuSearch ? menuSearch.value : "", vegState, sortSelect ? sortSelect.value : "");
        });

    // other simple wiring
    const checkoutBtn = document.getElementById("checkoutBtn");
    if (checkoutBtn) {
        checkoutBtn.addEventListener("click", () => {
            const email = localStorage.getItem("userEmail");
            if (!email) {
                window.location.href = "auth.html#login";
                return;
            }
            window.location.href = "checkout.html";
        });
    }

    // DOM ready bootstrap
    document.addEventListener('DOMContentLoaded', async () => {
        try {
            console.log("[script] DOMContentLoaded - initializing menu");
            // ensure PRODUCTS is loaded (will use server or fallback inside loadMenuFromServer)
            if (typeof loadMenuFromServer === 'function') {
                await loadMenuFromServer();
                console.log("[script] loadMenuFromServer completed, PRODUCTS length:", PRODUCTS.length);
            } else {
                console.warn("[script] loadMenuFromServer not defined");
            }

            // Render home cards if present
            if (typeof renderHomeCards === 'function' && document.getElementById('homeCards')) {
                try {
                    renderHomeCards();
                    console.log("[script] renderHomeCards called");
                } catch (e) {
                    console.error("[script] renderHomeCards failed:", e);
                }
            }

            // ensure menu page is rendered if menuGrid exists
            if (typeof renderMenu === 'function' && document.getElementById('menuGrid')) {
                try {
                    renderMenu();
                    console.log("[script] renderMenu called");
                } catch (e) {
                    console.error("[script] renderMenu failed:", e);
                }
            }


        } catch (err) {
            console.error("[script] init error:", err);
        }
    });

})();
c