package com.apollo.datagovernance.config;

import com.apollo.datagovernance.model.*;
import com.apollo.datagovernance.service.WorkflowService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * On startup (non-prod profiles): deploys the BPMN process to Zeebe
 * and optionally starts a demo workflow instance for development.
 */
@Component
@Profile("!prod")
@RequiredArgsConstructor
@Slf4j
public class WorkflowStartupRunner implements ApplicationRunner {

    private final WorkflowService workflowService;

    @Override
    public void run(ApplicationArguments args) {
        log.info("=============================================================");
        log.info("  Data Governance Workflow — Startup");
        log.info("=============================================================");

        // Deploy the BPMN process
        try {
            workflowService.deployProcesses();
            log.info("✓ BPMN process deployed to Zeebe");
        } catch (Exception e) {
            log.warn("⚠ Could not deploy BPMN process (is Zeebe running?): {}", e.getMessage());
            log.info("  → Start Camunda 8 Run or configure SaaS credentials in application.yml");
        }

        // Start a demo workflow instance for development
        if (args.containsOption("demo")) {
            startDemoWorkflow();
        }

        log.info("=============================================================");
        log.info("  API available at: http://localhost:8090/api/workflows");
        log.info("  H2 Console:       http://localhost:8090/h2-console");
        log.info("  Actuator health:  http://localhost:8090/actuator/health");
        log.info("=============================================================");
    }

    private void startDemoWorkflow() {
        log.info("Starting DEMO workflow instance...");

        Customer customer = Customer.builder()
                .customerId("CUST-001-DEMO")
                .fullName("Apollo Infrastructure Partners LLC")
                .dataSourceSystem("MDM-CRM")
                .legalEntityType("CORPORATE")
                .taxId("83-XXXXXX")
                .email("contact@apolloinfra.invalid")
                .build();

        List<DataError> errors = List.of(
                DataError.builder()
                        .fieldName("taxId")
                        .originalValue("83-XXXXXX")
                        .errorDescription("Tax ID format invalid — expected EIN pattern XX-XXXXXXX")
                        .severity(DataError.ErrorSeverity.HIGH)
                        .build(),
                DataError.builder()
                        .fieldName("legalEntityType")
                        .originalValue("CORP")
                        .errorDescription("Invalid legalEntityType value 'CORP'; should be 'CORPORATE'")
                        .severity(DataError.ErrorSeverity.MEDIUM)
                        .build(),
                DataError.builder()
                        .fieldName("email")
                        .originalValue("contact@apolloinfra.invalid")
                        .errorDescription("Email domain does not resolve — possible stale contact data")
                        .severity(DataError.ErrorSeverity.LOW)
                        .requiresExternalVendor(true)
                        .build()
        );

        try {
            var instance = workflowService.startDataErrorReview(customer, errors);
            log.info("✓ Demo workflow started [instanceKey={}]", instance.getProcessInstanceKey());
        } catch (Exception e) {
            log.warn("⚠ Demo workflow could not be started: {}", e.getMessage());
        }
    }
}
