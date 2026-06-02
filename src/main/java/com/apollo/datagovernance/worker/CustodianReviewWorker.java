package com.apollo.datagovernance.worker;

import com.apollo.datagovernance.model.*;
import com.apollo.datagovernance.model.DataError.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.camunda.zeebe.spring.client.annotation.JobWorker;
import io.camunda.zeebe.spring.client.annotation.Variable;
import io.camunda.zeebe.client.api.response.ActivatedJob;
import io.camunda.zeebe.client.api.worker.JobClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;

/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  TASK 1 — Data Custodian Error Review                       ║
 * ╠══════════════════════════════════════════════════════════════╣
 * ║  Role:         data-custodians                              ║
 * ║  BPMN element: Task_CustodianReview                        ║
 * ║  Form:         CustodianReviewForm                          ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * <p>This is a <strong>User Task</strong> in the BPMN. This worker is NOT the
 * task handler itself — Camunda Tasklist handles the UI interaction. Instead,
 * this class provides the <em>completion delegate</em> that is invoked when
 * the Custodian submits their form in Tasklist (via a webhook or direct API call
 * from your custom Tasklist integration).
 *
 * <p>In practice, with Camunda 8's built-in Tasklist you would complete user
 * tasks via the Tasklist REST API. This component also demonstrates how to
 * process the submitted form payload and update process variables accordingly.
 *
 * <h3>Custodian Responsibilities</h3>
 * <ul>
 *   <li>Review each error on the Customer record</li>
 *   <li>Classify every error as {@code TECHNICAL} or {@code FUNCTIONAL}</li>
 *   <li>Provide a proposed correction for technical errors (if known)</li>
 *   <li>Flag errors that require external vendor input</li>
 *   <li>Add notes for the Steward on functional errors</li>
 * </ul>
 *
 * <h3>Outcomes</h3>
 * <ul>
 *   <li>{@code hasFunctionalErrors = true} → routes to Task 2 (Steward Review)</li>
 *   <li>{@code requiresExternalVendor = true} → routes to Task 1b (Vendor Resolution)</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class CustodianReviewWorker {

    private final ObjectMapper objectMapper;

    /**
     * Called by the Custodian Review <em>completion</em> handler.
     *
     * <p>Note: In Camunda 8, user tasks are completed via Tasklist or the
     * {@code /v1/tasks/{taskId}/complete} REST endpoint — not via a job worker.
     * This method is invoked as a service delegate <em>after</em> the user task
     * completes, demonstrating the variable-update pattern.
     *
     * <p>For fully automated testing, this method can be invoked directly with
     * a stubbed {@link ActivatedJob}.
     */
    public Map<String, Object> processCustodianSubmission(
            String correlationId,
            List<WorkflowVariables.ErrorDecision> decisions) {

        log.info("[Task 1 - Custodian Review] Processing {} error decisions for correlationId={}",
                decisions.size(), correlationId);

        boolean hasFunctionalErrors = decisions.stream()
                .anyMatch(d -> d.getClassification() == ErrorType.FUNCTIONAL);

        boolean requiresExternalVendor = decisions.stream()
                .anyMatch(WorkflowVariables.ErrorDecision::isRequiresVendor);

        long technicalCount = decisions.stream()
                .filter(d -> d.getClassification() == ErrorType.TECHNICAL)
                .count();

        long functionalCount = decisions.stream()
                .filter(d -> d.getClassification() == ErrorType.FUNCTIONAL)
                .count();

        long vendorCount = decisions.stream()
                .filter(WorkflowVariables.ErrorDecision::isRequiresVendor)
                .count();

        log.info("[Task 1] Classification summary — technical={}, functional={}, needsVendor={}, " +
                 "hasFunctionalErrors={}, requiresExternalVendor={}",
                technicalCount, functionalCount, vendorCount,
                hasFunctionalErrors, requiresExternalVendor);

        // Build variables map to inject back into the process
        Map<String, Object> updatedVars = new LinkedHashMap<>();
        updatedVars.put("hasFunctionalErrors",     hasFunctionalErrors);
        updatedVars.put("requiresExternalVendor",  requiresExternalVendor);
        updatedVars.put("technicalErrors",         (int) technicalCount);
        updatedVars.put("functionalErrors",        (int) functionalCount);
        updatedVars.put("vendorErrors",            (int) vendorCount);
        updatedVars.put("custodianDecisions",      decisions);
        updatedVars.put("custodianReviewedAt",     Instant.now().toString());

        return updatedVars;
    }

    /**
     * Example of a custodian decision builder — used in tests and demos.
     */
    public static WorkflowVariables.ErrorDecision buildDecision(
            String errorId,
            ErrorType classification,
            boolean requiresVendor,
            String proposedCorrection,
            String notes) {

        return WorkflowVariables.ErrorDecision.builder()
                .errorId(errorId)
                .classification(classification)
                .requiresVendor(requiresVendor)
                .proposedCorrection(proposedCorrection)
                .custodianNotes(notes)
                .build();
    }
}
