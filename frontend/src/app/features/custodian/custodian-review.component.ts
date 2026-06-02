import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WorkflowApiService } from '../../core/services/workflow-api.service';
import { WorkflowStateService } from '../../core/services/workflow-state.service';
import { ToastService } from '../../core/services/toast.service';
import { DataError, ErrorDecision, ErrorType } from '../../core/models/workflow.models';

@Component({
  selector: 'app-custodian-review',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="animate-in">
      <div class="page-header">
        <a routerLink="/dashboard" class="back-link text-xs text-muted">← Dashboard</a>
        <div class="task-banner task-banner--custodian">
          <span class="badge badge--custodian">Task 1 — Data Custodian</span>
          <span class="text-muted">·</span>
          <span class="text-secondary text-sm">Error Classification &amp; Review</span>
        </div>
        <h1 class="page-title" style="margin-top:10px">{{ wf()?.customerName ?? '—' }}</h1>
        <div class="text-sm text-muted text-mono">
          {{ wf()?.customerId }} · {{ wf()?.dataSourceSystem }}
          · Correlation: {{ wf()?.correlationId }}
        </div>
      </div>

      @if (!wf()) {
        <div class="empty-state">
          <div class="empty-icon">⬡</div>
          <div class="empty-title">Workflow not found</div>
          <a routerLink="/dashboard" class="btn btn--ghost">Back to Dashboard</a>
        </div>
      } @else {
        <!-- Instructions -->
        <div class="instructions card" style="margin-bottom:1.5rem">
          <strong>Your task:</strong> Review each error below and classify it as
          <span class="badge badge--technical">Technical</span> (format/constraint) or
          <span class="badge badge--functional">Functional</span> (business-rule violation).
          Flag any that require an <span class="badge badge--vendor-t">External Vendor</span>.
          Provide a proposed correction where possible.
        </div>

        <!-- Errors -->
        <div class="error-cards">
          @for (err of wf()!.errors; track err.id; let i = $index) {
            <div class="error-card" [class.error-card--classified]="decisions()[i]?.classification !== 'UNCLASSIFIED'">
              <!-- Error header -->
              <div class="ec-header">
                <div class="ec-left">
                  <span class="severity-dot severity-dot--{{ err.severity }}"></span>
                  <span class="field-name text-mono">{{ err.fieldName }}</span>
                  <span class="badge badge--{{ err.severity.toLowerCase() }} text-xs">{{ err.severity }}</span>
                </div>
                <div class="ec-right">
                  @if (decisions()[i]?.classification !== 'UNCLASSIFIED') {
                    <span class="badge" [class]="typeClass(decisions()[i]?.classification)">
                      {{ decisions()[i]?.classification }}
                    </span>
                  }
                </div>
              </div>

              <!-- Original value -->
              <div class="ec-value">
                <span class="label text-xs text-muted">Original value</span>
                <code class="text-mono" style="color:var(--danger)">{{ err.originalValue }}</code>
              </div>

              <!-- Description -->
              <div class="ec-desc text-sm text-secondary">{{ err.errorDescription }}</div>

              <div class="divider"></div>

              <!-- Classification controls -->
              <div class="ec-controls">
                <div class="form-group">
                  <label>Classification *</label>
                  <div class="type-selector">
                    <button class="type-btn" [class.active-technical]="decisions()[i]?.classification === 'TECHNICAL'"
                            (click)="setType(i, 'TECHNICAL')">
                      <span class="dot" style="background:var(--custodian)"></span>
                      Technical
                    </button>
                    <button class="type-btn" [class.active-functional]="decisions()[i]?.classification === 'FUNCTIONAL'"
                            (click)="setType(i, 'FUNCTIONAL')">
                      <span class="dot" style="background:var(--steward)"></span>
                      Functional
                    </button>
                  </div>
                </div>

                <div class="form-group">
                  <label>Proposed Correction</label>
                  <input class="form-control" [(ngModel)]="decisions()[i].proposedCorrection"
                         placeholder="Corrected value (if known)" />
                </div>

                <div class="form-group">
                  <label>Notes for Steward / Owner</label>
                  <input class="form-control" [(ngModel)]="decisions()[i].custodianNotes"
                         placeholder="Optional notes" />
                </div>

                <div class="vendor-toggle">
                  <label class="checkbox-label">
                    <input type="checkbox" [(ngModel)]="decisions()[i].requiresVendor" />
                    <span>Requires external vendor input</span>
                  </label>
                  @if (decisions()[i].requiresVendor) {
                    <input class="form-control" style="margin-top:6px"
                           [(ngModel)]="decisions()[i].externalVendorRef"
                           placeholder="Vendor reference / ticket number" />
                  }
                </div>
              </div>
            </div>
          }
        </div>

        <!-- Summary bar -->
        <div class="summary-bar card" style="margin-top:1.5rem">
          <div class="summary-counts">
            <div class="sc-item">
              <span class="sc-num" style="color:var(--custodian)">{{ technicalCount() }}</span>
              <span class="sc-label">Technical</span>
            </div>
            <div class="sc-item">
              <span class="sc-num" style="color:var(--steward)">{{ functionalCount() }}</span>
              <span class="sc-label">Functional</span>
            </div>
            <div class="sc-item">
              <span class="sc-num" style="color:var(--vendor)">{{ vendorCount() }}</span>
              <span class="sc-label">Needs Vendor</span>
            </div>
            <div class="sc-item">
              <span class="sc-num" style="color:var(--text-muted)">{{ unclassifiedCount() }}</span>
              <span class="sc-label">Unclassified</span>
            </div>
          </div>

          @if (unclassifiedCount() > 0) {
            <div class="text-sm text-warning">
              ⚠ {{ unclassifiedCount() }} error{{ unclassifiedCount() !== 1 ? 's' : '' }} still unclassified
            </div>
          }

          <div class="summary-actions">
            <a routerLink="/dashboard" class="btn btn--ghost">Cancel</a>
            <button class="btn btn--primary" [disabled]="unclassifiedCount() > 0 || loading()"
                    (click)="submit()">
              @if (loading()) { <span class="spinner"></span> Submitting... }
              @else { Submit Classification → }
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .back-link { display: inline-block; margin-bottom: 0.5rem; }
    .task-banner { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }

    .instructions {
      font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6;
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }

    .error-cards { display: flex; flex-direction: column; gap: 1rem; }

    .error-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg); padding: 1.25rem 1.5rem;
      transition: border-color 0.2s;

      &--classified { border-color: var(--border-strong); }
    }

    .ec-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 0.85rem;
    }
    .ec-left { display: flex; align-items: center; gap: 10px; }
    .ec-right { display: flex; gap: 6px; }

    .field-name {
      font-size: 1rem; font-weight: 500; color: var(--text-primary);
    }

    .ec-value {
      display: flex; align-items: baseline; gap: 10px; margin-bottom: 6px;
      code { font-size: 0.9rem; }
    }

    .ec-desc { margin-bottom: 0.85rem; }

    .ec-controls {
      display: grid; grid-template-columns: 1fr 1fr;
      gap: 0.85rem;
    }

    .type-selector { display: flex; gap: 8px; }

    .type-btn {
      display: flex; align-items: center; gap: 7px;
      padding: 7px 16px; border-radius: var(--radius-md);
      background: var(--bg-raised); color: var(--text-secondary);
      border: 1px solid var(--border-strong); cursor: pointer;
      font-size: 0.85rem; font-family: var(--font-body);
      transition: all 0.15s;
      &:hover { color: var(--text-primary); }

      .dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    }

    .active-technical {
      background: var(--custodian-dim) !important;
      border-color: rgba(56,189,248,.4) !important;
      color: var(--custodian) !important;
    }

    .active-functional {
      background: var(--steward-dim) !important;
      border-color: rgba(245,158,11,.4) !important;
      color: var(--steward) !important;
    }

    .vendor-toggle {
      grid-column: 1/-1;
    }

    .checkbox-label {
      display: flex; align-items: center; gap: 8px; cursor: pointer;
      font-size: 0.85rem; color: var(--text-secondary);
      input[type=checkbox] { accent-color: var(--vendor); width: 15px; height: 15px; }
    }

    // ── Summary bar ─────────────────────────────────────────────────
    .summary-bar { padding: 1.25rem 1.5rem; }

    .summary-counts {
      display: flex; gap: 2rem; margin-bottom: 1rem;
      flex-wrap: wrap;
    }

    .sc-item { display: flex; flex-direction: column; align-items: center; gap: 2px; }
    .sc-num { font-family: var(--font-display); font-size: 1.6rem; line-height: 1; }
    .sc-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); }

    .summary-actions {
      display: flex; justify-content: flex-end; gap: 10px; margin-top: 1rem;
      border-top: 1px solid var(--border); padding-top: 1rem;
    }

    .badge--low      { background: rgba(74,93,138,.15); color: var(--text-muted); }
    .badge--medium   { background: rgba(251,191,36,.1);  color: var(--warning); }
    .badge--high     { background: rgba(249,115,22,.1);  color: #f97316; }
    .badge--critical { background: var(--danger-dim);    color: var(--danger); }
  `]
})
export class CustodianReviewComponent implements OnInit {
  private readonly route  = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api    = inject(WorkflowApiService);
  private readonly state  = inject(WorkflowStateService);
  private readonly toast  = inject(ToastService);

  loading = signal(false);
  decisions = signal<ErrorDecision[]>([]);

  readonly wf = computed(() => {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    return this.state.getById(id);
  });

  readonly technicalCount  = computed(() => this.decisions().filter(d => d.classification === 'TECHNICAL').length);
  readonly functionalCount = computed(() => this.decisions().filter(d => d.classification === 'FUNCTIONAL').length);
  readonly vendorCount     = computed(() => this.decisions().filter(d => d.requiresVendor).length);
  readonly unclassifiedCount = computed(() => this.decisions().filter(d => d.classification === 'UNCLASSIFIED').length);

  ngOnInit(): void {
    const wf = this.wf();
    if (wf) {
      this.decisions.set(wf.errors.map(e => ({
        errorId: e.id,
        classification: 'UNCLASSIFIED' as ErrorType,
        requiresVendor: e.requiresExternalVendor,
        externalVendorRef: e.externalVendorRef,
        proposedCorrection: e.proposedCorrection,
        custodianNotes: '',
      })));
    }
  }

  setType(i: number, type: ErrorType): void {
    this.decisions.update(list => {
      const updated = [...list];
      updated[i] = { ...updated[i], classification: type };
      return updated;
    });
  }

  typeClass(t?: ErrorType): string {
    if (t === 'TECHNICAL')  return 'badge badge--technical';
    if (t === 'FUNCTIONAL') return 'badge badge--functional';
    return 'badge badge--unclassified';
  }

  submit(): void {
    const wf = this.wf();
    if (!wf || this.unclassifiedCount() > 0) return;

    this.loading.set(true);
    const hasFunctional = this.functionalCount() > 0;
    const needsVendor   = this.vendorCount() > 0;
    const nextStage = hasFunctional ? 'STEWARD_REVIEW'
                    : needsVendor   ? 'VENDOR_RESOLUTION'
                    : 'OWNER_ACCEPTANCE';

    this.api.submitCustodianReview(wf.correlationId, {
      custodianId: 'current-user',
      decisions: this.decisions(),
    }).subscribe({
      next: () => this._advance(wf.correlationId, nextStage as any, hasFunctional, needsVendor),
      error: () => this._advance(wf.correlationId, nextStage as any, hasFunctional, needsVendor),
    });
  }

  private _advance(id: string, stage: any, hasFunctional: boolean, needsVendor: boolean): void {
    const updatedErrors = this.wf()!.errors.map((e, i) => ({
      ...e,
      errorType: this.decisions()[i].classification,
      proposedCorrection: this.decisions()[i].proposedCorrection,
      requiresExternalVendor: this.decisions()[i].requiresVendor,
      status: hasFunctional ? 'PENDING_STEWARD' as const
             : needsVendor  ? 'PENDING_VENDOR' as const
             : 'PENDING_OWNER' as const,
    }));
    this.state.updateErrors(id, updatedErrors);
    this.state.advanceStage(id, stage);
    this.toast.success(`Classification submitted → ${stage.replace(/_/g, ' ')}`);
    this.loading.set(false);
    this.router.navigate(['/dashboard']);
  }
}
