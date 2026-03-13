package com.Javadine.controller;

import com.Javadine.model.SeatBooking;
import com.Javadine.repository.SeatBookingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/seat-bookings")
@CrossOrigin
public class SeatBookingController {

    @Autowired
    private SeatBookingRepository repo;

    // =========================
    // USER: CREATE BOOKING (WITH CONFLICT CHECK)
    // =========================
    @PostMapping
    public SeatBooking createBooking(@RequestBody SeatBooking booking) {

        // 1️⃣ Find already booked seats for same date & time
        List<String> occupiedSeats =
                repo.findByDateAndTimeAndStatus(
                                booking.getDate(),
                                booking.getTime(),
                                "ACTIVE"
                        ).stream()
                        .flatMap(b -> b.getSeats().stream())
                        .toList();

        // 2️⃣ Conflict check
        for (String seat : booking.getSeats()) {
            if (occupiedSeats.contains(seat)) {
                throw new RuntimeException("SEAT_ALREADY_BOOKED");
            }
        }


        // 3️⃣ Save booking
        booking.setStatus("ACTIVE");
        return repo.save(booking);
    }

    // =========================
    // USER: MY BOOKINGS
    // =========================
    @GetMapping("/my")
    public List<SeatBooking> myBookings(@RequestParam String email) {
        return repo.findByUserEmail(email);
    }

    // =========================
    // USER: CANCEL BOOKING
    // =========================
    @PutMapping("/cancel/{id}")
    public SeatBooking cancelBooking(@PathVariable String id) {
        SeatBooking booking = repo.findById(id)
                .orElseThrow(() -> new RuntimeException("Booking not found"));

        booking.setStatus("CANCELLED");
        return repo.save(booking);
    }

    // =========================
    // OWNER: ALL BOOKINGS
    // =========================
    @GetMapping("/all")
    public List<SeatBooking> allBookings() {
        return repo.findAll();
    }

    // =========================
    // FRONTEND: OCCUPIED SEATS (DATE + TIME)
    // =========================
    @GetMapping("/occupied")
    public List<String> getOccupiedSeats(
            @RequestParam String date,
            @RequestParam String time
    ) {
        return repo.findByDateAndTimeAndStatus(date, time, "ACTIVE")
                .stream()
                .flatMap(b -> b.getSeats().stream())
                .toList();
    }

}
