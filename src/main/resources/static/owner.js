let MENU_ITEMS = [];
let LIVE_INVENTORY = [];
let LIVE_ORDERS = [];
let copilotHistory = [];

document.addEventListener("DOMContentLoaded", () => {
    // Auth Check
    const role = localStorage.getItem("userRole");
    if (role !== "OWNER") {
        window.location.href = "/auth.html#login";
        return;
    }

    // Sidebar navigation
    document.querySelectorAll(".nav-item").forEach(tab => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".nav-item").forEach(t => t.classList.remove("active"));
            tab.classList.add("active");

            const target = tab.dataset.tab;
            document.querySelectorAll(".tab-content").forEach(sec => sec.classList.add("hidden"));
            const targetEl = document.getElementById(target);
            if (targetEl) targetEl.classList.remove("hidden");

            // Load specifics
            if (target === "analytics") loadAnalytics();
            if (target === "orders") loadOrders();
            if (target === "tables") loadTables();
            if (target === "inventory") loadInventory();
            if (target === "offers") loadOffers();
            if (target === "menu") loadMenu();
            if (target === "staff") loadStaff();
            
            // Update Topbar Title
            const topTitle = document.getElementById("topbarTitle");
            if (topTitle) topTitle.textContent = tab.innerText.trim();
        });
    });

    setupDragAndDrop();
    loadAnalytics(); // default active
});

function authHeader() {
    return { "Authorization": "Bearer " + localStorage.getItem("jwt") };
}

/* ============================
   SMART ANALYTICS DASHBOARD
============================ */
let rChart, hChart, tChart;

async function loadAnalytics() {
    try {
        const oRes = await fetch("/api/orders", { headers: authHeader() });
        LIVE_ORDERS = await oRes.json();
        if(!Array.isArray(LIVE_ORDERS)) LIVE_ORDERS = [];
    } catch(e) { LIVE_ORDERS = []; }

    try {
        const iRes = await fetch("/api/inventory", { headers: authHeader() });
        LIVE_INVENTORY = await iRes.json();
        if(!Array.isArray(LIVE_INVENTORY)) LIVE_INVENTORY = [];
    } catch(e) { LIVE_INVENTORY = []; }

    const totalRev = LIVE_ORDERS.reduce((s, o) => s + (o.total || 0), 0);
    const totalOrd = LIVE_ORDERS.length;
    const aov = totalOrd ? totalRev / totalOrd : 0;

    // UI Updates
    document.getElementById("statRevenue").textContent = `₹${totalRev.toFixed(0)}`;
    document.getElementById("statOrders").textContent = totalOrd;
    document.getElementById("statAov").textContent = `₹${aov.toFixed(1)}`;
    document.getElementById("topbarDate").textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    // Floor Plan stat deduction
    try {
        const bRes = await fetch("/api/seat-bookings/all", { headers: authHeader() });
        const bookings = await bRes.json();
        let occupiedItems = bookings.filter(b => b.status === 'CONFIRMED' || b.status === 'ACTIVE');
        // Let's pretend each active booking is 1 table (out of 12 max tables)
        document.getElementById("statOccupancy").textContent = Math.min(100, Math.round((occupiedItems.length/12)*100)) + "%";
    } catch(e){}

    // Trigger Puter AI for Insight!
    generateAiInsight(LIVE_ORDERS, LIVE_INVENTORY);

    // Prepare arrays for Charts
    const dailyRevs = {};
    const hourCounts = Array(24).fill(0);
    const itemSales = {};

    LIVE_ORDERS.forEach(o => {
        const d = new Date(o.when);
        const dStr = d.toLocaleDateString();
        dailyRevs[dStr] = (dailyRevs[dStr] || 0) + o.total;
        hourCounts[d.getHours()]++;
        if (o.items) {
            o.items.forEach(it => {
                const name = it.name || "Unknown";
                itemSales[name] = (itemSales[name] || 0) + (it.qty || 1);
            });
        }
    });

    // Chart 1: Timeline
    const dates = Object.keys(dailyRevs).sort((a,b)=> new Date(a)-new Date(b));
    const vals = dates.map(d => dailyRevs[d]);
    if (rChart) rChart.destroy();
    rChart = new Chart(document.getElementById('revenueChart'), {
        type: 'line',
        data: {
            labels: dates.length ? dates : ["No Data"],
            datasets: [{
                label: 'Revenue (₹)',
                data: vals.length ? vals : [0],
                borderColor: '#09090b', backgroundColor: 'rgba(9, 9, 11, 0.05)',
                borderWidth: 2, tension: 0.2, fill: true, pointBackgroundColor: '#ffffff'
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { color: '#f4f4f5' }, ticks: { color: '#71717a' } },
                y: { grid: { color: '#f4f4f5', borderDash: [5, 5] }, ticks: { color: '#71717a' } }
            }
        }
    });

    // Chart 2: Heatmap
    const hours = ['10am','12pm','2pm','4pm','6pm','8pm','10pm','12am'];
    const hmMap = [ hourCounts[10], hourCounts[12], hourCounts[14], hourCounts[16], hourCounts[18], hourCounts[20], hourCounts[22], hourCounts[0] ];
    
    if (hChart) hChart.destroy();
    hChart = new Chart(document.getElementById('heatmapChart'), {
        type: 'bar',
        data: {
            labels: hours,
            datasets: [{
                label: 'Volume', data: hmMap,
                backgroundColor: '#2563eb', borderRadius: 4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { color: '#71717a' } },
                y: { grid: { color: '#f4f4f5' }, ticks: { color: '#71717a' } }
            }
        }
    });

    // Chart 3: Top Items
    const topItems = Object.keys(itemSales).sort((a,b) => itemSales[b] - itemSales[a]).slice(0, 5);
    const topVals = topItems.map(i => itemSales[i]);
    if (tChart) tChart.destroy();
    tChart = new Chart(document.getElementById('topItemsChart'), {
        type: 'doughnut',
        data: {
            labels: topItems.length ? topItems : ["Empty"],
            datasets: [{
                data: topVals.length ? topVals : [1],
                backgroundColor: ['#09090b','#2563eb','#10b981','#eab308','#f43f5e'],
                borderWidth: 2, borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '70%',
            plugins: { legend: { position: 'right', labels: { color: '#52525b', boxWidth: 12 } } }
        }
    });

    // Waitstaff Performance Analytics
    const waiterStats = {};
    LIVE_ORDERS.forEach(o => {
        if(o.userEmail && o.userEmail.includes("DINE_IN") && o.address && o.address.includes("Waiter: ")) {
            const wName = o.address.replace("Waiter: ", "").replace(" [URGENT]", "").trim();
            if(!waiterStats[wName]) waiterStats[wName] = { tables: new Set(), orders: 0, revenue: 0 };
            
            waiterStats[wName].tables.add(o.userEmail);
            waiterStats[wName].orders++;
            waiterStats[wName].revenue += o.total;
        }
    });
    
    // Render Waitstaff Leaderboard
    const wBox = document.getElementById("waiterPerfList");
    if(wBox) {
        if(Object.keys(waiterStats).length === 0) {
            wBox.innerHTML = `<p class="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-6 text-center">No frontline data found.</p>`;
        } else {
            const sorted = Object.entries(waiterStats).sort((a,b) => b[1].revenue - a[1].revenue);
            wBox.innerHTML = sorted.map(([name, stat], idx) => `
                <div class="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex items-center justify-between shadow-sm">
                    <div class="flex items-center gap-4">
                        <div class="w-10 h-10 rounded-[0.8rem] font-black text-white flex items-center justify-center ${idx===0 ? 'bg-gradient-to-br from-primary to-secondary shadow-[0_0_15px_rgba(79,70,229,0.3)]' : 'bg-slate-800'}">
                            ${name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <h4 class="font-bold text-slate-800 leading-tight">${name}</h4>
                            <p class="text-[10px] uppercase font-bold text-slate-500 tracking-widest mt-0.5"><span class="text-indigo-500">${stat.tables.size} Tables</span> • ${stat.orders} Orders</p>
                        </div>
                    </div>
                    <div class="text-right">
                        <p class="font-black text-primary text-xl">₹${stat.revenue.toFixed(0)}</p>
                    </div>
                </div>
            `).join("");
        }
    }
}

// ====== PUTER.JS INTEGRATION AI ======
async function generateAiInsight(orders, inventory) {
    if (!window.puter) return;
    try {
        const prompt = `You are an AI restaurant manager named AURA. Data: ${orders.length} orders total. Inventory levels nominal.
Give me a 1 sentence operational insight. No formatting.`;
        const response = await puter.ai.chat(prompt);
        document.getElementById("aiInsightText").innerText = response?.message?.content || "Operations nominal. Ensure staff is ready for peak hours.";
    } catch(e) {
        document.getElementById("aiInsightText").innerText = "AURA Offline. Dashboard operating manually.";
    }
}

async function sendCopilotMsg() {
    const inputField = document.getElementById("copilotInput");
    const msg = inputField.value.trim();
    if(!msg) return;
    
    const chatBox = document.getElementById("copilotChat");
    chatBox.innerHTML += `
        <div class="flex gap-4 items-start w-3/4 self-end ml-auto flex-row-reverse">
            <div class="bg-primary border border-zinc-800 text-white p-3 rounded-lg rounded-tr-none shadow-sm">
                <p class="text-sm">${msg}</p>
            </div>
        </div>
    `;
    inputField.value = "";
    chatBox.scrollTop = chatBox.scrollHeight;

    if (copilotHistory.length === 0) {
        copilotHistory.push({
            role: "system",
            content: `You are AURA, an AI manager. Context: Orders: ${LIVE_ORDERS.length}. Inventory: ${JSON.stringify(LIVE_INVENTORY.map(i=>({name:i.itemName, qty:i.quantity})))}. 
If asked to add an item to the menu/cart (eg "add pizza for $10"), MUST FIRST ask forIMAGE URL.
Once you have Name, Price, and Image URL, output exactly this on a new line at the end:
[ACTION:ADD_MENU]={"name":"Item", "price":123, "img":"url"}
Do NOT output this until you have all 3.`
        });
    }

    copilotHistory.push({ role: "user", content: msg });
    
    try {
        const response = await puter.ai.chat(copilotHistory);
        let reply = response?.message?.content || "Processing error.";

        const actionMatch = reply.match(/\[ACTION:ADD_MENU\]=(.*)/);
        if(actionMatch) {
            try {
                const actionData = JSON.parse(actionMatch[1].trim());
                await fetch("/api/menu", { 
                    method: "POST", 
                    body: JSON.stringify({...actionData, category: "AI Added", eta: 15, available: true}), 
                    headers: authHeader() 
                });
                reply = reply.replace(actionMatch[0], "").trim();
                reply += `<div class="mt-3 p-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-md text-xs font-semibold">✅ SYSTEM: Added ${actionData.name} to Live Menu</div>`;
                loadMenu();
            } catch(actErr) {}
        }
        
        copilotHistory.push({ role: "assistant", content: reply });
        
        chatBox.innerHTML += `
            <div class="flex gap-3 items-start w-[85%]">
                <div class="w-8 h-8 rounded bg-zinc-100 border border-zinc-300 flex flex-shrink-0 items-center justify-center font-bold text-zinc-600 text-xs shadow-sm">AI</div>
                <div class="bg-white border border-zinc-200 p-3 rounded-lg rounded-tl-none shadow-sm">
                    <div class="text-zinc-800 text-sm leading-relaxed">${reply}</div>
                </div>
            </div>
        `;
        chatBox.scrollTop = chatBox.scrollHeight;
    } catch(e) {
        chatBox.innerHTML += `<div class="text-red-500 text-sm mt-2 text-center">Connection failed.</div>`;
    }
}

/* ============================
   LIVE ORDERS
============================ */
async function loadOrders() {
    const box = document.getElementById("ordersList");
    box.innerHTML = "";
    if (LIVE_ORDERS.length === 0) {
        box.innerHTML = "<p class='text-zinc-500 p-8 border border-dashed rounded-lg text-center'>No active orders.</p>"; return;
    }
    LIVE_ORDERS.forEach(o => {
        box.innerHTML += `
        <div class="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-sm hover:border-zinc-300 transition-colors">
            <div class="p-5 flex flex-col md:flex-row justify-between md:items-center gap-4">
                <div>
                    <div class="flex items-center gap-3 mb-2">
                        <span class="bg-zinc-100 text-zinc-800 border border-zinc-200 text-xs font-bold px-2 py-1 rounded">#${o.id.substring(o.id.length-6)}</span>
                        <span class="text-xs font-medium text-zinc-500">${o.items?.length || 0} ITEMS</span>
                    </div>
                    <p class="font-bold text-zinc-900 text-lg">${o.userEmail}</p>
                    <p class="text-sm text-zinc-500 mt-1">Delivery: ${o.address || 'Standard Routing'}</p>
                </div>
                <div class="flex items-center justify-end gap-6 w-full md:w-auto">
                    <div class="text-right">
                        <p class="text-xs text-zinc-500 font-semibold mb-1 uppercase">Amount Due</p>
                        <span class="text-2xl font-bold text-zinc-900">₹${o.total.toFixed(2)}</span>
                    </div>
                    <div>
                        <select onchange="updateOrderStatus('${o.id}', this.value)" class="bg-zinc-50 border border-zinc-200 rounded-lg px-4 py-2 font-semibold text-zinc-700 text-sm focus:border-black outline-none cursor-pointer hover:bg-zinc-100">
                            <option ${o.status==='PLACED'?'selected':''}>PLACED</option>
                            <option ${o.status==='PREPARING'?'selected':''}>PREPARING</option>
                            <option ${o.status==='OUT_FOR_DELIVERY'?'selected':''}>OUT_FOR_DELIVERY</option>
                            <option ${o.status==='DELIVERED'?'selected':''}>DELIVERED</option>
                        </select>
                    </div>
                </div>
            </div>
        </div>`;
    });
}
async function updateOrderStatus(id, status) {
    await fetch(`/api/orders/${id}`, {
        method: "PUT", headers: { ...authHeader(), "Content-Type":"application/json" },
        body: JSON.stringify({ status })
    });
}

/* ============================
   TABLES & FLOOR PLAN
============================ */
async function loadTables() {
    const box = document.getElementById("liveFloorPlan");
    let html = "";
    
    let tableReservations = [];
    try {
        const res = await fetch("/api/seat-bookings/all", { headers: authHeader() });
        const data = await res.json();
        tableReservations = data.filter(b => b.status === "CONFIRMED" || b.status === "ACTIVE");
    } catch(e){}

    const activeSeats = tableReservations.flatMap(b => b.seats || []);

    for(let i=1; i<=12; i++) {
        let state = "AVAILABLE"; 
        let bg = "bg-emerald-50 text-emerald-700 border-emerald-200"; 
        let dot = "bg-emerald-500";
        
        const handlesSeats = [String((i*2)-1), String(i*2)];
        const isOccupied = handlesSeats.some(s => activeSeats.includes(s));
        
        // RED FOR OCCUPIED
        if (isOccupied) { 
            state = "OCCUPIED"; 
            bg = "bg-rose-50 text-rose-700 border-rose-200"; 
            dot = "bg-rose-500"; 
        }

        html += `
        <div class="relative border-2 ${bg} rounded-xl p-6 flex flex-col items-center justify-center min-h-[140px] shadow-sm cursor-pointer transition-transform hover:-translate-y-1">
            <div class="absolute top-3 right-3 flex h-2 w-2">
              <span class="relative inline-flex rounded-full h-2 w-2 ${dot}"></span>
            </div>
            <div class="text-3xl font-black mb-2 opacity-90">T${i}</div>
            <div class="mt-1 text-xs font-bold uppercase tracking-wide opacity-80">${state}</div>
        </div>
        `;
    }
    box.innerHTML = html;
}

/* ============================
   INVENTORY
============================ */
let iChart;
async function loadInventory() {
    try {
        const res = await fetch("/api/inventory", { headers: authHeader() });
        LIVE_INVENTORY = await res.json();
        if(!Array.isArray(LIVE_INVENTORY)) LIVE_INVENTORY = [];
    } catch(e) {}

    const labels = LIVE_INVENTORY.map(i => i.itemName);
    const dataVals = LIVE_INVENTORY.map(i => i.quantity / 1000); 

    const ctx = document.getElementById('inventoryChart');
    if (iChart) iChart.destroy();
    iChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Qty Remaining (KG)',
                data: dataVals,
                backgroundColor: '#2563eb',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: {
                x: { grid: { display: false }, ticks: { color: '#71717a' } },
                y: { grid: { color: '#e4e4e7' }, ticks: { color: '#71717a' } }
            }
        }
    });

    const alertBox = document.getElementById("inventoryAlertBox");
    alertBox.innerHTML = "";
    LIVE_INVENTORY.forEach(i => {
        if(i.quantity <= i.threshold) {
             alertBox.innerHTML += `
             <div class="flex items-center justify-between p-3 bg-red-50 border border-red-100 rounded-lg">
                 <div>
                     <p class="text-sm font-bold text-red-700">${i.itemName} LOW</p>
                     <p class="text-xs text-red-600 font-medium">Left: ${(i.quantity/1000).toFixed(2)} KG</p>
                 </div>
                 <span class="text-xl">⚠️</span>
             </div>`;
        }
    });
    if(alertBox.innerHTML === "") {
        alertBox.innerHTML = "<p class='text-zinc-500 font-medium text-sm'>No active alerts. All stock is healthy.</p>";
    }
}

/* ============================
   OFFERS MANAGER
============================ */
async function loadOffers() {
    const box = document.getElementById("campaignsBox");
    box.innerHTML = "";
    try {
        const res = await fetch("/api/coupons", { headers: authHeader() });
        const coupons = await res.json();
        
        coupons.forEach(c => {
            const badge = c.onlyNewUsers ? '<span class="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-1 rounded">NEW USERS</span>' : '<span class="bg-zinc-100 text-zinc-700 text-xs font-bold px-2 py-1 rounded">ALL USERS</span>';
            
            box.innerHTML += `
            <div class="bg-white border border-zinc-200 p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow flex flex-col">
                <div class="flex justify-between items-start mb-4">
                    <div class="border border-zinc-300 px-3 py-1 bg-zinc-50 rounded text-sm font-bold uppercase tracking-widest text-zinc-800">${c.code}</div>
                    ${badge}
                </div>
                <h4 class="text-4xl font-black text-zinc-900 mb-2">₹${c.discountAmount}</h4>
                <p class="text-sm text-zinc-600 mb-6 font-medium">${c.description}</p>
                
                <div class="mt-auto pt-4 border-t border-zinc-100 flex items-center justify-between">
                    <span class="text-xs text-secondary font-medium">Min Order: <strong>₹${c.minCartValue}</strong></span>
                    <button onclick="deleteCoupon('${c.id}')" class="text-xs font-bold text-red-600 hover:text-red-700 hover:underline">Revoke</button>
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

function closeCouponModal() { document.getElementById("couponModal").classList.add("hidden"); }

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
    await fetch("/api/coupons", {
        method: "POST", headers: { ...authHeader(),"Content-Type":"application/json" },
        body: JSON.stringify(payload)
    });
    closeCouponModal();
    loadOffers();
}

async function deleteCoupon(id) {
    if(confirm("Confirm campaign deletion?")) {
        await fetch(`/api/coupons/${id}`, { method: "DELETE", headers: authHeader() });
        loadOffers();
    }
}

/* ============================
   MENU & DRAG-AND-DROP
============================ */
async function loadMenu() {
    const box = document.getElementById("menuList");
    const res = await fetch("/api/menu", { headers: authHeader() });
    const items = await res.json();
    MENU_ITEMS = items;
    box.innerHTML = items.map(item => `
        <div class="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-sm hover:shadow flex flex-col group">
            <img src="${item.img}" class="w-full h-40 object-cover border-b border-zinc-100 bg-zinc-50">
            <div class="p-4 flex-1 flex flex-col">
                <h4 class="font-bold text-zinc-900 text-lg leading-tight mb-1">${item.name}</h4>
                <p class="text-sm font-semibold text-accent mb-4">₹${item.price} <span class="text-zinc-400 font-medium ml-2 text-xs uppercase">${item.category}</span></p>
                <div class="mt-auto flex justify-end">
                    <button onclick="editMenuItem('${item.id}')" class="px-4 py-1.5 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-sm font-medium transition cursor-pointer">Edit</button>
                </div>
            </div>
        </div>
    `).join("");
}

// Drag & Drop Init
function setupDragAndDrop() {
    const dropZone = document.getElementById("dropZone");
    const fileInput = document.getElementById("fileInput");
    const preview = document.getElementById("imagePreview");
    const b64Data = document.getElementById("menuImage");

    if(!dropZone) return;

    function handleFile(file) {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            preview.src = e.target.result;
            preview.classList.remove("hidden");
            b64Data.value = e.target.result;
            dropZone.classList.add("border-solid", "border-black");
        }
        reader.readAsDataURL(file);
    }

    dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
        if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener("change", (e) => {
        if (e.target.files.length) handleFile(e.target.files[0]);
    });
}

function openAddItemModal() {
    document.getElementById("menuModalTitle").textContent = "Add New Dish";
    document.getElementById("menuItemId").value = "";
    document.getElementById("menuName").value = "";
    document.getElementById("menuCategory").value = "";
    document.getElementById("menuPrice").value = "";
    document.getElementById("menuImage").value = "";
    document.getElementById("menuEta").value = "15";
    document.getElementById("imagePreview").classList.add("hidden");
    document.getElementById("imagePreview").src = "";
    document.getElementById("menuModal").classList.remove("hidden");
}
function editMenuItem(id) {
    const item = MENU_ITEMS.find(i => String(i.id) === String(id));
    if(!item) return;
    document.getElementById("menuModalTitle").textContent = "Edit Dish";
    document.getElementById("menuItemId").value = item.id;
    document.getElementById("menuName").value = item.name;
    document.getElementById("menuCategory").value = item.category;
    document.getElementById("menuPrice").value = item.price;
    document.getElementById("menuImage").value = item.img;
    document.getElementById("menuEta").value = item.eta || 15;
    
    if(item.img) {
        document.getElementById("imagePreview").src = item.img;
        document.getElementById("imagePreview").classList.remove("hidden");
    }
    
    document.getElementById("menuModal").classList.remove("hidden");
}
function closeMenuModal() { document.getElementById("menuModal").classList.add("hidden"); }

/* ============================
   STAFF MANAGEMENT
============================ */
function loadStaff() {
    const staffDb = JSON.parse(localStorage.getItem("urban_staff") || "[]");
    
    const waiters = staffDb.filter(s => s.role === 'WAITER');
    const kitchen = staffDb.filter(s => s.role === 'KITCHEN');
    
    document.getElementById("waiterList").innerHTML = waiters.map(w => 
        `<div class="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl">
            <div>
                <p class="font-bold text-slate-800">${w.name}</p>
                <p class="text-xs text-slate-500 font-medium">${w.email}</p>
            </div>
            <button onclick="removeStaff('${w.email}')" class="text-xs font-bold text-red-500 hover:text-red-700">Revoke</button>
        </div>`
    ).join("") || `<p class="text-xs text-slate-400 italic">No waiters registered.</p>`;

    document.getElementById("kitchenList").innerHTML = kitchen.map(k => 
        `<div class="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl">
            <div>
                <p class="font-bold text-slate-800">${k.name}</p>
                <p class="text-xs text-slate-500 font-medium">${k.email}</p>
            </div>
            <button onclick="removeStaff('${k.email}')" class="text-xs font-bold text-red-500 hover:text-red-700">Revoke</button>
        </div>`
    ).join("") || `<p class="text-xs text-slate-400 italic">No kitchen staff registered.</p>`;
}

function openStaffModal() {
    document.getElementById("staffName").value = "";
    document.getElementById("staffEmail").value = "";
    document.getElementById("staffPass").value = "";
    document.getElementById("staffModal").classList.remove("hidden");
}

function closeStaffModal() {
    document.getElementById("staffModal").classList.add("hidden");
}

function saveStaff() {
    const name = document.getElementById("staffName").value.trim();
    const email = document.getElementById("staffEmail").value.trim();
    const role = document.getElementById("staffRole").value;
    const pass = document.getElementById("staffPass").value;
    
    if(!name || !email || !pass) return alert("All fields required");
    
    const staffDb = JSON.parse(localStorage.getItem("urban_staff") || "[]");
    if(staffDb.find(s => s.email === email)) return alert("Email already exists");
    
    staffDb.push({ name, email, role, pass });
    localStorage.setItem("urban_staff", JSON.stringify(staffDb));
    
    closeStaffModal();
    loadStaff();
}

function removeStaff(email) {
    if(!confirm("Remove staff access?")) return;
    let staffDb = JSON.parse(localStorage.getItem("urban_staff") || "[]");
    staffDb = staffDb.filter(s => s.email !== email);
    localStorage.setItem("urban_staff", JSON.stringify(staffDb));
    loadStaff();
}

async function saveMenuItem() {
    const id = document.getElementById("menuItemId").value;
    const body = {
        name: document.getElementById("menuName").value,
        category: document.getElementById("menuCategory").value,
        price: Number(document.getElementById("menuPrice").value),
        img: document.getElementById("menuImage").value, 
        eta: Number(document.getElementById("menuEta").value),
        available: document.getElementById("menuAvailable").checked
    };
    await fetch(id ? `/api/menu/${id}` : "/api/menu", {
        method: id ? "PUT":"POST", headers: { ...authHeader(),"Content-Type":"application/json" },
        body: JSON.stringify(body)
    });
    closeMenuModal();
    loadMenu();
}

function logout() {
    localStorage.clear();
    window.location.href = "/auth.html";
}