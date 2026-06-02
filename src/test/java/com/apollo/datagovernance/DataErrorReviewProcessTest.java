package com.apollo.datagovernance;

import com.apollo.datagovernance.model.*;
import com.apollo.datagovernance.worker.*;
import io.camunda.zeebe.process.test.api.ZeebeTestEngine;
import io.camunda.zeebe.process.test.assertions.BpmnAssert;
import io.camunda.zeebe.process.test.extension.ZeebeProcessTest;
import io.camunda.zeebe.client.ZeebeClient;
import io.camunda.zeebe.client.api.response.ProcessInstanceEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import static io.camunda.zeebe.process.test.assertions.BpmnAssert.assertThat;

/**
 * Integration tests for the data-error-review BPMN process.
 *
 * <p>Uses {@code @ZeebeProcessTest} (Zeebe embedded test engine) — no real Camunda cluster needed.
 */
@ZeebeProcessTest
class DataErrorReviewProcessTest {

    private ZeebeTestEngine engine;
    private ZeebeClient client;

    @BeforeEach
    void deploy() {
        client.newDeployResourceCommand()
                .addResourceFromClasspath("data-error-review.bpmn")
                .send().join();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Happy Path: Technical errors only → no steward → Owner accepts → deployed
    // ─────────────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("Happy Path — Technical errors only, no vendor, Owner accepts → deployed to prod")
    void technicalOnlyHappyPath() throws Exception {
        // Start process
        ProcessInstanceEvent instance = client.newCreateInstanceCommand()
                .bpmnProcessId("data-error-review")
                .latestVersion()
                .variables(Map.of(
                        "workflowCorrelationId", "test-corr-001",
                        "customerId",            "CUST-001",
                        "customerName",          "Test Corp",
                        "totalErrors",           2,
                        "rejectionCount",        0
                ))
                .send().join();

        engine.waitForIdleState(Duration.ofSeconds(5));

        // ── Task 1: Custodian completes with all TECHNICAL, no vendor ─────────
        var custodianTask = findAndCompleteUserTask("Task_CustodianReview", Map.of(
                "hasFunctionalErrors",    false,
                "requiresExternalVendor", false,
                "technicalErrors",        2,
                "functionalErrors",       0,
                "vendorErrors",           0,
                "custodianDecisions",     List.of(
                        Map.of("errorId", "err-1", "classification", "TECHNICAL",
                               "requiresVendor", false, "proposedCorrection", "83-1234567"),
                        Map.of("errorId", "err-2", "classification", "TECHNICAL",
                               "requiresVendor", false, "proposedCorrection", "CORPORATE")
                )
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Compile summary service task should auto-complete
        engine.waitForIdleState(Duration.ofSeconds(5));

        // ── Task 3: Owner accepts ─────────────────────────────────────────────
        findAndCompleteUserTask("Task_OwnerAcceptance", Map.of(
                "ownerDecision", "ACCEPTED",
                "ownerComments", "All corrections look good."
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Assert process ended at the correct end event
        assertThat(instance)
                .hasPassedElement("Task_CustodianReview")
                .hasNotPassedElement("Task_StewardReview")
                .hasNotPassedElement("Task_VendorResolution")
                .hasPassedElement("Task_OwnerAcceptance")
                .hasPassedElement("Task_DeployToProduction")
                .isCompleted();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Functional errors → Steward → Owner accepts
    // ─────────────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("Functional errors → Steward reviews → Owner accepts → deployed")
    void functionalErrorsRoutedToSteward() throws Exception {
        ProcessInstanceEvent instance = client.newCreateInstanceCommand()
                .bpmnProcessId("data-error-review")
                .latestVersion()
                .variables(Map.of(
                        "workflowCorrelationId", "test-corr-002",
                        "customerId",            "CUST-002",
                        "totalErrors",           1,
                        "rejectionCount",        0
                ))
                .send().join();

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 1: Custodian flags functional error
        findAndCompleteUserTask("Task_CustodianReview", Map.of(
                "hasFunctionalErrors",    true,
                "requiresExternalVendor", false,
                "custodianDecisions", List.of(
                        Map.of("errorId", "err-3", "classification", "FUNCTIONAL",
                               "requiresVendor", false)
                )
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 2: Steward resolves functional error
        findAndCompleteUserTask("Task_StewardReview", Map.of(
                "stewardFlagsVendor",  false,
                "stewardResolutions", List.of(
                        Map.of("errorId", "err-3", "correctedValue", "CORPORATE",
                               "businessRuleViolation", "legalEntityType must be enum value")
                )
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 3: Owner accepts
        findAndCompleteUserTask("Task_OwnerAcceptance", Map.of(
                "ownerDecision", "ACCEPTED",
                "ownerComments", "Steward corrections approved."
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        assertThat(instance)
                .hasPassedElement("Task_StewardReview")
                .hasNotPassedElement("Task_VendorResolution")
                .hasPassedElement("Task_DeployToProduction")
                .isCompleted();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Vendor required → Vendor resolves → Owner accepts
    // ─────────────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("Vendor input required → Vendor resolves → Owner accepts → deployed")
    void vendorResolutionPath() throws Exception {
        ProcessInstanceEvent instance = client.newCreateInstanceCommand()
                .bpmnProcessId("data-error-review")
                .latestVersion()
                .variables(Map.of(
                        "workflowCorrelationId", "test-corr-003",
                        "customerId",            "CUST-003",
                        "totalErrors",           1,
                        "rejectionCount",        0
                ))
                .send().join();

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 1: Custodian flags vendor requirement
        findAndCompleteUserTask("Task_CustodianReview", Map.of(
                "hasFunctionalErrors",    false,
                "requiresExternalVendor", true,
                "custodianDecisions", List.of(
                        Map.of("errorId", "err-4", "classification", "TECHNICAL",
                               "requiresVendor", true, "externalVendorRef", "DUNS-123456")
                )
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 1b: Vendor resolves
        findAndCompleteUserTask("Task_VendorResolution", Map.of(
                "vendorOrganisation", "Dun & Bradstreet",
                "vendorContact",      "vendor@dnb.com",
                "vendorResolutions", List.of(
                        Map.of("errorId", "err-4", "resolvedValue", "contact@apolloinfra.com",
                               "evidenceReference", "DNB-REPORT-2024-001")
                )
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 3: Owner accepts
        findAndCompleteUserTask("Task_OwnerAcceptance", Map.of(
                "ownerDecision", "ACCEPTED",
                "ownerComments", "Vendor resolution accepted."
        ), instance);

        engine.waitForIdleState(Duration.ofSeconds(5));

        assertThat(instance)
                .hasPassedElement("Task_VendorResolution")
                .hasPassedElement("Task_DeployToProduction")
                .isCompleted();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Owner rejects → loops back to Custodian → resubmit → accepted
    // ─────────────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("Owner rejects → notifies Custodian → Custodian resubmits → Owner accepts")
    void ownerRejectionLoop() throws Exception {
        ProcessInstanceEvent instance = client.newCreateInstanceCommand()
                .bpmnProcessId("data-error-review")
                .latestVersion()
                .variables(Map.of(
                        "workflowCorrelationId", "test-corr-004",
                        "customerId",            "CUST-004",
                        "totalErrors",           1,
                        "rejectionCount",        0
                ))
                .send().join();

        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 1 (first pass)
        findAndCompleteUserTask("Task_CustodianReview", Map.of(
                "hasFunctionalErrors", false, "requiresExternalVendor", false,
                "custodianDecisions", List.of()
        ), instance);
        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 3: Owner REJECTS
        findAndCompleteUserTask("Task_OwnerAcceptance", Map.of(
                "ownerDecision", "REJECTED",
                "ownerComments", "Missing corrected value for taxId."
        ), instance);
        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 1 (second pass — after rejection loop)
        findAndCompleteUserTask("Task_CustodianReview", Map.of(
                "hasFunctionalErrors", false, "requiresExternalVendor", false,
                "custodianDecisions", List.of(
                        Map.of("errorId", "err-5", "classification", "TECHNICAL",
                               "proposedCorrection", "83-9876543")
                )
        ), instance);
        engine.waitForIdleState(Duration.ofSeconds(5));

        // Task 3: Owner ACCEPTS on second attempt
        findAndCompleteUserTask("Task_OwnerAcceptance", Map.of(
                "ownerDecision", "ACCEPTED",
                "ownerComments", "Good, taxId now corrected."
        ), instance);
        engine.waitForIdleState(Duration.ofSeconds(5));

        assertThat(instance)
                .hasPassedElement("Task_NotifyRejection")
                .hasPassedElement("Task_DeployToProduction")
                .isCompleted();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Helper
    // ─────────────────────────────────────────────────────────────────────────

    private void findAndCompleteUserTask(String elementId,
                                          Map<String, Object> variables,
                                          ProcessInstanceEvent instance) {
        // In Zeebe process tests, user tasks are completed by completing the job
        var jobs = client.newActivateJobsCommand()
                .jobType("io.camunda.zeebe:userTask")
                .maxJobsToActivate(1)
                .send().join();

        jobs.getJobs().stream()
                .filter(j -> elementId.equals(j.getElementId()))
                .findFirst()
                .ifPresent(job ->
                        client.newCompleteCommand(job.getKey())
                                .variables(variables)
                                .send().join()
                );
    }
}
