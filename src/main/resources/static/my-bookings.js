/* =========================
   USER BOOKINGS (Premium UI)
========================= */

const bookingList = document.getElementById("bookingList");

async function loadMyBookings() {
    const email = localStorage.getItem("userEmail");
    const jwt = localStorage.getItem("jwt");

    if (!email || !jwt) {
        bookingList.innerHTML = `
            <div class="col-span-full py-20 text-center">
                <div class="text-5xl mb-4">🔐</div>
                <h3 class="text-2xl font-bold mb-2">Login Required</h3>
                <p class="text-zinc-500 mb-6">Please sign in to view your majestic reservation history.</p>
                <a href="auth.html" class="px-8 py-3 bg-primary text-white font-bold rounded-full hover:bg-rose-700 transition">Sign In Now</a>
            </div>
        `;
        return;
    }

    bookingList.innerHTML = `
        <div class="col-span-full py-20 text-center animate-pulse">
            <h3 class="text-xl font-bold text-zinc-500">Retrieving your bookings...</h3>
        </div>
    `;

    try {
        const res = await fetch(`/api/seat-bookings/my?email=${encodeURIComponent(email)}`, {
            headers: {
                "Authorization": "Bearer " + jwt
            }
        });

        if (!res.ok) throw new Error("Failed to fetch bookings.");

        const bookings = await res.json();
        bookingList.innerHTML = "";

        if (!bookings || bookings.length === 0) {
            bookingList.innerHTML = `
                <div class="col-span-full py-20 text-center bg-zinc-50 dark:bg-zinc-800/50 rounded-3xl border border-zinc-200 dark:border-zinc-800">
                    <div class="text-5xl mb-4">🍽️</div>
                    <h3 class="text-2xl font-bold mb-2">No Reservations Found</h3>
                    <p class="text-zinc-500 mb-6">You haven't booked any tables or event halls with us yet.</p>
                    <a href="book-table.html" class="px-8 py-3 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold rounded-full hover:bg-zinc-800 dark:hover:bg-zinc-200 shadow-xl transition">Explore Dining Experiences ➔</a>
                </div>
            `;
            return;
        }

        bookings.forEach(b => {
            const isHall = b.bookingType === "Hall";
            const isActive = b.status === "ACTIVE";
            
            // Decorative elements
            const badgeIcon = isHall ? "🎉" : "🪑";
            const cardBg = isHall ? "bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20" : "bg-white dark:bg-zinc-900";
            const borderGlow = isActive ? "border-emerald-200 dark:border-emerald-800 shadow-[0_4px_20px_rgba(16,185,129,0.05)]" : "border-zinc-200 dark:border-zinc-800 opacity-70";
            
            let seatsInfo = "";
            if (isHall) {
                seatsInfo = `<p class="text-xl font-bold text-zinc-800 dark:text-zinc-100">${b.hall}</p><p class="text-zinc-500 text-sm">Venue Booked</p>`;
            } else {
                seatsInfo = `<p class="text-xl font-bold text-zinc-800 dark:text-zinc-100">Table ${b.seats?.join(", ") || "-"}</p><p class="text-zinc-500 text-sm">${b.guestCount} Guests</p>`;
            }

            bookingList.innerHTML += `
                <div class="relative overflow-hidden ${cardBg} border-2 ${borderGlow} rounded-3xl p-6 sm:p-8 transition-transform hover:-translate-y-1 hover:shadow-xl">
                    <div class="absolute top-0 right-0 bg-primary text-white text-[10px] font-black uppercase tracking-widest px-4 py-1.5 rounded-bl-xl shadow-md z-10">
                         URBAN EATS BOOKING
                    </div>
                    
                    <div class="flex items-center justify-between mb-6">
                        <div class="flex items-center gap-4">
                            <div class="w-14 h-14 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center text-3xl shadow-sm border border-zinc-100 dark:border-zinc-700">
                                ${badgeIcon}
                            </div>
                            <div>
                                <h3 class="text-lg font-black tracking-tight">${isHall ? "Event Hall Booking" : "Premium Dine-in"}</h3>
                                <p class="text-sm font-semibold ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'} flex items-center gap-1">
                                    <span class="w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-rose-500'}"></span>
                                    ${b.status}
                                </p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="grid grid-cols-2 gap-4 mb-6 pt-6 border-t border-zinc-200/50 dark:border-zinc-700/50">
                        <div>
                            <p class="text-xl font-bold text-zinc-800 dark:text-zinc-100">${b.date}</p>
                            <p class="text-zinc-500 text-sm">Date</p>
                        </div>
                        <div>
                            <p class="text-xl font-bold text-zinc-800 dark:text-zinc-100">${b.time}</p>
                            <p class="text-zinc-500 text-sm">Arrival Time</p>
                        </div>
                        <div>
                            ${seatsInfo}
                        </div>
                        <div>
                            <p class="text-xl font-bold text-primary">₹${b.bookingFee}</p>
                            <p class="text-zinc-500 text-sm">Amount Paid • ${b.paymentStatus || 'PAID'}</p>
                        </div>
                    </div>

                    ${isActive ? `
                        <div class="mt-4 pt-4 border-t border-zinc-200/50 dark:border-zinc-700/50 flex justify-end">
                            <button onclick="cancelBooking('${b.id}')"
                                    class="text-xs font-bold uppercase tracking-widest text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-4 py-2 rounded-full transition-colors">
                                Cancel Reservation
                            </button>
                        </div>
                    ` : ""}
                </div>
            `;
        });

    } catch (err) {
        console.error(err);
        bookingList.innerHTML = `<div class="col-span-full text-center text-rose-500 font-bold p-10">⚠️ Error loading bookings. Please refresh.</div>`;
    }
}

async function cancelBooking(id) {
    if (!confirm("Are you sure you want to cancel this booking? This action cannot be reversed.")) return;

    try {
        const res = await fetch(`/api/seat-bookings/cancel/${id}`, {
            method: "PUT",
            headers: {
                "Authorization": "Bearer " + localStorage.getItem("jwt")
            }
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            alert("❌ " + (errData.error || "Failed to cancel booking."));
            return;
        }

        alert("✅ Booking cancelled successfully!");
        loadMyBookings();

    } catch (err) {
        console.error(err);
        alert("⚠️ Something went wrong. Try again.");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    loadMyBookings();
});
