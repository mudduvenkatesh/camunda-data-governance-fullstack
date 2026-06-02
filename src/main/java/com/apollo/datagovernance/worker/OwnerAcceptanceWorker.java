package com.apollo.datagovernance.worker;

import com.apollo.datagovernance.model.*;
import io.camunda.zeebe.spring.client.annotation.JobWorker;
import io.camunda.zeebe.spring.client.annotation.Variable;
import io.camunda.zeebe.client.api.response.ActivatedJob;
import io.camunda.zeebe.client.api.worker.JobClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  TASK 3 — Data Owner Final Acceptance                       ║
 * ╠══════════════════════════════════════════════════════════════╣
 * ║  Role:         data-owners                                  ║
 * ║  BPMN element: Task_OwnerAcceptance                        ║
 * ║  Form:         OwnerAcceptanceForm                          ║
 * ║  SLA:          72 hours                                     ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * <p>The Data Owner is the accountable business stakeholder for the Customer data domain.
 * They receive a complete resolution summary covering ALL corrected errors:
 * technical (from Custodian), functional (from Steward), and vendor-resolved.
 *
 * <h3>Owner Decision</h3>
 * <ul>
 *   <li><b>ACCEPTED</b> — corrections are deployed to production</li>
 *   <li><b>REJECTED</b> — sent back to the Custodian with owner comments</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class OwnerAcceptanceWorker {

    /**
     * Processes the Data Owner's acceptance/rejection decision.
     */
    public Map<String, Object> processOwnerDecision(
            String correlationId,
            String ownerId,
            String decision,           // "ACCEPTED" | "REJECTED"
            String ownerComments) {

        log.info("[Task 3 - Owner Acceptance] Owner '{}' decision='{}' for correlationId={}",
                ownerId, decision, correlationId);

        if (!"ACCEPTED".equals(decision) && !"REJECTED".equals(decision)) {
            throw new IllegalArgumentException(
                    "Invalid ownerDecision: '" + decision + "'. Must be ACCEPTED or REJECTED.");
        }

        Map<String, Object> updatedVars = new LinkedHashMap<>();
        updatedVars.put("ownerId",          ownerId);
        updatedVars.put("ownerDecision",    decision);
        updatedVars.put("ownerComments",    ownerComments != null ? ownerComments : "");
        updatedVars.put("ownerDecisionAt",  Instant.now().toString());

        if ("REJECTED".equals(decision)) {
            log.warn("[Task 3] Owner REJECTED corrections. Comments: {}", ownerComments);
        } else {
            log.info("[Task 3] Owner ACCEPTED corrections — proceeding to production deployment.");
        }

        return updatedVars;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Service Task Workers (automated — no human interaction)
// ─────────────────────────────────────────────────────────────────────────────

// File: CompileResolutionSummaryWorker.java (co-located for brevity)
