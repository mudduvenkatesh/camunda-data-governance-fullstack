package com.apollo.datagovernance.worker;

import io.camunda.zeebe.spring.client.annotation.JobWorker;
import io.camunda.zeebe.spring.client.annotation.Variable;
import io.camunda.zeebe.client.api.response.ActivatedJob;
import io.camunda.zeebe.client.api.worker.JobClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Automated service task: notifies the Custodian (and optionally Steward) that
 * the Data Owner has rejected the correction set, with rejection comments.
 *
 * <p>The process loops back to Task 1 after notification so the Custodian can
 * address the owner's concerns and resubmit.
 *
 * <p>Job type: {@code notify-rejection}
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class NotifyRejectionWorker {

    @JobWorker(type = "notify-rejection")
    public void handle(
            JobClient client,
            ActivatedJob job,
            @Variable(name = "workflowCorrelationId") String correlationId,
            @Variable(name = "customerId")            String customerId,
            @Variable(name = "custodianId")           String custodianId,
            @Variable(name = "ownerComments")         String ownerComments,
            @Variable(name = "rejectionCount")        int rejectionCount) {

        int newRejectionCount = rejectionCount + 1;

        log.warn("[Service] Data Owner REJECTED corrections (attempt #{}) for customerId={}, " +
                 "correlationId={}. Notifying custodian='{}'. Comments: {}",
                newRejectionCount, customerId, correlationId, custodianId, ownerComments);

        // TODO: send email / Slack notification to custodianId
        sendNotification(custodianId, customerId, ownerComments, newRejectionCount);

        if (newRejectionCount >= 3) {
            log.error("[Service] ⚠ Workflow has been rejected {} times for customerId={}. " +
                      "Consider escalating to a data governance committee.", newRejectionCount, customerId);
            // Optionally throw a BPMN error here to trigger an escalation path
        }

        client.newCompleteCommand(job.getKey())
                .variable("rejectionCount", newRejectionCount)
                .send()
                .join();
    }

    private void sendNotification(String custodianId, String customerId,
                                  String comments, int attempt) {
        // TODO: inject NotificationService → email/Slack to custodian
        log.info("[NotifyRejection] Notification sent to custodian '{}' for customerId='{}' " +
                 "(attempt #{}): {}", custodianId, customerId, attempt, comments);
    }
}
