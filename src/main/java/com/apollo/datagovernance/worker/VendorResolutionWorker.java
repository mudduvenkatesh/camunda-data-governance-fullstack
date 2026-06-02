package com.apollo.datagovernance.worker;

import com.apollo.datagovernance.model.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;

/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  TASK 1b — External Vendor Error Resolution                 ║
 * ╠══════════════════════════════════════════════════════════════╣
 * ║  Role:         external-vendors                             ║
 * ║  BPMN element: Task_VendorResolution                       ║
 * ║  Form:         VendorResolutionForm                         ║
 * ║  SLA:          5 business days                              ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * <p>This task is <strong>spawned dynamically</strong> when the Custodian (Task 1)
 * or Steward (Task 2) marks one or more errors as requiring external data provider input.
 *
 * <h3>Common scenarios that trigger vendor resolution:</h3>
 * <ul>
 *   <li>Legal entity name mismatch against registry (Companies House, SEC EDGAR)</li>
 *   <li>Tax ID (EIN/VAT) that cannot be validated internally — requires provider confirmation</li>
 *   <li>Stale address data that must be refreshed from a reference data vendor</li>
 *   <li>LEI (Legal Entity Identifier) discrepancy requiring GLEIF verification</li>
 *   <li>KYC data gaps needing bureau refresh (LexisNexis, Dun & Bradstreet)</li>
 * </ul>
 *
 * <h3>Vendor Responsibilities</h3>
 * <ul>
 *   <li>Review the list of flagged errors (field name, original value, error description)</li>
 *   <li>Supply the corrected / authoritative value from their data source</li>
 *   <li>Provide evidence reference (document ID, bureau report ID, registry URL)</li>
 *   <li>Add resolution notes for the Data Owner's review</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class VendorResolutionWorker {

    /**
     * Processes the vendor's submitted resolutions and prepares updated process variables.
     *
     * @param correlationId      Workflow correlation ID for traceability.
     * @param vendorOrganisation Name of the external data provider.
     * @param vendorContact      Contact person at the vendor.
     * @param resolutions        List of per-error resolutions provided by the vendor.
     * @return Updated variables to be merged back into the Camunda process instance.
     */
    public Map<String, Object> processVendorSubmission(
            String correlationId,
            String vendorOrganisation,
            String vendorContact,
            List<WorkflowVariables.VendorResolution> resolutions) {

        log.info("[Task 1b - Vendor Resolution] Received {} resolutions from vendor '{}' " +
                 "for correlationId={}", resolutions.size(), vendorOrganisation, correlationId);

        validateResolutions(resolutions);

        Map<String, Object> updatedVars = new LinkedHashMap<>();
        updatedVars.put("vendorOrganisation",  vendorOrganisation);
        updatedVars.put("vendorContact",       vendorContact);
        updatedVars.put("vendorResolutions",   resolutions);
        updatedVars.put("vendorResolvedAt",    Instant.now().toString());

        log.info("[Task 1b] Vendor resolution complete — {} errors resolved by {}",
                resolutions.size(), vendorOrganisation);

        return updatedVars;
    }

    /**
     * Validates that every resolution has the minimum required fields.
     */
    private void validateResolutions(List<WorkflowVariables.VendorResolution> resolutions) {
        for (WorkflowVariables.VendorResolution res : resolutions) {
            if (res.getErrorId() == null || res.getErrorId().isBlank()) {
                throw new IllegalArgumentException("VendorResolution missing errorId");
            }
            if (res.getResolvedValue() == null || res.getResolvedValue().isBlank()) {
                throw new IllegalArgumentException(
                        "VendorResolution for errorId=" + res.getErrorId() + " missing resolvedValue");
            }
            if (res.getEvidenceReference() == null || res.getEvidenceReference().isBlank()) {
                log.warn("[Task 1b] No evidenceReference provided for errorId={} — " +
                         "Data Owner may request supporting documentation", res.getErrorId());
            }
        }
    }

    /**
     * Builder helper for test fixtures and demos.
     */
    public static WorkflowVariables.VendorResolution buildResolution(
            String errorId,
            String resolvedValue,
            String evidenceRef,
            String notes) {

        return WorkflowVariables.VendorResolution.builder()
                .errorId(errorId)
                .resolvedValue(resolvedValue)
                .evidenceReference(evidenceRef)
                .vendorNotes(notes)
                .build();
    }
}
