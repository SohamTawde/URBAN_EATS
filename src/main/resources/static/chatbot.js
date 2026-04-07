const chatBoxTemplate = `
<div id="urbanEatsChatbot" class="fixed bottom-6 right-6 z-50 flex flex-col items-end">
    <!-- Chat Button -->
    <button id="chatbotToggleBtn" class="bg-primary hover:bg-rose-700 text-white rounded-full w-14 h-14 flex items-center justify-center shadow-lg transition-transform hover:scale-105">
        <svg xmlns="http://www.w3.org/2001/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
    </button>

    <!-- Chat Window -->
    <div id="chatbotWindow" class="hidden mb-4 w-80 sm:w-96 bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col h-[500px]">
        
        <!-- Header -->
        <div class="bg-primary text-white p-4 flex justify-between items-center">
            <div class="flex items-center gap-2">
                <div class="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-xs font-bold">AI</div>
                <div>
                    <h3 class="font-bold leading-tight" id="chatbotTitle">Urban Eats Assistant</h3>
                    <p class="text-xs text-white/80">Online</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button id="chatbotClearBtn" class="text-white/80 hover:text-white" title="Clear Chat">
                    <svg xmlns="http://www.w3.org/2001/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
                <button id="chatbotCloseBtn" class="text-white/80 hover:text-white" title="Close">
                    <svg xmlns="http://www.w3.org/2001/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        </div>

        <!-- Messages Area -->
        <div id="chatbotMessages" class="flex-1 p-4 overflow-y-auto bg-zinc-50 dark:bg-zinc-950 space-y-4 text-sm">
            <!-- Messages will appear here -->
        </div>

        <!-- Quick Actions (Customer Only) -->
        <div id="chatbotQuickActions" class="px-4 pb-2 bg-zinc-50 dark:bg-zinc-950 flex flex-wrap gap-2 hidden">
            <button class="chat-quick-btn text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors">Burgers</button>
            <button class="chat-quick-btn text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors">Pizza</button>
            <button class="chat-quick-btn text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors">Today's Specials</button>
        </div>

        <!-- Input Area -->
        <div class="p-4 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800">
            <form id="chatbotForm" class="flex gap-2 relative">
                <input type="text" id="chatbotInput" class="flex-1 border bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white rounded-full px-4 py-2 outline-none focus:ring-2 focus:ring-primary text-sm" placeholder="Type a message..." autocomplete="off">
                <button type="submit" class="bg-primary hover:bg-rose-700 text-white rounded-full w-10 h-10 flex items-center justify-center shrink-0 transition-colors">
                    <svg xmlns="http://www.w3.org/2001/svg" class="h-5 w-5 ml-1" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                    </svg>
                </button>
            </form>
        </div>
    </div>
</div>
`;

class UrbanEatsChatbot {
    constructor() {
        this.context = window.location.pathname.includes('owner') ? 'owner' : 'customer';
        this.history = [];
        this.init();
    }

    saveHistory() {
        localStorage.setItem(`chatbotHistory_${this.context}`, JSON.stringify(this.history));
    }

    init() {
        // Inject HTML
        document.body.insertAdjacentHTML('beforeend', chatBoxTemplate);

        // Elements
        this.container = document.getElementById('urbanEatsChatbot');
        this.toggleBtn = document.getElementById('chatbotToggleBtn');
        this.closeBtn = document.getElementById('chatbotCloseBtn');
        this.clearBtn = document.getElementById('chatbotClearBtn');
        this.window = document.getElementById('chatbotWindow');
        this.form = document.getElementById('chatbotForm');
        this.input = document.getElementById('chatbotInput');
        this.messages = document.getElementById('chatbotMessages');
        this.quickActions = document.getElementById('chatbotQuickActions');
        this.title = document.getElementById('chatbotTitle');

        // Setup Context
        if (this.context === 'owner') {
            this.title.textContent = 'Owner Assistant';
            // Primary color for owner might be orange/primary instead of rose
            this.toggleBtn.classList.replace('bg-primary', 'bg-orange-500');
            this.toggleBtn.classList.replace('hover:bg-rose-700', 'hover:bg-orange-600');
            document.querySelector('#chatbotWindow .bg-primary').classList.replace('bg-primary', 'bg-orange-500');
            document.querySelector('#chatbotForm button').classList.replace('bg-primary', 'bg-orange-500');
            document.querySelector('#chatbotForm button').classList.replace('hover:bg-rose-700', 'hover:bg-orange-600');
        } else {
            this.quickActions.classList.remove('hidden');
        }

        // Event Listeners
        this.toggleBtn.addEventListener('click', () => this.toggleWindow());
        this.closeBtn.addEventListener('click', () => this.toggleWindow(false));
        this.clearBtn.addEventListener('click', () => this.clearChat());
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
        
        // Quick Action Listeners
        document.querySelectorAll('.chat-quick-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.input.value = btn.textContent;
                this.form.dispatchEvent(new Event('submit'));
            });
        });

        // Load History or Initial Greeting
        const savedHistory = localStorage.getItem(`chatbotHistory_${this.context}`);
        if (savedHistory) {
            try {
                this.history = JSON.parse(savedHistory);
            } catch (e) {
                this.history = [];
            }
        }

        if (this.history && this.history.length > 0) {
            this.history.forEach(msg => {
                this.addMessage(msg.content, msg.role === 'user');
            });
        } else {
            this.sendGreeting();
        }
    }

    toggleWindow(forceState) {
        const isHidden = this.window.classList.contains('hidden');
        const show = forceState !== undefined ? forceState : isHidden;
        
        if (show) {
            this.window.classList.remove('hidden');
            this.toggleBtn.classList.add('hidden');
            this.input.focus();
        } else {
            this.window.classList.add('hidden');
            this.toggleBtn.classList.remove('hidden');
        }
    }

    clearChat() {
        if (confirm("Are you sure you want to clear the chat history?")) {
            this.history = [];
            this.saveHistory();
            this.messages.innerHTML = '';
            this.sendGreeting();
        }
    }

    addMessage(text, isUser = false) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'}`;
        
        const innerDiv = document.createElement('div');
        innerDiv.className = `max-w-[80%] rounded-2xl px-4 py-2 ${
            isUser 
                ? 'bg-primary text-white rounded-br-none' 
                : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-bl-none'
        }`;
        
        // Check if context is owner to fix user message color to orange-500
        if(isUser && this.context === 'owner') {
            innerDiv.classList.replace('bg-primary', 'bg-orange-500');
            innerDiv.classList.add('text-white');
        }

        innerDiv.innerHTML = this.formatMessage(text);
        
        msgDiv.appendChild(innerDiv);
        this.messages.appendChild(msgDiv);
        this.messages.scrollTop = this.messages.scrollHeight;
    }

    addTypingIndicator() {
        const id = 'typing-' + Date.now();
        const msgDiv = document.createElement('div');
        msgDiv.id = id;
        msgDiv.className = 'flex justify-start';
        msgDiv.innerHTML = `
            <div class="bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl rounded-bl-none px-4 py-3 flex gap-1 items-center">
                <div class="w-2 h-2 bg-zinc-400 rounded-full animate-bounce" style="animation-delay: 0ms"></div>
                <div class="w-2 h-2 bg-zinc-400 rounded-full animate-bounce" style="animation-delay: 150ms"></div>
                <div class="w-2 h-2 bg-zinc-400 rounded-full animate-bounce" style="animation-delay: 300ms"></div>
            </div>
        `;
        this.messages.appendChild(msgDiv);
        this.messages.scrollTop = this.messages.scrollHeight;
        return id;
    }

    removeTypingIndicator(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    formatMessage(text) {
        // Formatter to handle bold, bullet points, and newlines
        let formatted = text
            .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-primary">$1</strong>')
            .replace(/\n/g, '<br/>');
        return formatted;
    }

    sendGreeting() {
        if (this.context === 'owner') {
            this.addMessage("Welcome back! How can I assist you today?");
        } else {
            this.addMessage("Hey there! Welcome to Urban Eats. What would you like today?");
        }
    }

    async handleSubmit(e) {
        e.preventDefault();
        const text = this.input.value.trim();
        if (!text) return;

        // Add User Message
        this.addMessage(text, true);
        this.input.value = '';

        // Add Typing
        const typingId = this.addTypingIndicator();

        try {
            // Check if puter is loaded
            if (typeof puter === 'undefined') {
                throw new Error("Puter SDK is not loaded.");
            }

            let systemPrompt = "";

            if (this.context === 'owner') {
                let ownerMenuContext = (typeof MENU_ITEMS !== 'undefined' ? MENU_ITEMS : []);
                if (ownerMenuContext.length === 0 && typeof window.PRODUCTS !== 'undefined') {
                    ownerMenuContext = window.PRODUCTS;
                }
                const menuStr = ownerMenuContext.map(p => `${p.name} (\u20b9${p.price}) [ID: ${p.id}]${p.customizations && p.customizations.length ? ' [Customizable]' : ''}`).join(", ");

                let analyticsStr = "Loading...";
                let ordersStr  = "Loading...";
                let resvStr    = "Loading...";
                let feedStr    = "Loading...";
                let coinsStr   = "Loading...";

                try {
                    const authH = { "Authorization": "Bearer " + localStorage.getItem("jwt") };
                    const [ordersRes, resvRes, feedRes] = await Promise.all([
                        fetch("/api/orders", { headers: authH }),
                        fetch("/api/seat-bookings/all", { headers: authH }),
                        fetch("/api/feedback/all", { headers: authH })
                    ]);

                    if (ordersRes.ok) {
                        const orders = await ordersRes.json();
                        const totalRev = orders.reduce((s, o) => s + (o.total || 0), 0);
                        const totalCoinsEarned  = orders.reduce((s, o) => s + (o.coinsEarned  || 0), 0);
                        const totalCoinsRedeemed = orders.reduce((s, o) => s + (o.coinsRedeemed || 0), 0);
                        const pendingOrders = orders.filter(o => o.status === 'Pending').length;
                        analyticsStr = `Total Revenue \u20b9${totalRev.toFixed(0)}, Total Orders ${orders.length}, Pending ${pendingOrders}, Coins Issued ${totalCoinsEarned}, Coins Redeemed ${totalCoinsRedeemed}`;
                        // latest 5 orders (already sorted by server)
                        ordersStr = orders.slice(0, 5).map(o => `#${o.id ? o.id.slice(-6) : '?'}: \u20b9${o.total} | ${o.status} | ${o.userEmail} | ${o.when ? new Date(o.when).toLocaleString('en-IN') : 'N/A'}`).join(" || ");
                    }
                    if (resvRes.ok) {
                        const resvs = await resvRes.json();
                        resvStr = resvs.slice(0, 5).map(r => `#${r.id ? r.id.slice(-6) : '?'}: ${r.date} ${r.time} - ${r.seats ? r.seats.length : 0} seats (${r.status}) by ${r.userEmail}`).join(" || ");
                    }
                    if (feedRes.ok) {
                        const feeds = await feedRes.json();
                        feedStr = feeds.slice(0, 5).map(f => `${f.rating ? f.rating + '/5 \u2b50 ' : ''}"${f.message}" by ${f.userEmail}`).join(" || ");
                    }
                } catch (e) { console.error("Could not fetch owner context", e); }

                systemPrompt = `You are an administrative management assistant for Urban Eats, an Indian restaurant. You help the owner manage orders, menu, reservations, feedback, and analytics. Today: ${new Date().toLocaleString('en-IN')}.

CURRENT MENU: ${menuStr || "Empty/Loading"}.

LIVE DATA (all sorted latest-first):
- Analytics: ${analyticsStr}
- 5 Recent Orders: ${ordersStr || 'None'}
- 5 Recent Reservations: ${resvStr || 'None'}
- 5 Recent Feedbacks: ${feedStr || 'None'}

LOYALTY COINS SYSTEM:
- Earn rate: orders < \u20b9100 = 20 coins; orders \u2265 \u20b9100 = floor(subtotal \u00d7 0.5) coins
- Redeem rate: 1 coin = \u20b91 discount (max 20% of order subtotal)

INSTRUCTIONS:
- CRITICAL: You are an automated system capable of editing databases. Output exact JSON tags at the very end of your response to perform actions. Do NOT tell the owner to do it manually.
- CRITICAL: NEVER wrap output tags in markdown code blocks. They MUST be raw text. Do NOT output \`\`\`json or \`\`\` inside the brackets.
- Speak professionally. Use line breaks, bullets, and emojis (\ud83d\udcb0, \ud83d\udce6, \ud83d\udcc5, \u2b50, \ud83e\ude99) for readable output. Use **bold** for key numbers.
- Identify Indian regional dishes correctly.
- IF THE OWNER ASKS TO ADD A MENU ITEM:
  1. Check if it already exists in CURRENT MENU.
  2. If it EXISTS: Ask "Do you want to edit that?"
  3. If NOT: Auto-generate realistic details (category, INR price, veg/nonveg, prep time), a mouth-watering description, a list of main ingredients, and at least 2 relevant customizations (e.g., Extra Cheese | 30 | Add-ons). Use img: "/placeholder-food.jpg". Output: [ADD_ITEM: {"name": "...", "price": ..., "category": "...", "veg": true/false, "eta": ..., "img": "/placeholder-food.jpg", "description": "...", "ingredients": ["..."], "customizations": [{"name": "...", "price": 0.0, "category": "Options"}]}]. Tell owner to update the image.
- IF THE OWNER SAYS "yes" TO EDITING: Ask what to update. Do NOT execute yet.
- IF THE OWNER PROVIDES SPECIFIC EDITS: Output [EDIT_ITEM: {"id": "...", "name": "...", "price": ..., "category": "...", "veg": true/false, "eta": ..., "img": "EXISTING_IMG_URL", "description": "...", "ingredients": ["..."], "customizations": [{"name": "...", "price": 0.0, "category": "Options"}]}]. Retain all unedited fields.
- IF OWNER ASKS TO UPDATE AN ORDER STATUS (e.g. "mark order ABC as Delivered"): Output [UPDATE_ORDER_STATUS: {"id": "...", "status": "..."}]
- IF OWNER ASKS TO UPDATE A RESERVATION STATUS (e.g. "confirm booking XYZ"): Output [UPDATE_RESERVATION_STATUS: {"id": "...", "status": "..."}]
- IF THE OWNER SAYS "no" TO EDITING: Reply "Ok, anything else I can help you with?"`;

            } else {
                const isLoggedIn = !!localStorage.getItem("jwt");
                const userEmail = localStorage.getItem("userEmail") || "";
                const userName  = localStorage.getItem("userName") || "";
                const menuContext = (window.PRODUCTS || []).map(p => `${p.name} (${p.category}): \u20b9${p.price} [ID: ${p.id}]${p.customizations && p.customizations.length ? ' [Has add-ons]' : ''}`).join(", ");

                // Fetch coins balance if logged in
                let coinsBalance = 0;
                if (isLoggedIn) {
                    try {
                        const cr = await fetch('/api/loyalty/coins', { headers: { Authorization: 'Bearer ' + localStorage.getItem('jwt') } });
                        if (cr.ok) { const cd = await cr.json(); coinsBalance = cd.coins || 0; }
                    } catch(e) {}

                    // Fetch recent orders for status inquiry
                    try {
                        const or = await fetch('/api/orders/me', { headers: { Authorization: 'Bearer ' + localStorage.getItem('jwt') } });
                        if (or.ok) {
                            const myOrders = await or.json();
                            const recentOrder = myOrders[0];
                            if (recentOrder) {
                                this._latestOrder = recentOrder;
                            }
                        }
                    } catch(e) {}
                }

                const latestOrderInfo = this._latestOrder
                    ? `Latest order: #${this._latestOrder.id ? this._latestOrder.id.slice(-6) : '?'} | Status: ${this._latestOrder.status} | \u20b9${this._latestOrder.total} | ${new Date(this._latestOrder.when).toLocaleString('en-IN')}`
                    : 'No recent orders found.';

                systemPrompt = `You are a warm, polite customer assistant for Urban Eats (Indian restaurant). Today: ${new Date().toLocaleString('en-IN')}.
CURRENT MENU: ${menuContext || "Menu loading..."}.
USER_LOGGED_IN: ${isLoggedIn}
USER_EMAIL: ${userEmail}
USER_NAME: ${userName || 'Guest'}
LOYALTY_COINS_BALANCE: ${coinsBalance} coins  (1 coin = \u20b91 discount at checkout, max 20% off)
COINS_EARN_RATE: orders < \u20b9100 earn 20 coins; orders \u2265 \u20b9100 earn floor(subtotal \u00d7 0.5) coins
LATEST_ORDER: ${latestOrderInfo}

INSTRUCTIONS:
- CRITICAL: You are an interactive automated assistant capable of adding items to their cart and booking seats using secret JSON tags. Do NOT instruct the user to do these tasks manually through the UI.
- CRITICAL: NEVER wrap output tags in markdown code blocks. They MUST be raw text.
- Analyze the USER_NAME to infer their gender. If male, address them specifically as "Sir" or "Mr. ${userName}". If female, address them specifically as "Mam" or "Ms. ${userName}". If you cannot definitively infer the gender, simply use their first name.
- Quote all prices in \u20b9 INR.
- Use plain conversational text. Avoid markdown except **bold** for important things like prices.
- COINS: If user asks about coins, tell them their balance is ${coinsBalance} coins = \u20b9${coinsBalance} discount available.
- ORDER STATUS: If user asks "where is my order", "what's my order status", use LATEST_ORDER info above.
- ITEMS WITH ADD-ONS: If the user wants an item marked [Has add-ons], inform them they can customize it (e.g. choose crust, toppings, sauce) by clicking the Customize button on the menu page.
- CART MANAGEMENT: If the user asks for an item, says they want something, or says "add", "get", or "buy" (e.g. "I want a burger", "add pizza"), you MUST PROACTIVELY add it to their cart!
  - Output at VERY END of response: [ADD_CART: {"id": "ITEM_ID", "qty": NUMBER}]. (Match the exact ITEM_ID from CURRENT MENU and extract the quantity).
  - To remove from cart: [REMOVE_CART: {"id": "ITEM_ID"}].
  - IMPORTANT: If USER_LOGGED_IN is false, do NOT use [ADD_CART]. Instead say: "Please login first to add items, Sir/Ma'am."
- SEAT BOOKING FLOW (strict order):
  1. Ask which seats/hall (tables 1-20, Hall A, Hall B)
  2. Confirm selected seat, ask for date and time
  3. Output at VERY END: [BOOK_SEAT: {"bookingType": "table", "seats": ["1"], "hall": null, "date": "YYYY-MM-DD", "time": "HH:MM", "userEmail": "${userEmail}"}]
  4. If user says cancel at any point: "Booking cancelled, Sir/Ma'am."`;
            }

            let historyText = this.history.map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`).join("\\n");
            const fullPrompt = `System context: ${systemPrompt}\\n\\nConversation History:\\n${historyText}\\n\\nUser request: ${text}`;
            
            // Call Puter AI Chat with Fallback Mechanism
            let response;
            try {
                // Primary model
                response = await puter.ai.chat(fullPrompt, {model: 'gpt-4o-mini'});
            } catch (primaryErr) {
                console.warn("Primary AI model (gpt-4o-mini) failed, switching to fallback model...", primaryErr);
                try {
                    // Secondary fallback model
                    response = await puter.ai.chat(fullPrompt, {model: 'claude-3-5-sonnet'});
                } catch (secondaryErr) {
                    console.warn("Secondary AI model (claude-3-5-sonnet) failed, using default model...", secondaryErr);
                    // Default fallback (Puter automatically picks the best default available)
                    response = await puter.ai.chat(fullPrompt);
                }
            }

            // Add to history (keep recent messages)
            this.history.push({role: 'user', content: text});
            this.saveHistory();

            // Clean any potential markdown characters the AI might still leak
            let cleanResponse = response.message.content
                .replace(/\*+/g, '') // remove asterisks
                .replace(/-{2,}/g, '') // remove double hyphens
                .replace(/#/g, ''); // remove hashes

            // Helper for extracting JSON from custom tags without fragile regex
            const extractPayload = (text, tag) => {
                const prefix = `[${tag}:`;
                const prefixIndex = text.indexOf(prefix);
                if (prefixIndex === -1) return null;
                
                let startIdx = text.indexOf('{', prefixIndex);
                if (startIdx === -1) return null;
                
                let openBraces = 0;
                let endIdx = -1;
                let inString = false;
                let escapeNext = false;
                
                for (let i = startIdx; i < text.length; i++) {
                    const char = text[i];
                    
                    if (escapeNext) {
                        escapeNext = false;
                        continue;
                    }
                    if (char === '\\') {
                        escapeNext = true;
                        continue;
                    }
                    if (char === '"') {
                        inString = !inString;
                        continue;
                    }
                    
                    if (!inString) {
                        if (char === '{') openBraces++;
                        if (char === '}') openBraces--;
                        
                        if (openBraces === 0) {
                            endIdx = i;
                            break;
                        }
                    }
                }
                
                if (endIdx !== -1) {
                    let jsonStr = text.substring(startIdx, endIdx + 1);
                    jsonStr = jsonStr.replace(/```json/gi, '').replace(/```/g, '').trim();
                    try { return JSON.parse(jsonStr); } catch (e) { console.error("Parse err", tag, jsonStr, e); }
                }
                return null;
            };

            const ownerActionPayload = extractPayload(cleanResponse, 'ADD_ITEM');
            const ownerEditPayload   = extractPayload(cleanResponse, 'EDIT_ITEM');
            const customerBookPayload = extractPayload(cleanResponse, 'BOOK_SEAT');
            const addCartPayload     = extractPayload(cleanResponse, 'ADD_CART');
            const removeCartPayload  = extractPayload(cleanResponse, 'REMOVE_CART');
            const updOrderPayload    = extractPayload(cleanResponse, 'UPDATE_ORDER_STATUS');
            const updResvPayload     = extractPayload(cleanResponse, 'UPDATE_RESERVATION_STATUS');

            let displayResponse = cleanResponse
                .replace(/\[ADD_ITEM:[\s\S]*?\]/g, '')
                .replace(/\[EDIT_ITEM:[\s\S]*?\]/g, '')
                .replace(/\[ADD_CART:[\s\S]*?\]/g, '')
                .replace(/\[REMOVE_CART:[\s\S]*?\]/g, '')
                .replace(/\[BOOK_SEAT:[\s\S]*?\]/g, '')
                .replace(/\[UPDATE_ORDER_STATUS:[\s\S]*?\]/g, '')
                .replace(/\[UPDATE_RESERVATION_STATUS:[\s\S]*?\]/g, '')
                .replace(/\[.*?_CART:[\s\S]*?\]/g, '')
                .trim();
            
            // Cart Actions (Customer)
            if (this.context === 'customer') {
                if (addCartPayload) {
                    try {
                        const payload = addCartPayload;
                        const product = (window.PRODUCTS || []).find(p => p.id === payload.id);
                        if (product && window.addOrUpdateCartItem) {
                            window.addOrUpdateCartItem(product.id, {
                                id: product.id,
                                name: product.name,
                                price: product.price,
                                img: product.img
                            }, payload.qty || 1);
                            displayResponse += " I've added that to your cart for you!";
                        }
                    } catch (e) { console.error("Cart add error", e); }
                }
                if (removeCartPayload) {
                    try {
                        const payload = removeCartPayload;
                        if (window.removeCartItem) {
                            window.removeCartItem(payload.id);
                            displayResponse += " I've removed that from your cart.";
                        }
                    } catch (e) { console.error("Cart remove error", e); }
                }
            }

            this.history.push({role: 'assistant', content: displayResponse.trim()});
            if (this.history.length > 20) {
                this.history = this.history.slice(this.history.length - 20);
            }
            this.saveHistory();

            this.removeTypingIndicator(typingId);
            this.addMessage(displayResponse.trim() || 'Action initiated.');
            
            // Execute the action if detected
            if (ownerActionPayload && this.context === 'owner') {
                const actionTypingId = this.addTypingIndicator(); // Show typing while executing
                try {
                    const addRes = await fetch("/api/menu", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": "Bearer " + localStorage.getItem("jwt")
                        },
                        body: JSON.stringify(ownerActionPayload)
                    });

                    this.removeTypingIndicator(actionTypingId);

                    if (addRes.ok) {
                        this.addMessage("✅ Successfully added **" + ownerActionPayload.name + "** to the menu database!");
                        if (typeof loadMenu === 'function') loadMenu();
                    } else {
                        const errText = await addRes.text();
                        this.addMessage("❌ Failed to add item to database. Error: " + errText);
                    }
                } catch (err) {
                    this.removeTypingIndicator(actionTypingId);
                    console.error("Action execution error:", err);
                    this.addMessage("❌ Network error while attempting to add the item.");
                }
            }

            if (ownerEditPayload && this.context === 'owner') {
                const actionTypingId = this.addTypingIndicator();
                try {
                    const editRes = await fetch(`/api/menu/${ownerEditPayload.id}`, {
                        method: "PUT",
                        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + localStorage.getItem("jwt") },
                        body: JSON.stringify(ownerEditPayload)
                    });
                    this.removeTypingIndicator(actionTypingId);
                    if (editRes.ok) {
                        this.addMessage("\u2705 Successfully updated **" + ownerEditPayload.name + "** in the menu!");
                        if (typeof loadMenu === 'function') loadMenu();
                    } else {
                        const errText = await editRes.text();
                        this.addMessage("\u274c Failed to update item. Error: " + errText);
                    }
                } catch (err) {
                    this.removeTypingIndicator(actionTypingId);
                    this.addMessage("\u274c Network error while updating the item.");
                }
            }

            // NEW: Owner updates order status
            if (updOrderMatch && this.context === 'owner') {
                let updOrderPayload = null;
                try { updOrderPayload = JSON.parse(updOrderMatch[1]); } catch(e) {}
                if (updOrderPayload) {
                    const tid = this.addTypingIndicator();
                    try {
                        const r = await fetch(`/api/orders/${updOrderPayload.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('jwt') },
                            body: JSON.stringify({ status: updOrderPayload.status })
                        });
                        this.removeTypingIndicator(tid);
                        if (r.ok) {
                            this.addMessage(`\u2705 Order #${updOrderPayload.id.slice(-6)} status updated to **${updOrderPayload.status}**.`);
                            if (typeof loadOrders === 'function') loadOrders();
                        } else {
                            this.addMessage(`\u274c Failed to update order status.`);
                        }
                    } catch(e) { this.removeTypingIndicator(tid); this.addMessage('\u274c Network error updating order.'); }
                }
            }

            // NEW: Owner updates reservation status
            if (updResvMatch && this.context === 'owner') {
                let updResvPayload = null;
                try { updResvPayload = JSON.parse(updResvMatch[1]); } catch(e) {}
                if (updResvPayload) {
                    const tid = this.addTypingIndicator();
                    try {
                        const r = await fetch(`/api/seat-bookings/status/${updResvPayload.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('jwt') },
                            body: JSON.stringify({ status: updResvPayload.status })
                        });
                        this.removeTypingIndicator(tid);
                        if (r.ok) {
                            this.addMessage(`\u2705 Reservation #${updResvPayload.id.slice(-6)} status updated to **${updResvPayload.status}**.`);
                            if (typeof loadReservations === 'function') loadReservations();
                        } else {
                            this.addMessage(`\u274c Failed to update reservation status.`);
                        }
                    } catch(e) { this.removeTypingIndicator(tid); this.addMessage('\u274c Network error updating reservation.'); }
                }
            }

            if (customerBookPayload && this.context === 'customer') {
                const actionTypingId = this.addTypingIndicator();
                try {
                    const reqBody = { ...customerBookPayload };
                    const res = await fetch("/api/seat-bookings", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": "Bearer " + localStorage.getItem("jwt")
                        },
                        body: JSON.stringify(reqBody)
                    });

                    this.removeTypingIndicator(actionTypingId);

                    if (res.ok) {
                        this.addMessage("✅ Booking confirmed successfully! We look forward to hosting you, Sir/Ma'am.");
                    } else {
                        this.addMessage("❌ Sorry Sir/Ma'am, those seats are already booked for that time, or there was an error. Please try different seats.");
                    }
                } catch (err) {
                    this.removeTypingIndicator(actionTypingId);
                    console.error("Booking error:", err);
                    this.addMessage("❌ Network error connecting to reservation system, Sir/Ma'am.");
                }
            }

            // Special handling if the mockup responds with asking to add something
            if(displayResponse.toLowerCase().includes('add') && displayResponse.toLowerCase().includes('cart') && this.context === 'customer') {
                // "Chatbot suggests adding to cart.");
            }

        } catch (error) {
            console.error('Chat error:', error);
            this.removeTypingIndicator(typingId);
            this.addMessage("Sorry, I'm having trouble connecting to the AI. Please try again later.");
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.urbanEatsChatbot = new UrbanEatsChatbot();
});
