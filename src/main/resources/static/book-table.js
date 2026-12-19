document.addEventListener("DOMContentLoaded", () => {
    // ----------------------------------------------------
    // Tab Switching Logic
    // ----------------------------------------------------
    const tabDineIn = document.getElementById("tabDineIn");
    const tabPartyHall = document.getElementById("tabPartyHall");
    const tabIndicator = document.getElementById("tabIndicator");
    
    const dineInSection = document.getElementById("dineInSection");
    const partyHallSection = document.getElementById("partyHallSection");

    function switchTab(tabName) {
        if (tabName === "dineIn") {
            tabIndicator.style.transform = "translateX(0)";
            tabDineIn.classList.replace("text-zinc-500", "text-zinc-900");
            tabDineIn.classList.replace("dark:text-zinc-400", "dark:text-white");
            tabPartyHall.classList.replace("text-zinc-900", "text-zinc-500");
            tabPartyHall.classList.replace("dark:text-white", "dark:text-zinc-400");
            
            dineInSection.classList.remove("hidden");
            partyHallSection.classList.add("hidden");
        } else {
            tabIndicator.style.transform = "translateX(100%)";
            tabPartyHall.classList.replace("text-zinc-500", "text-zinc-900");
            tabPartyHall.classList.replace("dark:text-zinc-400", "dark:text-white");
            tabDineIn.classList.replace("text-zinc-900", "text-zinc-500");
            tabDineIn.classList.replace("dark:text-white", "dark:text-zinc-400");
            
            partyHallSection.classList.remove("hidden");
            dineInSection.classList.add("hidden");
        }
    }

    tabDineIn.addEventListener("click", () => switchTab("dineIn"));
    tabPartyHall.addEventListener("click", () => switchTab("party"));
    if (history.state?.partySelected) switchTab("party");
    window.addEventListener("pagehide", () => {
        const partySelected = !partyHallSection.classList.contains("hidden");
        history.replaceState({ ...history.state, partySelected }, "");
    });

    // ----------------------------------------------------
    // Dine-In Tables Logic
    // ----------------------------------------------------
    const guestCountInput = document.getElementById("guestCount");
    const tableGrid = document.getElementById("tableGrid");
    const dineInPaymentBox = document.getElementById("dineInPaymentBox");
    const dineInDateTime = document.getElementById("dineInDateTime");
    let selectedTableId = null;

    // Define base tables matching standard seating capacities
    const baseTables = [
        { id: 1, seats: 2, type: "Regular" },
        { id: 2, seats: 2, type: "Regular" },
        { id: 3, seats: 4, type: "Terrace" },
        { id: 4, seats: 4, type: "Terrace" },
        { id: 5, seats: 4, type: "Regular" },
        { id: 6, seats: 6, type: "Window" },
        { id: 7, seats: 6, type: "Regular" },
        { id: 8, seats: 8, type: "Family" },
        { id: 9, seats: 8, type: "Family" },
        { id: 10, seats: 12, type: "VIP" }
    ];

    async function fetchOccupiedSeats() {
        const dateTimeVal = dineInDateTime.value;
        if (!dateTimeVal) return []; // Require Date & Time to fetch occupied seats
        
        const [date, time] = dateTimeVal.split("T");
        try {
            const token = localStorage.getItem("jwt");
            if (!token) return [];
            const query = new URLSearchParams({date,time});
            const res = await fetch("/api/seat-bookings/occupied?"+query, {headers:{Authorization:"Bearer "+token}});
            if (res.ok) {
                return await res.json();
            }
        } catch (e) {
            console.error("Error fetching occupied seats", e);
        }
        return [];
    }

    async function renderTables() {
        tableGrid.innerHTML = '<div class="col-span-full py-8 text-center font-bold text-zinc-500 animate-pulse">Checking Availability...</div>';
        
        const occupiedSeatIds = await fetchOccupiedSeats();
        tableGrid.innerHTML = "";
        
        const guests = parseInt(guestCountInput.value) || 2;
        let availableCount = 0;
        
        baseTables.forEach(table => {
            // Filter: Only show tables that can fit the number of guests
            if (table.seats >= guests) {
                availableCount++;
                const isOccupied = occupiedSeatIds.includes(table.id.toString());
                const isSelected = selectedTableId === table.id;
                
                // Styling based on state
                let baseClasses = "relative h-32 sm:h-40 rounded-3xl flex flex-col items-center justify-center cursor-pointer transition-all border-2 overflow-hidden shadow-sm ";
                let addClass = "";
                let tableColor = "";
                let chairColor = "";
                
                if (isOccupied) {
                    baseClasses += "border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/20 cursor-not-allowed opacity-70 grayscale-[30%]";
                    tableColor = "bg-rose-200 dark:bg-rose-800 border-rose-300 dark:border-rose-700";
                    chairColor = "bg-rose-300 dark:bg-rose-700";
                } else if (isSelected) {
                    baseClasses += "border-primary bg-primary/10 dark:bg-primary/20 shadow-xl shadow-primary/20 transform scale-[1.05] z-10";
                    tableColor = "bg-primary border-rose-600 shadow-lg";
                    chairColor = "bg-rose-400";
                } else {
                    baseClasses += "border-emerald-100 dark:border-emerald-900 bg-white dark:bg-zinc-900 hover:border-emerald-300 dark:hover:border-emerald-600 hover:shadow-lg";
                    tableColor = "bg-emerald-100 dark:bg-emerald-800 border-emerald-200 dark:border-emerald-700";
                    chairColor = "bg-emerald-300 dark:bg-emerald-600";
                }
                
                const box = document.createElement("div");
                box.className = baseClasses + " " + addClass;
                if (!isOccupied) box.dataset.tableChoice = table.id;

                // Build Table Shape based on seats
                let tableShape = "";
                if (table.seats === 2) {
                    tableShape = `
                        <div class="relative w-12 h-12 rounded-full ${tableColor} border-2 flex items-center justify-center">
                            <div class="absolute -left-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <div class="absolute -right-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <span class="${isSelected ? 'text-white' : (isOccupied ? 'text-rose-600' : 'text-emerald-700')} font-black text-sm">T${table.id}</span>
                        </div>
                    `;
                } else if (table.seats === 4) {
                    tableShape = `
                        <div class="relative w-14 h-14 rounded-2xl ${tableColor} border-2 flex items-center justify-center">
                            <div class="absolute -left-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <div class="absolute -right-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <div class="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-6 h-2 rounded-full ${chairColor}"></div>
                            <span class="${isSelected ? 'text-white' : (isOccupied ? 'text-rose-600' : 'text-emerald-700')} font-black text-sm">T${table.id}</span>
                        </div>
                    `;
                } else if (table.seats === 6) {
                    tableShape = `
                        <div class="relative w-20 h-12 rounded-2xl ${tableColor} border-2 flex items-center justify-center">
                            <div class="absolute -left-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <div class="absolute -right-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <div class="absolute -top-3 left-1/4 -translate-x-1/2 w-6 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -top-3 left-3/4 -translate-x-1/2 w-6 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -bottom-3 left-1/4 -translate-x-1/2 w-6 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -bottom-3 left-3/4 -translate-x-1/2 w-6 h-2 rounded-full ${chairColor}"></div>
                            <span class="${isSelected ? 'text-white' : (isOccupied ? 'text-rose-600' : 'text-emerald-700')} font-black text-sm">T${table.id}</span>
                        </div>
                    `;
                } else if (table.seats >= 8) {
                    tableShape = `
                        <div class="relative w-24 h-14 rounded-3xl ${tableColor} border-2 flex items-center justify-center">
                            <div class="absolute -left-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <div class="absolute -right-3 top-1/2 -translate-y-1/2 w-2 h-6 rounded-full ${chairColor}"></div>
                            <div class="absolute -top-3 left-[20%] -translate-x-1/2 w-5 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -top-3 left-1/2 -translate-x-1/2 w-5 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -top-3 left-[80%] -translate-x-1/2 w-5 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -bottom-3 left-[20%] -translate-x-1/2 w-5 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 w-5 h-2 rounded-full ${chairColor}"></div>
                            <div class="absolute -bottom-3 left-[80%] -translate-x-1/2 w-5 h-2 rounded-full ${chairColor}"></div>
                            <span class="${isSelected ? 'text-white' : (isOccupied ? 'text-rose-600' : 'text-emerald-700')} font-black text-sm">T${table.id}</span>
                        </div>
                    `;
                }
                
                // Inner Content
                box.innerHTML = `
                    <div class="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${isSelected ? 'bg-primary border border-white text-white shadow-md' : (isOccupied ? 'bg-rose-100/80 text-rose-600' : 'bg-emerald-100 text-emerald-700 border border-emerald-200')}">
                        ${table.seats} Seats
                    </div>
                    <div class="flex-grow flex items-center justify-center mb-2 mt-4 scale-90 sm:scale-100">
                        ${tableShape}
                    </div>
                    <div class="text-[10px] font-bold uppercase tracking-widest ${isSelected ? 'text-primary' : 'text-zinc-400'} mb-2">
                        ${table.type}
                    </div>
                `;

                if (!isOccupied) {
                    box.addEventListener("click", () => {
                        selectedTableId = table.id;
                        renderTables();
                        updateDineInPayment();
                    });
                }
                
                tableGrid.appendChild(box);
            }
        });

        if (availableCount === 0) {
            tableGrid.innerHTML = `<div class="col-span-full py-8 text-center text-zinc-500 font-medium">Sorry, no tables available for ${guests} guests.</div>`;
            dineInPaymentBox.classList.add("hidden");
        } else if (!dineInDateTime.value) {
            tableGrid.innerHTML = `<div class="col-span-full py-8 text-center text-amber-500 font-medium bg-amber-50 dark:bg-amber-900/20 rounded-xl">Please select a Date and Time first to view actual availability.</div>` + tableGrid.innerHTML;
        }
    }

    function updateDineInPayment() {
        if (!selectedTableId) {
            dineInPaymentBox.classList.add("hidden");
            return;
        }
        
        dineInPaymentBox.classList.remove("hidden");
        
        const guests = parseInt(guestCountInput.value) || 2;
        const ratePerGuest = 59;
        const subtotal = guests * ratePerGuest;
        const tax = subtotal * 0.03; // 3% GST
        const total = subtotal + tax;

        document.getElementById("guestCountSummary").innerText = `Guests (${guests})`;
        document.getElementById("subtotalSummary").innerText = `₹${subtotal.toFixed(2)}`;
        document.getElementById("taxSummary").innerText = `₹${tax.toFixed(2)}`;
        document.getElementById("totalSummary").innerText = `₹${total.toFixed(2)}`;
        document.getElementById("btnTotal").innerText = `₹${total.toFixed(2)}`;
    }

    guestCountInput.addEventListener("input", () => {
        selectedTableId = null;
        renderTables();
        updateDineInPayment();
    });

    dineInDateTime.addEventListener("change", () => {
        selectedTableId = null;
        renderTables();
        updateDineInPayment();
    });

    // Initialize tables
    renderTables();


    // ----------------------------------------------------
    // Party Hall Logic
    // ----------------------------------------------------
    const hallHoursInput = document.getElementById("hallHours");
    const hallSubtotalEl = document.getElementById("hallSubtotal");
    const hallDiscountEl = document.getElementById("hallDiscount");
    const hallTaxEl = document.getElementById("hallTax");
    const hallTotalSummaryEl = document.getElementById("hallTotalSummary");
    const hallBtnTotalEl = document.getElementById("hallBtnTotal");
    const hallHoursSummaryEl = document.getElementById("hallHoursSummary");
    
    let currentHallTotal = 0;

    function updateHallPayment() {
        const hours = parseFloat(hallHoursInput.value) || 1;
        const hourlyRate = 12000;
        const subtotal = hours * hourlyRate;
        const discount = subtotal * 0.15; // 15% discount for App
        const afterDiscount = subtotal - discount;
        const tax = afterDiscount * 0.18; // 18% GST standard
        const total = afterDiscount + tax;
        
        currentHallTotal = total;

        hallHoursSummaryEl.innerText = `Duration (${hours} hour${hours > 1 ? 's' : ''})`;
        hallSubtotalEl.innerText = `₹${subtotal.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
        hallDiscountEl.innerText = `-₹${discount.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
        hallTaxEl.innerText = `₹${tax.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
        hallTotalSummaryEl.innerText = `₹${total.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
        hallBtnTotalEl.innerText = `₹${total.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
    }

    hallHoursInput.addEventListener("input", updateHallPayment);

    // Initialize Hall Payment
    updateHallPayment();


    // ----------------------------------------------------
    // Booking Submit Modals & Success via Backend
    // ----------------------------------------------------
    const successModal = document.getElementById("successModal");
    const successMessage = document.getElementById("successMessage");
    const closeSuccessBtn = document.getElementById("closeSuccessBtn");
    
    function showSuccess(message) {
        successMessage.innerText = message;
        successModal.classList.remove("hidden");
        setTimeout(() => {
            successModal.classList.remove("opacity-0");
            successModal.children[0].classList.remove("scale-90");
        }, 10);
    }

    // ----------------------------------------------------
    // Razorpay Integration (Using User's Test Key)
    // ----------------------------------------------------
    function payWithRazorpay(amount, description, onSuccess) {
        if (typeof Razorpay === "undefined") {
            window.showAlert("Payment Error", "Razorpay SDK not loaded. Check internet connection.");
            return;
        }

        const userName = localStorage.getItem("userName") || "Guest User";
        const userEmail = localStorage.getItem("userEmail") || "guest@urbaneats.com";

        const options = {
            "key": "rzp_test_SaEov5QYCgmrOa", // User's specific test key from script.js
            "amount": Math.round(amount * 100), // Amount in paise
            "currency": "INR",
            "name": "URBAN EATS",
            "description": description,
            "image": "/assets/hero_food_transparent.png",
            "handler": function (response) {
                // On success, trigger the backend call
                onSuccess(response.razorpay_payment_id || "PAY_" + Math.random().toString(36).substr(2, 9));
            },
            "prefill": {
                "name": userName,
                "email": userEmail,
                "contact": "9876543210"
            },
            "theme": {
                "color": "#e11d48"
            }
        };

        const rzp = new Razorpay(options);
        rzp.on('payment.failed', function (response){
            alert("Payment was unsuccessful or cancelled.");
        });
        rzp.open();
    }

    document.getElementById("bookTableBtn").addEventListener("click", async () => {
        if (!selectedTableId) return;
        if (!localStorage.getItem("jwt")) {
            alert("Please login first to make a reservation!");
            window.location.href = "auth.html";
            return;
        }

        const dateTimeVal = dineInDateTime.value;
        if (!dateTimeVal) return alert("Please select a date and time!");
        
        const [date, time] = dateTimeVal.split("T");
        const occasion = document.getElementById("dineInOccasion").value || "Dining";
        const guestCountVal = parseInt(guestCountInput.value) || 2;
        const subtotal = guestCountVal * 59; 
        const tax = subtotal * 0.03;
        const totalAmount = subtotal + tax;

        // TRIGGER RAZORPAY
        payWithRazorpay(totalAmount, `Table Reservation - T${selectedTableId}`, async (paymentId) => {
            // Set Button to Loading State
            const btn = document.getElementById("bookTableBtn");
            const originalText = btn.innerHTML;
            btn.innerHTML = `<span class="animate-spin">🔄</span> Saving Booking...`;
            btn.disabled = true;

            try {
                const res = await fetch(`/api/seat-bookings`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": "Bearer " + localStorage.getItem("jwt")
                    },
                    body: JSON.stringify({
                        bookingType: "Table",
                        seats: [selectedTableId.toString()],
                        date: date,
                        time: time,
                        guestCount: guestCountVal,
                        occasion: occasion,
                        bookingFee: subtotal, // This is the base fee adjusted on bill
                        paymentId: paymentId
                    })
                });
                
                if (res.ok) {
                    showSuccess("Your Table has been reserved successfully! The ₹59/guest booking fee will be adjusted on your final bill. Payment ID: " + paymentId);
                    selectedTableId = null;
                    renderTables(); 
                    updateDineInPayment();
                } else {
                    const err = await res.json();
                    alert(err.error || "Failed to book table.");
                    renderTables(); 
                }
            } catch (e) {
                console.error(e);
                alert("Network error processing reservation.");
            } finally {
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        });
    });
    
    document.getElementById("bookHallBtn").addEventListener("click", async () => {
        if (!localStorage.getItem("jwt")) {
            alert("Please login first to make a reservation!");
            window.location.href = "auth.html";
            return;
        }

        const guestRange = document.getElementById("hallGuestCount").value;
        if (!guestRange) return alert("Please select the approximate number of guests.");
        
        const dateTimeVal = document.getElementById("hallDateTime").value;
        if (!dateTimeVal) return alert("Please select a date and time!");

        const [date, time] = dateTimeVal.split("T");
        const occasion = document.getElementById("hallOccasion").value || "Event";

        // TRIGGER RAZORPAY for Hall
        payWithRazorpay(currentHallTotal, `Party Hall Booking (${guestRange})`, async (paymentId) => {
            const btn = document.getElementById("bookHallBtn");
            const originalText = btn.innerHTML;
            btn.innerHTML = `<span class="animate-spin">🔄</span> Saving Booking...`;
            btn.disabled = true;

            try {
                const res = await fetch(`/api/seat-bookings`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": "Bearer " + localStorage.getItem("jwt")
                    },
                    body: JSON.stringify({
                        bookingType: "Hall",
                        hall: `Party Hall (${guestRange} Guests)`,
                        seats: [], 
                        date: date,
                        time: time,
                        guestCount: 0,
                        occasion: occasion,
                        bookingFee: Math.round(currentHallTotal),
                        paymentId: paymentId
                    })
                });
                
                if (res.ok) {
                    showSuccess("Your Party Hall has been booked successfully! Venue is now locked for your event. Payment ID: " + paymentId);
                    document.getElementById("hallDateTime").value = "";
                    document.getElementById("hallOccasion").value = "";
                    document.getElementById("hallGuestCount").value = "";
                    updateHallPayment();
                } else {
                    const err = await res.json();
                    alert(err.error || "Failed to book hall.");
                }
            } catch (e) {
                console.error(e);
                alert("Network error processing hall reservation.");
            } finally {
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        });
    });

    closeSuccessBtn.addEventListener("click", () => {
        successModal.classList.add("opacity-0");
        successModal.children[0].classList.add("scale-90");
        setTimeout(() => {
            successModal.classList.add("hidden");
        }, 300); // Wait for transition
    });
});
