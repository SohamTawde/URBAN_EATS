package com.Javadine.repository;

import com.Javadine.model.JobListing;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface JobListingRepository extends MongoRepository<JobListing, String> {
}
