/* =========================
   USER BOOKINGS (MongoDB)
========================= */

const bookingList = document.getElementById("bookingList");

async function loadMyBookings() {
    const email = localStorage.getItem("userEmail");

    if (!email) {
        bookingList.innerHTML = "<p>Please login to see your bookings.</p>";
        return;
    }

    try {
        const res = await fetch(`/api/seat-bookings/my?email=${encodeURIComponent(email)}`, {
            headers: {
                "Authorization": "Bearer " + localStorage.getItem("jwt")
            }
        });

        const bookings = await res.json();
        bookingList.innerHTML = "";

        if (!bookings || bookings.length === 0) {
            bookingList.innerHTML = "<p class='text-zinc-500'>No bookings yet.</p>";
            return;
        }

        bookings.forEach(b => {
            bookingList.innerHTML += `
                <div class="border p-4 rounded-xl mb-4 bg-white">
                    <p><b>Date:</b> ${b.date}</p>
                    <p><b>Time:</b> ${b.time}</p>
                    <p><b>Seats:</b> ${b.seats?.join(", ") || "-"}</p>
                    <p><b>Type:</b> ${b.bookingType}</p>
                    ${b.hall ? `<p><b>Hall:</b> ${b.hall}</p>` : ""}
                    <p><b>Status:</b> 
                        <span class="${b.status === 'ACTIVE' ? 'text-green-600' : 'text-red-500'}">
                            ${b.status}
                        </span>
                    </p>

                    ${b.status === "ACTIVE" ? `
                        <button onclick="cancelBooking('${b.id}')"
                                class="mt-2 bg-red-500 text-white px-3 py-1 rounded">
                            Cancel Booking
                        </button>` : ""}
                </div>
            `;
        });

    } catch (err) {
        console.error(err);
        bookingList.innerHTML = "<p>Error loading bookings</p>";
    }
}

async function cancelBooking(id) {
    if (!(await window.showConfirm("Cancel Booking", "Are you sure you want to cancel this booking?"))) return;

    try {
        const res = await fetch("/api/seat-bookings", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + localStorage.getItem("jwt")
            },
            body: JSON.stringify({
                userEmail: localStorage.getItem("userEmail"),
                bookingType: bookingType.value,
                seats: selectedSeats,
                hall: bookingType.value === "party"
                    ? document.getElementById("hallSelect")?.value
                    : null,
                date: bookingDate.value,
                time: bookingTime.value
            })
        });

        if (!res.ok) {
            const msg = await res.text();
            showToast("❌ Seats already booked. Please select different seats.");
            return;
        }

        showToast("✅ Booking confirmed!", "success");

        dateTimeModal.classList.add("hidden");
        bookingModal.classList.add("hidden");

    } catch (err) {
        console.error(err);
        showToast("⚠️ Something went wrong. Try again.");
    }

}

loadMyBookings();
