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
                <div class="col-span-full py-20 text-center bg-white/5 dark:bg-zinc-900/50 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 rounded-3xl">
                    <div class="text-6xl mb-4 animate-bounce">🍽️</div>
                    <h3 class="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">No Reservations Found</h3>
                    <p class="text-zinc-500 mb-8 max-w-sm mx-auto">It looks like you haven't booked any seats or party halls with us yet.</p>
                    <a href="/" class="px-8 py-3 bg-primary text-white hover:bg-rose-700 transition-all rounded-full font-bold shadow-xl shadow-primary/20 hover:-translate-y-1">Book a Table Now</a>
                </div>
            `;
            return;
        }

        bookings.forEach(b => {
            const isActive = b.status === 'ACTIVE';
            const statusColor = isActive ? 'bg-green-500/10 text-green-600 dark:text-green-500 border-green-500/20 shadow-[0_0_15px_rgba(34,197,94,0.3)]' : 'bg-red-500/10 text-red-500 dark:text-red-500 border-red-500/20';
            
            bookingList.innerHTML += `
                <div class="glass dark:bg-zinc-900/60 p-6 rounded-3xl border border-zinc-200/50 dark:border-zinc-800 transition-all duration-300 hover:border-primary/40 hover:shadow-2xl hover:shadow-primary/5 flex flex-col justify-between group">
                    <div>
                        <div class="flex justify-between items-start mb-6">
                            <div>
                                <h3 class="text-2xl font-black text-zinc-900 dark:text-zinc-50 tracking-tight">${b.bookingType === 'party' ? 'Party Hall' : 'Table Reservation'}</h3>
                                <div class="text-[11px] font-mono font-bold text-zinc-400 mt-1 uppercase tracking-widest">ID: ${b.id.substring(b.id.length - 8)}</div>
                            </div>
                            <span class="px-4 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-full border ${statusColor}">
                                ${b.status}
                            </span>
                        </div>
                        
                        <div class="space-y-4">
                            <div class="flex items-center gap-4 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-700/50 group-hover:bg-primary/5 group-hover:border-primary/10 transition-colors">
                                <span class="bg-white dark:bg-zinc-700 w-10 h-10 flex items-center justify-center rounded-xl text-lg shadow-sm">📅</span>
                                <div><div class="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Date</div><div class="font-bold text-zinc-700 dark:text-zinc-200">${b.date}</div></div>
                            </div>
                            <div class="flex items-center gap-4 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-700/50 group-hover:bg-primary/5 group-hover:border-primary/10 transition-colors">
                                <span class="bg-white dark:bg-zinc-700 w-10 h-10 flex items-center justify-center rounded-xl text-lg shadow-sm">🕒</span>
                                <div><div class="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Time</div><div class="font-bold text-zinc-700 dark:text-zinc-200">${b.time}</div></div>
                            </div>
                            <div class="flex items-center gap-4 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-700/50 group-hover:bg-primary/5 group-hover:border-primary/10 transition-colors">
                                <span class="bg-white dark:bg-zinc-700 w-10 h-10 flex items-center justify-center rounded-xl text-lg shadow-sm">🪑</span>
                                <div><div class="text-[10px] font-black text-zinc-400 uppercase tracking-widest">${b.hall ? 'Hall' : 'Seats'}</div><div class="font-bold text-zinc-700 dark:text-zinc-200">${b.hall ? b.hall : (b.seats?.join(", ") || "-")}</div></div>
                            </div>
                        </div>
                    </div>

                    ${isActive ? `
                        <div class="mt-6 pt-6 border-t border-zinc-200/50 dark:border-zinc-800/50">
                            <button onclick="cancelBooking('${b.id}')"
                                    class="w-full text-sm font-bold text-red-500 hover:text-white bg-red-500/10 hover:bg-red-500 px-4 py-3 rounded-2xl transition-all border border-red-500/20 hover:border-transparent active:scale-95 shadow-lg shadow-transparent hover:shadow-red-500/20">
                                Cancel Reservation
                            </button>
                        </div>` : ""}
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
            const msg = await res.text();
            if (typeof showToast === 'function') showToast("❌ Failed to cancel booking. " + msg);
            else alert("Failed to cancel booking.");
            return;
        }

        if (typeof showToast === 'function') showToast("✅ Booking cancelled successfully!", "success");
        else alert("Booking cancelled successfully!");
        
        loadMyBookings(); // Refresh the list dynamically to show the CANCELLED status

    } catch (err) {
        console.error(err);
        if (typeof showToast === 'function') showToast("⚠️ Something went wrong. Try again.");
        else alert("Something went wrong.");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    loadMyBookings();
});
