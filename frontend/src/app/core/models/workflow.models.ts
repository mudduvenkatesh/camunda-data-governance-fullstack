// ─── Enums ────────────────────────────────────────────────────────────────────

export type ErrorType = 'UNCLASSIFIED' | 'TECHNICAL' | 'FUNCTIONAL';
export type ErrorSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ErrorStatus =
  | 'OPEN' | 'CLASSIFIED' | 'PENDING_STEWARD' | 'STEWARD_REVIEWED'
  | 'PENDING_VENDOR' | 'VENDOR_RESOLVED' | 'PENDING_OWNER'
  | 'ACCEPTED' | 'REJECTED' | 'DEPLOYED';

export type OwnerDecisionValue = 'ACCEPTED' | 'REJECTED';

// ─── Domain entities ──────────────────────────────────────────────────────────

export interface DataError {
  id: string;
  fieldName: string;
  originalValue: string;
  proposedCorrection?: string;
  errorDescription: string;
  errorType: ErrorType;
  severity: ErrorSeverity;
  status: ErrorStatus;
  requiresExternalVendor: boolean;
  externalVendorRef?: string;
  raisedAt: string;
  custodianId?: string;
  stewardId?: string;
  vendorContact?: string;
  ownerId?: string;
  ownerComments?: string;
  workflowCorrelationId?: string;
}

export interface Customer {
  customerId: string;
  fullName: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  legalEntityType?: string;
  dataSourceSystem?: string;
  errors?: DataError[];
}

// ─── Process variable nested DTOs ─────────────────────────────────────────────

export interface ErrorDecision {
  errorId: string;
  classification: ErrorType;
  requiresVendor: boolean;
  externalVendorRef?: string;
  proposedCorrection?: string;
  custodianNotes?: string;
}

export interface StewardResolution {
  errorId: string;
  businessRuleViolation?: string;
  correctedValue: string;
  needsVendorData: boolean;
  stewardNotes?: string;
}

export interface VendorResolution {
  errorId: string;
  resolvedValue: string;
  evidenceReference?: string;
  vendorNotes?: string;
}

export interface ResolutionSummary {
  totalResolved: number;
  technicalResolved: number;
  functionalResolved: number;
  vendorResolved: number;
  unresolvedIds: string[];
  fieldCorrections: Record<string, string>;
  summaryText: string;
}

// ─── API request / response shapes ────────────────────────────────────────────

export interface StartWorkflowRequest {
  customerId: string;
  customerName: string;
  dataSourceSystem?: string;
  errors: Partial<DataError>[];
}

export interface StartWorkflowResponse {
  processInstanceKey: number;
  bpmnProcessId: string;
  customerId: string;
  message: string;
}

export interface CustodianSubmission {
  custodianId: string;
  taskId?: string;
  decisions: ErrorDecision[];
}

export interface StewardSubmission {
  stewardId: string;
  taskId?: string;
  resolutions: StewardResolution[];
}

export interface VendorSubmission {
  vendorOrganisation: string;
  vendorContact: string;
  taskId?: string;
  resolutions: VendorResolution[];
}

export interface OwnerDecisionRequest {
  ownerId: string;
  decision: OwnerDecisionValue;
  comments?: string;
  taskId?: string;
}

export interface ApiResponse {
  status: string;
  correlationId: string;
  message?: string;
  decisionsCount?: number;
  resolutionsCount?: number;
  decision?: string;
  nextStep?: string;
}

// ─── UI state model ────────────────────────────────────────────────────────────

export interface WorkflowInstance {
  correlationId: string;
  processInstanceKey?: number;
  customerId: string;
  customerName: string;
  dataSourceSystem?: string;
  errors: DataError[];
  currentStage: WorkflowStage;
  startedAt: string;
  lastUpdated: string;
  rejectionCount: number;
  ownerComments?: string;
}

export type WorkflowStage =
  | 'CUSTODIAN_REVIEW'
  | 'STEWARD_REVIEW'
  | 'VENDOR_RESOLUTION'
  | 'COMPILING'
  | 'OWNER_ACCEPTANCE'
  | 'DEPLOYING'
  | 'COMPLETED'
  | 'REJECTED_LOOP';
