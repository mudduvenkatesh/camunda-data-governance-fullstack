import { Component, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WorkflowApiService } from '../../core/services/workflow-api.service';
import { WorkflowStateService } from '../../core/services/workflow-state.service';
import { ToastService } from '../../core/services/toast.service';
import { DataError } from '../../core/models/workflow.models';

@Component({
  selector: 'app-owner-acceptance',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="animate-in">
      <div class="page-header">
        <a routerLink="/dashboard" class="back-link text-xs text-muted">← Dashboard</a>
        <div class="task-banner">
          <span class="badge badge--owner">Task 3 — Data Owner</span>
          <span class="text-muted">·</span>
          <span class="text-secondary text-sm">Final Acceptance for Production Deployment</span>
        </div>
        <h1 class="page-title" style="margin-top:10px">{{ wf()?.customerName ?? '—' }}</h1>
        <div class="text-xs text-muted text-mono">
          {{ wf()?.customerId }} · {{ wf()?.dataSourceSystem }} · {{ wf()?.correlationId }}
        </div>
      </div>

      @if (!wf()) {
        <div class="empty-state">
          <div class="empty-icon">⬡</div>
          <div class="empty-title">Workflow not found</div>
          <a routerLink="/dashboard" class="btn btn--ghost">Back</a>
        </div>
      } @else {

        <!-- Resolution summary -->
        <div class="summary-header">
          <div class="stat-pill stat-pill--all">
            <span class="sp-num">{{ wf()!.errors.length }}</span>
            <span class="sp-label">Total</span>
          </div>
          <div class="stat-pill stat-pill--tech">
            <span class="sp-num">{{ technicalCount() }}</span>
            <span class="sp-label">Technical</span>
          </div>
          <div class="stat-pill stat-pill--func">
            <span class="sp-num">{{ functionalCount() }}</span>
            <span class="sp-label">Functional</span>
          </div>
          <div class="stat-pill stat-pill--vendor">
            <span class="sp-num">{{ vendorCount() }}</span>
            <span class="sp-label">Vendor-resolved</span>
          </div>
          @if (wf()!.rejectionCount > 0) {
            <div class="stat-pill stat-pill--reject">
              <span class="sp-num">{{ wf()!.rejectionCount }}</span>
              <span class="sp-label">Prior Rejections</span>
            </div>
          }
        </div>

        <!-- Error resolution table -->
        <div class="card" style="padding:0; overflow:hidden; margin-bottom:1.5rem">
          <div class="table-header text-xs text-muted" style="padding:0.85rem 1.25rem; border-bottom:1px solid var(--border)">
            Resolution Summary — all corrections proposed for production deployment
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Type</th>
                <th>Original Value</th>
                <th>Proposed Correction</th>
                <th>Resolved By</th>
                <th>Severity</th>
              </tr>
            </thead>
            <tbody>
              @for (err of wf()!.errors; track err.id) {
                <tr>
                  <td class="text-mono" style="color:var(--text-primary)">{{ err.fieldName }}</td>
                  <td>
                    <span class="badge" [class]="typeClass(err)">{{ err.errorType }}</span>
                  </td>
                  <td>
                    <code class="text-mono text-sm" style="color:var(--danger)">{{ err.originalValue }}</code>
                  </td>
                  <td>
                    @if (err.proposedCorrection) {
                      <code class="text-mono text-sm" style="color:var(--success)">{{ err.proposedCorrection }}</code>
                    } @else {
                      <span class="text-muted text-sm">— pending</span>
                    }
                  </td>
                  <td>
                    <span class="text-xs text-secondary">
                      {{ resolvedBy(err) }}
                    </span>
                  </td>
                  <td>
                    <span class="severity-dot severity-dot--{{ err.severity }}" style="display:inline-block"></span>
                    <span class="text-xs text-muted">{{ err.severity }}</span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <!-- Decision form -->
        <div class="decision-card card card--raised">
          <div class="decision-title">Your Decision</div>

          <div class="decision-options">
            <button class="decision-btn" [class.decision-btn--accept]="decision() === 'ACCEPTED'"
                    (click)="decision.set('ACCEPTED')">
              <div class="db-icon">✓</div>
              <div class="db-label">Accept &amp; Deploy</div>
              <div class="db-desc">Approve all corrections and deploy to production</div>
            </button>
            <button class="decision-btn" [class.decision-btn--reject]="decision() === 'REJECTED'"
                    (click)="decision.set('REJECTED')">
              <div class="db-icon">✕</div>
              <div class="db-label">Reject — Rework</div>
              <div class="db-desc">Send back to Custodian with comments</div>
            </button>
          </div>

          <div class="form-group" style="margin-top:1.25rem">
            <label>Comments
              @if (decision() === 'REJECTED') { <span style="color:var(--danger)"> *</span> }
            </label>
            <textarea class="form-control"
                      [(ngModel)]="comments"
                      [placeholder]="decision() === 'REJECTED'
                        ? 'Explain what needs to be corrected before re-submission'
                        : 'Optional acceptance notes for the audit trail'"
                      [class.form-control--error]="submitted() && decision() === 'REJECTED' && !comments">
            </textarea>
          </div>

          @if (submitted() && !decision()) {
            <div class="text-sm text-danger" style="margin-top:0.5rem">
              Select a decision before submitting
            </div>
          }

          <div class="decision-actions">
            <a routerLink="/dashboard" class="btn btn--ghost">Cancel</a>
            <button [class]="submitBtnClass()" [disabled]="loading()" (click)="submit()">
              @if (loading()) {
                <span class="spinner"></span>
                @if (decision() === 'ACCEPTED') { Deploying to Production... }
                @else { Submitting Rejection... }
              } @else {
                @if (decision() === 'ACCEPTED') { ✓ Accept &amp; Deploy to Production }
                @else if (decision() === 'REJECTED') { ✕ Reject — Send Back to Custodian }
                @else { Submit Decision }
              }
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .back-link { display: inline-block; margin-bottom: 0.5rem; }
    .task-banner { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }

    // ── Stats ─────────────────────────────────────────────────────
    .summary-header {
      display: flex; gap: 12px; margin-bottom: 1.5rem; flex-wrap: wrap;
    }

    .stat-pill {
      display: flex; flex-direction: column; align-items: center;
      padding: 12px 20px; border-radius: var(--radius-lg);
      border: 1px solid var(--border); background: var(--bg-surface);
      min-width: 90px;
    }
    .stat-pill--tech   { border-color: rgba(56,189,248,.2); }
    .stat-pill--func   { border-color: rgba(245,158,11,.2); }
    .stat-pill--vendor { border-color: rgba(192,132,252,.2); }
    .stat-pill--reject { border-color: rgba(248,113,113,.2); }

    .sp-num  { font-family: var(--font-display); font-size: 1.6rem; line-height: 1; }
    .sp-label { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-top: 2px; }

    .stat-pill--tech   .sp-num { color: var(--custodian); }
    .stat-pill--func   .sp-num { color: var(--steward); }
    .stat-pill--vendor .sp-num { color: #c084fc; }
    .stat-pill--reject .sp-num { color: var(--danger); }

    // ── Decision card ────────────────────────────────────────────
    .decision-card { padding: 1.5rem 1.75rem; }

    .decision-title {
      font-family: var(--font-display); font-size: 1.2rem;
      margin-bottom: 1.25rem;
    }

    .decision-options { display: flex; gap: 12px; }

    .decision-btn {
      flex: 1; padding: 1.25rem 1.5rem; border-radius: var(--radius-lg);
      background: var(--bg-raised); border: 1px solid var(--border);
      cursor: pointer; text-align: left; transition: all 0.15s;
      font-family: var(--font-body);

      &:hover { border-color: var(--border-strong); }

      .db-icon { font-size: 1.4rem; margin-bottom: 6px; color: var(--text-muted); }
      .db-label { font-weight: 600; color: var(--text-primary); font-size: 0.95rem; }
      .db-desc  { font-size: 0.8rem; color: var(--text-muted); margin-top: 4px; }
    }

    .decision-btn--accept {
      border-color: rgba(52,211,153,.5) !important;
      background: rgba(52,211,153,.06) !important;
      .db-icon  { color: var(--success); }
      .db-label { color: var(--success); }
    }

    .decision-btn--reject {
      border-color: rgba(248,113,113,.5) !important;
      background: rgba(248,113,113,.06) !important;
      .db-icon  { color: var(--danger); }
      .db-label { color: var(--danger); }
    }

    .decision-actions {
      display: flex; justify-content: flex-end; gap: 10px;
      margin-top: 1.5rem; border-top: 1px solid var(--border); padding-top: 1rem;
    }
  `]
})
export class OwnerAcceptanceComponent {
  private readonly route  = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api    = inject(WorkflowApiService);
  private readonly state  = inject(WorkflowStateService);
  private readonly toast  = inject(ToastService);

  loading   = signal(false);
  submitted = signal(false);
  decision  = signal<'ACCEPTED' | 'REJECTED' | ''>('');
  comments  = '';

  readonly wf = computed(() => this.state.getById(this.route.snapshot.paramMap.get('id') ?? ''));
  readonly technicalCount  = computed(() => this.wf()?.errors.filter(e => e.errorType === 'TECHNICAL').length ?? 0);
  readonly functionalCount = computed(() => this.wf()?.errors.filter(e => e.errorType === 'FUNCTIONAL').length ?? 0);
  readonly vendorCount     = computed(() => this.wf()?.errors.filter(e => e.requiresExternalVendor).length ?? 0);

  typeClass(err: DataError): string {
    if (err.errorType === 'TECHNICAL')  return 'badge badge--technical';
    if (err.errorType === 'FUNCTIONAL') return 'badge badge--functional';
    return 'badge badge--unclassified';
  }

  resolvedBy(err: DataError): string {
    if (err.requiresExternalVendor) return 'External Vendor';
    if (err.errorType === 'FUNCTIONAL') return 'Data Steward';
    return 'Data Custodian';
  }

  submitBtnClass(): string {
    const d = this.decision();
    if (d === 'ACCEPTED') return 'btn btn--success btn--lg';
    if (d === 'REJECTED') return 'btn btn--danger btn--lg';
    return 'btn btn--primary btn--lg';
  }

  submit(): void {
    this.submitted.set(true);
    const d = this.decision();
    if (!d) return;
    if (d === 'REJECTED' && !this.comments) return;
    const wf = this.wf();
    if (!wf) return;

    this.loading.set(true);

    this.api.submitOwnerDecision(wf.correlationId, {
      ownerId: 'current-user',
      decision: d,
      comments: this.comments || undefined,
    }).subscribe({
      next: () => this._advance(wf.correlationId, d),
      error: () => this._advance(wf.correlationId, d),
    });
  }

  private _advance(id: string, d: 'ACCEPTED' | 'REJECTED' | ''): void {
    if (d === 'ACCEPTED') {
      const updated = this.wf()!.errors.map(e => ({ ...e, status: 'DEPLOYED' as const }));
      this.state.updateErrors(id, updated);
      this.state.advanceStage(id, 'COMPLETED');
      this.toast.success('✓ Corrections accepted and deployed to production');
    } else if (d === 'REJECTED') {
      const updated = this.wf()!.errors.map(e => ({ ...e, status: 'REJECTED' as const }));
      this.state.updateErrors(id, updated);
      const wf = this.wf()!;
      this.state.advanceStage(id, 'REJECTED_LOOP', {
        rejectionCount: wf.rejectionCount + 1,
        ownerComments: this.comments,
      });
      this.toast.error('Corrections rejected — Custodian has been notified');
    }
    this.loading.set(false);
    this.router.navigate(['/dashboard']);
  }
}
