import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WorkflowApiService } from '../../core/services/workflow-api.service';
import { WorkflowStateService } from '../../core/services/workflow-state.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorResolution } from '../../core/models/workflow.models';

@Component({
  selector: 'app-vendor-resolution',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="animate-in">
      <div class="page-header">
        <a routerLink="/dashboard" class="back-link text-xs text-muted">← Dashboard</a>
        <div class="task-banner">
          <span class="badge badge--vendor">Task 1b — External Vendor</span>
          <span class="text-muted">·</span>
          <span class="text-secondary text-sm">Data Provider Resolution</span>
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

        <!-- Vendor identity -->
        <div class="card card--raised vendor-header" style="margin-bottom:1.5rem">
          <div class="grid-2" style="gap:1rem">
            <div class="form-group">
              <label>Your Organisation *</label>
              <input class="form-control" [(ngModel)]="vendorOrganisation"
                     placeholder="e.g. Dun &amp; Bradstreet, GLEIF, Companies House" />
            </div>
            <div class="form-group">
              <label>Contact Person / API Reference</label>
              <input class="form-control" [(ngModel)]="vendorContact"
                     placeholder="e.g. api-integration@dnb.com or DNB-API-001" />
            </div>
          </div>
        </div>

        <div class="instructions card" style="margin-bottom:1.5rem">
          The following <strong>{{ vendorErrors().length }} error{{ vendorErrors().length !== 1 ? 's' : '' }}</strong>
          require data from your organisation. Provide the authoritative corrected value and
          an evidence reference (document ID, bureau report, registry URL) for each.
        </div>

        <div class="error-cards">
          @for (err of vendorErrors(); track err.id; let i = $index) {
            <div class="error-card">
              <div class="ec-header">
                <div class="ec-left">
                  <span class="severity-dot severity-dot--{{ err.severity }}"></span>
                  <span class="field-name text-mono">{{ err.fieldName }}</span>
                  <span class="badge badge--{{ err.severity.toLowerCase() }} text-xs">{{ err.severity }}</span>
                  @if (err.externalVendorRef) {
                    <span class="text-xs text-muted text-mono">Ref: {{ err.externalVendorRef }}</span>
                  }
                </div>
              </div>

              <div class="ec-original">
                <span class="label text-xs text-muted">Original value</span>
                <code class="text-mono" style="color:var(--danger)">{{ err.originalValue }}</code>
              </div>
              <div class="ec-desc text-sm text-secondary">{{ err.errorDescription }}</div>

              <div class="divider"></div>

              <div class="ec-controls">
                <div class="form-group">
                  <label>Resolved / Authoritative Value *</label>
                  <input class="form-control"
                         [(ngModel)]="resolutions()[i].resolvedValue"
                         placeholder="The correct value from your data source"
                         [class.form-control--error]="submitted() && !resolutions()[i].resolvedValue" />
                </div>
                <div class="form-group">
                  <label>Evidence Reference</label>
                  <input class="form-control"
                         [(ngModel)]="resolutions()[i].evidenceReference"
                         placeholder="Document ID, report number, registry URL, etc." />
                </div>
                <div class="form-group" style="grid-column:1/-1">
                  <label>Vendor Notes</label>
                  <textarea class="form-control" rows="2"
                            [(ngModel)]="resolutions()[i].vendorNotes"
                            placeholder="Any caveats, data vintage, confidence level, etc."></textarea>
                </div>
              </div>
            </div>
          }
        </div>

        <div class="summary-bar card" style="margin-top:1.5rem">
          @if (submitted() && !vendorOrganisation) {
            <div class="text-sm text-danger" style="margin-bottom:0.5rem">
              ⚠ Enter your organisation name
            </div>
          }
          @if (submitted() && resolutions().some(r => !r.resolvedValue)) {
            <div class="text-sm text-danger" style="margin-bottom:0.75rem">
              ⚠ Provide resolved values for all errors
            </div>
          }
          <div class="summary-actions">
            <a routerLink="/dashboard" class="btn btn--ghost">Cancel</a>
            <button class="btn btn--primary" [disabled]="loading()" (click)="submit()">
              @if (loading()) { <span class="spinner"></span> Submitting... }
              @else { Submit Vendor Resolutions → }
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
    .vendor-header { padding: 1.25rem 1.5rem; }
    .error-cards { display: flex; flex-direction: column; gap: 1rem; }
    .error-card {
      background: var(--bg-surface); border: 1px solid rgba(248,113,113,.15);
      border-radius: var(--radius-lg); padding: 1.25rem 1.5rem;
    }
    .ec-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem; }
    .ec-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .field-name { font-size: 1rem; font-weight: 500; color: var(--text-primary); }
    .ec-original { display: flex; align-items: baseline; gap: 10px; margin-bottom: 6px; }
    .ec-desc { color: var(--text-secondary); font-size: 0.875rem; margin-bottom: 0.85rem; }
    .ec-controls { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }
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
export class VendorResolutionComponent implements OnInit {
  private readonly route  = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api    = inject(WorkflowApiService);
  private readonly state  = inject(WorkflowStateService);
  private readonly toast  = inject(ToastService);

  loading   = signal(false);
  submitted = signal(false);
  vendorOrganisation = '';
  vendorContact = '';
  resolutions = signal<VendorResolution[]>([]);

  readonly wf = computed(() => this.state.getById(this.route.snapshot.paramMap.get('id') ?? ''));
  readonly vendorErrors = computed(() => this.wf()?.errors.filter(e => e.requiresExternalVendor) ?? []);

  ngOnInit(): void {
    this.resolutions.set(this.vendorErrors().map(e => ({
      errorId: e.id, resolvedValue: '', evidenceReference: e.externalVendorRef ?? '', vendorNotes: '',
    })));
  }

  submit(): void {
    this.submitted.set(true);
    if (!this.vendorOrganisation || this.resolutions().some(r => !r.resolvedValue)) return;
    const wf = this.wf();
    if (!wf) return;

    this.loading.set(true);
    this.api.submitVendorResolution(wf.correlationId, {
      vendorOrganisation: this.vendorOrganisation,
      vendorContact: this.vendorContact,
      resolutions: this.resolutions(),
    }).subscribe({
      next: () => this._advance(wf.correlationId),
      error: () => this._advance(wf.correlationId),
    });
  }

  private _advance(id: string): void {
    const updated = this.wf()!.errors.map(e => {
      if (!e.requiresExternalVendor) return e;
      const r = this.resolutions().find(x => x.errorId === e.id);
      return { ...e, proposedCorrection: r?.resolvedValue, status: 'VENDOR_RESOLVED' as const };
    });
    this.state.updateErrors(id, updated);
    this.state.advanceStage(id, 'OWNER_ACCEPTANCE');
    this.toast.success('Vendor resolutions submitted');
    this.loading.set(false);
    this.router.navigate(['/dashboard']);
  }
}
