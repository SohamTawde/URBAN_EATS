package com.Javadine.repository;

import com.Javadine.model.SeatBooking;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface SeatBookingRepository
        extends MongoRepository<SeatBooking, String> {

    List<SeatBooking> findByUserEmail(String userEmail);

    List<SeatBooking> findByDateAndTimeAndStatus(
            String date,
            String time,
            String status
    );

    List<SeatBooking> findByDateAndStatus(
            String date,
            String status
    );

    List<SeatBooking> findAllByOrderByCreatedAtDesc();
}

