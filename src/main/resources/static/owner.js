


let MENU_ITEMS = [];


document.addEventListener("DOMContentLoaded", () => {
    // Client-side role protection
    const role = localStorage.getItem("userRole");
    if (role !== "OWNER") {
        console.warn("Unauthorized access attempt to owner dashboard.");
        window.location.href = "/auth.html#login";
        return;
    }

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            if (await window.showConfirm("Logout", "Are you sure you want to log out?")) {
                localStorage.removeItem("jwt");
                localStorage.removeItem("userEmail");
                localStorage.removeItem("userName");
                localStorage.removeItem("userRole");
                window.location.href = "/auth.html";
            }
        });
    }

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
            if (target === "careers") {
                loadAdminJobs();
                loadAdminApplications();
            }
            if (target === "feedback") loadFeedback();
            if (target === "coupons") loadCoupons();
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
let analyticsChartInstance = null;
let topItemsChartInstance = null;
let orderStatusChartInstance = null;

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

        // Process data for Charts
        const dailyData = {};
        const itemSales = {};
        const statusCounts = { "Ongoing": 0, "Delivered": 0, "Cancelled": 0 };

        orders.forEach(o => {
            const dateStr = new Date(o.when).toLocaleDateString();
            if(!dailyData[dateStr]) dailyData[dateStr] = 0;
            dailyData[dateStr] += (o.total || 0);

            // Status counts
            const stat = o.status || "Ongoing";
            if(statusCounts[stat] === undefined) statusCounts[stat] = 0;
            statusCounts[stat]++;

            // Item counts
            if (o.items && Array.isArray(o.items)) {
                o.items.forEach(it => {
                    const itemName = it.name || "Unknown";
                    if(!itemSales[itemName]) itemSales[itemName] = 0;
                    itemSales[itemName] += (it.qty || 1);
                });
            }
        });

        // 1. Daily Revenue Chart
        const dates = Object.keys(dailyData).sort((a,b) => new Date(a) - new Date(b));
        const revenues = dates.map(d => dailyData[d]);

        const ctx = document.getElementById('analyticsChart');
        if(ctx) {
            if (analyticsChartInstance) analyticsChartInstance.destroy();
            analyticsChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: dates.length > 0 ? dates : ['No Data'],
                    datasets: [{
                        label: 'Daily Revenue (₹)',
                        data: revenues.length > 0 ? revenues : [0],
                        backgroundColor: 'rgba(255, 122, 24, 0.8)',
                        borderColor: '#ff7a18',
                        borderWidth: 1,
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'top' } },
                    scales: {
                        y: { beginAtZero: true, ticks: { callback: function(v) { return '₹' + v; } } }
                    }
                }
            });
        }

        // 2. Top Selling Items Chart
        const sortedItems = Object.keys(itemSales).sort((a,b) => itemSales[b] - itemSales[a]).slice(0, 5);
        const topItemQtys = sortedItems.map(name => itemSales[name]);

        const ctxTop = document.getElementById('topItemsChart');
        if(ctxTop) {
            if (topItemsChartInstance) topItemsChartInstance.destroy();
            topItemsChartInstance = new Chart(ctxTop, {
                type: 'bar',
                data: {
                    labels: sortedItems.length > 0 ? sortedItems : ['No Data'],
                    datasets: [{
                        label: 'Quantity Sold',
                        data: topItemQtys.length > 0 ? topItemQtys : [0],
                        backgroundColor: 'rgba(52, 211, 153, 0.8)', // emerald
                        borderColor: '#10b981',
                        borderWidth: 1,
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y', // Horizontal bar char
                    plugins: { legend: { position: 'top' } },
                    scales: {
                        x: { beginAtZero: true }
                    }
                }
            });
        }

        // 3. Order Status Distribution Chart
        const statusLabels = Object.keys(statusCounts);
        const statusData = statusLabels.map(l => statusCounts[l]);

        const ctxStatus = document.getElementById('orderStatusChart');
        if(ctxStatus) {
            if (orderStatusChartInstance) orderStatusChartInstance.destroy();
            orderStatusChartInstance = new Chart(ctxStatus, {
                type: 'doughnut',
                data: {
                    labels: statusLabels,
                    datasets: [{
                        data: statusData,
                        backgroundColor: [
                            'rgba(59, 130, 246, 0.8)', // blue (Ongoing)
                            'rgba(16, 185, 129, 0.8)', // green (Delivered)
                            'rgba(239, 68, 68, 0.8)'   // red (Cancelled)
                        ],
                        hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom' } }
                }
            });
        }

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
            <div class="bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow">
                <div class="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-zinc-50/50 border-b border-zinc-100">
                    <div>
                        <div class="flex items-center gap-2 mb-1">
                            <span class="bg-primary/10 text-primary text-xs font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">Order #${o.id ? o.id.substring(o.id.length - 6).toUpperCase() : 'N/A'}</span>
                            <p class="text-sm font-medium text-zinc-500">${new Date(o.when).toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'})}</p>
                        </div>
                        <p class="font-bold text-zinc-800 text-lg">${o.userEmail}</p>
                    </div>
                    <div class="text-right">
                        <p class="text-xs text-zinc-500 font-medium uppercase tracking-wider mb-1">Total Amount</p>
                        <span class="text-2xl font-black text-primary">₹${o.total.toFixed(2)}</span>
                    </div>
                </div>

                <div class="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div class="flex-1">
                        <!-- Future: Put order items list here if the backend sends it -->
                        <p class="text-sm text-zinc-600 font-medium">Customer Order Details</p>
                    </div>
                    <div class="flex items-center gap-3 bg-zinc-50 px-4 py-2 rounded-xl border border-zinc-200">
                        <span class="text-sm font-bold text-zinc-600 uppercase tracking-wider">Status:</span>
                        <select
                            onchange="updateOrderStatus('${o.id}', this.value)"
                            class="bg-white border border-zinc-300 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent cursor-pointer shadow-sm">
                            ${orderStatusOptions(o.status)}
                        </select>
                    </div>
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
    try {
        const res = await fetch(`/api/orders/${id}`, {
            method: "PUT",
            headers: {
                ...authHeader(),
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ status })
        });
        if (!res.ok) {
            window.showAlert("Error", "Failed to update order status.");
            loadOrders(); // revert on failure
        }
        // On success, the dropdown already shows the new value, so we don't re-render the whole list to prevent scroll jumping.
    } catch (e) {
        console.error(e);
        window.showAlert("Error", "Network error while updating status.");
        loadOrders();
    }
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
            <div id="booking-card-${b.id}" class="bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow">
                <div class="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-zinc-50/50 border-b border-zinc-100">
                    <div>
                        <div class="flex items-center gap-2 mb-1">
                            <span class="bg-primary/10 text-primary text-xs font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">Booking #${b.id ? b.id.substring(b.id.length - 6).toUpperCase() : 'N/A'}</span>
                            <span class="status-badge px-2 py-0.5 rounded-md text-xs font-bold tracking-wider uppercase
                                ${b.status === "ACTIVE"
                                    ? "bg-yellow-100 text-yellow-700"
                                    : b.status === "CONFIRMED"
                                        ? "bg-green-100 text-green-700"
                                        : "bg-red-100 text-red-700"}">
                                ${b.status}
                            </span>
                        </div>
                        <p class="font-bold text-zinc-800 text-lg">${b.userEmail}</p>
                    </div>
                    <div class="action-buttons flex items-center gap-2">
                        ${b.status === "ACTIVE" ? `
                            <button onclick="updateBookingStatus('${b.id}','CONFIRMED')"
                                class="bg-green-500 hover:bg-green-600 transition-colors text-white font-medium px-4 py-2 rounded-xl text-sm shadow-sm">
                                Confirm
                            </button>
                            <button onclick="updateBookingStatus('${b.id}','REJECTED')"
                                class="bg-red-50 hover:bg-red-100 transition-colors text-red-600 font-medium px-4 py-2 rounded-xl text-sm border border-red-200">
                                Reject
                            </button>
                        ` : ""}
                    </div>
                </div>

                <div class="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div class="flex items-center gap-6">
                        <div>
                            <p class="text-xs text-zinc-500 font-medium uppercase tracking-wider mb-1">Date & Time</p>
                            <p class="text-sm font-bold text-zinc-700">${b.date} &bull; ${b.time}</p>
                        </div>
                        <div>
                            <p class="text-xs text-zinc-500 font-medium uppercase tracking-wider mb-1">Seats reserved</p>
                            <p class="text-sm font-bold text-zinc-700">${b.seats?.join(", ") || "N/A"}</p>
                        </div>
                    </div>
                </div>
            </div>`;
        });

    } catch (e) {
        console.error("Reservations error", e);
    }
}

async function updateBookingStatus(id, status) {
    const res = await fetch(`/api/seat-bookings/status/${id}`, {
        method: "PUT",
        headers: {
            ...authHeader(),
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
    });
    
    if (res.ok) {
        const card = document.getElementById(`booking-card-${id}`);
        if (card) {
            const badge = card.querySelector(".status-badge");
            if (badge) {
                badge.textContent = status;
                badge.className = `status-badge px-2 py-0.5 rounded-md text-xs font-bold tracking-wider uppercase ${
                    status === "ACTIVE" ? "bg-yellow-100 text-yellow-700" :
                    status === "CONFIRMED" ? "bg-green-100 text-green-700" :
                    "bg-red-100 text-red-700"
                }`;
            }
            const actions = card.querySelector(".action-buttons");
            if (actions) actions.innerHTML = "";
        } else {
            loadReservations();
        }
    } else {
        window.showAlert("Error", "Failed to update booking status.");
    }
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
            <div id="menu-card-${item.id}" class="bg-white p-4 rounded-xl shadow-sm border border-zinc-100 flex items-center gap-4">
                <img src="${item.img || '/placeholder-food.jpg'}" class="w-16 h-16 rounded-lg object-cover">
                <div class="flex-1">
                    <h4 class="font-bold">${item.name}</h4>
                    <p class="text-sm text-zinc-500">₹${item.price} • ${item.category}</p>
                </div>
                <div class="flex gap-2">
                    <button onclick="editMenuItem('${item.id}')" class="p-2 text-zinc-400 hover:text-primary transition-colors">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
                    </button>
                    <button onclick="deleteMenuItem('${item.id}')" class="p-2 text-zinc-400 hover:text-red-500 transition-colors">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                    </button>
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
    document.getElementById("menuEta").value = "";
    document.getElementById("menuDescription").value = "";
    document.getElementById("menuIngredients").value = "";
    document.getElementById("menuCustomizations").value = "";
    document.getElementById("menuAvailable").checked = true;
    document.getElementById("menuModal").classList.remove("hidden");
}

function editMenuItem(id) {
    const item = MENU_ITEMS.find(i => String(i.id) === String(id));
    if (!item) return window.showAlert("Error", "Item not found");

    document.getElementById("menuModalTitle").textContent = "Edit Menu Item";
    document.getElementById("menuItemId").value = item.id;
    document.getElementById("menuName").value = item.name;
    document.getElementById("menuCategory").value = item.category || "";
    document.getElementById("menuPrice").value = item.price;
    document.getElementById("menuImage").value = item.img || "";
    document.getElementById("menuEta").value = item.eta || "";
    document.getElementById("menuDescription").value = item.description || "";
    document.getElementById("menuIngredients").value = item.ingredients ? item.ingredients.join(", ") : "";
    
    // Parse customizations back to string
    let custStr = "";
    if (item.customizations && item.customizations.length > 0) {
        custStr = item.customizations.map(c => `${c.name}|${c.price}|${c.category}`).join("\n");
    }
    document.getElementById("menuCustomizations").value = custStr;

    document.getElementById("menuAvailable").checked = item.available !== false;
    document.getElementById("menuModal").classList.remove("hidden");
}

async function saveMenuItem() {
    const id = document.getElementById("menuItemId").value;

    // Parse ingredients
    const ingStr = document.getElementById("menuIngredients").value;
    const ingredients = ingStr ? ingStr.split(",").map(i => i.trim()).filter(i => i) : [];

    // Parse customizations "Name|Cost|Category"
    const custStr = document.getElementById("menuCustomizations").value;
    const customizations = custStr.split("\n")
        .map(line => line.trim())
        .filter(line => line.length > 0)
        .map(line => {
            const parts = line.split("|").map(p => p.trim());
            return {
                name: parts[0] || "Add-on",
                price: Number((parts[1] || "").replace("+","")) || 0,
                category: parts[2] || "Options"
            };
        });

    const item = id ? MENU_ITEMS.find(i => String(i.id) === String(id)) : null;

    const payload = {
        name: document.getElementById("menuName").value.trim(),
        category: document.getElementById("menuCategory").value.trim(),
        price: Number(document.getElementById("menuPrice").value),
        img: document.getElementById("menuImage").value.trim(),
        eta: Number(document.getElementById("menuEta").value) || 15,
        description: document.getElementById("menuDescription").value.trim(),
        ingredients: ingredients,
        customizations: customizations,
        available: document.getElementById("menuAvailable").checked,
        rating: item ? item.rating : 5.0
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

    if (!res.ok) return window.showAlert("Error", "Save failed");

    closeMenuModal();
    loadMenu();
}

function closeMenuModal() {
    document.getElementById("menuModal").classList.add("hidden");
}

async function deleteMenuItem(id) {
    if (!(await window.showConfirm("Delete Item", "Are you sure you want to delete this menu item?"))) return;

    const res = await fetch(`/api/menu/${id}`, {
        method: "DELETE",
        headers: authHeader()
    });

    if (!res.ok) return window.showAlert("Error", "Delete failed");
    
    const card = document.getElementById(`menu-card-${id}`);
    if (card) {
        card.style.opacity = "0";
        card.style.transform = "translateX(20px)";
        setTimeout(() => {
            card.remove();
            if (document.getElementById("menuList") && document.getElementById("menuList").children.length === 0) loadMenu();
        }, 300);
    } else {
        loadMenu();
    }
}

/* ===============================
   FEEDBACK
================================ */
async function loadFeedback() {
    const box = document.getElementById("feedbackList");
    if (!box) return;
    box.innerHTML = "<p class='text-zinc-500'>Loading feedback...</p>";

    try {
        const res = await fetch("/api/feedback/all", { headers: authHeader() });
        if (!res.ok) throw new Error("Failed to load feedback");

        const feedbacks = await res.json();
        if (feedbacks.length === 0) {
            box.innerHTML = "<p class='text-zinc-500'>No feedback yet.</p>";
            return;
        }

        box.innerHTML = feedbacks.map(fb => `
            <div id="fb-card-${fb.id}" class="bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden hover:shadow-md transition-shadow">
                <div class="p-5">
                    <div class="flex flex-col sm:flex-row justify-between items-start gap-3 mb-4">
                        <div>
                            <div class="flex items-center gap-2 mb-1">
                                <span class="bg-primary/10 text-primary text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md">Feedback</span>
                                <span class="text-xs font-medium text-zinc-400 font-mono">${new Date(fb.when).toLocaleString()}</span>
                            </div>
                            <h4 class="font-black text-zinc-900 text-lg">${fb.name || fb.userEmail}</h4>
                            <p class="text-xs text-zinc-500 font-medium">${fb.userEmail}</p>
                        </div>
                        <div class="flex items-center gap-1 bg-zinc-50 px-3 py-1.5 rounded-xl border border-zinc-100">
                            <div class="flex text-amber-400 text-sm">
                                ${Array(5).fill(0).map((_, i) => i < fb.rating ? '★' : '☆').join('')}
                            </div>
                            <span class="text-xs font-black text-zinc-900 ml-1">${fb.rating}/5</span>
                        </div>
                    </div>

                    <div class="bg-zinc-50 rounded-xl p-4 border border-zinc-100 mb-4">
                        <p class="text-zinc-700 leading-relaxed font-medium">"${fb.message}"</p>
                        ${fb.orderId ? `<div class="mt-2 text-[10px] font-bold text-primary uppercase tracking-wider">Order ID: ${fb.orderId}</div>` : ''}
                    </div>

                    <div id="reply-container-${fb.id}">
                        ${fb.reply ? `
                            <div class="bg-primary/5 rounded-xl p-4 border-l-4 border-primary">
                                <div class="flex justify-between items-center mb-1">
                                    <span class="text-[10px] font-black uppercase tracking-widest text-primary">Owner's Reply</span>
                                    <span class="text-[10px] text-zinc-400 font-mono">${fb.replyWhen ? new Date(fb.replyWhen).toLocaleString() : ''}</span>
                                </div>
                                <p class="text-sm font-bold text-zinc-900">${fb.reply}</p>
                            </div>
                        ` : `
                            <div class="flex gap-2">
                                <input id="reply-input-${fb.id}" type="text" placeholder="Write a reply..." 
                                    class="flex-1 bg-zinc-100 border-none rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-primary outline-none transition-all">
                                <button onclick="sendFeedbackReply('${fb.id}')" 
                                    class="bg-zinc-900 text-white px-4 py-2 rounded-xl text-sm font-black hover:bg-primary transition-all shadow-sm">
                                    Reply
                                </button>
                            </div>
                        `}
                    </div>
                </div>
            </div>
        `).join("");

    } catch (e) {
        console.error("Feedback load error", e);
        box.innerHTML = "<p class='text-red-500'>Failed to load feedback.</p>";
    }
}

async function sendFeedbackReply(id) {
    const input = document.getElementById(`reply-input-${id}`);
    const reply = input.value.trim();
    if (!reply) return;

    try {
        const res = await fetch(`/api/feedback/${id}/reply`, {
            method: "PUT",
            headers: {
                ...authHeader(),
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ reply, replyBy: "Owner" })
        });

        if (!res.ok) throw new Error("Failed to send reply");

        // Success: re-load to show the reply
        loadFeedback();
    } catch (e) {
        console.error(e);
        window.showAlert("Error", "Failed to send reply.");
    }
}

window.sendFeedbackReply = sendFeedbackReply;

/* ===============================
   CAREERS
================================ */
async function loadAdminJobs() {
    const box = document.getElementById("adminJobListings");
    box.innerHTML = "";

    try {
        const res = await fetch("/api/jobs");
        const jobs = await res.json();

        if (jobs.length === 0) {
            box.innerHTML = "<p class='text-zinc-500'>No jobs listed.</p>";
            return;
        }

        jobs.forEach(job => {
            box.innerHTML += `
            <div id="job-card-${job.id}" class="bg-white p-4 rounded-xl shadow flex flex-col md:flex-row justify-between md:items-center gap-4 transition-all duration-300">
                <div>
                    <h4 class="font-bold text-lg">${job.title}</h4>
                    <p class="text-sm text-zinc-600 line-clamp-2">${job.description}</p>
                    <p class="text-xs text-zinc-500 mt-1">Skills: ${job.requiredSkills}</p>
                </div>
                <button onclick="deleteJob('${job.id}')" class="px-4 py-2 bg-red-50 text-red-600 rounded-lg shrink-0 hover:bg-red-100 transition-colors">
                    Delete
                </button>
            </div>
            `;
        });
    } catch(e) { console.error(e); }
}

async function loadAdminApplications() {
    const box = document.getElementById("adminJobApplications");
    box.innerHTML = "";

    try {
        const res = await fetch("/api/admin/jobs/applications", { headers: authHeader() });
        const apps = await res.json();

        if (apps.length === 0) {
            box.innerHTML = "<p class='text-zinc-500'>No applications received.</p>";
            return;
        }

        // Sort latest applications first
        apps.sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));

        apps.forEach(app => {
            let statusColor = "bg-yellow-100 text-yellow-700";
            if(app.status === 'Accepted') statusColor = "bg-green-100 text-green-700";
            if(app.status === 'Rejected') statusColor = "bg-red-100 text-red-700";

            box.innerHTML += `
            <div id="app-card-${app.id}" class="bg-white p-4 rounded-xl shadow space-y-3 transition-all duration-300">
                <div class="flex justify-between items-start">
                    <div>
                        <h4 class="font-bold">${app.applicantName} <span class="text-sm font-normal text-zinc-500">applied for</span> ${app.positionAppliedFor}</h4>
                        <p class="text-sm text-zinc-600">📧 ${app.email} | 📞 ${app.phoneNumber}</p>
                        <p class="text-xs text-zinc-400">Applied: ${new Date(app.appliedAt).toLocaleString()}</p>
                    </div>
                    <span class="status-badge px-2 py-1 text-xs rounded-full ${statusColor}">${app.status}</span>
                </div>
                
                <div class="flex flex-wrap gap-2 items-center bg-zinc-50 p-2 rounded-lg border border-zinc-100 text-sm">
                    <span class="text-zinc-500 font-medium">Resume:</span>
                    <a href="data:${app.cvContentType};base64,${app.cvBase64}" download="${app.cvFileName}" class="text-primary hover:underline flex items-center gap-1">
                        Download ${app.cvFileName}
                    </a>
                </div>

                ${app.status === 'Pending' ? `
                <div class="action-buttons flex gap-2 pt-2 border-t border-zinc-100">
                    <button onclick="updateAppStatus('${app.id}', 'Accepted')" class="px-3 py-1.5 bg-green-500 text-white rounded text-sm hover:bg-green-600">Accept</button>
                    <button onclick="updateAppStatus('${app.id}', 'Rejected')" class="px-3 py-1.5 bg-red-500 text-white rounded text-sm hover:bg-red-600">Reject</button>
                </div>
                ` : ""}
            </div>
            `;
        });
    } catch(e) { console.error(e); }
}

function openAddJobModal() {
    document.getElementById("jobTitle").value = "";
    document.getElementById("jobDescription").value = "";
    document.getElementById("jobSkills").value = "";
    document.getElementById("jobModal").classList.remove("hidden");
    document.getElementById("jobModal").classList.add("flex");
}

function closeJobModal() {
    document.getElementById("jobModal").classList.add("hidden");
    document.getElementById("jobModal").classList.remove("flex");
}

async function saveJobListing() {
    const title = document.getElementById("jobTitle").value;
    const description = document.getElementById("jobDescription").value;
    const requiredSkills = document.getElementById("jobSkills").value;

    if (!title || !description) return window.showAlert("Required Fields", "Title and Description are required");

    const payload = { title, description, requiredSkills };

    const res = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...authHeader()
        },
        body: JSON.stringify(payload)
    });

    if (res.ok) {
        closeJobModal();
        loadAdminJobs();
    } else {
        window.showAlert("Error", "Failed to save job");
    }
}

async function deleteJob(id) {
    if(!(await window.showConfirm("Delete Job", "Delete this job listing?"))) return;
    
    const res = await fetch(`/api/admin/jobs/${id}`, {
        method: "DELETE",
        headers: authHeader()
    });
    
    if (res.ok) {
        const card = document.getElementById(`job-card-${id}`);
        if (card) {
            card.style.opacity = "0";
            card.style.transform = "scale(0.95)";
            setTimeout(() => {
                card.remove();
                if (document.getElementById("adminJobList").children.length === 0) loadAdminJobs();
            }, 300);
        } else {
            loadAdminJobs();
        }
    } else {
        window.showAlert("Error", "Failed to delete job");
    }
}

async function updateAppStatus(id, status) {
    if(!(await window.showConfirm("Update Status", `Mark this application as ${status}?`))) return;

    const res = await fetch(`/api/admin/jobs/applications/${id}/status`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            ...authHeader()
        },
        body: JSON.stringify({ status })
    });

    if (res.ok) {
        const card = document.getElementById(`app-card-${id}`);
        if (card) {
            const badge = card.querySelector(".status-badge");
            if (badge) {
                let statusColor = "bg-yellow-100 text-yellow-700";
                if(status === 'Accepted') statusColor = "bg-green-100 text-green-700";
                if(status === 'Rejected') statusColor = "bg-red-100 text-red-700";
                badge.textContent = status;
                badge.className = `status-badge px-2 py-1 text-xs rounded-full ${statusColor}`;
            }
            const actions = card.querySelector(".action-buttons");
            if (actions) actions.remove();
        } else {
            loadAdminApplications();
        }
    } else {
        window.showAlert("Error", "Failed to update status");
    }
}

/* ===============================
   EXPOSE
================================ */
window.openAddItemModal = openAddItemModal;
window.editMenuItem = editMenuItem;
window.saveMenuItem = saveMenuItem;
window.closeMenuModal = closeMenuModal;
window.deleteMenuItem = deleteMenuItem;
window.openAddJobModal = openAddJobModal;
window.closeJobModal = closeJobModal;
window.saveJobListing = saveJobListing;
window.deleteJob = deleteJob;
window.updateAppStatus = updateAppStatus;

/* ===============================
   COUPONS
================================ */
async function loadCoupons() {
    const box = document.getElementById("couponsList");
    if (!box) return;
    box.innerHTML = "<p class='text-zinc-500'>Loading coupons...</p>";

    try {
        const res = await fetch("/api/coupons", { headers: authHeader() });
        const coupons = await res.json();
        
        if (coupons.length === 0) {
            box.innerHTML = "<p class='text-zinc-500 col-span-3'>No coupons found. Create some!</p>";
            return;
        }

        box.innerHTML = coupons.map(c => `
            <div id="coupon-card-${c.id}" class="bg-white p-5 rounded-2xl shadow-sm border border-zinc-200 flex flex-col justify-between h-full transition-all duration-300 relative overflow-hidden">
                ${c.active ? '<div class="absolute top-0 right-0 w-2 h-full bg-green-500"></div>' : '<div class="absolute top-0 right-0 w-2 h-full bg-zinc-300"></div>'}
                <div>
                    <div class="flex justify-between items-start mb-3">
                        <h4 class="font-black text-xl text-zinc-900 tracking-tight">${c.code}</h4>
                        <span class="text-[10px] font-black px-2 py-1 rounded-md tracking-wider uppercase ${c.active ? 'bg-green-100 text-green-700' : 'bg-zinc-100 text-zinc-500'}">
                            ${c.active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                    </div>
                    <div class="space-y-1 mb-3">
                        <p class="text-sm font-medium text-zinc-600"><span class="text-zinc-400">Discount:</span> ₹${c.discountValue}</p>
                        <p class="text-sm font-medium text-zinc-600"><span class="text-zinc-400">Min Cart:</span> ₹${c.minCartValue}</p>
                        <p class="text-sm font-medium text-zinc-600"><span class="text-zinc-400">Target:</span> <span class="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-xs font-bold uppercase">${c.targetUsers === 'NEW_USERS' ? 'New Users' : 'All Users'}</span></p>
                    </div>
                    ${c.termsAndConditions ? `<p class="text-[11px] text-zinc-400 leading-relaxed italic block tracking-wide">"${c.termsAndConditions}"</p>` : ''}
                </div>
                <div class="mt-5 pt-3 border-t border-zinc-100 flex justify-end gap-2">
                    <button onclick='editCoupon(${JSON.stringify(c).replace(/'/g, "&#39;")})' class="px-4 py-2 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 rounded-xl text-sm font-bold transition-all shadow-sm border border-zinc-200">Edit</button>
                    <button onclick="toggleCouponStatus('${c.id}', ${!c.active})" class="px-4 py-2 ${c.active ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-100' : 'bg-green-50 text-green-600 hover:bg-green-100 border border-green-100'} rounded-xl text-sm font-bold shadow-sm transition-all">
                        ${c.active ? 'Deactivate' : 'Activate'}
                    </button>
                </div>
            </div>
        `).join("");
    } catch(e) {
        console.error(e);
        box.innerHTML = "<p class='text-red-500 col-span-3'>Failed to load coupons.</p>";
    }
}

function openAddCouponModal() {
    document.getElementById("couponId").value = "";
    document.getElementById("couponCode").value = "";
    document.getElementById("couponDiscount").value = "";
    document.getElementById("couponMinCart").value = "";
    document.getElementById("couponTargetUsers").value = "ALL_USERS";
    document.getElementById("couponTerms").value = "";
    document.getElementById("couponActive").checked = true;
    document.getElementById("couponModal").classList.remove("hidden");
    document.getElementById("couponModal").classList.add("flex");
}

function closeCouponModal() {
    document.getElementById("couponModal").classList.add("hidden");
    document.getElementById("couponModal").classList.remove("flex");
}

function editCoupon(c) {
    document.getElementById("couponId").value = c.id;
    document.getElementById("couponCode").value = c.code;
    document.getElementById("couponDiscount").value = c.discountValue;
    document.getElementById("couponMinCart").value = c.minCartValue;
    document.getElementById("couponTargetUsers").value = c.targetUsers || 'ALL_USERS';
    document.getElementById("couponTerms").value = c.termsAndConditions || "";
    document.getElementById("couponActive").checked = c.active;
    document.getElementById("couponModal").classList.remove("hidden");
    document.getElementById("couponModal").classList.add("flex");
}

async function saveCoupon() {
    const id = document.getElementById("couponId").value;
    const code = document.getElementById("couponCode").value.toUpperCase().trim();
    const discountValue = Number(document.getElementById("couponDiscount").value);
    const minCartValue = Number(document.getElementById("couponMinCart").value);
    const targetUsers = document.getElementById("couponTargetUsers").value;
    const termsAndConditions = document.getElementById("couponTerms").value.trim();
    const active = document.getElementById("couponActive").checked;

    if (!code || !discountValue || !minCartValue) {
        window.showAlert("Error", "Code, Discount, and Minimum Cart Value are required.");
        return;
    }

    const payload = {
        id: id || null,
        code, discountValue, minCartValue, targetUsers, termsAndConditions, active, discountType: 'FLAT'
    };

    const res = await fetch("/api/coupons", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...authHeader()
        },
        body: JSON.stringify(payload)
    });

    if (res.ok) {
        closeCouponModal();
        loadCoupons();
    } else {
        const data = await res.json().catch(()=>({}));
        window.showAlert("Error", data.error || "Failed to save coupon.");
    }
}

async function toggleCouponStatus(id, activate) {
    try {
        const res = await fetch("/api/coupons", { headers: authHeader() });
        const coupons = await res.json();
        const c = coupons.find(i => String(i.id) === String(id));
        if (!c) return;

        c.active = activate;

        await fetch("/api/coupons", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...authHeader()
            },
            body: JSON.stringify(c)
        });
        
        loadCoupons();
    } catch(e) { console.error(e); }
}

window.openAddCouponModal = openAddCouponModal;
window.closeCouponModal = closeCouponModal;
window.editCoupon = editCoupon;
window.saveCoupon = saveCoupon;
window.toggleCouponStatus = toggleCouponStatus;