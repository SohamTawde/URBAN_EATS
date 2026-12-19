// One board for the waiter workspace and the standalone kitchen display.
const kitchenBoard = (() => {
    const host = document.getElementById("kitchen");
    const stages = [
        ["PLACED", "Pending", "Start cooking"],
        ["PREPARING", "Cooking", "Mark as ready"],
        ["OUT_FOR_DELIVERY", "Ready", "Waiting for pickup"]
    ];
    const cards = new Map();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = document.getElementById("serviceState");
    let timer, clock, generation = 0;
    host.innerHTML = '<div class="summary"><h1>Kitchen</h1><span>Active <b id="totalActiveDisplay">0</b></span><span>Urgent <b id="totalUrgentDisplay">0</b></span><time id="clockDisplay"></time></div><div id="kanbanBoard"></div>';
    const board = host.querySelector("#kanbanBoard");
    const columns = stages.map(([, name]) => {
        const lane = document.createElement("section");
        lane.innerHTML = '<h2>' + name + '<b>0</b></h2><div class="tickets"></div><p class="empty">Checking tickets…</p>';
        board.append(lane);
        return lane;
    });
    function state(ok) {
        connection.dataset.online = ok;
        connection.textContent = ok ? "Connected" : "Offline · retrying";
    }
    function makeCard(order, stage) {
        const card = document.createElement("article");
        card.innerHTML = '<div class="ticketTitle"><h3></h3><time></time></div><small></small><ul></ul>';
        const table = order.userEmail?.match(/TABLE_(\d+)/)?.[1];
        card.querySelector("h3").textContent = table ? "Table " + table : "Order " + String(order.id).slice(-4);
        card.querySelector("small").textContent = (order.address || "").replace(" [URGENT]", "");
        for (const item of order.items || []) {
            const row = document.createElement("li");
            const [name, legacy] = String(item.name).split("(Notes:");
            const notes = item.specialInstructions || legacy;
            row.innerHTML = "<b></b><span></span>";
            row.firstChild.textContent = item.qty;
            row.lastChild.textContent = name;
            if (notes) {
                const note = document.createElement("em");
                note.textContent = notes.replace(/\)$/, "").trim();
                row.lastChild.append(note);
            }
            card.querySelector("ul").append(row);
        }
        const next = stages[stage + 1];
        const action = document.createElement(next ? "button" : "p");
        action.textContent = stages[stage][2];
        if (next) action.onclick = async () => {
            action.disabled = true;
            action.textContent = "Updating…";
            try {
                const response = await staffFetch("/api/dine-in/" + encodeURIComponent(order.id), {
                    method: "PUT", headers: {"Content-Type":"application/json"},
                    body: JSON.stringify({status:next[0]})
                });
                if (!response.ok) throw Error();
                await refresh();
            } catch {
                state(false);
                action.textContent = "Retry update";
            } finally {
                action.disabled = false;
                if (action.textContent === "Updating…") action.textContent = stages[stage][2];
            }
        };
        card.append(action);
        return card;
    }
    function render(orders) {
        const positions = new Map();
        for (const [id, entry] of cards) positions.set(id, entry.node.getBoundingClientRect());
        const now = Date.now();
        const queue = orders.map(order => {
            const stage = stages.findIndex(([key]) => key === order.status);
            const age = Math.max(0, Math.floor((now - Date.parse(order.when)) / 60000)) || 0;
            return {order, stage, age, urgent: age > 15 || !!order.address?.includes("[URGENT]")};
        }).filter(t => t.stage >= 0).sort((a,b) => b.urgent - a.urgent || b.age - a.age);
        const live = new Set(queue.map(t => t.order.id));
        for (const [id, entry] of cards) {
            if (!live.has(id)) {
                entry.node.remove();
                cards.delete(id);
            }
        }
        const counts = [0,0,0];
        for (const {order,stage,age,urgent} of queue) {
            const key = JSON.stringify([stage,order.address,order.items,order.userEmail]);
            let entry = cards.get(order.id);
            if (entry?.key !== key) {
                entry?.node.remove();
                entry = {key, node:makeCard(order,stage)};
                cards.set(order.id,entry);
            }
            const node = entry.node;
            node.classList.toggle("urgent",urgent);
            node.querySelector("time").textContent = (urgent ? "Urgent · " : "") + age + " min";
            const list = columns[stage].querySelector(".tickets");
            const at = list.children[counts[stage]++];
            if (at !== node) list.insertBefore(node, at || null);
        }
        columns.forEach((lane,i) => {
            lane.querySelector("h2 b").textContent = counts[i];
            lane.querySelector(".empty").textContent = ["No pending orders","Nothing cooking","No orders ready"][i];
            lane.querySelector(".empty").hidden = !!counts[i];
        });
        host.querySelector("#totalActiveDisplay").textContent = queue.length;
        host.querySelector("#totalUrgentDisplay").textContent = queue.filter(t => t.urgent).length;
        if (reduced.matches) return;
        for (const [id,{node}] of cards) {
            const prev = positions.get(id);
            const rect = node.getBoundingClientRect();
            const dx = prev ? prev.left - rect.left : 0;
            const dy = prev ? prev.top - rect.top : 16;
            if (dx || dy) node.animate([
                {translate:dx+"px "+dy+"px",opacity:prev ? 1 : 0},
                {translate:"0 0",opacity:1}
            ], {duration:360,easing:"cubic-bezier(.2,.75,.25,1)"});
        }
    }
    async function refresh() {
        if (host.hidden) return;
        const run = ++generation;
        clearTimeout(timer);
        try {
            const res = await staffFetch("/api/dine-in");
            if (!res.ok) throw Error();
            const orders = await res.json();
            if (run !== generation) return;
            render(orders);
            state(true);
        } catch {
            if (run === generation) state(false);
        } finally {
            if (run === generation) timer = setTimeout(refresh,3000);
        }
    }
    function setActive(active) {
        generation++;
        clearTimeout(timer);
        clearInterval(clock);
        if (!active) return;
        const tick = () => host.querySelector("time").textContent = new Date().toLocaleTimeString("en-GB");
        tick();
        clock = setInterval(tick,1000);
        refresh();
    }
    setActive(!host.hidden);
    return {setActive};
})();
