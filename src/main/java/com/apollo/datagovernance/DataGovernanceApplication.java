package com.apollo.datagovernance;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Data Governance Workflow Application
 *
 * <p>Entry point for the Camunda 8 / Spring Boot data error review workflow.
 *
 * <h2>Workflow Overview</h2>
 * <pre>
 *  [Start] Data Error Raised
 *      ↓
 *  [Task 1]  Data Custodian Review
 *      ↓ classifies errors as TECHNICAL or FUNCTIONAL
 *  [GW]      Any Functional Errors?
 *      ├── YES → [Task 2] Data Steward Review
 *      └── NO  ──────────────────────────────┐
 *  [GW]      External Vendor Required?        │
 *      ├── YES → [Task 1b] Vendor Resolution  │
 *      └── NO  ──────────────────────────────┘
 *  [Join]    All Errors Resolved
 *      ↓
 *  [Service] Compile Resolution Summary
 *      ↓
 *  [Task 3]  Data Owner Acceptance
 *      ↓
 *  [GW]      Accepted?
 *      ├── YES → [Service] Deploy to Production → [End]
 *      └── NO  → [Service] Notify Rejection → back to Task 1
 * </pre>
 *
 * <h2>Roles</h2>
 * <ul>
 *   <li><b>Data Custodian</b> — classifies errors, marks technical vs functional,
 *       flags external vendor need. Candidate group: {@code data-custodians}</li>
 *   <li><b>Data Steward</b> — validates functional/business-rule errors, proposes
 *       corrections. Candidate group: {@code data-stewards}</li>
 *   <li><b>External Vendor</b> — third-party data provider that supplies missing or
 *       corrected reference data. Candidate group: {@code external-vendors}</li>
 *   <li><b>Data Owner</b> — accepts or rejects the full resolution before prod deploy.
 *       Candidate group: {@code data-owners}</li>
 * </ul>
 */
@SpringBootApplication
@EnableAsync
@EnableScheduling
public class DataGovernanceApplication {

    public static void main(String[] args) {
        SpringApplication.run(DataGovernanceApplication.class, args);
    }
}
