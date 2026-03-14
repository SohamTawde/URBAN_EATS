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
        // Simple formatter to handle bold "**text**" and newlines
        return text
            .replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>')
            .replace(/\\n/g, '<br/>');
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

            // Get menu context from script.js global PRODUCTS
            const menuContext = (window.PRODUCTS || []).map(p => 
                `${p.name} (${p.category}): ₹${p.price} [ID: ${p.id}]`
            ).join(", ");

            // Clean system prompt and format history
            const systemPrompt = this.context === 'owner' 
                ? "You are an administrative management assistant for Urban Eats. You assist the restaurant owner with viewing analytics, adding/editing/deleting menu items, and reviewing customer activity. Speak professionally but concisely. Note that the restaurant is based in India, so always use Indian Rupees (INR, ₹) for prices. DO NOT use any markdown formatting (like **, *, --, #). Respond only in plain text sentences. Do not use bullet points or asterisks.\n\nCRITICAL: If the owner asks to ADD a new menu item, you MUST first ask them for all required details if they haven't provided them. The required details are: Name, Price, Category, whether it is Veg or Non-Veg, and most importantly, an Image Link. Once the owner provides all details, including the image link, you MUST execute the action by adding the following exact text at the very end of your response: [ADD_ITEM: {\"name\": \"name\", \"price\": 100, \"category\": \"category\", \"veg\": true, \"eta\": 20, \"rating\": 4.5, \"img\": \"url\"}]. Replace the values with the details provided by the owner. Do NOT use fake image links unless the owner says skip. Ask the owner for the image link explicitly."
                : `You are a helpful customer assistant for Urban Eats in India. 
                   CURRENT MENU: ${menuContext || "Menu is being loaded..."}.
                   
                   INSTRUCTIONS:
                   - ALWAYS quote prices/currency in Indian Rupees (INR, ₹).
                   - DO NOT use any markdown formatting (like **, *, --, #). 
                   - Respond only in plain text sentences. Do not use bullet points.
                   - NEVER mention the technical ID (e.g., burger_classic) in your response. Only use the display name.
                   - CART MANAGEMENT: To add/update items in the user's cart, add [ADD_CART: {"id": "ID", "qty": 1}] to the VERY END of your response. To remove, use [REMOVE_CART: {"id": "ID"}]. 
                   - Use the IDs from the menu context for the codes, but keep them invisible to the user. Do not explain these codes.`;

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

            // Command parsing (robust regex with global flag for stripping)
            const addItemMatch = cleanResponse.match(/\[ADD_ITEM:\s*(\{.*?\})\s*\]/);
            const addCartMatch = cleanResponse.match(/\[ADD_CART:\s*(\{.*?\})\s*\]/);
            const removeCartMatch = cleanResponse.match(/\[REMOVE_CART:\s*(\{.*?\})\s*\]/);

            let displayResponse = cleanResponse
                .replace(/\[ADD_ITEM:.*?\]/g, '')
                .replace(/\[ADD_CART:.*?\]/g, '')
                .replace(/\[REMOVE_CART:.*?\]/g, '')
                .replace(/\[.*?_CART:.*?\]/g, '') // Catch-all for malformed tags
                .trim();

            let ownerActionPayload = null;
            if (addItemMatch) {
                try { ownerActionPayload = JSON.parse(addItemMatch[1]); } catch (e) {}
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
                        this.addMessage("✅ Successfully added **" + actionPayload.name + "** to the menu database!");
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
