package com.apollo.datagovernance.config;

import com.apollo.datagovernance.model.*;
import com.apollo.datagovernance.service.WorkflowService;
import io.camunda.zeebe.client.api.response.ProcessInstanceEvent;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * REST API for the Data Governance Workflow.
 *
 * <p>Endpoints:
 * <ul>
 *   <li>{@code POST /api/workflows/start}          — start a new review for a customer</li>
 *   <li>{@code POST /api/workflows/{id}/custodian} — submit Custodian review (Task 1)</li>
 *   <li>{@code POST /api/workflows/{id}/steward}   — submit Steward review (Task 2)</li>
 *   <li>{@code POST /api/workflows/{id}/vendor}    — submit Vendor resolution (Task 1b)</li>
 *   <li>{@code POST /api/workflows/{id}/owner}     — submit Owner acceptance (Task 3)</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/workflows")
@RequiredArgsConstructor
@Slf4j
public class WorkflowController {

    private final WorkflowService workflowService;

    // ── Start ─────────────────────────────────────────────────────────────────

    @PostMapping("/start")
    public ResponseEntity<StartResponse> startWorkflow(@Valid @RequestBody StartRequest request) {
        Customer customer = Customer.builder()
                .customerId(request.getCustomerId())
                .fullName(request.getCustomerName())
                .dataSourceSystem(request.getDataSourceSystem())
                .build();

        ProcessInstanceEvent event = workflowService.startDataErrorReview(customer, request.getErrors());

        return ResponseEntity.ok(StartResponse.builder()
                .processInstanceKey(event.getProcessInstanceKey())
                .bpmnProcessId(event.getBpmnProcessId())
                .customerId(request.getCustomerId())
                .message("Data error review workflow started successfully")
                .build());
    }

    // ── Custodian (Task 1) ────────────────────────────────────────────────────

    @PostMapping("/{correlationId}/custodian")
    public ResponseEntity<Map<String, Object>> submitCustodianReview(
            @PathVariable String correlationId,
            @Valid @RequestBody CustodianSubmission submission) {

        log.info("Custodian '{}' submitting review for correlationId={}",
                submission.getCustodianId(), correlationId);

        // In production: complete the Zeebe user task via the Tasklist REST API
        // zeebeTasklistClient.completeTask(submission.getTaskId(), variables)
        return ResponseEntity.ok(Map.of(
                "status", "received",
                "correlationId", correlationId,
                "decisionsCount", submission.getDecisions().size(),
                "message", "Custodian review submitted. Route: " +
                        (submission.getDecisions().stream().anyMatch(d ->
                                d.getClassification() == DataError.ErrorType.FUNCTIONAL)
                                ? "→ Data Steward Review" : "→ Owner Acceptance check")
        ));
    }

    // ── Steward (Task 2) ──────────────────────────────────────────────────────

    @PostMapping("/{correlationId}/steward")
    public ResponseEntity<Map<String, Object>> submitStewardReview(
            @PathVariable String correlationId,
            @Valid @RequestBody StewardSubmission submission) {

        log.info("Steward '{}' submitting review for correlationId={}",
                submission.getStewardId(), correlationId);

        return ResponseEntity.ok(Map.of(
                "status", "received",
                "correlationId", correlationId,
                "resolutionsCount", submission.getResolutions().size(),
                "message", "Steward review submitted. Proceeding to resolution summary compilation."
        ));
    }

    // ── Vendor (Task 1b) ──────────────────────────────────────────────────────

    @PostMapping("/{correlationId}/vendor")
    public ResponseEntity<Map<String, Object>> submitVendorResolution(
            @PathVariable String correlationId,
            @Valid @RequestBody VendorSubmission submission) {

        log.info("Vendor '{}' submitting {} resolutions for correlationId={}",
                submission.getVendorOrganisation(), submission.getResolutions().size(), correlationId);

        return ResponseEntity.ok(Map.of(
                "status", "received",
                "correlationId", correlationId,
                "resolutionsCount", submission.getResolutions().size(),
                "message", "Vendor resolutions received. Merging with other corrections."
        ));
    }

    // ── Owner (Task 3) ────────────────────────────────────────────────────────

    @PostMapping("/{correlationId}/owner")
    public ResponseEntity<Map<String, Object>> submitOwnerDecision(
            @PathVariable String correlationId,
            @Valid @RequestBody OwnerDecision decision) {

        log.info("Owner '{}' submitted decision='{}' for correlationId={}",
                decision.getOwnerId(), decision.getDecision(), correlationId);

        String nextStep = "ACCEPTED".equals(decision.getDecision())
                ? "→ Deploying corrections to PRODUCTION"
                : "→ Notifying Custodian of rejection — workflow loops back to Task 1";

        return ResponseEntity.ok(Map.of(
                "status", "received",
                "correlationId", correlationId,
                "decision", decision.getDecision(),
                "nextStep", nextStep
        ));
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Request / Response DTOs
    // ─────────────────────────────────────────────────────────────────────────

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class StartRequest {
        @NotBlank private String customerId;
        @NotBlank private String customerName;
        private String dataSourceSystem;
        @NotNull private List<DataError> errors;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class StartResponse {
        private long   processInstanceKey;
        private String bpmnProcessId;
        private String customerId;
        private String message;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CustodianSubmission {
        @NotBlank private String custodianId;
        private String taskId;   // Zeebe user task ID from Tasklist
        @NotNull private List<WorkflowVariables.ErrorDecision> decisions;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class StewardSubmission {
        @NotBlank private String stewardId;
        private String taskId;
        @NotNull private List<WorkflowVariables.StewardResolution> resolutions;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class VendorSubmission {
        @NotBlank private String vendorOrganisation;
        @NotBlank private String vendorContact;
        private String taskId;
        @NotNull private List<WorkflowVariables.VendorResolution> resolutions;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class OwnerDecision {
        @NotBlank private String ownerId;
        @NotBlank private String decision;   // "ACCEPTED" | "REJECTED"
        private String comments;
        private String taskId;
    }
}
