import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WorkflowApiService } from '../../core/services/workflow-api.service';
import { WorkflowStateService } from '../../core/services/workflow-state.service';
import { ToastService } from '../../core/services/toast.service';
import { DataError, ErrorSeverity } from '../../core/models/workflow.models';

@Component({
  selector: 'app-start-workflow',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="animate-in">
      <div class="page-header">
        <a routerLink="/dashboard" class="back-link text-xs text-muted">← Dashboard</a>
        <h1 class="page-title" style="margin-top:8px">Start New Workflow</h1>
        <p class="page-subtitle">Register a Customer record for data error remediation</p>
      </div>

      <div class="form-layout">
        <!-- Customer details -->
        <div class="card card--raised section-card">
          <div class="section-header">
            <div class="section-num">01</div>
            <div>
              <div class="section-title">Customer Details</div>
              <div class="section-desc text-xs text-muted">The Customer object being remediated</div>
            </div>
          </div>

          <div class="grid-2" style="gap:1rem; margin-top:1.25rem">
            <div class="form-group">
              <label for="customerId">Customer ID *</label>
              <input id="customerId" class="form-control" [(ngModel)]="customerId"
                     placeholder="e.g. CUST-001" [class.form-control--error]="submitted && !customerId" />
            </div>
            <div class="form-group">
              <label for="customerName">Customer Name *</label>
              <input id="customerName" class="form-control" [(ngModel)]="customerName"
                     placeholder="e.g. Apollo Infrastructure Partners LLC"
                     [class.form-control--error]="submitted && !customerName" />
            </div>
            <div class="form-group">
              <label for="sourceSystem">Source System</label>
              <select id="sourceSystem" class="form-control" [(ngModel)]="dataSourceSystem">
                <option value="">— select —</option>
                <option value="MDM-CRM">MDM-CRM</option>
                <option value="ERP-SAP">ERP-SAP</option>
                <option value="CRM-SF">CRM-SF (Salesforce)</option>
                <option value="MDM-ROPER">MDM-Roper</option>
                <option value="MANUAL">Manual Entry</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Data errors -->
        <div class="card card--raised section-card">
          <div class="section-header">
            <div class="section-num">02</div>
            <div>
              <div class="section-title">Data Errors</div>
              <div class="section-desc text-xs text-muted">
                Add each error that needs to be reviewed — {{ errors().length }} added
              </div>
            </div>
          </div>

          <!-- Error list -->
          @if (errors().length > 0) {
            <div class="error-list">
              @for (err of errors(); track err.id; let i = $index) {
                <div class="error-item">
                  <div class="error-item__header">
                    <span class="text-mono text-xs" style="color:var(--custodian)">{{ err.fieldName }}</span>
                    <span class="badge" [class]="'badge--' + err.severity.toLowerCase()">
                      {{ err.severity }}
                    </span>
                    <button class="remove-btn" (click)="removeError(i)" title="Remove error">✕</button>
                  </div>
                  <div class="text-xs text-muted" style="margin-top:4px">
                    Original: <code class="text-mono">{{ err.originalValue }}</code>
                  </div>
                  <div class="text-xs text-secondary" style="margin-top:2px">
                    {{ err.errorDescription }}
                  </div>
                  @if (err.requiresExternalVendor) {
                    <div style="margin-top:4px">
                      <span class="badge badge--vendor-t text-xs">External vendor required</span>
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!-- Add error form -->
          <div class="add-error-form">
            <div class="add-error-title">Add Error</div>
            <div class="grid-2" style="gap:0.75rem">
              <div class="form-group">
                <label>Field Name *</label>
                <input class="form-control" [(ngModel)]="newError.fieldName"
                       placeholder="e.g. taxId, email, legalEntityType" />
              </div>
              <div class="form-group">
                <label>Original Value *</label>
                <input class="form-control" [(ngModel)]="newError.originalValue"
                       placeholder="Current (wrong) value" />
              </div>
              <div class="form-group" style="grid-column: 1/-1">
                <label>Error Description *</label>
                <input class="form-control" [(ngModel)]="newError.errorDescription"
                       placeholder="Describe what is wrong and why" />
              </div>
              <div class="form-group">
                <label>Severity</label>
                <select class="form-control" [(ngModel)]="newError.severity">
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
              <div class="form-group" style="justify-content:flex-end; padding-top:1.4rem">
                <label class="checkbox-label">
                  <input type="checkbox" [(ngModel)]="newError.requiresExternalVendor" />
                  <span>Requires external vendor</span>
                </label>
              </div>
            </div>
            <button class="btn btn--ghost btn--sm" style="margin-top:0.75rem"
                    (click)="addError()" [disabled]="!canAddError()">
              + Add error
            </button>
          </div>
        </div>

        <!-- Submit -->
        <div class="submit-row">
          @if (submitted && errors().length === 0) {
            <span class="text-sm text-danger">Add at least one data error before starting</span>
          }
          <button class="btn btn--primary btn--lg"
                  (click)="submit()" [disabled]="loading()">
            @if (loading()) { <span class="spinner"></span> Starting... }
            @else { Start Remediation Workflow → }
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .back-link { display: inline-block; margin-bottom: 0.5rem; cursor: pointer; }

    .form-layout { display: flex; flex-direction: column; gap: 1.25rem; max-width: 780px; }

    .section-card { padding: 1.5rem 1.75rem; }

    .section-header { display: flex; align-items: flex-start; gap: 1rem; }

    .section-num {
      width: 36px; height: 36px; border-radius: 50%;
      background: var(--accent-glow); border: 1px solid var(--accent-dim);
      display: flex; align-items: center; justify-content: center;
      font-family: var(--font-mono); font-size: 0.8rem; font-weight: 600;
      color: var(--accent); flex-shrink: 0;
    }

    .section-title { font-family: var(--font-display); font-size: 1.1rem; }

    // ── Error list ──────────────────────────────────────────────────
    .error-list { display: flex; flex-direction: column; gap: 8px; margin: 1.25rem 0; }

    .error-item {
      background: var(--bg-raised); border: 1px solid var(--border);
      border-radius: var(--radius-md); padding: 0.85rem 1rem;
    }

    .error-item__header {
      display: flex; align-items: center; gap: 8px;
    }

    .remove-btn {
      margin-left: auto; background: none; border: none;
      color: var(--text-muted); cursor: pointer; font-size: 0.75rem;
      padding: 2px 6px; border-radius: 4px;
      &:hover { color: var(--danger); background: var(--danger-dim); }
    }

    // ── Add error form ──────────────────────────────────────────────
    .add-error-form {
      background: var(--bg-overlay); border: 1px dashed var(--border-strong);
      border-radius: var(--radius-md); padding: 1.25rem;
    }

    .add-error-title {
      font-size: 0.75rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--text-muted); margin-bottom: 0.85rem;
    }

    .checkbox-label {
      display: flex; align-items: center; gap: 8px; cursor: pointer;
      font-size: 0.85rem; color: var(--text-secondary);
      input[type=checkbox] { accent-color: var(--accent); width: 15px; height: 15px; }
    }

    // ── Submit row ──────────────────────────────────────────────────
    .submit-row {
      display: flex; align-items: center; gap: 1rem;
      justify-content: flex-end; padding-top: 0.5rem;
    }

    .badge--low      { background: rgba(74,93,138,.15); color: var(--text-muted); }
    .badge--medium   { background: rgba(251,191,36,.1);  color: var(--warning); }
    .badge--high     { background: rgba(249,115,22,.1);  color: #f97316; }
    .badge--critical { background: var(--danger-dim);    color: var(--danger); }
  `]
})
export class StartWorkflowComponent {
  private readonly api   = inject(WorkflowApiService);
  private readonly state = inject(WorkflowStateService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  customerId = '';
  customerName = '';
  dataSourceSystem = '';
  submitted = false;
  loading = signal(false);
  errors = signal<Partial<DataError>[]>([]);

  newError: Partial<DataError> = this.blankError();

  canAddError(): boolean {
    return !!(this.newError.fieldName && this.newError.originalValue && this.newError.errorDescription);
  }

  addError(): void {
    if (!this.canAddError()) return;
    this.errors.update(list => [...list, {
      ...this.newError,
      id: `err-${Date.now()}`,
      errorType: 'UNCLASSIFIED',
      status: 'OPEN',
      raisedAt: new Date().toISOString(),
    }]);
    this.newError = this.blankError();
  }

  removeError(i: number): void {
    this.errors.update(list => list.filter((_, idx) => idx !== i));
  }

  async submit(): Promise<void> {
    this.submitted = true;
    if (!this.customerId || !this.customerName || this.errors().length === 0) return;

    this.loading.set(true);
    this.api.startWorkflow({
      customerId: this.customerId,
      customerName: this.customerName,
      dataSourceSystem: this.dataSourceSystem || undefined,
      errors: this.errors(),
    }).subscribe({
      next: (resp) => {
        const now = new Date().toISOString();
        this.state.addInstance({
          correlationId: `corr-${resp.processInstanceKey ?? Date.now()}`,
          processInstanceKey: resp.processInstanceKey,
          customerId: this.customerId,
          customerName: this.customerName,
          dataSourceSystem: this.dataSourceSystem,
          errors: this.errors() as DataError[],
          currentStage: 'CUSTODIAN_REVIEW',
          startedAt: now, lastUpdated: now,
          rejectionCount: 0,
        });
        this.toast.success('Workflow started — awaiting Custodian review');
        this.router.navigate(['/dashboard']);
      },
      error: () => {
        // For dev without a running backend, add locally anyway
        const corrId = `local-${Date.now()}`;
        const now = new Date().toISOString();
        this.state.addInstance({
          correlationId: corrId,
          customerId: this.customerId,
          customerName: this.customerName,
          dataSourceSystem: this.dataSourceSystem,
          errors: this.errors() as DataError[],
          currentStage: 'CUSTODIAN_REVIEW',
          startedAt: now, lastUpdated: now,
          rejectionCount: 0,
        });
        this.toast.info('Workflow added locally (backend not reachable)');
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      }
    });
  }

  private blankError(): Partial<DataError> {
    return { fieldName: '', originalValue: '', errorDescription: '', severity: 'MEDIUM', requiresExternalVendor: false };
  }
}
