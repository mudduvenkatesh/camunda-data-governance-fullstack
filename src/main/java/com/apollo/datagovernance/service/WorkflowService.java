package com.apollo.datagovernance.service;

import com.apollo.datagovernance.model.*;
import io.camunda.zeebe.client.ZeebeClient;
import io.camunda.zeebe.client.api.response.ProcessInstanceEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.util.*;

/**
 * Facade for starting and interacting with the data-error-review Camunda 8 process.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WorkflowService {

    private final ZeebeClient zeebeClient;

    private static final String PROCESS_ID = "data-error-review";

    // ─────────────────────────────────────────────────────────────────────────
    // Start a new workflow instance for a Customer with pending data errors
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Starts a new {@code data-error-review} process instance for the given customer.
     *
     * @param customer  The customer whose data errors need to be reviewed.
     * @param errors    The list of data errors to be remediated in this instance.
     * @return          The Zeebe {@link ProcessInstanceEvent} containing the process instance key.
     */
    public ProcessInstanceEvent startDataErrorReview(Customer customer, List<DataError> errors) {
        String correlationId = UUID.randomUUID().toString();

        WorkflowVariables variables = WorkflowVariables.builder()
                .workflowCorrelationId(correlationId)
                .customerId(customer.getCustomerId())
                .customerName(customer.getFullName())
                .dataSourceSystem(customer.getDataSourceSystem())
                .totalErrors(errors.size())
                .hasFunctionalErrors(false)          // default; set by Custodian in Task 1
                .requiresExternalVendor(false)       // default; set by Custodian/Steward
                .rejectionCount(0)
                .build();

        ProcessInstanceEvent instance = zeebeClient.newCreateInstanceCommand()
                .bpmnProcessId(PROCESS_ID)
                .latestVersion()
                .variables(variables)
                .send()
                .join();

        log.info("Started data-error-review process [instanceKey={}] for customer [id={}] " +
                 "with {} errors, correlationId={}",
                instance.getProcessInstanceKey(),
                customer.getCustomerId(),
                errors.size(),
                correlationId);

        return instance;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Publish a message (e.g. to trigger a boundary event or intermediate catch)
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Publishes a Zeebe message — useful for vendor callback confirmations
     * or external system integrations.
     */
    public void publishMessage(String messageName, String correlationKey, Map<String, Object> variables) {
        zeebeClient.newPublishMessageCommand()
                .messageName(messageName)
                .correlationKey(correlationKey)
                .variables(variables)
                .send()
                .join();

        log.info("Published Zeebe message [name={}] with correlationKey={}", messageName, correlationKey);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Deploy BPMN resources (called on startup via ApplicationRunner)
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Deploys the BPMN process definition to Zeebe.
     * In production, use CI/CD deployment; this is provided for convenience in dev.
     */
    public void deployProcesses() {
        var result = zeebeClient.newDeployResourceCommand()
                .addResourceFromClasspath("data-error-review.bpmn")
                .send()
                .join();

        result.getProcesses().forEach(p ->
                log.info("Deployed process: [id={}] version={}", p.getBpmnProcessId(), p.getVersion())
        );
    }
}
