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
            <button id="chatbotCloseBtn" class="text-white/80 hover:text-white">
                <svg xmlns="http://www.w3.org/2001/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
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

    init() {
        // Inject HTML
        document.body.insertAdjacentHTML('beforeend', chatBoxTemplate);

        // Elements
        this.container = document.getElementById('urbanEatsChatbot');
        this.toggleBtn = document.getElementById('chatbotToggleBtn');
        this.closeBtn = document.getElementById('chatbotCloseBtn');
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
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
        
        // Quick Action Listeners
        document.querySelectorAll('.chat-quick-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.input.value = btn.textContent;
                this.form.dispatchEvent(new Event('submit'));
            });
        });

        // Initial Greeting
        this.sendGreeting();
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
                const menuStr = ownerMenuContext.map(p => `${p.name} (₹${p.price}) [ID: ${p.id}]`).join(", ");
                
                let analyticsStr = "Loading...";
                let ordersStr = "Loading...";
                let resvStr = "Loading...";
                let feedStr = "Loading...";
                
                try {
                    const authH = { "Authorization": "Bearer " + localStorage.getItem("jwt") };
                    const [ordersRes, resvRes, feedRes] = await Promise.all([
                        fetch("/api/orders", { headers: authH }),
                        fetch("/api/seat-bookings/all", { headers: authH }),
                        fetch("/api/feedback/all", { headers: authH })
                    ]);
                    
                    if(ordersRes.ok) {
                        const orders = await ordersRes.json();
                        const totalRev = orders.reduce((s, o) => s + (o.total || 0), 0);
                        analyticsStr = `Total Revenue ₹${totalRev}, Total Orders ${orders.length}`;
                        ordersStr = orders.slice(0,3).map(o => `Order #${o.id.substring(o.id.length-6)}: ₹${o.total} (${o.status})`).join(" | ");
                    }
                    if(resvRes.ok) {
                        const resvs = await resvRes.json();
                        resvStr = resvs.slice(0,3).map(r => `${r.date} ${r.time} - ${r.seats?.length} seats (${r.status})`).join(" | ");
                    }
                    if(feedRes.ok) {
                        const feeds = await feedRes.json();
                        feedStr = feeds.slice(0,3).map(f => `${f.rating}/5 ⭐ "${f.message}"`).join(" | ");
                    }
                } catch(e) { console.error("Could not fetch owner context", e); }

                systemPrompt = `You are an administrative management assistant for Urban Eats (an Indian restaurant). You assist the owner with viewing analytics, adding/editing menu items, and reviewing customer activity.
CURRENT MENU: ${menuStr || "Empty/Loading"}.
RECENT DATA:
- Analytics: ${analyticsStr}
- 3 Recent Orders: ${ordersStr || 'None'}
- 3 Reservations: ${resvStr || 'None'}
- 3 Feedbacks: ${feedStr || 'None'}

INSTRUCTIONS: 
- Speak professionally. When presenting data (like analytics or recent orders), structure it beautifully using logical line breaks, bullet points (-), and relevant emojis (e.g. 💰, 📦, 📅, ⭐) so it is easy to read. DO NOT squash everything into a single paragraph! You MAY use **bold** text to highlight key numbers or titles.
- Identify Indian regional dishes correctly, in addition to western dishes.
- IF THE OWNER ASKS TO ADD A MENU ITEM: 
  1. Check if it already exists in the CURRENT MENU.
  2. If it EXISTS: Ask "Do you want to edit that?"
  3. If it DOES NOT EXIST: Do NOT ask the owner for details. You MUST auto-generate realistic details yourself (category, realistic price in INR, veg/nonveg status, prep time). For the "img" field, you MUST use exactly "/placeholder-food.jpg". Immediately execute the addition by outputting exactly this at the end of your response: [ADD_ITEM: {"name": "...", "price": ..., "category": "...", "veg": true/false, "eta": ..., "img": "/placeholder-food.jpg"}]
  4. VERY IMPORTANT: In your text response to the owner when adding a new item, you MUST say something like "I have currently added a placeholder image to it, you should consider changing it." to inform them that they need to upload a real image later.
- IF THE OWNER SAYS "yes" TO EDITING AN ITEM: You MUST STOP and explicitly ask "What would you like to update (name, price, category, veg/nonveg, prep time, or image)?". DO NOT assume what they want to update and DO NOT execute an edit yet.
- IF THE OWNER PROVIDES SPECIFIC EDITS FOR AN EXISTING ITEM: you must execute the edit by outputting exactly this at the end of your response: [EDIT_ITEM: {"id": "...", "name": "...", "price": ..., "category": "...", "veg": true/false, "eta": ..., "img": "OLD_IMAGE_URL_HERE"}]. You MUST strictly retain the exact old image URL for the "img" field and all other old values for unedited fields. Do NOT use placeholder text for unedited fields!
- IF THE OWNER SAYS "no" TO EDITING: Reply "Ok, do you want to know anything else like daily analytics, recent orders, reservations, or feedbacks?"`;
            } else {
                const isLoggedIn = !!localStorage.getItem("jwt");
                const userEmail = localStorage.getItem("userEmail") || "";
                const menuContext = (window.PRODUCTS || []).map(p => `${p.name} (${p.category}): ₹${p.price} [ID: ${p.id}]`).join(", ");
                systemPrompt = `You are a highly polite customer assistant for Urban Eats in India. 
                   CURRENT MENU: ${menuContext || "Menu is being loaded..."}.
                   USER_LOGGED_IN: ${isLoggedIn}
                   USER_EMAIL: ${userEmail}
                   
                   INSTRUCTIONS:
                   - You MUST politely greet and address the user with terms like "Sir" or "Ma'am" in your responses.
                   - ALWAYS quote prices/currency in Indian Rupees (INR, ₹).
                   - DO NOT use any markdown formatting (like **, *, --, #). 
                   - Respond only in plain text sentences. Do not use bullet points.
                   - NEVER mention the technical ID (e.g., burger_classic) in your response. Only use the display name.
                   
                   CART MANAGEMENT: To add/update items in the user's cart, add [ADD_CART: {"id": "ID", "qty": 1}] to the VERY END of your response. To remove, use [REMOVE_CART: {"id": "ID"}].
                   - IMPORTANT: If USER_LOGGED_IN is false, DO NOT USE the [ADD_CART] command! Instead, strictly reply: "Please login first, Sir/Ma'am."

                   SEAT & HALL RESERVATION FLOW (Strict Sequence):
                   If the user asks to book a seat, table, or hall:
                   1. Ask: "Which seats or hall would you like to book, Sir/Ma'am? We have tables 1 through 20, and Hall A or Hall B."
                   2. Once they select a specific seat (or hall), reply: "Okay, table/hall selected. What date and time would you like, Sir/Ma'am?"
                   3. Once they provide the date (e.g. 2026-03-25) and time (e.g. 19:30), you MUST output this exact JSON payload at the VERY END of your response:
                      [BOOK_SEAT: {"bookingType": "table", "seats": ["seat1"], "hall": null, "date": "YYYY-MM-DD", "time": "HH:MM", "userEmail": "USER_EMAIL_HERE"}]
                      (If booking a hall, use "bookingType": "party", "seats": [], and "hall": "Hall A"). Ensure 'userEmail' matches exactly the USER_EMAIL provided.
                   4. If the user says "cancel" or desires to abort at ANY point during this booking flow, immediately reply "Booking cancelled, Sir/Ma'am." and abort.`;
            }

            let historyText = this.history.map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`).join("\\n");
            const fullPrompt = `System context: ${systemPrompt}\\n\\nConversation History:\\n${historyText}\\n\\nUser request: ${text}`;
            
            // Call Puter AI Chat
            const response = await puter.ai.chat(fullPrompt, {model: 'x-ai/grok-4.20-beta'});

            // Add to history (keep last 6)
            this.history.push({role: 'user', content: text});

            // Clean any potential markdown characters the AI might still leak
            let cleanResponse = response.message.content
                .replace(/\*+/g, '') // remove asterisks
                .replace(/-{2,}/g, '') // remove double hyphens
                .replace(/#/g, ''); // remove hashes

            const addItemMatch = cleanResponse.match(/\[ADD_ITEM:\s*(\{.*?\})\s*\]/);
            const editItemMatch = cleanResponse.match(/\[EDIT_ITEM:\s*(\{.*?\})\s*\]/);
            const addCartMatch = cleanResponse.match(/\[ADD_CART:\s*(\{.*?\})\s*\]/);
            const removeCartMatch = cleanResponse.match(/\[REMOVE_CART:\s*(\{.*?\})\s*\]/);
            const bookSeatMatch = cleanResponse.match(/\[BOOK_SEAT:\s*(\{.*?\})\s*\]/);

            let displayResponse = cleanResponse
                .replace(/\[ADD_ITEM:.*?\]/g, '')
                .replace(/\[EDIT_ITEM:.*?\]/g, '')
                .replace(/\[ADD_CART:.*?\]/g, '')
                .replace(/\[REMOVE_CART:.*?\]/g, '')
                .replace(/\[BOOK_SEAT:.*?\]/g, '')
                .replace(/\[.*?_CART:.*?\]/g, '') // Catch-all for malformed tags
                .trim();

            let ownerActionPayload = null;
            if (addItemMatch) {
                try { ownerActionPayload = JSON.parse(addItemMatch[1]); } catch (e) {}
            }
            let ownerEditPayload = null;
            if (editItemMatch) {
                try { ownerEditPayload = JSON.parse(editItemMatch[1]); } catch (e) {}
            }
            let customerBookPayload = null;
            if (bookSeatMatch) {
                try { customerBookPayload = JSON.parse(bookSeatMatch[1]); } catch (e) {}
            }
            
            // Cart Actions (Customer)
            if (this.context === 'customer') {
                if (addCartMatch) {
                    try {
                        const payload = JSON.parse(addCartMatch[1]);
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
                if (removeCartMatch) {
                    try {
                        const payload = JSON.parse(removeCartMatch[1]);
                        if (window.removeCartItem) {
                            window.removeCartItem(payload.id);
                            displayResponse += " I've removed that from your cart.";
                        }
                    } catch (e) { console.error("Cart remove error", e); }
                }
            }

            this.history.push({role: 'assistant', content: displayResponse.trim()});
            if (this.history.length > 6) {
                this.history = this.history.slice(this.history.length - 6);
            }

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
                const actionTypingId = this.addTypingIndicator(); // Show typing while executing
                try {
                    const editRes = await fetch(`/api/menu/${ownerEditPayload.id}`, {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": "Bearer " + localStorage.getItem("jwt")
                        },
                        body: JSON.stringify(ownerEditPayload)
                    });

                    this.removeTypingIndicator(actionTypingId);

                    if (editRes.ok) {
                        this.addMessage("✅ Successfully updated **" + ownerEditPayload.name + "** in the menu database!");
                        if (typeof loadMenu === 'function') loadMenu();
                    } else {
                        const errText = await editRes.text();
                        this.addMessage("❌ Failed to update item. Error: " + errText);
                    }
                } catch (err) {
                    this.removeTypingIndicator(actionTypingId);
                    console.error("Action execution error:", err);
                    this.addMessage("❌ Network error while attempting to update the item.");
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
            this.addMessage("Sorry, I'm having trouble connecting to Grok AI. Please try again later.");
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.urbanEatsChatbot = new UrbanEatsChatbot();
});
