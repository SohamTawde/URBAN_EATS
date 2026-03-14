package com.Javadine.controller;

import com.Javadine.model.JobApplication;
import com.Javadine.model.JobListing;
import com.Javadine.repository.JobApplicationRepository;
import com.Javadine.repository.JobListingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/admin/jobs")
public class AdminCareersController {

    private final JobListingRepository jobListingRepository;
    private final JobApplicationRepository jobApplicationRepository;

    @Autowired
    public AdminCareersController(JobListingRepository jobListingRepository, JobApplicationRepository jobApplicationRepository) {
        this.jobListingRepository = jobListingRepository;
        this.jobApplicationRepository = jobApplicationRepository;
    }

    // Job Listings Management
    
    @PostMapping
    public ResponseEntity<JobListing> createJobListing(@RequestBody JobListing jobListing) {
        JobListing saved = jobListingRepository.save(jobListing);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteJobListing(@PathVariable String id) {
        if (!jobListingRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        jobListingRepository.deleteById(id);
        return ResponseEntity.ok().build();
    }

    // Job Applications Management

    @GetMapping("/applications")
    public ResponseEntity<List<JobApplication>> getAllApplications() {
        return ResponseEntity.ok(jobApplicationRepository.findAll());
    }

    @PutMapping("/applications/{id}/status")
    public ResponseEntity<JobApplication> updateApplicationStatus(@PathVariable String id, @RequestBody java.util.Map<String, String> body) {
        Optional<JobApplication> optApp = jobApplicationRepository.findById(id);
        if (optApp.isPresent()) {
            JobApplication app = optApp.get();
            String status = body.get("status");
            if (status != null && (status.equals("Accepted") || status.equals("Rejected") || status.equals("Pending"))) {
                app.setStatus(status);
                jobApplicationRepository.save(app);
                return ResponseEntity.ok(app);
            }
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.notFound().build();
    }
}
