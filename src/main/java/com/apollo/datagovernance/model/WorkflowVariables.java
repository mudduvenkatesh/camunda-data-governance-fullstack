package com.apollo.datagovernance.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Serialisable snapshot of everything Camunda carries as process variables
 * through the data-error-review workflow.
 *
 * <p>Only POJOs — no JPA entities. Camunda serialises these as JSON in Zeebe.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class WorkflowVariables {

    // ── Correlation ───────────────────────────────────────────────────────────
    private String workflowCorrelationId;   // UUID, ties process instance to DB records
    private String customerId;
    private String customerName;
    private String dataSourceSystem;

    // ── Error summary counts (set at start, updated at each task) ─────────────
    private int totalErrors;
    private int technicalErrors;
    private int functionalErrors;
    private int vendorErrors;

    // ── Gateway decision flags ────────────────────────────────────────────────
    /** Set by Task 1: Custodian Review */
    private boolean hasFunctionalErrors;
    /** Set by Task 1 or Task 2: either Custodian or Steward flags external need */
    private boolean requiresExternalVendor;

    // ── Task 1: Custodian output ──────────────────────────────────────────────
    private String custodianId;
    private Instant custodianReviewedAt;
    private List<ErrorDecision> custodianDecisions;

    // ── Task 1b: Vendor output ────────────────────────────────────────────────
    private String vendorOrganisation;
    private String vendorContact;
    private Instant vendorResolvedAt;
    private List<VendorResolution> vendorResolutions;

    // ── Task 2: Steward output ────────────────────────────────────────────────
    private String stewardId;
    private Instant stewardReviewedAt;
    private List<StewardResolution> stewardResolutions;

    // ── Compiled summary (service task before Task 3) ─────────────────────────
    private ResolutionSummary resolutionSummary;

    // ── Task 3: Owner output ──────────────────────────────────────────────────
    private String  ownerId;
    private String  ownerDecision;          // "ACCEPTED" | "REJECTED"
    private String  ownerComments;
    private Instant ownerDecisionAt;

    // ── Rejection loop counter (prevent infinite loops) ──────────────────────
    @Builder.Default
    private int rejectionCount = 0;

    // ─────────────────────────────────────────────────────────────────────────
    // Nested value objects
    // ─────────────────────────────────────────────────────────────────────────

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ErrorDecision {
        private String errorId;
        private DataError.ErrorType classification;   // TECHNICAL | FUNCTIONAL
        private boolean requiresVendor;
        private String externalVendorRef;
        private String proposedCorrection;
        private String custodianNotes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class StewardResolution {
        private String errorId;
        private String businessRuleViolation;
        private String correctedValue;
        private boolean needsVendorData;
        private String stewardNotes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class VendorResolution {
        private String errorId;
        private String resolvedValue;
        private String evidenceReference;   // e.g. document/ticket number
        private String vendorNotes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ResolutionSummary {
        private int totalResolved;
        private int technicalResolved;
        private int functionalResolved;
        private int vendorResolved;
        private List<String> unresolvedIds;
        private Map<String, String> fieldCorrections;  // fieldName → correctedValue
        private String summaryText;
    }
}
