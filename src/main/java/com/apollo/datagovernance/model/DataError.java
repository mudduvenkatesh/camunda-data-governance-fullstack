package com.apollo.datagovernance.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

/**
 * Represents a single data quality error discovered on a {@link Customer} record.
 * Errors travel through the workflow: Custodian classifies → Steward validates (functional)
 * → (optional) Vendor resolves → Owner accepts → deployed to prod.
 */
@Entity
@Table(name = "data_errors")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DataError {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    // ── What is wrong ────────────────────────────────────────────────────────
    @Column(nullable = false)
    private String fieldName;           // e.g. "taxId", "email", "legalEntityType"

    @Column(nullable = false, length = 1000)
    private String originalValue;

    @Column(length = 1000)
    private String proposedCorrection;  // set by Custodian/Steward/Vendor

    @Column(length = 2000)
    private String errorDescription;    // human-readable description of the problem

    // ── Classification (Task 1) ───────────────────────────────────────────────
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private ErrorType errorType = ErrorType.UNCLASSIFIED;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private ErrorSeverity severity = ErrorSeverity.MEDIUM;

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private ErrorStatus status = ErrorStatus.OPEN;

    private boolean requiresExternalVendor;    // triggers Task 1b
    private String  externalVendorRef;         // vendor ticket / provider reference

    // ── Audit ─────────────────────────────────────────────────────────────────
    @Column(nullable = false, updatable = false)
    @Builder.Default
    private Instant raisedAt = Instant.now();

    private Instant classifiedAt;
    private Instant stewardReviewedAt;
    private Instant vendorResolvedAt;
    private Instant ownerAcceptedAt;

    private String custodianId;
    private String stewardId;
    private String vendorContact;
    private String ownerId;

    @Column(length = 2000)
    private String ownerComments;

    // ── Zeebe correlation ─────────────────────────────────────────────────────
    private String processInstanceKey;
    private String workflowCorrelationId;

    // ─────────────────────────────────────────────────────────────────────────
    // Enums
    // ─────────────────────────────────────────────────────────────────────────

    public enum ErrorType {
        /** Not yet reviewed by the Custodian */
        UNCLASSIFIED,
        /**
         * TECHNICAL – data format/constraint issues (wrong pattern, null mandatory field,
         * duplicate key, referential integrity). Resolved by Custodian or Vendor.
         */
        TECHNICAL,
        /**
         * FUNCTIONAL – business rule violations (invalid legal entity type, mismatched
         * tax jurisdiction, conflicting KYC attributes). Routed to Data Steward.
         */
        FUNCTIONAL
    }

    public enum ErrorSeverity {
        LOW, MEDIUM, HIGH, CRITICAL
    }

    public enum ErrorStatus {
        /** Initial state — waiting for Custodian review */
        OPEN,
        /** Custodian has classified the error */
        CLASSIFIED,
        /** Functional error — awaiting Steward review */
        PENDING_STEWARD,
        /** Steward has reviewed and proposed a correction */
        STEWARD_REVIEWED,
        /** Needs external data provider input */
        PENDING_VENDOR,
        /** Vendor has provided a resolution */
        VENDOR_RESOLVED,
        /** All errors aggregated — awaiting Owner acceptance */
        PENDING_OWNER,
        /** Owner accepted — queued for production deployment */
        ACCEPTED,
        /** Owner rejected — sent back to Custodian */
        REJECTED,
        /** Successfully deployed to production */
        DEPLOYED
    }
}
