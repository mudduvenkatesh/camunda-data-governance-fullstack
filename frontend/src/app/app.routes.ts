import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component')
      .then(m => m.DashboardComponent)
  },
  {
    path: 'start',
    loadComponent: () => import('./features/start-workflow/start-workflow.component')
      .then(m => m.StartWorkflowComponent)
  },
  {
    path: 'custodian/:id',
    loadComponent: () => import('./features/custodian/custodian-review.component')
      .then(m => m.CustodianReviewComponent)
  },
  {
    path: 'steward/:id',
    loadComponent: () => import('./features/steward/steward-review.component')
      .then(m => m.StewardReviewComponent)
  },
  {
    path: 'vendor/:id',
    loadComponent: () => import('./features/vendor/vendor-resolution.component')
      .then(m => m.VendorResolutionComponent)
  },
  {
    path: 'owner/:id',
    loadComponent: () => import('./features/owner/owner-acceptance.component')
      .then(m => m.OwnerAcceptanceComponent)
  },
  { path: '**', redirectTo: 'dashboard' }
];
