package com.Javadine.controller;

import com.Javadine.model.SeatBooking;
import com.Javadine.repository.SeatBookingRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/seat-bookings")
public class SeatBookingController {

    private final SeatBookingRepository repo;

    public SeatBookingController(SeatBookingRepository repo) {
        this.repo = repo;
    }

    // =========================
    // USER: CREATE BOOKING (WITH CONFLICT CHECK)
    // =========================
    @PostMapping
    public ResponseEntity<?> createBooking(@RequestBody SeatBooking booking, Principal principal) {

        // Set userEmail from JWT to prevent spoofing
        booking.setUserEmail(principal.getName());

        // 1. Find already booked seats for same date & time
        List<String> occupiedSeats =
                repo.findByDateAndTimeAndStatus(
                                booking.getDate(),
                                booking.getTime(),
                                "ACTIVE"
                        ).stream()
                        .flatMap(b -> b.getSeats().stream())
                        .toList();

        // 2. Conflict check
        for (String seat : booking.getSeats()) {
            if (occupiedSeats.contains(seat)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "Seat " + seat + " is already booked for this date and time"));
            }
        }

        // 3. Save booking
        booking.setStatus("ACTIVE");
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
        return ResponseEntity.ok(repo.findAll());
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
        List<String> seats = repo.findByDateAndTimeAndStatus(date, time, "ACTIVE")
                .stream()
                .flatMap(b -> b.getSeats().stream())
                .toList();
        return ResponseEntity.ok(seats);
    }
}
