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

async function fetchOrders() {
    try {
        const res = await fetch("/api/dine-in");
        const newOrders = await res.json();
        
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
            <div class="order-card relative p-0 overflow-hidden ${isUrgent ? 'pulse-urgent' : ''} ${isManuallyUrgent ? '!border-rose-500 shadow-[0_4px_20px_rgba(244,63,94,0.3)]' : 'shadow-sm'}">
                ${isManuallyUrgent ? '<div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-500 to-red-600"></div>' : ''}
                
                <div class="p-5">
                    <div class="flex justify-between items-start mb-4">
                        <div>
                            <span class="bg-rose-100 text-rose-800 px-4 py-1.5 rounded-full font-black text-xl flex items-center gap-2 shadow-sm border border-rose-200">Table ${tableNo}</span>
                            <p class="text-xs text-slate-500 mt-2 font-bold uppercase tracking-widest flex items-center gap-1">Waitstaff: <span class="text-slate-800">${waiterName}</span></p>
                        </div>
                        <div class="flex flex-col items-end gap-2">
                            <span class="${isUrgent ? 'text-red-600 bg-red-50 border-red-200' : 'text-slate-500 bg-slate-50 border-slate-200'} text-xs font-black px-2.5 py-1 rounded-md border">${diffMins}m ago</span>
                            ${isManuallyUrgent ? '<span class="text-[10px] font-black text-white bg-rose-500 px-2 py-0.5 rounded shadow-sm animate-pulse tracking-widest">URGENT</span>' : ''}
                        </div>
                    </div>

                    <div class="space-y-3 mb-5 mt-4 min-h-[100px]">
                        ${order.items.map(item => {
                            let name = item.name;
                            let notes = "";
                            if(name.includes("(Notes:")) {
                                const parts = name.split("(Notes:");
                                name = parts[0].trim();
                                notes = parts[1].replace(")", "").trim();
                            }
                            return `
                            <div class="flex items-start gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100 relative group overflow-hidden">
                                <div class="w-8 h-8 rounded-lg bg-white border border-slate-200 flex flex-shrink-0 items-center justify-center font-black text-rose-600 text-lg shadow-sm">${item.qty}</div>
                                <div class="flex flex-col">
                                    <span class="font-bold text-base text-slate-800 leading-tight">${name}</span>
                                    ${notes ? `<span class="text-[11px] text-amber-700 font-bold bg-amber-100 border border-amber-200 px-2 py-1 mt-1.5 rounded-md self-start flex items-center gap-1 shadow-sm">Notes: ${notes}</span>` : ''}
                                </div>
                            </div>
                            `;
                        }).join("")}
                    </div>
                </div>
                
                <div class="mt-auto px-5 pb-5 pt-4 bg-slate-50/80 border-t border-slate-100 flex gap-3">
                    ${order.status === 'PLACED' ? 
                        `<button onclick="updateStatus('${order.id}', 'PREPARING')" class="w-full bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 text-white shadow-lg shadow-rose-500/30 font-black py-4 rounded-xl text-base transition-all active:scale-95 flex items-center justify-center gap-2">Start Cooking</button>` 
                    : ''}
                    
                    ${order.status === 'PREPARING' ? 
                        `<button onclick="updateStatus('${order.id}', 'OUT_FOR_DELIVERY')" class="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white shadow-lg shadow-emerald-500/30 font-black py-4 rounded-xl text-base transition-all active:scale-95 flex items-center justify-center gap-2">Mark as Ready</button>` 
                    : ''}
                    
                    ${order.status === 'OUT_FOR_DELIVERY' ? 
                        `<div class="w-full text-center bg-emerald-50 border-2 border-dashed border-emerald-300 text-emerald-600 font-black py-3 rounded-xl text-base flex items-center justify-center gap-2">Waiting on Waiter</div>` 
                    : ''}
                </div>
            </div>
        `;

        // We only show un-delivered orders
        if(order.status === 'PLACED') pendingHtml += cardHtml;
        else if(order.status === 'PREPARING') prepHtml += cardHtml;
        else if(order.status === 'OUT_FOR_DELIVERY') readyHtml += cardHtml;
    });

    // Populate columns
    colPending.innerHTML = pendingHtml || `<div class="text-center text-slate-400 text-sm mt-10 font-bold">No pending orders</div>`;
    colPrep.innerHTML = prepHtml || `<div class="text-center text-slate-400 text-sm mt-10 font-bold">No orders cooking</div>`;
    colReady.innerHTML = readyHtml || `<div class="text-center text-slate-400 text-sm mt-10 font-bold">No ready orders</div>`;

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
        await fetch(`/api/dine-in/${id}`, {
            method: "PUT",
            headers: { 
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ status: status })
        });
        fetchOrders();
    } catch(e) {}
}
