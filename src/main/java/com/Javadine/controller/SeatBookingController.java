package com.Javadine.controller;

import java.security.Principal;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.Javadine.model.SeatBooking;
import com.Javadine.repository.SeatBookingRepository;

@RestController
@RequestMapping("/api/seat-bookings")
public class SeatBookingController {

    private final SeatBookingRepository repo;

    public SeatBookingController(SeatBookingRepository repo) {
        this.repo = repo;
    }

    private boolean isTimeConflict(String time1, String time2) {
        if (time1 == null || time2 == null) return false;
        try {
            java.time.LocalTime t1 = java.time.LocalTime.parse(time1);
            java.time.LocalTime t2 = java.time.LocalTime.parse(time2);
            long diff = java.time.Duration.between(t1, t2).toMinutes();
            return Math.abs(diff) < 120; // 2 hour buffer
        } catch(Exception e) {
            return time1.equals(time2);
        }
    }

    // =========================
    // USER: CREATE BOOKING (WITH CONFLICT CHECK)
    // =========================
    @PostMapping
    public ResponseEntity<?> createBooking(@RequestBody SeatBooking booking, Principal principal) {

        // Set userEmail from JWT to prevent spoofing
        booking.setUserEmail(principal.getName());

        List<SeatBooking> existingBookings = repo.findByDateAndStatus(booking.getDate(), "ACTIVE");

        // Collect occupied seats from active bookings that clash by time
        List<String> occupiedSeats = existingBookings.stream()
                .filter(b -> "Table".equalsIgnoreCase(b.getBookingType()) && isTimeConflict(b.getTime(), booking.getTime()))
                .flatMap(b -> b.getSeats().stream())
                .toList();

        // 2. Conflict check
        for (String seat : booking.getSeats()) {
            if (occupiedSeats.contains(seat)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "Seat " + seat + " is already booked for this time."));
            }
        }

        // 3. Save booking
        booking.setStatus("ACTIVE");
        if (booking.getBookingFee() <= 0) {
            booking.setBookingFee(booking.getGuestCount() > 0 ? booking.getGuestCount() * 50 : 50);
        }
        if (booking.getPaymentStatus() == null || booking.getPaymentStatus().isBlank()) {
            booking.setPaymentStatus("PAID");
        }
        if (booking.getCreatedAt() == null) {
            booking.setCreatedAt(new java.util.Date());
        }
        SeatBooking saved = repo.save(booking);
        return ResponseEntity.ok(saved);
    }

    // =========================
    // USER: MY BOOKINGS (email from JWT)
    // =========================
    @GetMapping("/my")
    public ResponseEntity<List<SeatBooking>> myBookings(Principal principal) {
        String email = principal.getName();
        return ResponseEntity.ok(repo.findByUserEmail(email));
    }

    // =========================
    // USER: CANCEL BOOKING (only own bookings)
    // =========================
    @PutMapping("/cancel/{id}")
    public ResponseEntity<?> cancelBooking(@PathVariable String id, Principal principal) {
        return repo.findById(id)
                .map(booking -> {
                    // Verify the booking belongs to the authenticated user
                    if (!booking.getUserEmail().equals(principal.getName())) {
                        return ResponseEntity.status(403)
                                .body((Object) Map.of("error", "You can only cancel your own bookings"));
                    }
                    booking.setStatus("CANCELLED");
                    return ResponseEntity.ok((Object) repo.save(booking));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    // =========================
    // OWNER: ALL BOOKINGS
    // =========================
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping("/all")
    public ResponseEntity<List<SeatBooking>> allBookings() {
        return ResponseEntity.ok(repo.findAllByOrderByCreatedAtDesc());
    }

    // =========================
    // OWNER: UPDATE BOOKING STATUS
    // =========================
    @PreAuthorize("hasRole('OWNER')")
    @PutMapping("/status/{id}")
    public ResponseEntity<?> updateStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        return repo.findById(id)
                .map(booking -> {
                    booking.setStatus(status);
                    return ResponseEntity.ok((Object) repo.save(booking));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    // =========================
    // FRONTEND: OCCUPIED SEATS (DATE + TIME)
    // =========================
    @GetMapping("/occupied")
    public ResponseEntity<List<String>> getOccupiedSeats(
            @RequestParam String date,
            @RequestParam String time
    ) {
        List<SeatBooking> existingBookings = repo.findByDateAndStatus(date, "ACTIVE");

        List<String> seats = existingBookings.stream()
                .filter(b -> "Table".equalsIgnoreCase(b.getBookingType()) && isTimeConflict(b.getTime(), time))
                .flatMap(b -> {
                   if (b.getSeats() != null) return b.getSeats().stream();
                   return java.util.stream.Stream.empty();
                })
                .toList();

        return ResponseEntity.ok(seats);
    }
}
