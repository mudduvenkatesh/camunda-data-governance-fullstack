import { Injectable, signal, computed } from '@angular/core';
import { WorkflowInstance, WorkflowStage, DataError } from '../models/workflow.models';

/**
 * Client-side store for active workflow instances.
 * Uses Angular 21 signals for reactive state management.
 * In production, back this with polling or WebSockets from Tasklist API.
 */
@Injectable({ providedIn: 'root' })
export class WorkflowStateService {

  private readonly _instances = signal<WorkflowInstance[]>(this._loadFromStorage());

  readonly instances = this._instances.asReadonly();

  readonly activeInstances = computed(() =>
    this._instances().filter(i => i.currentStage !== 'COMPLETED')
  );

  readonly completedInstances = computed(() =>
    this._instances().filter(i => i.currentStage === 'COMPLETED')
  );

  readonly custodianTasks = computed(() =>
    this._instances().filter(i =>
      i.currentStage === 'CUSTODIAN_REVIEW' || i.currentStage === 'REJECTED_LOOP'
    )
  );

  readonly stewardTasks = computed(() =>
    this._instances().filter(i => i.currentStage === 'STEWARD_REVIEW')
  );

  readonly vendorTasks = computed(() =>
    this._instances().filter(i => i.currentStage === 'VENDOR_RESOLUTION')
  );

  readonly ownerTasks = computed(() =>
    this._instances().filter(i => i.currentStage === 'OWNER_ACCEPTANCE')
  );

  readonly stats = computed(() => {
    const all = this._instances();
    return {
      total:     all.length,
      active:    all.filter(i => i.currentStage !== 'COMPLETED').length,
      completed: all.filter(i => i.currentStage === 'COMPLETED').length,
      custodian: all.filter(i => i.currentStage === 'CUSTODIAN_REVIEW' || i.currentStage === 'REJECTED_LOOP').length,
      steward:   all.filter(i => i.currentStage === 'STEWARD_REVIEW').length,
      vendor:    all.filter(i => i.currentStage === 'VENDOR_RESOLUTION').length,
      owner:     all.filter(i => i.currentStage === 'OWNER_ACCEPTANCE').length,
    };
  });

  getById(correlationId: string): WorkflowInstance | undefined {
    return this._instances().find(i => i.correlationId === correlationId);
  }

  addInstance(instance: WorkflowInstance): void {
    this._instances.update(list => [instance, ...list]);
    this._persist();
  }

  advanceStage(correlationId: string, stage: WorkflowStage, patch?: Partial<WorkflowInstance>): void {
    this._instances.update(list =>
      list.map(i => i.correlationId === correlationId
        ? { ...i, ...patch, currentStage: stage, lastUpdated: new Date().toISOString() }
        : i
      )
    );
    this._persist();
  }

  updateErrors(correlationId: string, errors: DataError[]): void {
    this._instances.update(list =>
      list.map(i => i.correlationId === correlationId
        ? { ...i, errors, lastUpdated: new Date().toISOString() }
        : i
      )
    );
    this._persist();
  }

  private _persist(): void {
    try {
      localStorage.setItem('dg_workflows', JSON.stringify(this._instances()));
    } catch { /* quota exceeded — ignore */ }
  }

  private _loadFromStorage(): WorkflowInstance[] {
    try {
      const raw = localStorage.getItem('dg_workflows');
      return raw ? JSON.parse(raw) : this._seedDemoData();
    } catch {
      return this._seedDemoData();
    }
  }

  private _seedDemoData(): WorkflowInstance[] {
    const now = new Date().toISOString();
    return [
      {
        correlationId: 'demo-corr-001',
        processInstanceKey: 2251799813685229,
        customerId: 'CUST-001',
        customerName: 'Apollo Infrastructure Partners LLC',
        dataSourceSystem: 'MDM-CRM',
        currentStage: 'CUSTODIAN_REVIEW',
        startedAt: new Date(Date.now() - 3_600_000).toISOString(),
        lastUpdated: now,
        rejectionCount: 0,
        errors: [
          { id: 'err-001', fieldName: 'taxId', originalValue: '83-XXXXXX',
            errorDescription: 'Tax ID format invalid — expected EIN pattern XX-XXXXXXX',
            errorType: 'UNCLASSIFIED', severity: 'HIGH', status: 'OPEN',
            requiresExternalVendor: false, raisedAt: now },
          { id: 'err-002', fieldName: 'legalEntityType', originalValue: 'CORP',
            errorDescription: "Invalid legalEntityType 'CORP'; expected 'CORPORATE'",
            errorType: 'UNCLASSIFIED', severity: 'MEDIUM', status: 'OPEN',
            requiresExternalVendor: false, raisedAt: now },
          { id: 'err-003', fieldName: 'email', originalValue: 'contact@apolloinfra.invalid',
            errorDescription: 'Email domain does not resolve — possible stale contact data',
            errorType: 'UNCLASSIFIED', severity: 'LOW', status: 'OPEN',
            requiresExternalVendor: true, externalVendorRef: 'DNB-REF-001', raisedAt: now },
        ]
      },
      {
        correlationId: 'demo-corr-002',
        processInstanceKey: 2251799813685301,
        customerId: 'CUST-002',
        customerName: 'Meridian Capital Trust',
        dataSourceSystem: 'ERP-SAP',
        currentStage: 'STEWARD_REVIEW',
        startedAt: new Date(Date.now() - 7_200_000).toISOString(),
        lastUpdated: now,
        rejectionCount: 0,
        errors: [
          { id: 'err-004', fieldName: 'lei', originalValue: 'ABC123',
            errorDescription: 'LEI code fails ISO 17442 check digit validation',
            errorType: 'FUNCTIONAL', severity: 'CRITICAL', status: 'PENDING_STEWARD',
            requiresExternalVendor: false, raisedAt: now, custodianId: 'jane.doe' },
          { id: 'err-005', fieldName: 'taxJurisdiction', originalValue: 'US-CA',
            errorDescription: 'Tax jurisdiction US-CA mismatched to registered address country GB',
            errorType: 'FUNCTIONAL', severity: 'HIGH', status: 'PENDING_STEWARD',
            requiresExternalVendor: false, raisedAt: now, custodianId: 'jane.doe' },
        ]
      },
      {
        correlationId: 'demo-corr-003',
        processInstanceKey: 2251799813685402,
        customerId: 'CUST-003',
        customerName: 'Blackstone Ventures Ltd',
        dataSourceSystem: 'CRM-SF',
        currentStage: 'VENDOR_RESOLUTION',
        startedAt: new Date(Date.now() - 86_400_000).toISOString(),
        lastUpdated: now,
        rejectionCount: 0,
        errors: [
          { id: 'err-006', fieldName: 'registeredAddress', originalValue: '123 Old Street, London',
            errorDescription: 'Address not verifiable against Royal Mail PAF — stale data',
            errorType: 'TECHNICAL', severity: 'MEDIUM', status: 'PENDING_VENDOR',
            requiresExternalVendor: true, externalVendorRef: 'RM-PAF-2024-001', raisedAt: now,
            custodianId: 'mark.jones' },
        ]
      },
      {
        correlationId: 'demo-corr-004',
        processInstanceKey: 2251799813685503,
        customerId: 'CUST-004',
        customerName: 'Summit Real Estate Fund IV',
        dataSourceSystem: 'MDM-CRM',
        currentStage: 'OWNER_ACCEPTANCE',
        startedAt: new Date(Date.now() - 172_800_000).toISOString(),
        lastUpdated: now,
        rejectionCount: 0,
        errors: [
          { id: 'err-007', fieldName: 'taxId', originalValue: '87-YYYYYY',
            proposedCorrection: '87-1234567',
            errorDescription: 'Tax ID corrected by Custodian',
            errorType: 'TECHNICAL', severity: 'HIGH', status: 'PENDING_OWNER',
            requiresExternalVendor: false, raisedAt: now, custodianId: 'alice.smith' },
        ]
      },
    ];
  }
}
