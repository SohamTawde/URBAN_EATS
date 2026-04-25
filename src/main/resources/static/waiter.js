let FULL_MENU = [];
let ACTIVE_TABLE = null;
let CART = [];
let CURRENT_ITEM = null;
let SESSION_TIMER = null;
let SESSION_SECONDS = 0;
let SHIFT_WAITER = null;

document.addEventListener("DOMContentLoaded", () => {
    // Initializer 
    let staffDb = JSON.parse(localStorage.getItem("urban_staff") || "[]");
    
    // Always enforce the Waiter name to exactly "Waiter 1" for demo purposes
    const wIndex = staffDb.findIndex(s => s.role === "WAITER");
    if(wIndex !== -1) {
        staffDb[wIndex].name = "Waiter 1";
    } else {
        staffDb.push({ name: "Waiter 1", email: "removed@example.invalid", role: "WAITER", pass: "admin" });
    }
    localStorage.setItem("urban_staff", JSON.stringify(staffDb));
    
    initTableDropdown(); // Initialize new UI
});

function loginWaiter() {
    const email = document.getElementById("loginEmail").value.trim();
    const pass = document.getElementById("loginPass").value;
    const staffDb = JSON.parse(localStorage.getItem("urban_staff") || "[]");
    const user = staffDb.find(s => s.email === email && s.role === "WAITER");

    if ((user && user.pass === pass) || (email === "removed@example.invalid" && pass === "admin")) { // fallback
        SHIFT_WAITER = user ? user.name : "Demo Waiter";
        document.getElementById("loginScreen").classList.add("hidden");
        document.getElementById("waiterNameDisplay").textContent = SHIFT_WAITER;
        document.getElementById("waiterInitials").textContent = SHIFT_WAITER.charAt(0).toUpperCase();
        loadMenu();
        loadTableStatus();
    } else {
        alert("Invalid PIN. Contact Manager.");
    }
}

function logoutWaiter() {
    location.reload();
}

async function loadMenu() {
    try {
        const res = await fetch("/api/menu");
        FULL_MENU = await res.json();
        renderMenu(FULL_MENU);
    } catch (e) { }
}

function searchMenu() {
    const q = document.getElementById("menuSearchField").value.toLowerCase();
    const filtered = FULL_MENU.filter(i => 
        i.name.toLowerCase().includes(q) || 
        (i.category && i.category.toLowerCase().includes(q))
    );
    renderMenu(filtered);
}

function renderMenu(items) {
    const grid = document.getElementById("menuGrid");
    document.getElementById("menuCountDisplay").textContent = items.length;
    
    if(items.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center text-slate-400 font-bold py-10">No items found matching your search.</div>`;
        return;
    }

    grid.innerHTML = items.map(item => {
        // Use exact database image mapping (Food model uses 'img')
        const imgUrl = item.img ? item.img : `/javadine-logo.png`;
        return `
        <div onclick="openItemModal('${item.id}')" class="bg-white border text-left border-slate-100 rounded-3xl shadow-[0_2px_10px_rgba(0,0,0,0.02)] hover:border-rose-200 hover:shadow-xl hover:shadow-rose-500/10 cursor-pointer transition-all duration-300 select-none group flex flex-col p-2 h-auto min-h-[14rem]">
            <div class="h-32 w-full overflow-hidden relative rounded-2xl bg-slate-50">
                <img src="${imgUrl}" alt="${item.name}" loading="lazy" class="${item.img ? 'w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out' : 'w-16 h-16 opacity-30 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'}">
                ${item.category === 'AI Added' ? '<span class="absolute top-2 right-2 text-[9px] bg-gradient-to-r from-amber-500 to-orange-500 text-white px-2 py-0.5 rounded-md shadow-md font-black tracking-widest uppercase">NEW</span>' : ''}
            </div>
            <div class="px-2 pt-3 pb-2 flex-1 flex flex-col justify-between">
                <div>
                    <h4 class="font-bold text-slate-800 leading-tight text-sm line-clamp-2">${item.name}</h4>
                    <p class="text-[10px] uppercase font-bold text-slate-400 mt-1 tracking-wider">${item.category || 'Specials'}</p>
                </div>
                <div class="flex items-end justify-between mt-3">
                    <p class="font-black text-rose-600 text-base tracking-tight leading-none">₹${item.price.toFixed(2)}</p>
                    <div class="w-8 h-8 bg-rose-50 border border-rose-100 text-rose-600 rounded-full flex items-center justify-center font-bold text-lg group-hover:bg-rose-500 group-hover:text-white group-hover:border-rose-500 transition-all duration-300 transform group-hover:rotate-90 group-active:scale-95 shadow-sm">+</div>
                </div>
            </div>
        </div>
    `}).join("");
}

// Custom Table Dropdown Logic
let isDropdownOpen = false;

function initTableDropdown() {
    const menuContainer = document.querySelector('.custom-scroll');
    if (!menuContainer) return;
    
    let html = `<button onclick="selectCustomTable('')" class="w-full text-left px-4 py-3 hover:bg-slate-50 text-xs font-bold text-slate-500 border-b border-slate-50 transition-colors uppercase tracking-widest">Clear Table</button>`;
    
    for(let i=1; i<=10; i++) {
        html += `<button onclick="selectCustomTable('${i}')" class="w-full text-left px-5 py-3 hover:bg-rose-50 hover:text-primary text-sm font-black text-slate-700 transition-colors">Table ${i}</button>`;
    }
    menuContainer.innerHTML = html;
    
    // Close dropdown on outside click
    document.addEventListener('click', (e) => {
        if (!document.getElementById('customTableDropdown').contains(e.target) && isDropdownOpen) {
            toggleTableDropdown();
        }
    });
}

function toggleTableDropdown() {
    isDropdownOpen = !isDropdownOpen;
    const menu = document.getElementById("customTableMenu");
    const chevron = document.getElementById("customTableChevron");
    
    if (isDropdownOpen) {
        menu.classList.remove('opacity-0', 'invisible', 'translate-y-2');
        chevron.style.transform = 'rotate(180deg)';
    } else {
        menu.classList.add('opacity-0', 'invisible', 'translate-y-2');
        chevron.style.transform = 'rotate(0deg)';
    }
}

function selectCustomTable(val) {
    document.getElementById("customTableLabel").textContent = val ? `Table ${val}` : "SELECT TABLE";
    toggleTableDropdown(); // Close it
    
    const blocker = document.getElementById("tableBlocker");

    if (!val) {
        ACTIVE_TABLE = null;
        blocker.classList.remove("hidden");
        document.getElementById("activeTableDisplay").textContent = "No Table";
        clearInterval(SESSION_TIMER);
        if (activeOrdersSync) clearInterval(activeOrdersSync);
        return;
    }

    ACTIVE_TABLE = val;
    blocker.classList.add("hidden");
    document.getElementById("activeTableDisplay").textContent = `Table ${val}`;
    document.getElementById("tableStatusDisplay").innerHTML = `<span class="text-emerald-300 font-bold">● Active Session</span> • Waiter: ${SHIFT_WAITER}`;

    // clear cart
    CART = [];
    renderCart();

    // Start session timer
    clearInterval(SESSION_TIMER);
    SESSION_SECONDS = 0;
    SESSION_TIMER = setInterval(() => {
        SESSION_SECONDS++;
        const m = String(Math.floor(SESSION_SECONDS / 60)).padStart(2, '0');
        const s = String(SESSION_SECONDS % 60).padStart(2, '0');
        document.getElementById("timerDisplay").textContent = `${m}:${s}`;
    }, 1000);

    syncKitchenStatus();
    if (activeOrdersSync) clearInterval(activeOrdersSync);
    activeOrdersSync = setInterval(syncKitchenStatus, 5000);
}

const ADDON_REGISTRY = [
    {
        match: /pizza|margherita|pepperoni/i, title: "Crust & Cheese Options", items: [
            { id: "ao_thin", type: "radio", group: "crust", label: "Thin Crust", price: 0, checked: true },
            { id: "ao_cheese", type: "radio", group: "crust", label: "Cheese Burst", price: 80 },
            { id: "ao_xtracheese", type: "checkbox", label: "Extra Cheese", price: 40 },
            { id: "ao_jalapenos", type: "checkbox", label: "Jalapenos", price: 25 }
        ]
    },
    {
        match: /burger|slider/i, title: "Burger Add-ons", items: [
            { id: "ao_patty", type: "checkbox", label: "Double Patty", price: 90 },
            { id: "ao_cheesesl", type: "checkbox", label: "Extra Cheese Slice", price: 20 },
            { id: "ao_bacon", type: "checkbox", label: "Crispy Bacon", price: 60 }
        ]
    },
    {
        match: /pasta/i, title: "Pasta Customizations", items: [
            { id: "ao_garlicbread", type: "checkbox", label: "Add Garlic Bread (2pcs)", price: 45 },
            { id: "ao_xtrasauce", type: "checkbox", label: "Extra Sauce", price: 30 }
        ]
    },
    {
        match: /shake|coffee|tea|coke|beverage|drink/i, title: "Size & Upgrades", items: [
            { id: "ao_reg", type: "radio", group: "size", label: "Regular", price: 0, checked: true },
            { id: "ao_large", type: "radio", group: "size", label: "Large (+₹40)", price: 40 },
            { id: "ao_ice", type: "checkbox", label: "No Ice", price: 0 }
        ]
    }
];

function openItemModal(id) {
    if (!ACTIVE_TABLE) { alert("Select a table first."); return; }
    const item = FULL_MENU.find(i => String(i.id) === String(id));
    if (!item) return;

    CURRENT_ITEM = item;

    // Inject Add-ons dynamically based on regex
    const addonBox = document.getElementById("modalAddons");
    addonBox.innerHTML = "";

    const matchedCategory = ADDON_REGISTRY.find(reg => reg.match.test(item.name) || reg.match.test(item.category));

    if (matchedCategory) {
        let html = `<label class="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">${matchedCategory.title}</label>`;
        html += `<div class="bg-white border border-slate-200 rounded-xl p-3 space-y-2">`;

        matchedCategory.items.forEach(opt => {
            if (opt.type === 'radio') {
                html += `<label class="flex items-center justify-between cursor-pointer w-full group">
                            <div class="flex items-center gap-3">
                                <input type="radio" onchange="calcModalPrice()" name="${opt.group}" value="${opt.id}" data-price="${opt.price}" data-label="${opt.label}" class="addon-input w-4 h-4 accent-primary" ${opt.checked ? 'checked' : ''}>
                                <span class="text-sm font-semibold text-slate-700 group-hover:text-primary transition">${opt.label}</span>
                            </div>
                            <span class="text-xs font-black text-slate-400">${opt.price > 0 ? '+₹' + opt.price : ''}</span>
                         </label>`;
            } else {
                html += `<label class="flex items-center justify-between cursor-pointer w-full group">
                            <div class="flex items-center gap-3">
                                <input type="checkbox" onchange="calcModalPrice()" value="${opt.id}" data-price="${opt.price}" data-label="${opt.label}" class="addon-input w-4 h-4 accent-primary group-hover:scale-110 transition">
                                <span class="text-sm font-semibold text-slate-700 group-hover:text-primary transition">${opt.label}</span>
                            </div>
                            <span class="text-xs font-black text-slate-400">${opt.price > 0 ? '+₹' + opt.price : 'Free'}</span>
                         </label>`;
            }
        });
        html += `</div>`;
        addonBox.innerHTML = html;
    }

    document.getElementById("modalItemName").textContent = item.name;
    document.getElementById("modalQty").textContent = "1";
    document.getElementById("modalItemNotes").value = "";
    document.getElementById("itemModal").classList.remove("hidden");

    calcModalPrice();
}

function calcModalPrice() {
    let base = CURRENT_ITEM.price;
    let extra = 0;

    document.querySelectorAll(".addon-input:checked").forEach(el => {
        extra += parseFloat(el.getAttribute('data-price') || "0");
    });

    document.getElementById("modalItemPrice").textContent = "₹" + (base + extra).toFixed(2);
}

function confirmAddItem() {
    const qty = parseInt(document.getElementById("modalQty").textContent);
    const customNotes = document.getElementById("modalItemNotes").value.trim();

    let extraPrice = 0;
    let addonTags = [];

    // Harvest add-ons
    document.querySelectorAll(".addon-input:checked").forEach(el => {
        const p = parseFloat(el.getAttribute('data-price') || "0");
        const l = el.getAttribute('data-label');
        if (p > 0 || el.type === 'checkbox' || el.value.includes('thin') || el.value.includes('reg')) {
            // Avoid adding "0" generic radio unless it's a specific size tag. We'll just add it to track intent.
            if (p > 0) addonTags.push(`${l}(+₹${p})`); else addonTags.push(`${l}`);
            extraPrice += p;
        }
    });

    let combinedNotes = addonTags.join(", ");
    if (customNotes) combinedNotes += (combinedNotes ? " | " : "") + "Notes: " + customNotes;

    CART.push({
        ...CURRENT_ITEM,
        price: CURRENT_ITEM.price + extraPrice,
        qty: qty,
        notes: combinedNotes,
        cartId: Math.random().toString(36).substr(2, 9)
    });

    document.getElementById("itemModal").classList.add("hidden");
    renderCart();
}

function removeCartItem(cartId) {
    CART = CART.filter(c => c.cartId !== cartId);
    renderCart();
}

function renderCart() {
    const box = document.getElementById("orderCart");
    let total = 0;

    if (CART.length === 0) {
        box.innerHTML = `<p class="text-sm font-medium text-slate-400 text-center py-4">Draft cart empty</p>`;
    } else {
        box.innerHTML = CART.map(c => {
            total += c.price * c.qty;
            return `
            <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl relative group">
                <div class="flex justify-between items-start">
                    <h5 class="font-bold text-sm text-slate-800 max-w-[70%]">${c.qty}x ${c.name}</h5>
                    <span class="font-black text-primary text-sm">₹${c.price * c.qty}</span>
                </div>
                ${c.notes ? `<p class="text-[10px] uppercase font-bold text-amber-600 bg-amber-50 inline-block px-2 py-0.5 rounded mt-1 mt-2">❗ ${c.notes}</p>` : ''}
                <button onclick="removeCartItem('${c.cartId}')" class="absolute top-2 right-2 w-6 h-6 bg-red-100 text-red-600 rounded-full font-bold text-xs opacity-0 group-hover:opacity-100 transition hidden md:flex items-center justify-center">X</button>
            </div>
            `;
        }).join("");
    }

    document.getElementById("cartTotal").textContent = `₹${total.toFixed(2)}`;
}

let activeOrdersSync = null;

function selectTable() {
    const selector = document.getElementById("tableSelector");
    const t = selector.value;
    const blocker = document.getElementById("tableBlocker");

    if (!t) {
        ACTIVE_TABLE = null;
        blocker.classList.remove("hidden");
        document.getElementById("activeTableDisplay").textContent = "No Table Selected";
        clearInterval(SESSION_TIMER);
        if (activeOrdersSync) clearInterval(activeOrdersSync);
        return;
    }

    ACTIVE_TABLE = t;
    blocker.classList.add("hidden");
    document.getElementById("activeTableDisplay").textContent = `Table ${t}`;
    document.getElementById("tableStatusDisplay").innerHTML = `<span class="text-emerald-300 font-bold">● Active Session</span> • Waiter: ${SHIFT_WAITER}`;

    // clear cart
    CART = [];
    renderCart();

    // Start session timer
    clearInterval(SESSION_TIMER);
    SESSION_SECONDS = 0;
    SESSION_TIMER = setInterval(() => {
        SESSION_SECONDS++;
        const m = String(Math.floor(SESSION_SECONDS / 60)).padStart(2, '0');
        const s = String(SESSION_SECONDS % 60).padStart(2, '0');
        document.getElementById("timerDisplay").textContent = `${m}:${s}`;
    }, 1000);

    syncKitchenStatus();
    if (activeOrdersSync) clearInterval(activeOrdersSync);
    activeOrdersSync = setInterval(syncKitchenStatus, 5000);
}

async function fireOrderToKitchen() {
    if (CART.length === 0) return showToast("Cannot fire empty order.");

    const isUrgent = document.getElementById("urgentOrderCheck")?.checked;
    const addressStr = `Waiter: ${SHIFT_WAITER}` + (isUrgent ? " [URGENT]" : "");

    const payload = {
        userEmail: `DINE_IN_TABLE_${ACTIVE_TABLE}`,
        address: addressStr,
        items: CART.map(c => ({
            menuItemId: c.id,
            name: c.name + (c.notes ? ` (Notes: ${c.notes})` : ''),
            qty: c.qty,
            price: c.price
        }))
    };

    try {
        const res = await fetch("/api/dine-in", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error("Failed to post order");

        CART = [];
        if (document.getElementById("urgentOrderCheck")) document.getElementById("urgentOrderCheck").checked = false;
        renderCart();
        showToast("Order Fired to Kitchen!");
        syncKitchenStatus();
    } catch (e) {
        showToast("Failed to reach kitchen.");
    }
}

function showToast(msg) {
    const box = document.getElementById("toastContainer");
    if (!box) return;
    const t = document.createElement("div");
    t.className = "bg-rose-500 text-white px-6 py-3 rounded-full font-black shadow-2xl flex items-center gap-3 transform translate-y-[-100%] opacity-0 transition-all duration-300";
    t.innerHTML = `<span>🔔</span> ${msg}`;
    box.appendChild(t);
    setTimeout(() => { t.classList.remove("translate-y-[-100%]", "opacity-0"); }, 10);
    setTimeout(() => { t.classList.add("opacity-0", "scale-90"); setTimeout(() => t.remove(), 300); }, 4000);
}

let knownReadyOrders = new Set();
let tableSubtotalCache = 0;
let tableOrdersCache = [];

async function syncKitchenStatus() {
    if (!ACTIVE_TABLE) return;
    try {
        const res = await fetch("/api/dine-in");
        const allOrders = await res.json();

        // Include delivered in cache so we can bill them, but hide from active list once picked up (waiter discretion)
        // Wait, for dine-in, bill includes all orders for that table that haven't been "paid". 
        // We will filter by status != 'DELIVERED' to show active. But actually we want the bill to include all orders.
        // So we will just show 'PLACED', 'PREPARING', 'OUT_FOR_DELIVERY' in the list.
        tableOrdersCache = allOrders.filter(o => o.userEmail === `DINE_IN_TABLE_${ACTIVE_TABLE}`);
        const activeOrders = tableOrdersCache.filter(o => o.status !== 'DELIVERED');

        const box = document.getElementById("kitchenStatusList");
        if (activeOrders.length === 0) {
            box.innerHTML = `<p class="text-xs text-slate-400 font-bold italic text-center mt-10">No active operations in kitchen.</p>`;
            return;
        }

        box.innerHTML = activeOrders.map(o => {
            let badge = '';
            let styleClasses = "bg-white border-slate-100 hover:border-rose-200 hover:shadow-md";

            if (o.address && o.address.includes("[URGENT]")) {
                styleClasses = "bg-rose-50 border-rose-200 hover:border-rose-300";
            }

            if (o.status === "PLACED") badge = `<span class="bg-amber-100 text-amber-700 px-2 py-1 rounded-md text-[10px] font-black uppercase shadow-sm">Pending</span>`;
            else if (o.status === "PREPARING") badge = `<span class="bg-indigo-100 text-indigo-700 px-2 py-1 rounded-md text-[10px] font-black uppercase shadow-sm animate-pulse">Cooking</span>`;
            else if (o.status === "OUT_FOR_DELIVERY") {
                badge = `<button onclick="markOrderDelivered('${o.id}')" class="bg-gradient-to-r from-emerald-500 to-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-black uppercase shadow-lg shadow-emerald-500/30 hover:scale-105 transition-transform active:scale-95">Pickup</button>`;
                if (!knownReadyOrders.has(o.id)) {
                    knownReadyOrders.add(o.id);
                    showToast(`Table ${ACTIVE_TABLE} Order #${o.id.substring(o.id.length - 4)} is READY!`);
                }
            }

            const timeAgo = Math.floor((new Date() - new Date(o.when)) / 60000);
            const orderTotal = o.items.reduce((sum, item) => sum + (item.price * item.qty), 0);

            return `
            <div class="flex items-center justify-between p-4 border rounded-2xl shadow-sm mb-3 transition-all ${styleClasses}">
                <div class="flex-1">
                    <span class="text-xs font-black text-slate-800 tracking-tight flex items-center gap-2 mb-1">ID #${o.id.substring(o.id.length - 4)} ${o.address && o.address.includes("[URGENT]") ? '<span class="text-[10px] text-rose-500">🔥</span>' : ''} <span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-md">${timeAgo}m ago</span></span>
                    <p class="text-xs text-slate-600 font-bold max-w-[180px] leading-tight mb-2">${o.items.map(i => i.qty + 'x ' + i.name.split('(Notes')[0]).join(', ')}</p>
                    <p class="text-xs font-black text-primary">Total: ₹${orderTotal.toFixed(2)}</p>
                </div>
                <div class="shrink-0 ml-2">
                    ${badge}
                </div>
            </div>
            `;
        }).join("");
    } catch (e) { }
}

async function markOrderDelivered(id) {
    try {
        await fetch(`/api/dine-in/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "DELIVERED" })
        });
        showToast("Order picked up and served!");
        syncKitchenStatus();
    } catch (e) { }
}

function triggerBillPayment() {
    if (!ACTIVE_TABLE) return;
    if (tableOrdersCache.length === 0) return showToast("No orders placed for this table.");
    
    // Check if any active orders are still in kitchen, warn waiter but don't strictly block
    const stillInKitchen = tableOrdersCache.some(o => o.status !== 'DELIVERED');
    if (stillInKitchen) {
        if(!confirm("There are active items still in the kitchen or not picked up. Generate bill anyway?")) return;
    }

    let subtotal = tableOrdersCache.reduce((s, o) => s + (o.total || o.subtotal || 0), 0);
    // Recalculate robustly from items just in case
    subtotal = tableOrdersCache.reduce((s, o) => {
        return s + o.items.reduce((sum, item) => sum + (item.price * item.qty), 0);
    }, 0);

    const isAppBooked = document.getElementById("appBookingDiscount").checked;
    if (isAppBooked) {
        const discountAmt = subtotal * 0.15;
        subtotal = subtotal - discountAmt;
    }

    let gst = subtotal * 0.05; 
    let final = subtotal + gst;
    tableSubtotalCache = final;

    document.getElementById("payTableNo").textContent = ACTIVE_TABLE;
    document.getElementById("payAmountDisplay").textContent = `₹${final.toFixed(2)}`;
    document.getElementById("paymentModal").classList.remove("hidden");
}

function processPayment(method) {
    if (method === 'ONLINE') {
        if (typeof Razorpay === "undefined") {
            showToast("Razorpay SDK not loaded.");
            return;
        }
        var options = {
            key: "rzp_test_SaEov5QYCgmrOa",
            amount: Math.round(tableSubtotalCache * 100),
            currency: "INR",
            name: "URBAN EATS",
            description: `Table ${ACTIVE_TABLE} Settlement`,
            theme: { color: "#e11d48" },
            handler: function (response) {
                printFinalBill("ONLINE (RAZORPAY)");
            }
        };
        var rzp = new Razorpay(options);
        rzp.on('payment.failed', function (response){
            showToast("Payment Cancelled or Failed.");
        });
        rzp.open();
    } else {
        printFinalBill("CASH");
    }
}

async function printFinalBill(paymentMethod) {
    document.getElementById("paymentModal").classList.add("hidden");
    
    let subtotal = tableOrdersCache.reduce((s, o) => {
        return s + o.items.reduce((sum, item) => sum + (item.price * item.qty), 0);
    }, 0);
    
    let discountText = "";
    const isAppBooked = document.getElementById("appBookingDiscount").checked;
    if (isAppBooked) {
        const discountAmt = subtotal * 0.15;
        subtotal = subtotal - discountAmt;
        discountText = `<tr><td>App Discount (15%)</td><td class="right">-₹${discountAmt.toFixed(2)}</td></tr>`;
    }

    let gst = subtotal * 0.05;
    let final = subtotal + gst;

    // After payment, we clear table orders by updating status to "PAID" or just let them stay delivered and we delete them from view? 
    // Usually restaurants close the session. We use a dummy status update or rely on Waiter assigning a new session.
    // For now, we update them to PAID so they disappear from next time Table is selected.
    for (let o of tableOrdersCache) {
        await fetch(`/api/dine-in/${o.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "PAID" }) });
    }

    const win = window.open("", "_blank");
    win.document.write(`
        <html><head><title>Bill Table ${ACTIVE_TABLE}</title><style>
            body { font-family: 'Courier New', Courier, monospace; max-width: 320px; margin: 20px auto; color: #000; padding: 10px; border: 1px solid #ddd; }
            .center { text-align: center; }
            h2 { margin: 5px 0; font-size: 22px; font-weight: 900;}
            .tagline { font-size: 11px; margin-bottom: 15px; text-transform: uppercase; letter-spacing: 1px;}
            .line { border-bottom: 2px dashed #000; margin: 12px 0; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; font-weight: 600;}
            td, th { padding: 4px 0; text-align: left; }
            .right { text-align: right; }
            .header-info p { margin: 3px 0; font-size: 12px; font-weight: bold;}
            .footer { text-align: center; font-size: 12px; font-weight: bold; margin-top: 20px;}
            .grand-total { font-size: 18px; font-weight: 900; }
        </style></head><body>
        <div class="center">
            <h2>URBAN EATS</h2>
            <div class="tagline">Premium Dine-In Experience</div>
        </div>
        <div class="line"></div>
        <div class="header-info">
            <p>Table No   : ${ACTIVE_TABLE}</p>
            <p>Waitstaff  : ${SHIFT_WAITER}</p>
            <p>Date/Time  : ${new Date().toLocaleString()}</p>
        </div>
        <div class="line"></div>
        <table><tr><th>Qty Item</th><th class="right">Amount</th></tr>
        ${tableOrdersCache.map(o => o.items.map(i => {
        let name = i.name.split('(Notes')[0].trim();
        return `<tr><td>${i.qty}x ${name.length > 18 ? name.substring(0, 18) + '.' : name}</td><td class="right">₹${i.price * i.qty}</td></tr>`;
    }).join("")).join("")}
        </table>
        <div class="line"></div>
        <table>
            ${discountText}
            <tr><td>Taxable Value</td><td class="right">₹${subtotal.toFixed(2)}</td></tr>
            <tr><td>CGST/SGST (5%)</td><td class="right">₹${gst.toFixed(2)}</td></tr>
        </table>
        <div class="line"></div>
        <table>
            <tr class="grand-total"><th>NET AMOUNT</th><th class="right">₹${final.toFixed(2)}</th></tr>
        </table>
        <div class="line"></div>
        <div class="center" style="margin-top:10px; font-size:12px; font-weight:bold;">
            PAID VIA: ${paymentMethod}
        </div>
        <div class="line"></div>
        <div class="footer">
            <p>Thank You For Dining With Us!</p>
            <p>Visit Again</p>
            <p style="font-size:10px; margin-top:10px; opacity: 0.7;">Powered by UrbanEats WebOS</p>
        </div>
        <script>window.print();</script>
        </body></html>
    `);
    win.document.close();

    showToast("Session closed for Table " + ACTIVE_TABLE);
    document.getElementById("tableSelector").value = "";
    selectTable();
}

async function loadTableStatus() {
    // Optionally colour code table dropdown based on active orders (simulate reserved)
}
