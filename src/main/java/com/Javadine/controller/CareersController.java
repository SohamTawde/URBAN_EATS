package com.Javadine.controller;

import com.Javadine.model.JobApplication;
import com.Javadine.model.JobListing;
import com.Javadine.repository.JobApplicationRepository;
import com.Javadine.repository.JobListingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;

@RestController
@RequestMapping("/api/jobs")
public class CareersController {

    private final JobListingRepository jobListingRepository;
    private final JobApplicationRepository jobApplicationRepository;

    @Autowired
    public CareersController(JobListingRepository jobListingRepository, JobApplicationRepository jobApplicationRepository) {
        this.jobListingRepository = jobListingRepository;
        this.jobApplicationRepository = jobApplicationRepository;
    }

    @GetMapping
    public ResponseEntity<List<JobListing>> getAllJobs() {
        return ResponseEntity.ok(jobListingRepository.findAll());
    }

    @PostMapping("/apply")
    public ResponseEntity<String> applyForJob(
            @RequestParam("applicantName") String applicantName,
            @RequestParam("email") String email,
            @RequestParam("phoneNumber") String phoneNumber,
            @RequestParam("positionAppliedFor") String positionAppliedFor,
            @RequestParam("cv") MultipartFile cvFile) {

        try {
            if (cvFile.isEmpty()) {
                return ResponseEntity.badRequest().body("CV file is missing");
            }
            
            String contentType = cvFile.getContentType();
            if (contentType == null || (!contentType.equals("application/pdf") && 
                !contentType.equals("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))) {
                return ResponseEntity.badRequest().body("Only PDF and DOCX files are allowed");
            }

            JobApplication application = new JobApplication();
            application.setApplicantName(applicantName);
            application.setEmail(email);
            application.setPhoneNumber(phoneNumber);
            application.setPositionAppliedFor(positionAppliedFor);
            application.setStatus("Pending");
            application.setAppliedAt(LocalDateTime.now());
            
            application.setCvFileName(cvFile.getOriginalFilename());
            application.setCvContentType(contentType);
            
            String base64Cv = Base64.getEncoder().encodeToString(cvFile.getBytes());
            application.setCvBase64(base64Cv);

            jobApplicationRepository.save(application);
            return ResponseEntity.status(HttpStatus.CREATED).body("Application submitted successfully");

        } catch (Exception e) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("Application submission failed");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Failed to submit application");
        }
    }
}
