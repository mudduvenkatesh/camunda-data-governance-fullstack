package com.apollo.datagovernance.worker;

import com.apollo.datagovernance.model.*;
import com.apollo.datagovernance.model.DataError.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  TASK 2 — Data Steward Functional Error Review              ║
 * ╠══════════════════════════════════════════════════════════════╣
 * ║  Role:         data-stewards                                ║
 * ║  BPMN element: Task_StewardReview                          ║
 * ║  Form:         StewardReviewForm                            ║
 * ║  SLA:          48 hours                                     ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * <p>The Data Steward is the business-domain expert for data quality. They receive
 * only the <strong>functional errors</strong> flagged by the Custodian in Task 1.
 *
 * <h3>Steward Responsibilities</h3>
 * <ul>
 *   <li>Validate whether the Custodian's classification is correct</li>
 *   <li>Identify the specific business rule that is violated</li>
 *   <li>Propose the authoritative corrected value based on business knowledge</li>
 *   <li>Flag errors that need external vendor data (e.g. jurisdiction-specific rules)</li>
 *   <li>Document the rationale for each correction for the Owner's review</li>
 * </ul>
 *
 * <h3>Business Rule Examples for Customer Data</h3>
 * <ul>
 *   <li>CORPORATE entities must have a non-null {@code taxId}</li>
 *   <li>Email must match the domain of the {@code legalEntityType}</li>
 *   <li>LEI code must be 20 characters and pass the ISO 17442 check digit</li>
 *   <li>TRUST entities require a trust deed reference number</li>
 *   <li>Tax jurisdiction must align with the registered address country</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class StewardReviewWorker {

    /**
     * Processes the Steward's submitted resolutions for functional errors.
     *
     * @param correlationId       Workflow correlation ID.
     * @param stewardId           Identity of the reviewing Steward.
     * @param stewardResolutions  Per-error resolutions including corrected values.
     * @return Updated process variables to merge back into Camunda.
     */
    public Map<String, Object> processStewardSubmission(
            String correlationId,
            String stewardId,
            List<WorkflowVariables.StewardResolution> stewardResolutions) {

        log.info("[Task 2 - Steward Review] Steward '{}' submitted {} resolutions " +
                 "for correlationId={}", stewardId, stewardResolutions.size(), correlationId);

        // Check if any functional error also needs vendor data
        boolean requiresExternalVendor = stewardResolutions.stream()
                .anyMatch(WorkflowVariables.StewardResolution::isNeedsVendorData);

        if (requiresExternalVendor) {
            List<String> vendorNeededFor = stewardResolutions.stream()
                    .filter(WorkflowVariables.StewardResolution::isNeedsVendorData)
                    .map(WorkflowVariables.StewardResolution::getErrorId)
                    .collect(Collectors.toList());
            log.info("[Task 2] Steward flagged {} errors requiring external vendor: {}",
                    vendorNeededFor.size(), vendorNeededFor);
        }

        Map<String, Object> updatedVars = new LinkedHashMap<>();
        updatedVars.put("stewardId",              stewardId);
        updatedVars.put("stewardResolutions",     stewardResolutions);
        updatedVars.put("stewardReviewedAt",      Instant.now().toString());
        // Note: requiresExternalVendor may be updated here if Steward also flags vendor need
        // This is an OR with the Custodian's flag — use Camunda FEEL expression in gateway
        // to combine: =requiresExternalVendor = true OR stewardFlagsVendor = true
        updatedVars.put("stewardFlagsVendor",     requiresExternalVendor);

        log.info("[Task 2] Steward review complete — {} functional errors resolved, " +
                 "requiresExternalVendor={}", stewardResolutions.size(), requiresExternalVendor);

        return updatedVars;
    }

    /**
     * Builder helper for tests and demos.
     */
    public static WorkflowVariables.StewardResolution buildResolution(
            String errorId,
            String businessRule,
            String correctedValue,
            boolean needsVendor,
            String notes) {

        return WorkflowVariables.StewardResolution.builder()
                .errorId(errorId)
                .businessRuleViolation(businessRule)
                .correctedValue(correctedValue)
                .needsVendorData(needsVendor)
                .stewardNotes(notes)
                .build();
    }
}
