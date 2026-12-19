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
    public synchronized ResponseEntity<?> createBooking(@RequestBody SeatBooking booking, Principal principal) {

        // Set userEmail from JWT to prevent spoofing
        booking.setId(null);
        booking.setCreatedAt(new java.util.Date());
        booking.setUserEmail(principal.getName());
        boolean table = "Table".equals(booking.getBookingType());
        if (booking.getSeats()==null || booking.getDate()==null || booking.getTime()==null ||
                (table ? booking.getSeats().size()!=1 || booking.getSeats().get(0)==null ||
                    !booking.getSeats().get(0).matches("[1-9]|10") :
                    !"Hall".equals(booking.getBookingType()) || !booking.getSeats().isEmpty() ||
                    booking.getHall()==null || booking.getHall().length()>100))
            return ResponseEntity.badRequest().body(Map.of("error","Check the booking details."));
        try {
            java.time.LocalDate.parse(booking.getDate());
            java.time.LocalTime.parse(booking.getTime());
        } catch (java.time.DateTimeException ex) {
            return ResponseEntity.badRequest().body(Map.of("error","Invalid date or time."));
        }

        // 1. Precise time cutoff for demo (1 minute expiration)
        java.util.Date oneMinuteAgo = new java.util.Date(System.currentTimeMillis() - 60 * 1000);

        List<SeatBooking> existingBookings = reserved(booking.getDate(), booking.getTime());

        // Collect occupied seats from surviving active bookings
        List<String> occupiedSeats = existingBookings.stream()
                .filter(b -> "CONFIRMED".equals(b.getStatus()) || (b.getCreatedAt() == null || b.getCreatedAt().after(oneMinuteAgo)))
                .flatMap(b -> b.getSeats().stream())
                .toList();

        // 2. Conflict check
        for (String seat : booking.getSeats()) {
            if (occupiedSeats.contains(seat)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "Seat " + seat + " is already occupied. Please try after 1 min"));
            }
        }

        // 3. Save booking
        booking.setStatus("ACTIVE");
        SeatBooking saved = repo.insert(booking);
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
        if (!"CONFIRMED".equals(status) && !"REJECTED".equals(status))
            return ResponseEntity.badRequest().build();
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
        java.util.Date oneMinuteAgo = new java.util.Date(System.currentTimeMillis() - 60 * 1000);
        List<SeatBooking> existingBookings = reserved(date,time);

        List<String> seats = existingBookings.stream()
                .filter(b -> "CONFIRMED".equals(b.getStatus()) || (b.getCreatedAt() == null || b.getCreatedAt().after(oneMinuteAgo)))
                .flatMap(b -> b.getSeats().stream())
                .toList();

        return ResponseEntity.ok(seats);
    }
    private List<SeatBooking> reserved(String date, String time) {
        var bookings = new java.util.ArrayList<>(repo.findByDateAndTimeAndStatus(date,time,"ACTIVE"));
        bookings.addAll(repo.findByDateAndTimeAndStatus(date,time,"CONFIRMED"));
        return bookings;
    }
}
