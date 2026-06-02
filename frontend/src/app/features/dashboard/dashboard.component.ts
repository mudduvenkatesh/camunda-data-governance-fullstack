import { Component, inject, computed, signal } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { WorkflowStateService } from '../../core/services/workflow-state.service';
import { WorkflowInstance } from '../../core/models/workflow.models';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <div class="animate-in">
      <!-- Header -->
      <div class="page-header">
        <h1 class="page-title">Data Governance</h1>
        <p class="page-subtitle">Customer data error remediation workflow — Camunda 8</p>
      </div>

      <!-- Stats row -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">{{ stats().total }}</div>
          <div class="stat-label">Total Workflows</div>
        </div>
        <div class="stat-card stat-card--custodian">
          <div class="stat-value">{{ stats().custodian }}</div>
          <div class="stat-label">Custodian Review</div>
        </div>
        <div class="stat-card stat-card--steward">
          <div class="stat-value">{{ stats().steward }}</div>
          <div class="stat-label">Steward Review</div>
        </div>
        <div class="stat-card stat-card--vendor">
          <div class="stat-value">{{ stats().vendor }}</div>
          <div class="stat-label">Vendor Resolution</div>
        </div>
        <div class="stat-card stat-card--owner">
          <div class="stat-value">{{ stats().owner }}</div>
          <div class="stat-label">Owner Acceptance</div>
        </div>
        <div class="stat-card stat-card--success">
          <div class="stat-value">{{ stats().completed }}</div>
          <div class="stat-label">Deployed</div>
        </div>
      </div>

      <!-- Filter tabs -->
      <div class="filter-tabs">
        <button class="filter-tab" [class.active]="activeFilter() === 'all'"
                (click)="setFilter('all')">All</button>
        <button class="filter-tab filter-tab--custodian" [class.active]="activeFilter() === 'custodian'"
                (click)="setFilter('custodian')">
          <span class="dot" style="background:var(--custodian)"></span> Custodian
        </button>
        <button class="filter-tab filter-tab--steward" [class.active]="activeFilter() === 'steward'"
                (click)="setFilter('steward')">
          <span class="dot" style="background:var(--steward)"></span> Steward
        </button>
        <button class="filter-tab filter-tab--vendor" [class.active]="activeFilter() === 'vendor'"
                (click)="setFilter('vendor')">
          <span class="dot" style="background:var(--vendor)"></span> Vendor
        </button>
        <button class="filter-tab filter-tab--owner" [class.active]="activeFilter() === 'owner'"
                (click)="setFilter('owner')">
          <span class="dot" style="background:var(--owner)"></span> Owner
        </button>
        <button class="filter-tab" [class.active]="activeFilter() === 'completed'"
                (click)="setFilter('completed')">Completed</button>

        <div class="filter-spacer"></div>
        <a routerLink="/start" class="btn btn--primary btn--sm">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New Workflow
        </a>
      </div>

      <!-- Workflow list -->
      @if (filtered().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">⬡</div>
          <div class="empty-title">No workflows in this queue</div>
          <div class="empty-desc">Start a new workflow to begin the data error remediation process.</div>
        </div>
      } @else {
        <div class="workflow-list">
          @for (wf of filtered(); track wf.correlationId) {
            <div class="workflow-card animate-in">
              <!-- Card header -->
              <div class="wf-header">
                <div class="wf-identity">
                  <div class="wf-customer">{{ wf.customerName }}</div>
                  <div class="wf-meta text-xs text-muted">
                    {{ wf.customerId }} · {{ wf.dataSourceSystem }}
                  </div>
                </div>
                <div class="wf-badges">
                  <span [class]="stageClass(wf)">{{ stageLabel(wf) }}</span>
                  @if (wf.rejectionCount > 0) {
                    <span class="badge badge--danger">Rejected ×{{ wf.rejectionCount }}</span>
                  }
                </div>
              </div>

              <!-- Error summary bar -->
              <div class="error-bar">
                @for (err of wf.errors; track err.id) {
                  <span class="error-tick" [class]="'error-tick--' + err.errorType.toLowerCase()"
                        [title]="err.fieldName + ': ' + err.errorDescription">
                  </span>
                }
                <span class="text-xs text-muted ml-auto">
                  {{ wf.errors.length }} error{{ wf.errors.length !== 1 ? 's' : '' }}
                </span>
              </div>

              <!-- Footer: time + action -->
              <div class="wf-footer">
                <div class="wf-time text-xs text-muted">
                  Started {{ wf.startedAt | date:'dd MMM, HH:mm' }} ·
                  Updated {{ wf.lastUpdated | date:'HH:mm' }}
                </div>
                <a [routerLink]="actionRoute(wf)" class="btn btn--sm" [class]="actionClass(wf)">
                  {{ actionLabel(wf) }} →
                </a>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 12px; margin-bottom: 2rem;

      @media (max-width: 1100px) { grid-template-columns: repeat(3, 1fr); }
      @media (max-width: 600px)  { grid-template-columns: repeat(2, 1fr); }
    }

    .stat-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 1.1rem 1rem;
      transition: border-color 0.15s;

      &:hover { border-color: var(--border-strong); }

      &--custodian { border-color: rgba(56,189,248,.15); }
      &--steward   { border-color: rgba(245,158,11,.15); }
      &--vendor    { border-color: rgba(248,113,113,.15); }
      &--owner     { border-color: rgba(52,211,153,.15);  }
      &--success   { border-color: rgba(52,211,153,.2);   }
    }

    .stat-value {
      font-family: var(--font-display);
      font-size: 2.2rem; line-height: 1;
      color: var(--text-primary);
    }

    .stat-label {
      font-size: 0.72rem; font-weight: 600; letter-spacing: 0.04em;
      text-transform: uppercase; color: var(--text-muted);
      margin-top: 4px;
    }

    .stat-card--custodian .stat-value { color: var(--custodian); }
    .stat-card--steward .stat-value   { color: var(--steward); }
    .stat-card--vendor .stat-value    { color: var(--vendor); }
    .stat-card--owner .stat-value     { color: var(--owner); }
    .stat-card--success .stat-value   { color: var(--success); }

    // ── Filter tabs ─────────────────────────────────────────────────
    .filter-tabs {
      display: flex; align-items: center; gap: 6px;
      margin-bottom: 1.25rem; flex-wrap: wrap;
    }

    .filter-tab {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 14px; border-radius: 20px;
      font-size: 0.82rem; font-weight: 500;
      background: var(--bg-surface); color: var(--text-secondary);
      border: 1px solid var(--border); cursor: pointer;
      transition: all 0.15s;

      &:hover { border-color: var(--border-strong); color: var(--text-primary); }

      &.active {
        background: var(--bg-raised); color: var(--text-primary);
        border-color: var(--border-strong);
      }

      .dot { width: 6px; height: 6px; border-radius: 50%; }
    }

    .filter-spacer { flex: 1; }

    // ── Workflow list ───────────────────────────────────────────────
    .workflow-list {
      display: flex; flex-direction: column; gap: 12px;
    }

    .workflow-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 1.25rem 1.5rem;
      transition: border-color 0.15s, transform 0.15s;

      &:hover { border-color: var(--border-strong); transform: translateY(-1px); }
    }

    .wf-header {
      display: flex; justify-content: space-between; align-items: flex-start;
      margin-bottom: 1rem; gap: 1rem;
    }

    .wf-customer {
      font-family: var(--font-display); font-size: 1.05rem;
      color: var(--text-primary);
    }

    .wf-meta { margin-top: 2px; font-family: var(--font-mono); }

    .wf-badges { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }

    // ── Error bar ───────────────────────────────────────────────────
    .error-bar {
      display: flex; align-items: center; gap: 4px;
      margin-bottom: 1rem; flex-wrap: wrap;
    }

    .error-tick {
      width: 10px; height: 10px; border-radius: 2px;
      &--unclassified { background: var(--text-muted); }
      &--technical    { background: var(--custodian); }
      &--functional   { background: var(--steward); }
    }

    .ml-auto { margin-left: auto; }

    // ── Card footer ─────────────────────────────────────────────────
    .wf-footer {
      display: flex; justify-content: space-between; align-items: center;
      border-top: 1px solid var(--border); padding-top: 0.85rem; margin-top: 0;
    }
  `]
})
export class DashboardComponent {
  private readonly state = inject(WorkflowStateService);
  private readonly route = inject(ActivatedRoute);

  readonly stats = this.state.stats;
  readonly activeFilter = signal<string>('all');

  readonly filtered = computed(() => {
    const f = this.activeFilter();
    const all = this.state.instances();
    if (f === 'all')       return all;
    if (f === 'custodian') return this.state.custodianTasks();
    if (f === 'steward')   return this.state.stewardTasks();
    if (f === 'vendor')    return this.state.vendorTasks();
    if (f === 'owner')     return this.state.ownerTasks();
    if (f === 'completed') return this.state.completedInstances();
    return all;
  });

  setFilter(f: string) { this.activeFilter.set(f); }

  stageLabel(wf: WorkflowInstance): string {
    const map: Record<string, string> = {
      CUSTODIAN_REVIEW:  'Custodian Review',
      REJECTED_LOOP:     'Rejected — Rework',
      STEWARD_REVIEW:    'Steward Review',
      VENDOR_RESOLUTION: 'Vendor Resolution',
      COMPILING:         'Compiling',
      OWNER_ACCEPTANCE:  'Owner Acceptance',
      DEPLOYING:         'Deploying',
      COMPLETED:         'Deployed ✓',
    };
    return map[wf.currentStage] ?? wf.currentStage;
  }

  stageClass(wf: WorkflowInstance): string {
    const map: Record<string, string> = {
      CUSTODIAN_REVIEW:  'badge badge--custodian',
      REJECTED_LOOP:     'badge badge--danger',
      STEWARD_REVIEW:    'badge badge--steward',
      VENDOR_RESOLUTION: 'badge badge--vendor',
      COMPILING:         'badge',
      OWNER_ACCEPTANCE:  'badge badge--owner',
      DEPLOYING:         'badge badge--success',
      COMPLETED:         'badge badge--success',
    };
    return map[wf.currentStage] ?? 'badge';
  }

  actionRoute(wf: WorkflowInstance): string[] {
    const map: Record<string, string> = {
      CUSTODIAN_REVIEW:  'custodian',
      REJECTED_LOOP:     'custodian',
      STEWARD_REVIEW:    'steward',
      VENDOR_RESOLUTION: 'vendor',
      OWNER_ACCEPTANCE:  'owner',
    };
    const role = map[wf.currentStage];
    return role ? [`/${role}`, wf.correlationId] : ['/dashboard'];
  }

  actionLabel(wf: WorkflowInstance): string {
    if (wf.currentStage === 'COMPLETED') return 'View';
    return 'Open Task';
  }

  actionClass(wf: WorkflowInstance): string {
    const map: Record<string, string> = {
      CUSTODIAN_REVIEW:  'btn--primary',
      REJECTED_LOOP:     'btn--danger',
      STEWARD_REVIEW:    'btn--primary',
      VENDOR_RESOLUTION: 'btn--primary',
      OWNER_ACCEPTANCE:  'btn--success',
      COMPLETED:         'btn--ghost',
    };
    return `btn ${map[wf.currentStage] ?? 'btn--ghost'}`;
  }
}
