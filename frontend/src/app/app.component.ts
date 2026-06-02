import { Component, inject, computed } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { WorkflowStateService } from './core/services/workflow-state.service';
import { ToastService } from './core/services/toast.service';
import { ToastContainerComponent } from './shared/components/toast-container.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToastContainerComponent],
  template: `
    <div class="app-shell">
      <!-- Sidebar -->
      <aside class="sidebar">
        <div class="sidebar__brand">
          <span class="brand-hex">⬡</span>
          <div>
            <div class="brand-name">DataGov</div>
            <div class="brand-sub">Workflow Console</div>
          </div>
        </div>

        <nav class="sidebar__nav">
          <div class="nav-section">
            <div class="nav-label">Overview</div>
            <a routerLink="/dashboard" routerLinkActive="active" class="nav-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
              Dashboard
              @if (stats().active > 0) {
                <span class="nav-badge">{{ stats().active }}</span>
              }
            </a>
            <a routerLink="/start" routerLinkActive="active" class="nav-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
              Start Workflow
            </a>
          </div>

          <div class="nav-section">
            <div class="nav-label">Task Queues</div>

            <a [routerLink]="['/dashboard']" [queryParams]="{role:'custodian'}"
               class="nav-item nav-item--custodian">
              <span class="role-dot" style="background: var(--custodian)"></span>
              Custodian Queue
              @if (stats().custodian > 0) {
                <span class="nav-badge nav-badge--custodian">{{ stats().custodian }}</span>
              }
            </a>

            <a [routerLink]="['/dashboard']" [queryParams]="{role:'steward'}"
               class="nav-item nav-item--steward">
              <span class="role-dot" style="background: var(--steward)"></span>
              Steward Queue
              @if (stats().steward > 0) {
                <span class="nav-badge nav-badge--steward">{{ stats().steward }}</span>
              }
            </a>

            <a [routerLink]="['/dashboard']" [queryParams]="{role:'vendor'}"
               class="nav-item nav-item--vendor">
              <span class="role-dot" style="background: var(--vendor)"></span>
              Vendor Queue
              @if (stats().vendor > 0) {
                <span class="nav-badge nav-badge--vendor">{{ stats().vendor }}</span>
              }
            </a>

            <a [routerLink]="['/dashboard']" [queryParams]="{role:'owner'}"
               class="nav-item nav-item--owner">
              <span class="role-dot" style="background: var(--owner)"></span>
              Owner Queue
              @if (stats().owner > 0) {
                <span class="nav-badge nav-badge--owner">{{ stats().owner }}</span>
              }
            </a>
          </div>
        </nav>

        <div class="sidebar__footer">
          <div class="footer-info">
            <span class="footer-dot"></span>
            <span class="text-xs text-muted">Camunda 8 · Spring Boot</span>
          </div>
        </div>
      </aside>

      <!-- Main content -->
      <main class="main-content">
        <router-outlet />
      </main>
    </div>

    <app-toast-container />
  `,
  styles: [`
    .app-shell {
      display: flex; min-height: 100vh;
    }

    // ── Sidebar ────────────────────────────────────────────────────
    .sidebar {
      width: 240px; min-height: 100vh; flex-shrink: 0;
      background: var(--bg-surface);
      border-right: 1px solid var(--border);
      display: flex; flex-direction: column;
      position: sticky; top: 0; height: 100vh;
      overflow-y: auto;
    }

    .sidebar__brand {
      display: flex; align-items: center; gap: 12px;
      padding: 1.5rem 1.25rem 1.25rem;
      border-bottom: 1px solid var(--border);
    }

    .brand-hex {
      font-size: 1.8rem; line-height: 1;
      background: linear-gradient(135deg, var(--accent), var(--custodian));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }

    .brand-name {
      font-family: var(--font-display); font-size: 1.1rem;
      color: var(--text-primary); line-height: 1.1;
    }

    .brand-sub {
      font-size: 0.7rem; color: var(--text-muted);
      text-transform: uppercase; letter-spacing: 0.06em;
    }

    .sidebar__nav { flex: 1; padding: 1rem 0.75rem; }

    .nav-section { margin-bottom: 1.5rem; }

    .nav-label {
      font-size: 0.65rem; font-weight: 700; letter-spacing: 0.1em;
      text-transform: uppercase; color: var(--text-muted);
      padding: 0 0.5rem; margin-bottom: 4px;
    }

    .nav-item {
      display: flex; align-items: center; gap: 9px;
      padding: 8px 10px; border-radius: var(--radius-md);
      font-size: 0.875rem; color: var(--text-secondary);
      transition: all 0.15s; cursor: pointer; text-decoration: none;
      position: relative;

      &:hover { background: var(--bg-raised); color: var(--text-primary); }

      &.active {
        background: var(--accent-glow); color: var(--accent);
        font-weight: 500;
      }
    }

    .role-dot {
      width: 7px; height: 7px; border-radius: 50%;
      flex-shrink: 0;
    }

    .nav-badge {
      margin-left: auto; min-width: 20px; height: 20px; padding: 0 6px;
      border-radius: 10px; font-size: 0.7rem; font-weight: 600;
      display: inline-flex; align-items: center; justify-content: center;
      background: var(--bg-overlay); color: var(--text-secondary);

      &--custodian { background: var(--custodian-dim); color: var(--custodian); }
      &--steward   { background: var(--steward-dim);   color: var(--steward); }
      &--vendor    { background: var(--vendor-dim);     color: var(--vendor); }
      &--owner     { background: var(--owner-dim);      color: var(--owner); }
    }

    .sidebar__footer {
      padding: 1rem 1.25rem;
      border-top: 1px solid var(--border);
    }

    .footer-info {
      display: flex; align-items: center; gap: 8px;
    }

    .footer-dot {
      width: 6px; height: 6px; border-radius: 50%;
      background: var(--success);
      box-shadow: 0 0 6px var(--success);
      animation: pulse-glow 2s ease-in-out infinite;
    }

    // ── Main ───────────────────────────────────────────────────────
    .main-content {
      flex: 1; overflow-y: auto;
      padding: 2rem 2.5rem;
      max-width: 1200px;
    }

    @media (max-width: 900px) {
      .sidebar { width: 200px; }
      .main-content { padding: 1.5rem; }
    }
  `]
})
export class AppComponent {
  private readonly state = inject(WorkflowStateService);
  readonly stats = this.state.stats;
}
