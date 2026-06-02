import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WorkflowApiService } from '../../core/services/workflow-api.service';
import { WorkflowStateService } from '../../core/services/workflow-state.service';
import { ToastService } from '../../core/services/toast.service';
import { StewardResolution } from '../../core/models/workflow.models';

@Component({
  selector: 'app-steward-review',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="animate-in">
      <div class="page-header">
        <a routerLink="/dashboard" class="back-link text-xs text-muted">← Dashboard</a>
        <div class="task-banner">
          <span class="badge badge--steward">Task 2 — Data Steward</span>
          <span class="text-muted">·</span>
          <span class="text-secondary text-sm">Functional Error Validation</span>
        </div>
        <h1 class="page-title" style="margin-top:10px">{{ wf()?.customerName ?? '—' }}</h1>
        <div class="text-xs text-muted text-mono">{{ wf()?.customerId }} · {{ wf()?.correlationId }}</div>
      </div>

      @if (!wf()) {
        <div class="empty-state">
          <div class="empty-icon">⬡</div>
          <div class="empty-title">Workflow not found</div>
          <a routerLink="/dashboard" class="btn btn--ghost">Back</a>
        </div>
      } @else {
        <div class="instructions card" style="margin-bottom:1.5rem">
          You are reviewing <strong>{{ functionalErrors().length }} functional error{{ functionalErrors().length !== 1 ? 's' : '' }}</strong>
          identified by the Data Custodian. For each error, identify the business rule violated
          and provide the authoritative corrected value.
        </div>

        <div class="error-cards">
          @for (err of functionalErrors(); track err.id; let i = $index) {
            <div class="error-card">
              <div class="ec-header">
                <div class="ec-left">
                  <span class="severity-dot severity-dot--{{ err.severity }}"></span>
                  <span class="field-name text-mono">{{ err.fieldName }}</span>
                  <span class="badge badge--functional">Functional</span>
                  <span class="badge badge--{{ err.severity.toLowerCase() }} text-xs">{{ err.severity }}</span>
                </div>
              </div>

              <div class="ec-original">
                <div class="ec-row">
                  <span class="label text-xs text-muted">Original value</span>
                  <code class="text-mono" style="color:var(--danger)">{{ err.originalValue }}</code>
                </div>
                @if (err.proposedCorrection) {
                  <div class="ec-row">
                    <span class="label text-xs text-muted">Custodian suggestion</span>
                    <code class="text-mono" style="color:var(--custodian)">{{ err.proposedCorrection }}</code>
                  </div>
                }
              </div>

              <div class="ec-desc text-sm text-secondary">{{ err.errorDescription }}</div>

              <div class="divider"></div>

              <div class="ec-controls">
                <div class="form-group">
                  <label>Business Rule Violated</label>
                  <input class="form-control"
                         [(ngModel)]="resolutions()[i].businessRuleViolation"
                         placeholder="e.g. CORPORATE entity must have non-null taxId" />
                </div>

                <div class="form-group">
                  <label>Corrected Value *</label>
                  <input class="form-control"
                         [(ngModel)]="resolutions()[i].correctedValue"
                         placeholder="Authoritative corrected value"
                         [class.form-control--error]="submitted() && !resolutions()[i].correctedValue" />
                </div>

                <div class="form-group" style="grid-column:1/-1">
                  <label>Steward Notes</label>
                  <textarea class="form-control"
                            [(ngModel)]="resolutions()[i].stewardNotes"
                            placeholder="Rationale, evidence, caveats for the Data Owner"></textarea>
                </div>

                <div class="form-group" style="grid-column:1/-1">
                  <label class="checkbox-label">
                    <input type="checkbox" [(ngModel)]="resolutions()[i].needsVendorData" />
                    <span>Additional external vendor data required</span>
                  </label>
                </div>
              </div>
            </div>
          }
        </div>

        <div class="summary-bar card" style="margin-top:1.5rem">
          @if (submitted() && resolutions().some(r => !r.correctedValue)) {
            <div class="text-sm text-danger" style="margin-bottom:0.75rem">
              ⚠ Provide a corrected value for every error before submitting
            </div>
          }
          @if (resolutions().some(r => r.needsVendorData)) {
            <div class="text-sm text-warning" style="margin-bottom:0.75rem">
              ℹ {{ resolutions().filter(r => r.needsVendorData).length }} error(s) flagged for external vendor — workflow will spawn a vendor task
            </div>
          }
          <div class="summary-actions">
            <a routerLink="/dashboard" class="btn btn--ghost">Cancel</a>
            <button class="btn btn--primary" [disabled]="loading()"
                    (click)="submit()">
              @if (loading()) { <span class="spinner"></span> Submitting... }
              @else { Submit Steward Review → }
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .back-link { display: inline-block; margin-bottom: 0.5rem; }
    .task-banner { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
    .instructions { font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6; }

    .error-cards { display: flex; flex-direction: column; gap: 1rem; }

    .error-card {
      background: var(--bg-surface); border: 1px solid var(--border);
      border-radius: var(--radius-lg); padding: 1.25rem 1.5rem;
    }

    .ec-header { display: flex; justify-content: space-between; align-items: center; margin-bottom:0.85rem; }
    .ec-left { display: flex; align-items: center; gap: 10px; }
    .field-name { font-size: 1rem; font-weight: 500; color: var(--text-primary); }

    .ec-original { display: flex; flex-direction: column; gap: 4px; margin-bottom: 0.6rem; }
    .ec-row { display: flex; align-items: baseline; gap: 10px; }
    .ec-desc { color: var(--text-secondary); font-size: 0.875rem; margin-bottom: 0.85rem; }

    .ec-controls { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }

    .checkbox-label {
      display: flex; align-items: center; gap: 8px; cursor: pointer;
      font-size: 0.85rem; color: var(--text-secondary);
      input[type=checkbox] { accent-color: var(--vendor); width: 15px; height: 15px; }
    }

    .summary-bar { padding: 1.25rem 1.5rem; }
    .summary-actions {
      display: flex; justify-content: flex-end; gap: 10px;
      border-top: 1px solid var(--border); padding-top: 1rem;
    }

    .badge--low      { background: rgba(74,93,138,.15); color: var(--text-muted); }
    .badge--medium   { background: rgba(251,191,36,.1);  color: var(--warning); }
    .badge--high     { background: rgba(249,115,22,.1);  color: #f97316; }
    .badge--critical { background: var(--danger-dim);    color: var(--danger); }
  `]
})
export class StewardReviewComponent implements OnInit {
  private readonly route  = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api    = inject(WorkflowApiService);
  private readonly state  = inject(WorkflowStateService);
  private readonly toast  = inject(ToastService);

  loading   = signal(false);
  submitted = signal(false);
  resolutions = signal<StewardResolution[]>([]);

  readonly wf = computed(() => this.state.getById(this.route.snapshot.paramMap.get('id') ?? ''));
  readonly functionalErrors = computed(() => this.wf()?.errors.filter(e => e.errorType === 'FUNCTIONAL') ?? []);

  ngOnInit(): void {
    this.resolutions.set(this.functionalErrors().map(e => ({
      errorId: e.id,
      businessRuleViolation: '',
      correctedValue: e.proposedCorrection ?? '',
      needsVendorData: false,
      stewardNotes: '',
    })));
  }

  submit(): void {
    this.submitted.set(true);
    if (this.resolutions().some(r => !r.correctedValue)) return;
    const wf = this.wf();
    if (!wf) return;

    this.loading.set(true);
    const needsVendor = this.resolutions().some(r => r.needsVendorData);
    const nextStage = needsVendor ? 'VENDOR_RESOLUTION' : 'OWNER_ACCEPTANCE';

    this.api.submitStewardReview(wf.correlationId, {
      stewardId: 'current-user',
      resolutions: this.resolutions(),
    }).subscribe({
      next: () => this._advance(wf.correlationId, nextStage as any),
      error: () => this._advance(wf.correlationId, nextStage as any),
    });
  }

  private _advance(id: string, stage: any): void {
    const updatedErrors = this.wf()!.errors.map(e => {
      if (e.errorType !== 'FUNCTIONAL') return e;
      const res = this.resolutions().find(r => r.errorId === e.id);
      return { ...e, proposedCorrection: res?.correctedValue, status: 'STEWARD_REVIEWED' as const };
    });
    this.state.updateErrors(id, updatedErrors);
    this.state.advanceStage(id, stage);
    this.toast.success('Steward review submitted');
    this.loading.set(false);
    this.router.navigate(['/dashboard']);
  }
}
