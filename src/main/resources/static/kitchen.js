// kitchen.js
let KITCHEN_ORDERS = [];
let FETCH_INTERVAL;

document.addEventListener("DOMContentLoaded", () => {
    fetchOrders();
    FETCH_INTERVAL = setInterval(fetchOrders, 3000); // Polling every 3s
    
    // Start Clock
    setInterval(() => {
        document.getElementById("clockDisplay").textContent = new Date().toLocaleTimeString('en-US', { hour12: false });
    }, 1000);
});

let soundEnabled = false;
function toggleSound() {
    soundEnabled = !soundEnabled;
    const btn = document.getElementById("soundBtn");
    btn.textContent = soundEnabled ? "🔊 Audio ON" : "🔇 Audio OFF";
    btn.classList.toggle("bg-emerald-600", soundEnabled);
    btn.classList.toggle("bg-slate-800", !soundEnabled);
}

function playBeep() {
    if(!soundEnabled) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
}

async function fetchOrders() {
    try {
        const res = await fetch("/api/orders");
        const allOrders = await res.json();
        
        // Filter only Dine-In orders
        const newOrders = allOrders.filter(o => typeof o.userEmail === 'string' && o.userEmail.includes("DINE_IN"));
        
        // Check if new incoming orders exist (for sound)
        const currentPending = newOrders.filter(o => o.status === 'PLACED').length;
        const oldPending = KITCHEN_ORDERS.filter(o => o.status === 'PLACED').length;
        if(currentPending > oldPending) playBeep();
        
        KITCHEN_ORDERS = newOrders;
        renderKanban();
    } catch(e) {}
}

function renderKanban() {
    const colPending = document.getElementById("colPending");
    const colPrep = document.getElementById("colPrep");
    const colReady = document.getElementById("colReady");
    
    let pendingHtml = "", prepHtml = "", readyHtml = "";
    let urgentCount = 0;
    
    const now = new Date();
    
    // Sort logic: Urgent first, then oldest
    KITCHEN_ORDERS.sort((a,b) => {
        const aUrg = a.address && a.address.includes("[URGENT]") ? 1 : 0;
        const bUrg = b.address && b.address.includes("[URGENT]") ? 1 : 0;
        if(aUrg !== bUrg) return bUrg - aUrg; 
        return new Date(a.when) - new Date(b.when);
    });

    KITCHEN_ORDERS.forEach(order => {
        // Table Number Extraction
        const tableMatch = order.userEmail.match(/TABLE_(\d+)/);
        const tableNo = tableMatch ? tableMatch[1] : "?";
        
        // Waiter Extraction
        const waiterName = order.address ? order.address.replace("Waiter: ", "").replace(" [URGENT]", "") : "Unknown";
        
        // Time diff
        const orderTime = new Date(order.when);
        const diffMins = Math.floor((now - orderTime) / 60000);
        
        const isManuallyUrgent = order.address && order.address.includes("[URGENT]");
        let isUrgent = diffMins > 15 || isManuallyUrgent;
        if(isUrgent && order.status !== 'DELIVERED') urgentCount++;
        
        const cardHtml = `
            <div class="order-card p-4 ${isUrgent ? 'pulse-urgent' : ''} ${isManuallyUrgent ? '!border-rose-500 !bg-rose-950/40 shadow-[0_0_15px_rgba(244,63,94,0.6)]' : ''}">
                <div class="flex justify-between items-center mb-3">
                    <span class="bg-black text-white px-3 py-1 rounded font-black text-lg flex items-center gap-2">T${tableNo} ${isManuallyUrgent ? '<span class="text-rose-500">🔥 URGENT</span>' : ''}</span>
                    <span class="text-xs font-bold text-slate-400 bg-slate-800 px-2 py-0.5 rounded">${diffMins}m ago</span>
                </div>
                
                <div class="text-xs text-slate-400 mb-3 border-b border-slate-700 pb-2">
                    Waitstaff: <span class="text-slate-200 font-bold">${waiterName}</span>
                </div>

                <ul class="space-y-2 mb-4">
                    ${order.items.map(item => {
                        let name = item.name;
                        let notes = "";
                        if(name.includes("(Notes:")) {
                            const parts = name.split("(Notes:");
                            name = parts[0].trim();
                            notes = parts[1].replace(")", "").trim();
                        }
                        return `
                        <li class="flex flex-col">
                            <span class="font-bold text-sm text-slate-200">${item.qty}x ${name}</span>
                            ${notes ? `<span class="text-[10px] text-amber-500 font-bold bg-amber-500/10 px-1 mt-0.5 rounded self-start">⚠ ${notes}</span>` : ''}
                        </li>
                        `;
                    }).join("")}
                </ul>
                
                <div class="mt-auto pt-3 border-t border-slate-700 flex gap-2">
                    ${order.status === 'PLACED' ? 
                        `<button onclick="updateStatus('${order.id}', 'PREPARING')" class="flex-1 bg-prep hover:bg-blue-400 text-white font-bold py-2 rounded text-sm transition">Accept & Cook</button>` 
                    : ''}
                    
                    ${order.status === 'PREPARING' ? 
                        `<button onclick="updateStatus('${order.id}', 'OUT_FOR_DELIVERY')" class="flex-1 bg-ready hover:bg-green-400 text-white font-bold py-2 rounded text-sm transition">Mark Ready</button>` 
                    : ''}
                    
                    ${order.status === 'OUT_FOR_DELIVERY' ? 
                        `<div class="flex-1 text-center bg-ready/20 text-ready font-bold py-2 rounded text-sm">Awaiting Pickup</div>
                         <button onclick="updateStatus('${order.id}', 'DELIVERED')" class="bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold px-3 py-2 rounded text-xs transition">Dismiss</button>` 
                    : ''}
                </div>
            </div>
        `;

        if(order.status === 'PLACED') pendingHtml += cardHtml;
        else if(order.status === 'PREPARING') prepHtml += cardHtml;
        else if(order.status === 'OUT_FOR_DELIVERY') readyHtml += cardHtml;
    });

    // Populate columns
    colPending.innerHTML = pendingHtml || `<div class="text-center text-slate-500 text-sm mt-10">No pending orders</div>`;
    colPrep.innerHTML = prepHtml || `<div class="text-center text-slate-500 text-sm mt-10">No orders cooking</div>`;
    colReady.innerHTML = readyHtml || `<div class="text-center text-slate-500 text-sm mt-10">No ready orders</div>`;

    // Update Counts
    const activeLength = KITCHEN_ORDERS.filter(o => o.status !== 'DELIVERED').length;
    document.getElementById("totalActiveDisplay").textContent = activeLength;
    document.getElementById("totalUrgentDisplay").textContent = urgentCount;
    
    document.getElementById("countPending").textContent = KITCHEN_ORDERS.filter(o => o.status === 'PLACED').length;
    document.getElementById("countPrep").textContent = KITCHEN_ORDERS.filter(o => o.status === 'PREPARING').length;
    document.getElementById("countReady").textContent = KITCHEN_ORDERS.filter(o => o.status === 'OUT_FOR_DELIVERY').length;
}

async function updateStatus(id, status) {
    try {
        await fetch(`/api/orders/${id}`, {
            method: "PUT",
            headers: { 
                "Content-Type": "application/json",
                "Authorization": "Bearer " + localStorage.getItem("jwt") // In case auth is needed
            },
            body: JSON.stringify({ status: status })
        });
        fetchOrders();
    } catch(e) {}
}
