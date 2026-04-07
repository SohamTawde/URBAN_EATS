package com.Javadine.model;

import lombok.Getter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;
@Getter
@Document(collection = "seat_bookings")
public class SeatBooking {

    @Id
    private String id;

    private String userEmail;
    private String bookingType;
    private List<String> seats;
    private String hall;
    private String date;
    private String time;
    // 🔥 MOST IMPORTANT PART
    private String status;   // 👈 THIS FIELD IS REQUIRED
    
    private java.util.Date createdAt;

    // ===== GETTERS & SETTERS =====

    public void setId(String id) {
        this.id = id;
    }

    public void setUserEmail(String userEmail) {
        this.userEmail = userEmail;
    }

    public void setBookingType(String bookingType) {
        this.bookingType = bookingType;
    }

    public void setSeats(List<String> seats) {
        this.seats = seats;
    }

    public void setHall(String hall) {
        this.hall = hall;
    }

    public void setDate(String date) {
        this.date = date;
    }

    public void setTime(String time) {
        this.time = time;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public void setCreatedAt(java.util.Date createdAt) {
        this.createdAt = createdAt;
    }
    
    public java.util.Date getCreatedAt() {
        return this.createdAt;
    }
}

