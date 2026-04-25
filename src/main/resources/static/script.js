
const DELIVERY_DELAY_MS = 5000;
let pendingEmail = null;

const otpForm = document.getElementById("otpForm");
const resendOtpBtn = document.getElementById("resendOtpBtn");

function showToast(message, type = "error") {
    const toast = document.createElement("div");

    toast.className = `
        fixed bottom-5 right-5 z-[9999]
        px-4 py-3 rounded-xl shadow-lg text-white
        transition-all duration-300 opacity-0 translate-y-4
        ${type === "error" ? "bg-red-600" : "bg-green-600"}
    `;

    toast.textContent = message;
    document.body.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
        toast.classList.remove("opacity-0", "translate-y-4");
    });

    // Auto remove
    setTimeout(() => {
        toast.classList.add("opacity-0", "translate-y-4");
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/* =========================
   BOOKING + SEAT SYSTEM (DEPRECATED: Moved to book-table.html)
========================= */
// Logic moved to /src/main/resources/static/book-table.js


// --------------------
// API FETCH HELPER (JWT aware)
// --------------------
async function apiFetch(url, options = {}) {
    const token = localStorage.getItem("jwt");
    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(options.headers || {})
    };

    let res;
    try {
        res = await fetch(url, { ...options, headers });
    } catch (err) {
        console.error("[apiFetch] network error", err);
        return null;
    }

    if (res.status === 401) {
        window.showAlert("Session expired. Please login again.");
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

    if (res.ok) return {};
    try {
        return await res.json();
    } catch (e) {
        return null;
    }
}

// --------------------
// Image helpers & placeholder
// --------------------
function normalizeImgPath(img) {
    if (!img) return "/assets/no-image.jpeg";
    img = String(img).trim();
    if (/^https?:\/\//i.test(img) || img.startsWith("/")) return img;
    img = img.replace(/^assets[./\\]*images?[./\\]*/i, "");
    return "/assets/" + img;
}
window.normalizeImgPath = normalizeImgPath;
window.placeholder = normalizeImgPath("no-image.jpeg");

// --------------------
// THEME
// --------------------
(function initTheme() {
    const root = document.documentElement;
    const stored = localStorage.getItem("theme");
    if (
        stored === "dark" ||
        (!stored && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches)
    ) {
        root.classList.add("dark");
    }
    const btn = document.getElementById("themeToggle");
    if (btn) {
        btn.textContent = root.classList.contains("dark") ? "🌞" : "🌙";
        btn.addEventListener("click", () => {
            root.classList.toggle("dark");
            localStorage.setItem("theme", root.classList.contains("dark") ? "dark" : "light");
            btn.textContent = root.classList.contains("dark") ? "🌞" : "🌙";
        });
    }
})();

// --------------------
// NAVBAR / AUTH STATE
// --------------------
function updateNavbarAuthState() {
    const name = localStorage.getItem("userName");
    const role = localStorage.getItem("userRole");
    const authLink = document.getElementById("authLink");
    const welcomeUser = document.getElementById("welcomeUser");
    const logoutBtn = document.getElementById("logoutBtn");

    (function ensureOwnerNavLink() {
        if (document.getElementById("ownerNavLink")) return;
        const nav = document.querySelector("nav");
        if (!nav) return;
        const a = document.createElement("a");
        a.id = "ownerNavLink";
        a.href = "/owner.html";
        a.className = "hidden rounded-xl px-4 py-2 border";
        a.textContent = "Owner";
        nav.appendChild(a);
    })();

    const ownerNavLink = document.getElementById("ownerNavLink");

    if (name && name.trim() !== "") {
        if (authLink) { authLink.classList.add("hidden"); authLink.style.display = "none"; }
        if (welcomeUser) { welcomeUser.textContent = `Hi, ${name.charAt(0).toUpperCase() + name.slice(1)}`; welcomeUser.classList.remove("hidden"); }
        if (logoutBtn) {
            logoutBtn.classList.remove("hidden");
            logoutBtn.style.display = "";
            logoutBtn.onclick = () => {
                localStorage.removeItem("jwt");
                localStorage.removeItem("userName");
                localStorage.removeItem("userEmail");
                localStorage.removeItem("userRole");
                if (window.updateCartBadge) window.updateCartBadge();
                window.location.href = "index.html";
            };
        }
        if (ownerNavLink) {
            if (role && role.toUpperCase() === "OWNER") { ownerNavLink.classList.remove("hidden"); ownerNavLink.style.display = ""; }
            else { ownerNavLink.classList.add("hidden"); ownerNavLink.style.display = "none"; }
        }

        // ---------- COINS BADGE ----------
        // Inject a coins pill into the nav right after the welcomeUser element
        (function injectCoinsBadge() {
            // Only for non-owner users
            if (role && role.toUpperCase() === "OWNER") return;
            if (!welcomeUser) return;

            // Create pill if it doesn't exist yet
            let pill = document.getElementById("coinsBadgeNav");
            if (!pill) {
                pill = document.createElement("a");
                pill.id = "coinsBadgeNav";
                pill.href = "/checkout.html";
                pill.title = "Your loyalty coins — use at checkout!";
                pill.className = [
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full",
                    "bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700/50",
                    "text-amber-700 dark:text-amber-400 text-xs font-bold",
                    "hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors cursor-pointer",
                    "select-none"
                ].join(" ");
                pill.innerHTML = `<span class="text-sm leading-none">\uD83E\uDE99</span><span id="coinsBadgeNavCount">\u2026</span>`;
                // Insert right after welcomeUser
                welcomeUser.insertAdjacentElement("afterend", pill);
            }

            // Fetch balance from server (skip if already fetching)
            const token = localStorage.getItem("jwt");
            if (!token) return;
            fetch("/api/loyalty/coins", { headers: { Authorization: "Bearer " + token } })
                .then(r => r.ok ? r.json() : null)
                .then(data => {
                    const count = document.getElementById("coinsBadgeNavCount");
                    if (count && data !== null) {
                        const coins = data.coins || 0;
                        count.textContent = coins + " coins";
                        window._navCoinsCache = coins;
                    }
                })
                .catch(() => {});
        })();

    } else {
        if (authLink) { authLink.classList.remove("hidden"); authLink.style.display = ""; }
        if (welcomeUser) { welcomeUser.textContent = ""; welcomeUser.classList.add("hidden"); }
        if (logoutBtn) { logoutBtn.classList.add("hidden"); logoutBtn.style.display = "none"; logoutBtn.onclick = null; }
        if (ownerNavLink) { ownerNavLink.classList.add("hidden"); ownerNavLink.style.display = "none"; }
        // Remove coins badge on logout
        const pill = document.getElementById("coinsBadgeNav");
        if (pill) pill.remove();
    }
}

window.updateNavbarAuthState = updateNavbarAuthState;

// Refresh the header coins badge after earning/spending coins
window.refreshNavCoins = async function() {
    const token = localStorage.getItem("jwt");
    if (!token) return;
    try {
        const r = await fetch("/api/loyalty/coins", { headers: { Authorization: "Bearer " + token } });
        if (!r.ok) return;
        const data = await r.json();
        const count = document.getElementById("coinsBadgeNavCount");
        if (count) count.textContent = (data.coins || 0) + " coins";
        window._navCoinsCache = data.coins || 0;
    } catch (e) {}
};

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
// CART HELPERS (map-based cart: id -> item)
// --------------------
function getCart() {
    try {
        const raw = localStorage.getItem("cart");
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
        if (Array.isArray(parsed)) {
            const map = {};
            parsed.forEach((it) => {
                if (!it) return;
                const id = it.id || it._id || (typeof it === "string" ? it : null);
                if (!id) return;
                map[id] = { id, name: it.name || it.title || id, price: Number(it.price || 0), img: it.img || "", qty: Number(it.qty || 1) };
            });
            return map;
        }
        return {};
    } catch (e) {
        console.warn("[getCart] parse error:", e);
        return {};
    }
}
function setCart(c) {
    try {
        localStorage.setItem("cart", JSON.stringify(c || {}));
        updateCartBadge();
        try { window.dispatchEvent(new Event("storage")); } catch (_) {}
    } catch (e) { console.error("[setCart] error writing cart", e); }
}
function updateCartBadge() {
    try {
        const b = document.getElementById("cartBadge");
        if (!b) return;
        const c = getCart();
        const count = Object.values(c).reduce((s, i) => s + (Number(i.qty) || 0), 0);
        b.textContent = String(count);
        b.style.display = count > 0 ? "" : "none";
    } catch (e) { console.warn("[updateCartBadge] error", e); }
}
window.updateCartBadge = updateCartBadge;

function addOrUpdateCartItem(itemId, { id, name, price, img } = {}, delta = 1) {
    const cart = getCart();
    const key = itemId || id || null;
    if (!key) return;
    cart[key] = cart[key] || { id: key, name: name || key, price: Number(price || 0), img: img || "", qty: 0 };
    cart[key].qty = Number(cart[key].qty || 0) + Number(delta || 0);
    if (cart[key].qty <= 0) delete cart[key];
    setCart(cart);
    return cart;
}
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
async function loadMenuFromServer() {
    try {
        const data = await apiFetch("/api/menu");
        // "[script] /api/menu ->", data);
        if (data && Array.isArray(data)) {
            PRODUCTS = data.map((it) => ({ ...it, img: normalizeImgPath(it.img) }));
        }
        if (document.getElementById("menuGrid")) renderMenu();
        if (document.getElementById("homeCards")) renderHomeCards();
    } catch (e) {
        console.error("[loadMenuFromServer] error", e);
    }
}

// --------------------
// CUSTOMIZATION MODAL
// --------------------
(function injectCustomizationModal() {
    const tpl = `
    <div id="customizeModal" class="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 hidden" role="dialog" aria-modal="true">
        <!-- Backdrop -->
        <div id="customizeBackdrop" class="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>

        <!-- Sheet -->
        <div class="relative w-full sm:max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

            <!-- Header -->
            <div class="flex items-center justify-between px-6 pt-5 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <div>
                    <h2 id="customizeTitle" class="text-xl font-black text-zinc-900 dark:text-white">Customize Your Order</h2>
                    <p id="customizeSubtitle" class="text-sm text-zinc-500 mt-0.5">Personalize just how you like it</p>
                </div>
                <button id="customizeClose" class="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
            </div>

            <!-- Scrollable Content -->
            <div id="customizeBody" class="flex-1 overflow-y-auto px-6 py-4 space-y-5"></div>

            <!-- Special Instructions -->
            <div class="px-6 pb-3">
                <label class="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">Special Instructions</label>
                <textarea id="customizeInstructions" rows="2"
                    placeholder="E.g. Less spicy, no onions, extra sauce..."
                    class="w-full text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary resize-none"></textarea>
            </div>

            <!-- Footer -->
            <div class="px-6 pt-2 pb-5 border-t border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div class="flex items-center justify-between mb-3">
                    <div>
                        <p class="text-xs text-zinc-500">Base price</p>
                        <p id="customizeBasePrice" class="text-lg font-black text-zinc-900 dark:text-white">₹0</p>
                    </div>
                    <div class="text-right">
                        <p class="text-xs text-zinc-500">Add-ons total</p>
                        <p id="customizeAddonsPrice" class="text-lg font-black text-primary">+₹0</p>
                    </div>
                </div>
                <button id="customizeConfirm"
                    class="w-full bg-primary hover:bg-rose-700 text-white font-black rounded-2xl py-3.5 text-base transition-all active:scale-95 shadow-lg shadow-primary/25">
                    Add to Cart — ₹<span id="customizeTotalDisplay">0</span>
                </button>
            </div>
        </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', tpl);

    // Wire close
    document.getElementById('customizeClose').addEventListener('click', closeCustomizeModal);
    document.getElementById('customizeBackdrop').addEventListener('click', closeCustomizeModal);
})();

let _customizeContext = null; // { id, name, price, img, customizations }

function openCustomizeModal(id, name, price, img, customizations) {
    _customizeContext = { id, name, price: Number(price), img, customizations, selected: {}, instructions: '' };

    document.getElementById('customizeTitle').textContent = name;
    document.getElementById('customizeSubtitle').textContent = 'Choose your add-ons below';
    document.getElementById('customizeBasePrice').textContent = '₹' + Number(price);
    document.getElementById('customizeInstructions').value = '';

    // Group by category
    const groups = {};
    (customizations || []).forEach(c => {
        const cat = c.category || 'Options';
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(c);
    });

    const body = document.getElementById('customizeBody');
    body.innerHTML = '';

    Object.entries(groups).forEach(([cat, opts]) => {
        const sec = document.createElement('div');
        sec.innerHTML = `<h3 class="text-sm font-black uppercase tracking-widest text-zinc-400 dark:text-zinc-500 mb-2">${escapeHtml(cat)}</h3>`;

        opts.forEach(opt => {
            const div = document.createElement('label');
            div.className = 'flex items-center justify-between gap-3 p-3 rounded-xl border border-zinc-100 dark:border-zinc-800 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors has-[:checked]:border-primary has-[:checked]:bg-rose-50 dark:has-[:checked]:bg-zinc-800';
            div.innerHTML = `
                <div class="flex items-center gap-3">
                    <input type="checkbox" class="customize-cb w-4 h-4 accent-primary rounded" data-name="${escapeHtml(opt.name)}" data-price="${opt.price}">
                    <span class="text-sm font-medium text-zinc-800 dark:text-zinc-200">${escapeHtml(opt.name)}</span>
                </div>
                <span class="text-sm font-bold ${opt.price > 0 ? 'text-primary' : 'text-zinc-400'}">${opt.price > 0 ? '+₹' + opt.price : 'Free'}</span>
            `;
            sec.appendChild(div);
        });
        body.appendChild(sec);
    });

    // Update add-ons price on change
    body.querySelectorAll('.customize-cb').forEach(cb => {
        cb.addEventListener('change', _recalcCustomize);
    });

    _recalcCustomize();
    document.getElementById('customizeModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function _recalcCustomize() {
    if (!_customizeContext) return;
    let addonsTotal = 0;
    document.querySelectorAll('.customize-cb:checked').forEach(cb => {
        addonsTotal += Number(cb.dataset.price);
    });
    const total = _customizeContext.price + addonsTotal;
    document.getElementById('customizeAddonsPrice').textContent = '+₹' + addonsTotal;
    document.getElementById('customizeTotalDisplay').textContent = total;
}

function closeCustomizeModal() {
    document.getElementById('customizeModal').classList.add('hidden');
    document.body.style.overflow = '';
    _customizeContext = null;
}

// --------------------
// FOOD DETAILS MODAL
// --------------------
(function injectFoodDetailsModal() {
    const tpl = `
    <div id="foodDetailsModal" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 hidden" role="dialog" aria-modal="true">
        <div id="foodDetailsBackdrop" class="absolute inset-0 bg-black/60 backdrop-blur-md"></div>
        <div class="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in duration-200">
            <!-- Close Button Overlay -->
            <button id="foodDetailsClose" class="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 backdrop-blur-sm transition-colors">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
            
            <!-- Header Image -->
            <div class="h-64 w-full relative">
                <img id="foodDetailsImg" src="" class="w-full h-full object-cover" alt="" />
                <div class="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-white dark:from-zinc-900 to-transparent"></div>
            </div>

            <!-- Content -->
            <div class="flex-1 overflow-y-auto px-8 pb-8 -mt-6 relative z-0 hide-scrollbar">
                <div class="flex items-center gap-3 mb-2">
                    <span id="foodDetailsCategory" class="px-3 py-1 bg-primary/10 text-primary text-[10px] font-black uppercase tracking-widest rounded-full border border-primary/20"></span>
                    <span class="flex items-center gap-1 text-sm font-black text-amber-500"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path></svg><span id="foodDetailsRating"></span></span>
                </div>
                <h2 id="foodDetailsTitle" class="text-3xl font-black text-zinc-900 dark:text-white font-serif mb-4 leading-tight"></h2>
                
                <p id="foodDetailsDesc" class="text-zinc-600 dark:text-zinc-400 font-medium leading-relaxed mb-6"></p>

                <div id="foodDetailsIngredientsBox" class="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl p-5 border border-zinc-100 dark:border-zinc-700/50">
                    <h3 class="text-xs font-black uppercase tracking-widest text-zinc-500 mb-4 flex items-center gap-2">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path></svg>
                        Main Ingredients
                    </h3>
                    <ul id="foodDetailsIngredientsList" class="flex flex-wrap gap-2"></ul>
                </div>
            </div>
        </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', tpl);
    const closeIt = () => document.getElementById('foodDetailsModal').classList.add('hidden');
    document.getElementById('foodDetailsClose').addEventListener('click', closeIt);
    document.getElementById('foodDetailsBackdrop').addEventListener('click', closeIt);
})();

window.openFoodDetails = function(id) {
    if (!window.PRODUCTS || window.PRODUCTS.length === 0) return;
    const it = window.PRODUCTS.find(p => String(p.id) === String(id));
    if (!it) return;

    document.getElementById('foodDetailsImg').src = typeof window.normalizeImgPath === 'function' ? window.normalizeImgPath(it.img || '') : it.img;
    document.getElementById('foodDetailsCategory').textContent = it.category;
    document.getElementById('foodDetailsRating').textContent = it.rating;
    document.getElementById('foodDetailsTitle').textContent = it.name;
    document.getElementById('foodDetailsDesc').textContent = it.description || 'A delicious, hand-crafted specialty made just for you.';
    
    const ingList = document.getElementById('foodDetailsIngredientsList');
    ingList.innerHTML = '';
    if (it.ingredients && it.ingredients.length > 0) {
        document.getElementById('foodDetailsIngredientsBox').classList.remove('hidden');
        it.ingredients.forEach(ing => {
            const li = document.createElement('li');
            li.className = 'px-3 py-1.5 bg-white dark:bg-zinc-700/50 rounded-xl text-sm font-bold text-zinc-700 dark:text-zinc-200 shadow-sm border border-zinc-200/50 dark:border-zinc-700 hover:scale-105 transition-transform cursor-default';
            li.textContent = ing;
            ingList.appendChild(li);
        });
    } else {
        document.getElementById('foodDetailsIngredientsBox').classList.add('hidden');
    }
    
    document.getElementById('foodDetailsModal').classList.remove('hidden');
};

// Wire confirm button (once)
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('customizeConfirm').addEventListener('click', () => {
        if (!_customizeContext) return;
        const { id, name, price, img } = _customizeContext;

        // Collect selected add-ons
        const selected = [];
        let addonsTotal = 0;
        document.querySelectorAll('.customize-cb:checked').forEach(cb => {
            selected.push(cb.dataset.name);
            addonsTotal += Number(cb.dataset.price);
        });

        const instructions = document.getElementById('customizeInstructions').value.trim();

        const cart = getCart();
        const cartKey = id + (selected.length ? '__' + selected.join('_') : '');
        cart[cartKey] = {
            id,
            name,
            price: Number(price),
            img,
            qty: (cart[cartKey]?.qty || 0) + 1,
            selectedCustomizations: selected,
            customizationTotal: addonsTotal,
            specialInstructions: instructions
        };
        setCart(cart);

        // Update the Add button on the card
        const wrap = document.querySelector(`.add-wrap[data-id="${id}"]`);
        if (wrap) renderAddControls(wrap, id, name, price, img, null); // null = no modal re-trigger

        closeCustomizeModal();
    });
});

// --------------------
// Add / quantity controls  (customization-aware)
// --------------------
function renderAddControls(container, id, name, price, img, customizations) {
    const cart = getCart();
    // Count total qty across all variations of this item
    const totalQty = Object.values(cart).filter(i => i.id === id).reduce((s, i) => s + (i.qty || 0), 0);

    if (totalQty <= 0) {
        container.innerHTML = `<button type="button" class="add-btn" data-action="add">Add</button>`;
    } else {
        container.innerHTML = `<div class="qty-wrap"><button type="button" class="qty-btn" data-action="dec">−</button><span class="qty-count">${totalQty}</span><button type="button" class="qty-btn" data-action="inc">+</button></div>`;
    }

    container.onclick = (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const action = btn.dataset.action;

        if (action === 'add') {
            // Has customizations → open modal
            if (customizations && customizations.length > 0) {
                openCustomizeModal(id, name, price, img, customizations);
            } else {
                // No customizations: direct add (but offer special instructions inline)
                const c = getCart();
                c[id] = c[id] || { id, name, price: Number(price), img, qty: 0, selectedCustomizations: [], customizationTotal: 0 };
                c[id].qty += 1;
                setCart(c);
                renderAddControls(container, id, name, price, img, null);
            }
            return;
        }

        if (action === 'inc') {
            // inc — if has customisations, open modal to add more
            if (customizations && customizations.length > 0) {
                openCustomizeModal(id, name, price, img, customizations);
            } else {
                const c = getCart();
                if (c[id]) c[id].qty += 1;
                setCart(c);
                renderAddControls(container, id, name, price, img, null);
            }
            return;
        }

        if (action === 'dec') {
            // Remove one unit — remove the last variation added
            const c = getCart();
            const keys = Object.keys(c).filter(k => c[k].id === id);
            if (keys.length > 0) {
                const lastKey = keys[keys.length - 1];
                c[lastKey].qty -= 1;
                if (c[lastKey].qty <= 0) delete c[lastKey];
                setCart(c);
            }
            renderAddControls(container, id, name, price, img, customizations);
        }
    };
}

// --------------------
// MENU RENDER
// --------------------
function renderMenu(filterText, filterVeg, sort) {
    const host = document.getElementById("menuGrid");
    if (!host) return;
    let items = PRODUCTS.slice();
    if (filterText) {
        const query = (filterText || "").toString().toLowerCase();
        items = items.filter((i) => {
            const matchName = i.name && i.name.toLowerCase().includes(query);
            const matchCat = i.category && i.category.toLowerCase().includes(query);
            return matchName || matchCat;
        });
    }
    if (filterVeg === "veg") items = items.filter((i) => i.veg);
    if (filterVeg === "nonveg") items = items.filter((i) => !i.veg);
    if (sort === "price_asc") items.sort((a, b) => a.price - b.price);
    if (sort === "price_desc") items.sort((a, b) => b.price - a.price);
    if (sort === "rating") items.sort((a, b) => b.rating - a.rating);

    const placeholder = window.placeholder || "/assets/no-image.jpeg";
    let html = "";
    const favs = JSON.parse(localStorage.getItem("favs") || "[]");
    items.forEach((it) => {
        const imgSrc = normalizeImgPath(it.img);
        const hasCustom = it.customizations && it.customizations.length > 0;
        const customBadge = hasCustom ? `<span class="text-[9px] font-bold uppercase tracking-wider bg-primary/10 text-primary px-1.5 py-0.5 rounded-md">Customizable</span>` : '';
        html += `<div class="card" data-id="${it.id}" data-has-custom="${hasCustom}">
                    <img loading="lazy" decoding="async" src="${imgSrc}" class="card-img" alt="${it.name}" onerror="this.onerror=null;this.src='${placeholder}'">
                    <div class="card-body">
                        <div class="flex items-start justify-between gap-3">
                            <div>
                                <h4 class="card-title">${it.name}</h4>
                                <p class="card-desc">${it.category} · ⭐ ${it.rating} · ${it.eta} mins</p>
                                ${customBadge}
                            </div>
                            <div class="flex flex-col items-end gap-2 shrink-0">
                                <button class="fav-btn" data-id="${it.id}">${favs.indexOf(it.id) !== -1 ? '❤️' : '🤍'}</button>
                                <button onclick="openFoodDetails('${it.id}')" class="px-2 py-1.5 text-[10px] uppercase tracking-wider font-black rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors whitespace-nowrap border border-zinc-200/50 dark:border-zinc-700">
                                   Details
                                </button>
                            </div>
                        </div>
                        <div class="card-bottom">
                            <span class="price">₹${it.price}</span>
                            <div class="add-wrap" data-id="${it.id}" data-name="${escapeHtml(it.name)}" data-price="${it.price}" data-img="${imgSrc}"></div>
                        </div>
                    </div>
                </div>`;
    });
    host.innerHTML = html;

    document.querySelectorAll(".add-wrap").forEach((w) => {
        const card = w.closest("[data-id]");
        if (!card) return;
        const id = card.getAttribute("data-id");
        const name = w.getAttribute("data-name");
        const price = w.getAttribute("data-price");
        const img = w.getAttribute("data-img");
        // Find product customizations
        const product = PRODUCTS.find(p => p.id === id);
        const customizations = product ? (product.customizations || []) : [];
        renderAddControls(w, id, name, price, img, customizations);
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
// MENU PAGE FILTER BINDINGS
// --------------------
(function initMenuFilters() {
    document.addEventListener("DOMContentLoaded", () => {
        const menuSearch = document.getElementById("menuSearch");
        const sortSelect = document.getElementById("sortSelect");
        const filterVegBtn = document.getElementById("filterVeg");

        if (menuSearch && sortSelect && filterVegBtn) {
            let currentFilterVeg = "all"; // 'all', 'veg', 'nonveg'
            
            const updateMenu = () => {
                renderMenu(menuSearch.value, currentFilterVeg, sortSelect.value);
            };

            menuSearch.addEventListener("input", updateMenu);
            sortSelect.addEventListener("change", updateMenu);
            
            // Add initial active style
            filterVegBtn.classList.add("bg-zinc-900", "text-white", "border-zinc-900");

            filterVegBtn.addEventListener("click", () => {
                if (currentFilterVeg === "all") {
                    currentFilterVeg = "veg";
                    filterVegBtn.textContent = "Veg Only";
                    filterVegBtn.classList.remove("bg-zinc-900", "text-white", "border-zinc-900");
                    filterVegBtn.classList.add("bg-green-100", "text-green-700", "border-green-200");
                } else if (currentFilterVeg === "veg") {
                    currentFilterVeg = "nonveg";
                    filterVegBtn.textContent = "Non-Veg";
                    filterVegBtn.classList.remove("bg-green-100", "text-green-700", "border-green-200");
                    filterVegBtn.classList.add("bg-red-100", "text-red-700", "border-red-200");
                } else {
                    currentFilterVeg = "all";
                    filterVegBtn.textContent = "All";
                    filterVegBtn.classList.remove("bg-red-100", "text-red-700", "border-red-200");
                    filterVegBtn.classList.add("bg-zinc-900", "text-white", "border-zinc-900");
                }
                updateMenu();
            });
        }
    });
})();

// --------------------
// CART RENDER (interactive)
// --------------------
(function renderCartInteractiveIIFE() {
    const list = document.getElementById("cartList");
    if (!list) return;
    function cartItemHtml(it, cartKey) {
        const safeImg = it.img || (window.PLACEHOLDER_IMG || window.placeholder || "/assets/no-image.jpeg");
        const unitTotal = (Number(it.price) + Number(it.customizationTotal || 0)) * Number(it.qty);
        const customText = it.selectedCustomizations && it.selectedCustomizations.length
            ? `<div class="text-xs text-primary font-medium mt-0.5">${it.selectedCustomizations.map(escapeHtml).join(', ')}</div>` : '';
        const instrText = it.specialInstructions
            ? `<div class="text-xs text-zinc-400 italic mt-0.5">&ldquo;${escapeHtml(it.specialInstructions)}&rdquo;</div>` : '';
        const baseDesc = it.customizationTotal > 0
            ? `\u20b9${Number(it.price).toFixed(0)} + \u20b9${Number(it.customizationTotal).toFixed(0)} add-ons`
            : `\u20b9${Number(it.price).toFixed(0)} each`;
        return `<div class="glass p-4 rounded-2xl flex items-center gap-4 cart-row" data-cart-key="${escapeHtml(cartKey)}">
            <img src="${escapeHtml(safeImg)}" class="w-20 h-16 object-cover rounded-xl" alt="${escapeHtml(it.name)}" onerror="this.onerror=null;this.src='${escapeHtml(window.PLACEHOLDER_IMG || window.placeholder || '/assets/no-image.jpeg')}'">
            <div class="flex-1 min-w-0">
                <div class="font-semibold">${escapeHtml(it.name)}</div>
                ${customText}${instrText}
                <div class="text-sm text-zinc-500">${baseDesc}</div>
            </div>
            <div class="qty-wrap">
                <button type="button" class="qty-btn" data-cart-key="${escapeHtml(cartKey)}" data-action="dec">−</button>
                <span class="qty-count">${escapeHtml(String(it.qty))}</span>
                <button type="button" class="qty-btn" data-cart-key="${escapeHtml(cartKey)}" data-action="inc">+</button>
            </div>
            <div class="w-24 text-right font-semibold">₹${unitTotal.toFixed(0)}</div>
        </div>`;
    }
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
            items.forEach((it, idx) => {
                const cartKey = Object.keys(c)[idx];
                html += cartItemHtml(it, cartKey);
            });
            list.innerHTML = html;
            const totalEl = document.getElementById("cartTotal");
            if (totalEl) {
                const cartSubtotal = items.reduce((s, i) => s + (Number(i.price) + Number(i.customizationTotal || 0)) * Number(i.qty), 0);
                totalEl.textContent = "\u20b9" + cartSubtotal.toFixed(0);
            }
            updateCartBadge();
        } catch (e) { console.error("[draw cart] error", e); }
    }
    window.addEventListener("repaintCart", function () { try { draw(); } catch (e) { console.warn("repaintCart failed", e); } });
    list.addEventListener("click", function (e) {
        const btn = e.target.closest("button.qty-btn");
        if (btn) {
            e.preventDefault();
            const cartKey = btn.getAttribute("data-cart-key");
            const action = btn.getAttribute("data-action");
            const cart = getCart();
            if (!cart[cartKey]) return;
            if (action === "inc") { cart[cartKey].qty = Number(cart[cartKey].qty || 0) + 1; }
            else if (action === "dec") { cart[cartKey].qty = Number(cart[cartKey].qty || 0) - 1; }
            if (cart[cartKey].qty <= 0) delete cart[cartKey];
            setCart(cart);
            draw();
            return;
        }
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
    draw();
    window._drawCart = draw;
})();

/* ===============================
   CART COUPONS
================================ */
window.openApplyCouponModal = async function() {
    // Only load if authorized
    const token = localStorage.getItem("jwt");
    if (!token) {
        window.location.href = "/auth.html";
        return;
    }

    const box = document.getElementById("activeCouponsList");
    if (!box) return;
    box.innerHTML = `<p class="text-zinc-500 font-medium text-center py-6">Loading coupons...</p>`;
    
    document.getElementById("applyCouponModal").classList.remove("hidden");
    document.getElementById("applyCouponModal").classList.add("flex");

    try {
        const res = await fetch("/api/coupons/active", { 
            headers: { "Authorization": "Bearer " + token } 
        });
        const coupons = await res.json();
        const baseTotal = getCartTotalAmt();

        if (!coupons || coupons.length === 0) {
            box.innerHTML = `<p class="text-zinc-500 text-center py-6">No active coupons available right now.</p>`;
            return;
        }

        box.innerHTML = coupons.map(c => {
            const applicable = baseTotal >= (c.minCartValue || 0);
            return `
            <div class="border ${applicable ? 'border-primary/50 bg-primary/5' : 'border-zinc-200 bg-zinc-50'} rounded-2xl p-4 flex gap-4 transition-all">
                <div class="flex-1">
                    <div class="flex items-center gap-2 mb-1">
                        <h4 class="font-black text-lg text-zinc-900 dark:text-white">${c.code}</h4>
                        ${applicable ? '' : '<span class="text-[9px] uppercase font-bold text-red-500 bg-red-100 px-1.5 py-0.5 rounded">Not Applicable</span>'}
                    </div>
                    <p class="text-sm font-bold text-green-600 mb-1">Save ₹${c.discountValue}</p>
                    <p class="text-[11px] text-zinc-500 dark:text-zinc-400 mb-2 font-medium">Valid on orders above ₹${c.minCartValue}</p>
                    ${c.termsAndConditions ? `<p class="text-[10px] text-zinc-400 dark:text-zinc-500 italic">"${c.termsAndConditions}"</p>` : ''}
                </div>
                <div class="flex items-center justify-end">
                    <button onclick="applyCartCoupon('${c.code}', ${c.minCartValue}, ${c.discountValue})"
                        class="px-4 py-2 ${applicable ? 'bg-primary hover:bg-rose-700 text-white shadow-md active:scale-95' : 'bg-zinc-200 text-zinc-400 cursor-not-allowed'} rounded-xl text-sm font-bold transition-all"
                        ${applicable ? '' : 'disabled'}>
                        Apply
                    </button>
                </div>
            </div>`;
        }).join("");

    } catch (e) {
        box.innerHTML = `<p class="text-red-500 text-center py-6">Failed to load coupons.</p>`;
    }
};

window.closeApplyCouponModal = function() {
    document.getElementById("applyCouponModal").classList.add("hidden");
    document.getElementById("applyCouponModal").classList.remove("flex");
};

function getCartTotalAmt() {
    const items = Object.values(getCart());
    return items.reduce((s, i) => s + (Number(i.price) + Number(i.customizationTotal || 0)) * Number(i.qty), 0);
}

window.applyCartCoupon = function(code, minCart, discount) {
    const total = getCartTotalAmt();
    if (total < minCart) {
        window.showAlert("Error", "Cart value is too low to apply this coupon.");
        return;
    }
    
    // Check if coins are redeemed
    // We will do this via checkout but we can notify the user if they want
    localStorage.setItem("appliedCouponCode", code);
    localStorage.setItem("appliedCouponDiscount", discount);
    
    window.closeApplyCouponModal();
    window.showAlert("Success", "Coupon '" + code + "' applied!");
    updateCartTotalDisplay();
};

function updateCartTotalDisplay() {
    const totalEl = document.getElementById("cartTotal");
    const cppEl = document.getElementById("appliedCouponText");
    const actionBtn = document.getElementById("couponActionBtn");
    if (!totalEl) return;
    
    let subtotal = getCartTotalAmt();
    const cCode = localStorage.getItem("appliedCouponCode");
    const cDisc = Number(localStorage.getItem("appliedCouponDiscount") || 0);

    if (cCode && subtotal > 0) {
        if (cppEl) cppEl.innerHTML = `<span class="bg-green-100 text-green-700 font-bold px-2 py-0.5 rounded-md border border-green-200">${cCode}</span>`;
        if (actionBtn) {
            actionBtn.innerHTML = "Remove Coupon";
            actionBtn.setAttribute("onclick", "removeCartCoupon()");
            actionBtn.className = "px-5 py-2.5 rounded-xl border-2 border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-all text-sm font-bold shadow-sm bg-white dark:bg-zinc-900";
        }
        const finalTotal = Math.max(0, subtotal - cDisc);
        totalEl.innerHTML = `<span class="line-through text-zinc-400 font-medium text-lg mr-2">₹${subtotal}</span><span class="font-black text-primary">₹${finalTotal}</span>`;
    } else {
        if (cppEl) cppEl.innerHTML = `No coupon applied`;
        if (actionBtn) {
            actionBtn.innerHTML = "View Coupons";
            actionBtn.setAttribute("onclick", "openApplyCouponModal()");
            actionBtn.className = "px-5 py-2.5 rounded-xl border-2 border-primary text-primary hover:bg-primary hover:text-white transition-all text-sm font-bold shadow-sm bg-white dark:bg-zinc-900";
        }
        totalEl.textContent = "₹" + subtotal.toFixed(0);
        if (subtotal === 0 && cCode) removeCartCoupon();
    }
}

window.removeCartCoupon = function() {
    localStorage.removeItem("appliedCouponCode");
    localStorage.removeItem("appliedCouponDiscount");
    updateCartTotalDisplay();
};

// Hook into _drawCart to automatically update the total display
const originalDrawCart = window._drawCart;
if (originalDrawCart) {
    window._drawCart = function() {
        originalDrawCart();
        updateCartTotalDisplay();
        
        const subtotal = getCartTotalAmt();
        const cCode = localStorage.getItem("appliedCouponCode");
        
        // Remove if empty
        if (cCode && subtotal === 0) {
            removeCartCoupon();
        }
    };
}
// Initial display update
document.addEventListener("DOMContentLoaded", () => {
    updateCartTotalDisplay();
});

// --------------------
// CHECKOUT
// --------------------
(function initCheckout() {
    const box = document.getElementById("checkoutItems");
    if (!box) return;

    const subtotalEl    = document.getElementById("checkoutSubtotal");
    const deliveryEl    = document.getElementById("checkoutDelivery");
    const gstEl         = document.getElementById("checkoutGst");
    const cgstEl        = document.getElementById("checkoutCgst");
    const discountEl    = document.getElementById("checkoutDiscount");
    const totalEl       = document.getElementById("checkoutTotal");
    const coinsBalEl    = document.getElementById("coinsBalance");
    const coinsEarnEl   = document.getElementById("coinsToEarn");
    const redeemToggle  = document.getElementById("redeemCoinsToggle");
    const redeemRow     = document.getElementById("redeemRow");
    const upiBox        = document.getElementById("upiBox");
    const simulateUpi   = document.getElementById("simulateUpi");
    const addressEl     = document.getElementById("deliveryAddress");

    const DELIVERY_FEE = 40;
    const DELIVERY_THRESHOLD = 500;
    const GST_RATE   = 0.025;
    const CGST_RATE  = 0.025;
    let userCoins = 0;
    let redeemCoins = 0;

    if (addressEl) {
        const last = localStorage.getItem("lastAddress") || "";
        if (last) addressEl.value = last;
    }

    let couponCode = localStorage.getItem("appliedCouponCode");
    let couponDiscountAmount = Number(localStorage.getItem("appliedCouponDiscount")) || 0;

    // Fetch user's coin balance
    async function fetchCoins() {
        const token = localStorage.getItem("jwt");
        if (!token) return;
        try {
            const res = await fetch("/api/loyalty/coins", { headers: { Authorization: "Bearer " + token } });
            if (res.ok) {
                const data = await res.json();
                userCoins = data.coins || 0;
                if (coinsBalEl) coinsBalEl.textContent = userCoins + " coins";
                if (redeemRow) redeemRow.classList.toggle("hidden", userCoins === 0);
            }
        } catch (e) { console.warn("Could not fetch coins", e); }
    }

    function computeTotals() {
        const c = getCart();
        const items = Object.values(c);
        const subtotal = items.reduce((s, i) => s + (Number(i.price) + Number(i.customizationTotal || 0)) * Number(i.qty), 0);
        const delivery = subtotal >= DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
        const gst      = Math.round(subtotal * GST_RATE  * 100) / 100;
        const cgst     = Math.round(subtotal * CGST_RATE * 100) / 100;
        const coinsDisc = redeemCoins > 0 ? Math.min(redeemCoins, subtotal * 0.20) : 0;
        
        let activeCouponDiscount = 0;
        if (couponCode && redeemCoins === 0) {
            activeCouponDiscount = Math.min(couponDiscountAmount, subtotal);
        }

        const total    = subtotal + delivery + gst + cgst - coinsDisc - activeCouponDiscount;
        // potential earn
        const potentialEarn = subtotal < 100 ? 20 : Math.floor(subtotal * 0.5);
        return { subtotal, delivery, gst, cgst, coinsDisc, activeCouponDiscount, total, potentialEarn };
    }

    function render() {
        const c = getCart();
        const items = Object.values(c);
        if (items.length === 0) {
            box.innerHTML = '<div class="p-4">No items in cart.</div>';
            updateCartBadge();
            renderTotals(computeTotals());
            return;
        }
        let html = "";
        items.forEach((it) => {
            const lineTotal = (Number(it.price) + Number(it.customizationTotal || 0)) * Number(it.qty);
            const addons = it.selectedCustomizations && it.selectedCustomizations.length ? ` <span class="text-[10px] text-primary">(${it.selectedCustomizations.join(', ')})</span>` : '';
            html += `<div class="flex justify-between text-sm py-1"><div class="flex-1">${escapeHtml(it.name)} × ${it.qty}${addons}</div><div class="font-semibold ml-2">₹${lineTotal.toFixed(0)}</div></div>`;
        });
        box.innerHTML = html;
        renderTotals(computeTotals());
        updateCartBadge();
    }

    function renderTotals({ subtotal, delivery, gst, cgst, coinsDisc, activeCouponDiscount, total, potentialEarn }) {
        if (subtotalEl) subtotalEl.textContent = "₹" + subtotal.toFixed(0);
        if (deliveryEl) {
            deliveryEl.textContent = delivery === 0 ? "FREE" : "₹" + delivery;
            deliveryEl.classList.toggle("text-green-600", delivery === 0);
        }
        if (cgstEl) cgstEl.textContent = "₹" + cgst.toFixed(2);
        
        const cRow = document.getElementById("couponRow");
        const cDiscEl = document.getElementById("checkoutCouponDiscount");
        const cCodEl = document.getElementById("couponCodeDisplay");
        if (cRow && cDiscEl && cCodEl) {
            if (activeCouponDiscount > 0) {
                cRow.classList.remove("hidden");
                cCodEl.textContent = couponCode;
                cDiscEl.textContent = "−₹" + activeCouponDiscount.toFixed(0);
            } else {
                cRow.classList.add("hidden");
                cDiscEl.textContent = "—";
            }
        }

        if (discountEl) {
            discountEl.textContent = coinsDisc > 0 ? "−₹" + coinsDisc.toFixed(0) : "—";
            discountEl.classList.toggle("text-green-600", coinsDisc > 0);
        }
        if (totalEl) totalEl.textContent = "₹" + total.toFixed(0);
        if (coinsEarnEl) coinsEarnEl.textContent = "🪙 +" + potentialEarn + " coins on this order";
    }

    render();
    fetchCoins();

    // Redeem toggle
    if (redeemToggle) {
        redeemToggle.addEventListener("change", () => {
            if (redeemToggle.checked && couponCode) {
                window.showAlert("Conflict", "Coupons and Loyalty Coins cannot be used together. Coupon disabled for this order.");
            }
            redeemCoins = redeemToggle.checked ? userCoins : 0;
            render();
        });
    }

    // UPI show/hide
    document.querySelectorAll('input[name="pay"]').forEach((r) =>
        r.addEventListener("change", () => {
            if (r.checked && r.value === "upi") upiBox && upiBox.classList.remove("hidden");
            else upiBox && upiBox.classList.add("hidden");
        })
    );

    // UPI specific logic removed

    // Server-backed placeOrder
    window.placeOrder = async function placeOrder(method) {
        try {
            const token = localStorage.getItem("jwt");
            const email = localStorage.getItem("userEmail");
            if (!email || !token) {
                window.showAlert("Authentication Required", 'Please login to place an order.');
                window.location.href = '/auth.html#login';
                return;
            }

            let raw = localStorage.getItem('cart') || '{}';
            let parsed;
            try { parsed = JSON.parse(raw); } catch (e) { parsed = {}; }
            let cartArr = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
            if (!cartArr || cartArr.length === 0) {
                window.showAlert("Cart Empty", 'Your cart is empty.');
                return;
            }

            const address = (addressEl && addressEl.value && addressEl.value.trim()) || localStorage.getItem('lastAddress') || '';
            if (!address) {
                window.showAlert("Address Required", 'Please provide delivery address.');
                if (addressEl) addressEl.focus();
                return;
            }
            if (addressEl && addressEl.value) localStorage.setItem('lastAddress', addressEl.value.trim());

            const payload = {
                userEmail: email,
                when: new Date().toISOString(),
                items: cartArr.map(i => ({
                    id: i.id,
                    name: i.name,
                    price: i.price,
                    qty: i.qty,
                    img: i.img,
                    selectedCustomizations: i.selectedCustomizations || [],
                    customizationTotal: i.customizationTotal || 0,
                    specialInstructions: i.specialInstructions || ""
                })),
                status: "Pending",
                address: address,
                paymentMethod: method || "CASH",
                coinsRedeemed: redeemCoins,
                couponCode: (redeemCoins === 0) ? couponCode : null,
                specialInstructions: document.getElementById('specialInstructions') ? document.getElementById('specialInstructions').value : ""
            };

            const submitToServer = async (payloadToSend) => {
                const res = await fetch('/api/orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                    body: JSON.stringify(payloadToSend)
                });

                if (res.status === 401) {
                    window.showAlert("Session Expired", 'Session expired. Please login again.');
                    ['jwt','userEmail','userName','userRole'].forEach(k => localStorage.removeItem(k));
                    window.location.href = '/auth.html#login';
                    return;
                }

                if (!res.ok) {
                    const txt = await res.text().catch(() => null);
                    window.showAlert("Order Failed", 'Failed to place order: ' + (txt || ('HTTP ' + res.status)));
                    return;
                }

                const saved = await res.json().catch(() => null);
                const coinsMsg = saved && saved.coinsEarned ? ` You earned 🪙 ${saved.coinsEarned} loyalty coins!` : '';
                window.showAlert("Order Placed! 🎉", 'Your order has been placed successfully!' + coinsMsg);

                localStorage.removeItem('cart');
                if (typeof updateCartBadge === 'function') updateCartBadge();
                if (typeof window.refreshNavCoins === 'function') window.refreshNavCoins();
                redeemCoins = 0;

                setTimeout(() => {
                    window.location.href = '/orders.html';
                }, 1200);
            };

            if (method === "RAZORPAY") {
                if (typeof Razorpay === "undefined") {
                    window.showAlert("Payment Error", "Razorpay SDK not loaded. Check internet connection.");
                    return;
                }
                const totals = computeTotals();
                const totalInPaise = Math.round(totals.total * 100);
                
                var options = {
                    key: "rzp_test_SaEov5QYCgmrOa",
                    amount: totalInPaise,
                    currency: "INR",
                    name: "URBAN EATS",
                    description: "Order Payment",
                    theme: { color: "#e11d48" },
                    handler: function (response) {
                        submitToServer(payload);
                    }
                };
                var rzp = new Razorpay(options);
                rzp.on('payment.failed', function (response){
                    window.showAlert("Payment Failed", "Payment was unsuccessful or cancelled.");
                });
                rzp.open();
            } else {
                await submitToServer(payload);
            }

        } catch (err) {
            console.error('placeOrder exception:', err);
            window.showAlert("Order Error", 'Failed to place order: ' + (err && err.message ? err.message : 'unknown error'));
        }
    };

    // Attach place order button
    document.addEventListener('DOMContentLoaded', () => {
        const placeBtn = document.getElementById('placeOrder');
        if (placeBtn) {
            placeBtn.onclick = null;
            placeBtn.onclick = function () {
                const methodNodeList = Array.from(document.getElementsByName("pay"));
                const checked = methodNodeList.find((r) => r.checked);
                const method = checked ? checked.value : "CASH";
                if (typeof window.placeOrder === "function") {
                    window.placeOrder(method.toUpperCase());
                }
            };
        }
    });

})();


// --------------------
// ORDERS RENDER (server-preferred; no auto-status mutation)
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
            try {
                // Poll only to refresh UI while there are "Ongoing" orders — DO NOT mutate status here.
                const key = ordersKeyFor(userEmail);
                const ordersLocal = JSON.parse(localStorage.getItem(key) || "[]");
                const anyOngoingLocal = (ordersLocal || []).some(o => o && o.status === "Ongoing");

                // Also check server if logged in
                const token = localStorage.getItem("jwt");
                if (token && userEmail) {
                    // Try server fetch but ignore errors
                    apiFetch(`/api/orders/me?email=${encodeURIComponent(userEmail)}`).then(serverOrders => {
                        if (Array.isArray(serverOrders)) {
                            // if server returned orders, render using server data
                            try { renderOrdersFromArray(serverOrders); } catch (e) {}
                        } else if (anyOngoingLocal) {
                            try { renderOrdersWithAddress(); } catch (e) {}
                        }
                    }).catch(() => {
                        if (anyOngoingLocal) {
                            try { renderOrdersWithAddress(); } catch (e) {}
                        }
                    });
                } else {
                    if (anyOngoingLocal) {
                        try { renderOrdersWithAddress(); } catch (e) {}
                    } else {
                        stopPolling();
                    }
                }
            } catch (e) {
                console.warn("[orders poll] error", e);
            }
        }, 2000);
    }

    // Render orders given an array (used by both server and local fallback)
    function renderOrdersFromArray(orders) {
        const host = document.getElementById("ordersList");
        if (!host) return;

        if (!Array.isArray(orders) || orders.length === 0) {
            host.innerHTML = '<div class="glass p-6 rounded-2xl text-center">No orders yet.</div>';
            stopPolling();
            return;
        }

        const svgPlaceholder = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='80' height='64'><rect fill='#f3f4f6' width='100%' height='100%'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#9ca3af' font-size='10'>No image</text></svg>`);
        const placeholderDataUrl = `data:image/svg+xml;utf8,${svgPlaceholder}`;

        let anyOngoing = false;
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
            if (o.status === "Ongoing") anyOngoing = true;

            const firstItemName = o.items && o.items[0] ? o.items[0].name : "Order";
            const orderTitle = o.items && o.items.length > 1 ? `Order for ${firstItemName} + ${o.items.length - 1} more...` : `Order for ${firstItemName}`;
            
            const statusLower = (o.status || "").toLowerCase();
            let statusColor = "#dc2626"; // Default/Preparing/Pending (Red)
            if (statusLower === "delivered") {
                statusColor = "#16a34a"; // Green
            } else if (statusLower === "out for delivery" || statusLower === "ongoing") {
                statusColor = "#ca8a04"; // Yellow/Amber
            }

            html += `
      <div class="glass p-4 rounded-2xl">
        <div class="flex justify-between items-start">
          <div>
            <div class="font-bold text-lg text-zinc-900 dark:text-zinc-50">${escapeHtml(orderTitle)}</div>
            <div class="text-xs text-zinc-400 font-mono mt-0.5">ID: ${escapeHtml(o.id)}</div>
            <div class="text-sm text-zinc-500 mt-1">${when}</div>
            <div class="text-sm text-zinc-500 mt-1 italic">To: ${escapeHtml(addressSafe)}</div>
          </div>
          <div class="text-right">
            <div class="text-lg font-black text-primary">₹${escapeHtml(String(o.total || 0))}</div>
            <div class="mt-2"><span class="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider" style="background:${statusColor};color:white">${escapeHtml(o.status || "")}</span></div>
          </div>
        </div>

        <div class="flex items-center gap-4 mt-3">
          <img src="${thumb}" alt="thumb" class="orders-thumb" onerror="this.onerror=null;this.src='${placeholderDataUrl}'">
          <div class="flex-1">
            <div class="text-sm text-zinc-700 dark:text-zinc-200">${escapeHtml(itemsText)}</div>
          </div>
        </div>

        <div class="mt-4 flex items-center gap-3">
          <button type="button" class="orders-btn reorder" data-idx="${idx}">Reorder</button>
          <a href="order-details.html?id=${encodeURIComponent(o.id)}" class="orders-btn view border px-3 py-1 rounded-xl">View Details</a>
          ${statusLower === 'delivered' ? `<a href="feedback.html?orderId=${encodeURIComponent(o.id)}" class="orders-btn feedback border bg-zinc-100 hover:bg-zinc-200 px-3 py-1 rounded-xl whitespace-nowrap dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700">Feedback</a>` : ''}
          ${statusLower === 'pending' ? `<button type="button" class="orders-btn cancel-btn border border-red-500 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-1 rounded-xl whitespace-nowrap" data-id="${escapeHtml(o.id)}">Cancel</button>` : ''}
        </div>
      </div>
      `;
        });

        host.innerHTML = html;

        host.querySelectorAll(".reorder").forEach((btn) => {
            btn.addEventListener("click", (ev) => {
                ev.preventDefault();
                const idx = Number(btn.getAttribute("data-idx"));
                const order = orders[idx];
                if (!order) return;
                const cartObj = JSON.parse(localStorage.getItem("cart") || "{}");
                (order.items || []).forEach((it) => {
                    cartObj[it.id] = cartObj[it.id] || { id: it.id, name: it.name, price: it.price, img: it.img, qty: 0 };
                    cartObj[it.id].qty += it.qty;
                });
                localStorage.setItem("cart", JSON.stringify(cartObj));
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
                setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 300); }, 1300);
            });
        });

        host.querySelectorAll(".cancel-btn").forEach((btn) => {
            btn.addEventListener("click", async (ev) => {
                ev.preventDefault();
                const id = btn.getAttribute("data-id");
                if (!confirm("Are you sure you want to cancel this order?")) return;
                try {
                    const token = localStorage.getItem("jwt");
                    const res = await fetch(`/api/orders/${encodeURIComponent(id)}/cancel`, {
                        method: 'PUT',
                        headers: { 'Authorization': 'Bearer ' + token }
                    });
                    if (res.ok) {
                        window.showAlert("Success", "Order cancelled successfully");
                        if (window.renderOrdersWithAddress) window.renderOrdersWithAddress();
                    } else {
                        let msg = "Failed to cancel order";
                        try {
                            const errData = await res.json();
                            if (errData.error) msg = errData.error;
                        } catch(e) {
                            const txt = await res.text();
                            if (txt) msg = txt;
                        }
                        window.showAlert("Error", msg);
                    }
                } catch (e) {
                    console.error("Cancel failed", e);
                    window.showAlert("Error", "Failed to cancel order");
                }
            });
        });

        if (anyOngoing) startPollingIfNeeded(getCurrentUserEmail());
        else stopPolling();
    }

    // main entry - prefer server when logged in
    function renderOrdersWithAddress() {
        const host = document.getElementById("ordersList");
        if (!host) return;

        const userEmail = getCurrentUserEmail();
        if (!userEmail) {
            host.innerHTML = '<div class="glass p-6 rounded-2xl text-center">Please <a href="/auth.html#login" class="text-primary">login</a> to view your orders.</div>';
            stopPolling();
            return;
        }

        const token = localStorage.getItem("jwt");
        if (token) {
            // try server first
            apiFetch(`/api/orders/me?email=${encodeURIComponent(userEmail)}`).then(serverOrders => {
                if (Array.isArray(serverOrders)) {
                    renderOrdersFromArray(serverOrders);
                } else {
                    // fallback to localStorage if server didn't return array
                    const key = ordersKeyFor(userEmail);
                    const ordersLocal = JSON.parse(localStorage.getItem(key) || "[]");
                    renderOrdersFromArray(ordersLocal || []);
                }
            }).catch((e) => {
                console.warn("Failed to fetch orders from server, falling back to localStorage", e);
                const key = ordersKeyFor(userEmail);
                const ordersLocal = JSON.parse(localStorage.getItem(key) || "[]");
                renderOrdersFromArray(ordersLocal || []);
            });
        } else {
            // no JWT — local-only
            const key = ordersKeyFor(userEmail);
            const ordersLocal = JSON.parse(localStorage.getItem(key) || "[]");
            renderOrdersFromArray(ordersLocal || []);
        }
    }

    window.renderOrdersWithAddress = renderOrdersWithAddress;

    async function renderOrderDetails() {
        const host = document.getElementById("orderDetails");
        if (!host) return;

        const urlParams = new URLSearchParams(window.location.search);
        const orderId = urlParams.get('id');
        if (!orderId) {
            host.innerHTML = '<div class="glass p-6 rounded-2xl text-center">Order ID not found.</div>';
            return;
        }

        host.innerHTML = '<div class="text-center py-10"><div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div><p class="mt-4 text-zinc-500">Loading order details...</p></div>';

        try {
            const order = await apiFetch(`/api/orders/${orderId}`);
            if (!order || order.error) {
                host.innerHTML = `<div class="glass p-6 rounded-2xl text-center text-red-500">${order ? order.error : 'Order not found or access denied.'}</div>`;
                return;
            }

            const when = new Date(order.when).toLocaleString();
            const statusLower = (order.status || "").toLowerCase();
            let statusColor = "#dc2626";
            if (statusLower === "delivered") statusColor = "#16a34a";
            else if (statusLower === "out for delivery" || statusLower === "ongoing") statusColor = "#ca8a04";

            const itemsHtml = (order.items || []).map(it => `
                <div class="flex items-center gap-4 py-3 border-b border-zinc-100 dark:border-zinc-800 last:border-0">
                    <img src="${normalizeImgPath(it.img)}" class="w-16 h-16 rounded-xl object-cover" alt="${escapeHtml(it.name)}">
                    <div class="flex-1">
                        <div class="font-bold text-zinc-900 dark:text-zinc-50">${escapeHtml(it.name)}</div>
                        <div class="text-sm text-zinc-400">₹${it.price} × ${it.qty}</div>
                    </div>
                    <div class="font-black text-zinc-900 dark:text-zinc-50">₹${it.price * it.qty}</div>
                </div>
            `).join("");

            host.innerHTML = `
                <div class="flex flex-col md:flex-row justify-between items-start gap-6 border-b border-zinc-200 dark:border-zinc-800 pb-6 mb-6">
                    <div>
                        <h2 class="text-3xl font-black text-zinc-900 dark:text-zinc-50 mb-1">Order Details</h2>
                        <div class="text-sm font-mono text-zinc-400">ID: ${escapeHtml(order.id)}</div>
                        <div class="text-sm text-zinc-500 mt-2">${when}</div>
                    </div>
                    <div class="text-right">
                        <span class="inline-block px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest text-white shadow-lg" style="background:${statusColor}">
                            ${escapeHtml(order.status)}
                        </span>
                        <div class="mt-4 text-sm text-zinc-500 italic">Delivering to:<br><span class="font-bold text-zinc-700 dark:text-zinc-200 not-italic">${escapeHtml(order.address)}</span></div>
                    </div>
                </div>

                <div class="mb-8">
                    <h3 class="text-lg font-bold mb-4 flex items-center gap-2">
                        <span>📦</span> Items Ordered
                    </h3>
                    <div class="bg-zinc-50/50 dark:bg-zinc-900/50 rounded-2xl p-4 border border-zinc-100 dark:border-zinc-800">
                        ${itemsHtml}
                    </div>
                </div>

                <div id="digitalReceipt" class="bg-primary/5 dark:bg-primary/10 rounded-3xl p-6 border-2 border-primary/10">
                    <h3 class="text-lg font-black text-primary mb-4 flex items-center gap-2 underline underline-offset-4">
                        <span>💳</span> Digital Receipt
                    </h3>
                    <div class="space-y-3 font-medium">
                        <div class="flex justify-between text-zinc-600 dark:text-zinc-400">
                            <span>Subtotal</span>
                            <span>₹${order.subtotal || order.total || 0}</span>
                        </div>
                        ${(order.cgst && order.cgst > 0) ? `
                        <div class="flex justify-between text-zinc-600 dark:text-zinc-400">
                            <span>CGST (2.5%)</span>
                            <span>₹${order.cgst}</span>
                        </div>` : ''}
                        ${(order.gst && order.gst > 0) ? `
                        <div class="flex justify-between text-zinc-600 dark:text-zinc-400">
                            <span>SGST (2.5%)</span>
                            <span>₹${order.gst}</span>
                        </div>` : ''}
                        <div class="flex justify-between text-zinc-600 dark:text-zinc-400">
                            <span>Delivery Fee</span>
                            ${(order.deliveryCharge && order.deliveryCharge > 0) ? `<span>₹${order.deliveryCharge}</span>` : `<span class="text-green-600 dark:text-green-500">FREE</span>`}
                        </div>
                        ${(order.discountFromCoins && order.discountFromCoins > 0) ? `
                        <div class="flex justify-between text-green-600 dark:text-green-500">
                            <span>Coins Discount</span>
                            <span>-₹${order.discountFromCoins}</span>
                        </div>` : ''}
                        <div class="pt-3 border-t-2 border-dotted border-zinc-200 dark:border-zinc-700 flex justify-between items-center text-xl font-black text-zinc-900 dark:text-zinc-50">
                            <span>Total Amount</span>
                            <span class="text-primary">₹${order.total || 0}</span>
                        </div>
                    </div>
                    <div class="mt-6 pt-4 border-t border-zinc-200/50 dark:border-zinc-800/50 text-center text-[10px] text-zinc-400 uppercase tracking-[0.2em] font-black">
                        Thank you for ordering with Urban Eats!
                    </div>
                </div>

                <div class="mt-8 flex gap-4 no-print">
                    <a href="orders.html" class="flex-1 text-center bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 font-bold py-3 rounded-2xl transition-all">← Back to Orders</a>
                    <button onclick="window.print()" class="px-6 py-3 bg-zinc-900 text-white font-bold rounded-2xl hover:bg-zinc-800 transition-all">Print Bill</button>
                </div>
            `;
        } catch (err) {
            console.error(err);
            host.innerHTML = '<div class="glass p-6 rounded-2xl text-center text-red-500">Failed to load order details.</div>';
        }
    }
    window.renderOrderDetails = renderOrderDetails;

    try { renderOrdersWithAddress(); } catch (e) { console.warn(e); }
    if (document.getElementById("orderDetails")) { renderOrderDetails(); }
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
            try { renderAddControls(w, id, name, price, img); } catch (e) {}
        });
    }

    if (document.getElementById("cartList")) { window.dispatchEvent(new Event("repaintCart")); }
    if (document.getElementById("ordersList") && window.renderOrdersWithAddress) {
        try { window.renderOrdersWithAddress(); } catch (e) {}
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
            try { renderAddControls(w, card.getAttribute("data-id"), w.getAttribute("data-name"), w.getAttribute("data-price"), w.getAttribute("data-img")); } catch (e) {}
        });
        if (document.getElementById("ordersList") && window.renderOrdersWithAddress) {
            try { window.renderOrdersWithAddress(); } catch (e) {}
        }
    }
});

// --------------------
// Render home cards shim & other helpers (kept unchanged except minimal safety)
// --------------------
(function installRenderHomeCardsShim() {
    if (typeof window.renderHomeCards === "function" || typeof renderHomeCards === "function") {
        if (typeof window.renderHomeCards !== "function" && typeof renderHomeCards === "function") {
            window.renderHomeCards = renderHomeCards;
        }
        return;
    }

    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    function buildHomeCardsHtml(products, placeholderImg) {
        placeholderImg = placeholderImg || (window.placeholder || "/assets/no-image.jpeg");
        const normalizeImg = (p) => (typeof window.normalizeImgPath === "function" ? window.normalizeImgPath(p) : (p || placeholderImg));
        return (products || []).slice(0, 6).map(it => {
            const imgSrc = normalizeImg(it.img);
            return `
        <div class="card group" data-id="${it.id}">
          <div class="relative overflow-hidden rounded-3xl mb-4 h-64 md:h-72">
             <img loading="lazy" decoding="async" src="${imgSrc}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" alt="${escapeHtml(it.name)}"
                  onerror="this.onerror=null;this.src='${placeholderImg}'" />
             <div class="absolute top-4 right-4 px-3 py-1 bg-white/90 backdrop-blur-sm rounded-full text-[10px] font-black uppercase text-primary border border-rose-100 italic">
                ${escapeHtml(it.category)}
             </div>
          </div>
          <div class="px-2">
            <div class="flex items-center justify-between mb-1">
                <h4 class="text-xl font-bold text-zinc-900 dark:text-zinc-50 font-serif truncate pr-2">${escapeHtml(it.name)}</h4>
                <div class="flex gap-2 items-center flex-shrink-0">
                    <button onclick="openFoodDetails('${it.id}')" class="px-3 py-1 text-[10px] uppercase tracking-wider font-black rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors whitespace-nowrap border border-zinc-200/50 dark:border-zinc-700">
                       Details
                    </button>
                    <div class="text-sm font-black text-zinc-400">⭐ ${it.rating}</div>
                </div>
            </div>
            <p class="text-sm text-zinc-500 mb-6 font-medium">${it.eta} mins delivery time</p>
            <div class="flex items-center justify-between pt-4 border-t border-zinc-100">
              <span class="text-2xl font-black text-primary">₹${Number(it.price || 0).toFixed(0)}</span>
              <div class="add-wrap" data-id="${it.id}" data-name="${escapeHtml(it.name)}" data-price="${it.price}" data-img="${imgSrc}"></div>
            </div>
          </div>
        </div>`;
        }).join("");
    }

    function renderMarquee(products) {
        const marquee = document.getElementById("marqueeContent");
        if (!marquee) return;
        
        let shuffled = shuffleArray([...(products || [])]);
        const items = shuffled.slice(0, 8);
        if (items.length === 0) return;

        const contentHtml = items.map(it => `
            <div class="flex items-center gap-6 px-4">
                <img src="${normalizeImgPath(it.img)}" class="w-16 h-16 rounded-full object-cover border-4 border-white shadow-lg" alt="${it.name}">
                <span class="text-2xl font-black tracking-tighter text-zinc-400 dark:text-zinc-700 uppercase group-hover:text-primary transition-colors">${escapeHtml(it.name)}</span>
            </div>
        `).join("");

        // Duplicate for infinite effect
        marquee.innerHTML = contentHtml + contentHtml;
    }

    function shimRenderHomeCards() {
        const host = document.getElementById("homeCards");
        if (!host) return;
        let products = Array.isArray(window.PRODUCTS) && window.PRODUCTS.length > 0 ? window.PRODUCTS : [];
        if (!products || products.length === 0) {
            fetch("/api/menu").then(r => r.ok ? r.json() : Promise.reject(r.status)).then(data => {
                const normalized = Array.isArray(data) ? data.map(normalizeProduct) : [];
                window.PRODUCTS = normalized;
                let shuffled = shuffleArray([...normalized]);
                host.innerHTML = buildHomeCardsHtml(shuffled, window.placeholder);
                renderMarquee(normalized);
                attachAddControlsToHost(host);
            }).catch(() => {});
        }
        if (products && products.length > 0) {
            let shuffled = shuffleArray([...products]);
            host.innerHTML = buildHomeCardsHtml(shuffled, window.placeholder);
            renderMarquee(products);
            attachAddControlsToHost(host);
            return;
        }
        const fallbacks = [
            { id: "fallback_p1", name: "Margherita Pizza", price: 299, rating: 4.5, eta: 30, category: "Pizza", veg: true, img: "/assets/margherita-pizza.jpeg" },
            { id: "fallback_p2", name: "Cheese Burger", price: 149, rating: 4.2, eta: 20, category: "Burger", veg: true, img: "/assets/classic-burger.jpeg" },
            { id: "fallback_p3", name: "Fudge Brownie", price: 349, rating: 4.7, eta: 40, category: "Dessert", veg: true, img: "/assets/fudge-brownie.jpeg" },
            { id: "fallback_p4", name: "Creamy Alfredo", price: 259, rating: 4.3, eta: 25, category: "Pasta", veg: true, img: "/assets/creamy-alfredo.jpeg" }
        ];
        host.innerHTML = buildHomeCardsHtml(fallbacks, window.placeholder);
        renderMarquee(fallbacks); // Add fallback to marquee
        attachAddControlsToHost(host);
    }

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

    window.renderHomeCards = shimRenderHomeCards;
})();

const placeholder = (typeof normalizeImgPath === "function") ? normalizeImgPath("no-image.jpeg") : "/assets/no-image.jpeg";

function normalizeProduct(item) {
    return {
        id: item.id ?? item._id ?? item.uuid ?? `p_${Math.random().toString(36).slice(2,9)}`,
        name: item.name ?? item.title ?? item.productName ?? "Unnamed",
        price: Number(item.price ?? item.cost ?? 0),
        rating: Number(item.rating ?? item.avgRating ?? 4.0),
        eta: Number(item.eta ?? item.prepTime ?? 30),
        category: item.category ?? item.type ?? "Food",
        veg: (typeof item.veg === "boolean") ? item.veg : Boolean(item.isVegetarian),
        img: item.img ? (typeof normalizeImgPath === "function" ? normalizeImgPath(item.img) : item.img) : placeholder,
        description: item.description,
        ingredients: item.ingredients,
        customizations: item.customizations
    };
}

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
          <div class="flex justify-between items-center mb-1">
              <h4 class="card-title truncate pr-2">${escapeHtml(it.name)}</h4>
              <button onclick="openFoodDetails('${it.id}')" class="px-2 py-1 text-[10px] uppercase font-black tracking-widest rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 border border-zinc-200/50 transition-colors whitespace-nowrap">
                 Details
              </button>
          </div>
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
    host.querySelectorAll(".add-wrap").forEach((w) => {
        const card = w.closest("[data-id]");
        if (!card) return;
        const id = card.getAttribute("data-id");
        const name = w.getAttribute("data-name") || w.dataset.name;
        const price = w.getAttribute("data-price") || w.dataset.price;
        const img = w.getAttribute("data-img") || w.dataset.img;
        try { if (typeof renderAddControls === "function") renderAddControls(w, id, name, price, img); } catch (e) { console.warn("renderAddControls missing or failed for", id, e); }
    });
}

function escapeHtml(str) {
    if (typeof str !== "string") return str ?? "";
    return str.replace(/[&<>"']/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}

// load menu from server
async function loadAndRenderMenu() {
    try {
        if (Array.isArray(window.PRODUCTS) && window.PRODUCTS.length > 0) {
            const normalized = window.PRODUCTS.map(normalizeProduct);
            renderMenuCards(normalized);
            return;
        }
        const res = await fetch("/api/menu", { method: "GET", headers: { "Accept": "application/json" } });
        if (!res.ok) {
            console.warn("loadAndRenderMenu: /api/menu returned", res.status);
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
        window.PRODUCTS = normalized;
        const menuSearch = document.getElementById("menuSearch");
        if (menuSearch && menuSearch.value) {
            if (typeof renderMenu === "function") {
                renderMenu(menuSearch.value, "all", ""); 
            } else {
                renderMenuCards(normalized.filter(i => i.name.toLowerCase().includes(menuSearch.value.toLowerCase())));
            }
        } else {
            renderMenuCards(normalized);
        }
        // "loadAndRenderMenu: rendered", normalized.length, "items");
    } catch (err) {
        console.error("loadAndRenderMenu error:", err);
        renderMenuCards([]);
    }
}

(function initMenuPage() {
    try {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", loadAndRenderMenu, { once: true });
        } else {
            loadAndRenderMenu();
        }
    } catch (e) { console.error("initMenuPage:", e); }
})();

// --------------------
// Initialize controls + load menu from server
// --------------------
(function initControls() {
    const menuSearch = document.getElementById("menuSearch");
    const sortSelect = document.getElementById("sortSelect");
    const filterVeg = document.getElementById("filterVeg");
    const globalSearch = document.getElementById("globalSearch");
    let vegState = "all";

    if (globalSearch) {
        globalSearch.addEventListener("keypress", (e) => {
            if (e.key === "Enter" && globalSearch.value.trim() !== "") {
                window.location.href = `/menu.html?q=${encodeURIComponent(globalSearch.value.trim())}`;
            }
        });
        
        const searchIcon = globalSearch.nextElementSibling;
        if (searchIcon && searchIcon.tagName === "SPAN") {
            searchIcon.style.cursor = "pointer";
            searchIcon.addEventListener("click", () => {
                if (globalSearch.value.trim() !== "") {
                    window.location.href = `/menu.html?q=${encodeURIComponent(globalSearch.value.trim())}`;
                }
            });
        }
    }

    if (menuSearch) {
        const urlParams = new URLSearchParams(window.location.search);
        const query = urlParams.get('q');
        if (query) {
            menuSearch.value = query;
        }
        menuSearch.addEventListener("input", () => {
            if (typeof renderMenu === "function") renderMenu(menuSearch.value, vegState, sortSelect ? sortSelect.value : "");
            else if (typeof renderMenuCards === "function") {
                const query = menuSearch.value.toLowerCase();
                renderMenuCards(window.PRODUCTS.filter(i => 
                    i.name.toLowerCase().includes(query) || 
                    (i.category && i.category.toLowerCase().includes(query))
                ));
            }
        });
    }
    if (sortSelect) sortSelect.addEventListener("change", () => renderMenu(menuSearch ? menuSearch.value : "", vegState, sortSelect.value));
    if (filterVeg) filterVeg.addEventListener("click", () => {
        vegState = vegState === "all" ? "veg" : vegState === "veg" ? "nonveg" : "all";
        filterVeg.textContent = vegState === "all" ? "All" : vegState === "veg" ? "Veg" : "Non-Veg";
        renderMenu(menuSearch ? menuSearch.value : "", vegState, sortSelect ? sortSelect.value : "");
    });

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

    document.addEventListener('DOMContentLoaded', async () => {
        try {
            // "[script] DOMContentLoaded - initializing menu");
            if (typeof loadMenuFromServer === 'function') {
                await loadMenuFromServer();
                // "[script] loadMenuFromServer completed, PRODUCTS length:", PRODUCTS.length);
            } else { console.warn("[script] loadMenuFromServer not defined"); }

            if (typeof renderHomeCards === 'function' && document.getElementById('homeCards')) {
                try { renderHomeCards(); /* "[script] renderHomeCards called"); */ } catch (e) { console.error("[script] renderHomeCards failed:", e); }
            }

            if (typeof renderMenu === 'function' && document.getElementById('menuGrid')) {
                try { renderMenu(); /* "[script] renderMenu called"); */ } catch (e) { console.error("[script] renderMenu failed:", e); }
            }
        } catch (err) {
            console.error("[script] init error:", err);
        }
    });

    /* ---- SIGNUP (MODIFIED) ---- */
    signupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearMessage();

        const name = signupName.value.trim();
        const email = signupEmail.value.trim();
        const password = signupPassword.value;

        try {
            const res = await fetch("/api/auth/signup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, password })
            });

            const data = await res.json().catch(() => ({}));

            if (res.ok) {
                pendingEmail = email;

                signupForm.classList.add("hidden");
                otpForm.classList.remove("hidden");

                showMessage("OTP sent to your email. Please verify.");
            } else {
                showMessage(data.message || "Signup failed", "error");
            }
        } catch (err) {
            showMessage("Server error", "error");
        }
    });


    /* ===== VERIFY OTP ===== */
    otpForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearMessage();

        const otp = otpInput.value.trim();
        if (!otp || otp.length !== 6) {
            showMessage("Enter valid 6-digit OTP", "error");
            return;
        }

        try {
            const res = await fetch("/api/auth/verify-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: pendingEmail, otp })
            });

            const data = await res.json().catch(() => ({}));

            if (res.ok) {
                showMessage("Email verified! Please login.");

                otpForm.classList.add("hidden");
                loginForm.classList.remove("hidden");
                loginTab.classList.add("tab-active");
                signupTab.classList.remove("tab-active");

                document.getElementById("loginEmail").value = pendingEmail;
            } else {
                showMessage(data.message || "Invalid OTP", "error");
            }
        } catch (err) {
            console.error(err);
            showMessage("Server error. Try again.", "error");
        }
    });

    /* ===== RESEND OTP ===== */
    resendBtn.addEventListener("click", async () => {
        if (!pendingEmail) return;

        try {
            await fetch("/api/auth/resend-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: pendingEmail })
            });
            showMessage("OTP resent to your email");
        } catch {
            showMessage("Failed to resend OTP", "error");
        }
    });

})();
