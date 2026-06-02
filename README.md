# Data Governance Workflow — Camunda 8 + Spring Boot

A production-grade **Camunda 8 / Spring Boot** workflow application that orchestrates the
remediation of **Customer data errors** through a structured approval chain before deployment
to production.

---

## Workflow Overview

```
[Start] Data Error Raised
    ↓
[Task 1]  Data Custodian Review                          (data-custodians)
    ↓ classifies each error: TECHNICAL | FUNCTIONAL
[GW]      Any Functional Errors?
    ├── YES ──→ [Task 2] Data Steward Review             (data-stewards)
    └── NO  ───────────────────────────────────────────────────┐
[GW]      External Vendor Input Required?                       │
    ├── YES ──→ [Task 1b] External Vendor Resolution    (external-vendors)  ← spawned task
    └── NO  ──────────────────────────────────────────────────┘
[Join]    All Errors Resolved
    ↓
[Service] ⚙ Compile Resolution Summary                  (automated)
    ↓
[Task 3]  Data Owner Final Acceptance                    (data-owners)
    ↓
[GW]      Accepted?
    ├── YES ──→ [Service] ⚙ Deploy to Production → [End: Deployed]
    └── NO  ──→ [Service] ⚙ Notify Custodian → back to Task 1 (with rejection counter)
```

---

## Roles & Responsibilities

| Role | Candidate Group | SLA | Responsibility |
|---|---|---|---|
| **Data Custodian** | `data-custodians` | 24 h | Reviews all errors, classifies TECHNICAL vs FUNCTIONAL, flags vendor need |
| **Data Steward** | `data-stewards` | 48 h | Validates functional/business-rule errors, proposes corrections |
| **External Vendor** | `external-vendors` | 5 days | Supplies corrected authoritative data with evidence references |
| **Data Owner** | `data-owners` | 72 h | Accepts or rejects the full correction set before prod deploy |

---

## Error Classification

### TECHNICAL errors
Data quality issues resolvable without business-rule expertise:
- Wrong data format (e.g. EIN pattern `XX-XXXXXXX` violated)
- Null mandatory field (legal entity type missing)
- Duplicate key or referential integrity violation
- Invalid enum value (e.g. `"CORP"` instead of `"CORPORATE"`)

### FUNCTIONAL errors
Business-rule violations requiring the Data Steward's domain expertise:
- CORPORATE entity without a `taxId`
- LEI code failing ISO 17442 check digit
- Tax jurisdiction mismatched to registered address country
- KYC attributes conflicting with entity type
- Trust entity missing trust deed reference

### Vendor-required errors
Either type can be escalated to an external data provider:
- Legal entity name mismatch vs Companies House / SEC EDGAR
- Tax ID needing bureau confirmation (LexisNexis, D&B)
- Stale address data requiring reference-data vendor refresh
- LEI discrepancy requiring GLEIF verification

---

## Project Structure

```
camunda-data-governance/
├── pom.xml
├── README.md
└── src/
    ├── main/
    │   ├── java/com/apollo/datagovernance/
    │   │   ├── DataGovernanceApplication.java      # Spring Boot entry point
    │   │   ├── model/
    │   │   │   ├── Customer.java                   # Root domain entity
    │   │   │   ├── DataError.java                  # Error entity + enums
    │   │   │   └── WorkflowVariables.java          # Camunda process variables DTO
    │   │   ├── service/
    │   │   │   └── WorkflowService.java            # Start/interact with process instances
    │   │   ├── worker/
    │   │   │   ├── CustodianReviewWorker.java      # Task 1 completion delegate
    │   │   │   ├── StewardReviewWorker.java        # Task 2 completion delegate
    │   │   │   ├── VendorResolutionWorker.java     # Task 1b completion delegate
    │   │   │   ├── OwnerAcceptanceWorker.java      # Task 3 completion delegate
    │   │   │   ├── CompileResolutionSummaryWorker  # Service: compile summary
    │   │   │   ├── DeployToProdWorker.java         # Service: deploy corrections
    │   │   │   └── NotifyRejectionWorker.java      # Service: notify on rejection
    │   │   └── config/
    │   │       ├── WorkflowController.java         # REST API
    │   │       └── WorkflowStartupRunner.java      # Deploy BPMN on startup
    │   └── resources/
    │       ├── application.yml                     # App + Camunda 8 config
    │       └── data-error-review.bpmn              # BPMN 2.0 process definition
    └── test/
        └── java/com/apollo/datagovernance/
            └── DataErrorReviewProcessTest.java     # Full process integration tests
```

---

## Prerequisites

- Java 21
- Maven 3.9+
- **Camunda 8** (either):
  - [Camunda SaaS](https://camunda.com/get-started/) — free trial available
  - [Camunda 8 Run](https://docs.camunda.io/docs/self-managed/setup/deploy/local/c8run/) — local self-managed

---

## Quick Start

### 1. Configure Camunda 8 credentials

**SaaS** — add to `application.yml` or set env vars:
```bash
export CAMUNDA_CLIENT_ID=your-client-id
export CAMUNDA_CLIENT_SECRET=your-client-secret
export CAMUNDA_CLUSTER_ID=your-cluster-id
export CAMUNDA_REGION=bru-2        # your cluster region
```

**Self-managed / Camunda 8 Run** — update `application.yml`:
```yaml
camunda:
  client:
    mode: self-managed
    zeebe:
      grpc-address: http://localhost:26500
      rest-address: http://localhost:8080
```

### 2. Run

```bash
cd camunda-data-governance
mvn spring-boot:run
```

App starts at: http://localhost:8090

### 3. Start a demo workflow

```bash
mvn spring-boot:run -Dspring-boot.run.arguments="--demo"
```

---

## REST API

### Start a new error review workflow

```http
POST /api/workflows/start
Content-Type: application/json

{
  "customerId": "CUST-001",
  "customerName": "Apollo Infrastructure Partners LLC",
  "dataSourceSystem": "MDM-CRM",
  "errors": [
    {
      "fieldName": "taxId",
      "originalValue": "83-XXXXXX",
      "errorDescription": "Tax ID format invalid — expected EIN pattern XX-XXXXXXX",
      "severity": "HIGH"
    }
  ]
}
```

### Submit Custodian review (Task 1)

```http
POST /api/workflows/{correlationId}/custodian
Content-Type: application/json

{
  "custodianId": "jane.doe",
  "taskId": "zeebe-user-task-id",
  "decisions": [
    {
      "errorId": "err-uuid",
      "classification": "TECHNICAL",
      "requiresVendor": false,
      "proposedCorrection": "83-1234567",
      "custodianNotes": "EIN pattern corrected"
    }
  ]
}
```

### Submit Steward review (Task 2)

```http
POST /api/workflows/{correlationId}/steward
Content-Type: application/json

{
  "stewardId": "mark.jones",
  "resolutions": [
    {
      "errorId": "err-uuid",
      "businessRuleViolation": "CORPORATE entity must have non-null taxId",
      "correctedValue": "83-9876543",
      "needsVendorData": false,
      "stewardNotes": "Confirmed with finance team"
    }
  ]
}
```

### Submit Vendor resolution (Task 1b)

```http
POST /api/workflows/{correlationId}/vendor
Content-Type: application/json

{
  "vendorOrganisation": "Dun & Bradstreet",
  "vendorContact": "api@dnb.com",
  "resolutions": [
    {
      "errorId": "err-uuid",
      "resolvedValue": "contact@apolloinfra.com",
      "evidenceReference": "DNB-REPORT-2024-001",
      "vendorNotes": "Verified from D&B master record"
    }
  ]
}
```

### Submit Owner decision (Task 3)

```http
POST /api/workflows/{correlationId}/owner
Content-Type: application/json

{
  "ownerId": "cdo@apollo.com",
  "decision": "ACCEPTED",
  "comments": "All corrections validated. Approved for production."
}
```

---

## Process Variables

| Variable | Type | Set by | Description |
|---|---|---|---|
| `workflowCorrelationId` | String | Start | UUID tying process to DB records |
| `customerId` | String | Start | Customer being remediated |
| `hasFunctionalErrors` | Boolean | Task 1 | Routes to Steward |
| `requiresExternalVendor` | Boolean | Task 1/2 | Spawns vendor task |
| `custodianDecisions` | List | Task 1 | Per-error classifications |
| `stewardResolutions` | List | Task 2 | Per-error corrections |
| `vendorResolutions` | List | Task 1b | Per-error vendor corrections |
| `resolutionSummary` | Object | Service | Compiled correction map |
| `ownerDecision` | String | Task 3 | `"ACCEPTED"` or `"REJECTED"` |
| `rejectionCount` | Integer | Service | Rejection loop guard (escalate at ≥3) |

---

## Running Tests

```bash
mvn test
```

Tests use the embedded Zeebe process test engine — no Camunda cluster needed.

Test scenarios:
1. **Technical only → Owner accepts → Deployed**
2. **Functional errors → Steward → Owner accepts → Deployed**
3. **Vendor required → Vendor resolves → Owner accepts → Deployed**
4. **Owner rejects → loops → Custodian resubmits → Owner accepts → Deployed**

---

## Swapping to PostgreSQL (production)

Replace the H2 dependency with PostgreSQL and update `application.yml`:

```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/datagovernance
    username: ${DB_USER}
    password: ${DB_PASS}
  jpa:
    database-platform: org.hibernate.dialect.PostgreSQLDialect
    hibernate:
      ddl-auto: validate   # Use Flyway/Liquibase for schema management in prod
```

---

## Architecture Notes

- **User Tasks** in BPMN are completed via **Camunda Tasklist** (built-in) or the
  [Tasklist REST API](https://docs.camunda.io/docs/apis-tools/tasklist-api-rest/tasklist-api-rest-overview/) (`POST /v1/tasks/{taskId}/complete`).
- **Service Tasks** are handled by `@JobWorker`-annotated methods (auto-registered by the Camunda Spring SDK).
- **Process variables** are serialised as JSON in Zeebe — only use `WorkflowVariables` POJOs, not JPA entities.
- **Rejection loop guard**: `rejectionCount` is incremented by `NotifyRejectionWorker` on each rejection. At ≥3 rejections, a warning log fires; extend to throw a `BpmnError` for automatic escalation to a governance committee subprocess.
