/* ===============================
   OWNER DASHBOARD SCRIPT (FINAL)
================================ */

/* ===============================
   GLOBALS
================================ */
let MENU_ITEMS = [];

/* ===============================
   DOM READY
================================ */
document.addEventListener("DOMContentLoaded", () => {

    /* ---------- TAB SWITCH ---------- */
    document.querySelectorAll(".tab").forEach(tab => {
        tab.addEventListener("click", () => {

            document.querySelectorAll(".tab")
                .forEach(t => t.classList.remove("bg-white", "shadow"));

            tab.classList.add("bg-white", "shadow");

            const target = tab.dataset.tab;

            document.querySelectorAll(".tab-content")
                .forEach(sec => sec.classList.add("hidden"));

            document.getElementById(target).classList.remove("hidden");

            if (target === "analytics") loadAnalytics();
            if (target === "orders") loadOrders();
            if (target === "reservations") loadReservations();
            if (target === "menu") loadMenu();
            if (target === "feedback") loadFeedback();
        });
    });

    loadAnalytics(); // default tab
});

/* ===============================
   HELPERS
================================ */
function authHeader() {
    return {
        "Authorization": "Bearer " + localStorage.getItem("jwt")
    };
}

/* ===============================
   ANALYTICS
================================ */
async function loadAnalytics() {
    try {
        const res = await fetch("/api/orders", { headers: authHeader() });
        if (!res.ok) return;

        const orders = await res.json();

        const totalRevenue = orders.reduce((s, o) => s + (o.total || 0), 0);
        const totalOrders = orders.length;
        const avg = totalOrders === 0 ? 0 : totalRevenue / totalOrders;

        document.getElementById("totalRevenue").textContent = `₹${totalRevenue}`;
        document.getElementById("totalOrders").textContent = totalOrders;
        document.getElementById("avgOrder").textContent = `₹${avg.toFixed(2)}`;

    } catch (e) {
        console.error("Analytics error", e);
    }
}

/* ===============================
   ORDERS
================================ */
async function loadOrders() {
    const box = document.getElementById("ordersList");
    box.innerHTML = "";

    try {
        const res = await fetch("/api/orders", { headers: authHeader() });
        const orders = await res.json();

        if (orders.length === 0) {
            box.innerHTML = "<p class='text-zinc-500'>No orders yet.</p>";
            return;
        }

        orders.forEach(o => {
            box.innerHTML += `
            <div class="bg-white p-4 rounded-xl shadow space-y-2">
                <div class="flex justify-between">
                    <div>
                        <p class="font-semibold">${o.userEmail}</p>
                        <p class="text-sm text-zinc-500">
                            ${new Date(o.when).toLocaleString()}
                        </p>
                    </div>
                    <span class="font-bold">₹${o.total}</span>
                </div>

                <div class="flex justify-between items-center">
                    <span class="text-sm font-medium">Status</span>
                    <select
                        onchange="updateOrderStatus('${o.id}', this.value)"
                        class="border rounded px-2 py-1 text-sm">
                        ${orderStatusOptions(o.status)}
                    </select>
                </div>
            </div>`;
        });

    } catch (e) {
        console.error("Orders error", e);
    }
}

function orderStatusOptions(current) {
    const statuses = ["PLACED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
    return statuses.map(s =>
        `<option ${s === current ? "selected" : ""}>${s}</option>`
    ).join("");
}

async function updateOrderStatus(id, status) {
    await fetch(`/api/orders/status/${id}`, {
        method: "PUT",
        headers: {
            ...authHeader(),
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
    });
    loadOrders();
}

/* ===============================
   RESERVATIONS
================================ */
async function loadReservations() {
    const box = document.getElementById("bookingList");
    box.innerHTML = "";

    try {
        const res = await fetch("/api/seat-bookings/all", { headers: authHeader() });
        const bookings = await res.json();

        if (bookings.length === 0) {
            box.innerHTML = "<p class='text-zinc-500'>No reservations yet.</p>";
            return;
        }

        bookings.forEach(b => {
            box.innerHTML += `
            <div class="bg-white rounded-xl shadow p-4 flex justify-between items-center">
                <div>
                    <p class="font-semibold">${b.userEmail}</p>
                    <p class="text-sm text-zinc-500">${b.date} • ${b.time}</p>
                    <p class="text-sm">Seats: ${b.seats?.join(", ") || "-"}</p>
                </div>

                <div class="flex gap-2 items-center">
                    <span class="px-3 py-1 rounded-full text-xs
                        ${b.status === "ACTIVE"
                ? "bg-yellow-100 text-yellow-700"
                : b.status === "CONFIRMED"
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"}">
                        ${b.status}
                    </span>

                    ${b.status === "ACTIVE" ? `
                        <button onclick="updateBookingStatus('${b.id}','CONFIRMED')"
                            class="bg-green-500 text-white px-3 py-1 rounded">
                            Confirm
                        </button>
                        <button onclick="updateBookingStatus('${b.id}','REJECTED')"
                            class="bg-red-500 text-white px-3 py-1 rounded">
                            Reject
                        </button>
                    ` : ""}
                </div>
            </div>`;
        });

    } catch (e) {
        console.error("Reservations error", e);
    }
}

async function updateBookingStatus(id, status) {
    await fetch(`/api/seat-bookings/status/${id}`, {
        method: "PUT",
        headers: {
            ...authHeader(),
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
    });
    loadReservations();
}

/* ===============================
   MENU
================================ */
async function loadMenu() {
    const box = document.getElementById("menuList");
    box.innerHTML = "";

    try {
        const res = await fetch("/api/menu", { headers: authHeader() });
        if (!res.ok) {
            box.innerHTML = "<p class='text-red-500'>Failed to load menu</p>";
            return;
        }

        const items = await res.json();
        MENU_ITEMS = items;

        if (items.length === 0) {
            box.innerHTML = "<p class='text-zinc-500'>No menu items</p>";
            return;
        }

        items.forEach(item => {
            box.innerHTML += `
            <div class="bg-white rounded-2xl shadow overflow-hidden">
                <img src="${item.img || '/assets/no-image.jpeg'}"
                     class="h-44 w-full object-cover"
                     onerror="this.src='/assets/no-image.jpeg'" />

                <div class="p-4 space-y-2">
                    <h4 class="font-semibold text-lg">${item.name}</h4>
                    <p class="text-sm text-zinc-500">${item.category || "-"}</p>

                    <div class="flex justify-between">
                        <span class="font-bold text-primary">₹${item.price}</span>
                    </div>

                    <div class="flex gap-2 pt-2">
                        <button onclick="editMenuItem('${item.id}')"
                                class="flex-1 border rounded-lg py-1">
                            ✏️ Edit
                        </button>

                        <button onclick="deleteMenuItem('${item.id}')"
                                class="flex-1 bg-red-100 text-red-600 rounded-lg py-1">
                            🗑 Delete
                        </button>
                    </div>
                </div>
            </div>`;
        });

    } catch (e) {
        console.error("Menu error", e);
    }
}

/* ---------- MENU ACTIONS ---------- */
function openAddItemModal() {
    document.getElementById("menuModalTitle").textContent = "Add Menu Item";
    document.getElementById("menuItemId").value = "";
    document.getElementById("menuName").value = "";
    document.getElementById("menuCategory").value = "";
    document.getElementById("menuPrice").value = "";
    document.getElementById("menuImage").value = "";
    document.getElementById("menuAvailable").checked = true;
    document.getElementById("menuModal").classList.remove("hidden");
}

function editMenuItem(id) {
    const item = MENU_ITEMS.find(i => String(i.id) === String(id));
    if (!item) return alert("Item not found");

    document.getElementById("menuModalTitle").textContent = "Edit Menu Item";
    document.getElementById("menuItemId").value = item.id;
    document.getElementById("menuName").value = item.name;
    document.getElementById("menuCategory").value = item.category || "";
    document.getElementById("menuPrice").value = item.price;
    document.getElementById("menuImage").value = item.img || "";
    document.getElementById("menuAvailable").checked = item.available !== false;
    document.getElementById("menuModal").classList.remove("hidden");
}

async function saveMenuItem() {
    const id = document.getElementById("menuItemId").value;

    const payload = {
        name: document.getElementById("menuName").value.trim(),
        category: document.getElementById("menuCategory").value.trim(),
        price: Number(document.getElementById("menuPrice").value),
        img: document.getElementById("menuImage").value.trim(),
        available: document.getElementById("menuAvailable").checked
    };

    const url = id ? `/api/menu/${id}` : `/api/menu`;
    const method = id ? "PUT" : "POST";

    const res = await fetch(url, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...authHeader()
        },
        body: JSON.stringify(payload)
    });

    if (!res.ok) return alert("Save failed");

    closeMenuModal();
    loadMenu();
}

function closeMenuModal() {
    document.getElementById("menuModal").classList.add("hidden");
}

async function deleteMenuItem(id) {
    if (!confirm("Delete this menu item?")) return;

    const res = await fetch(`/api/menu/${id}`, {
        method: "DELETE",
        headers: authHeader()
    });

    if (!res.ok) return alert("Delete failed");
    loadMenu();
}

/* ===============================
   FEEDBACK
================================ */
async function loadFeedback() {
    const box = document.getElementById("feedbackList");
    box.innerHTML = "<p class='text-zinc-500'>No feedback yet.</p>";
}

/* ===============================
   EXPOSE
================================ */
window.openAddItemModal = openAddItemModal;
window.editMenuItem = editMenuItem;
window.saveMenuItem = saveMenuItem;
window.closeMenuModal = closeMenuModal;
window.deleteMenuItem = deleteMenuItem;