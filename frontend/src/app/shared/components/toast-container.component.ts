import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    <div class="toast-container" role="status" aria-live="polite">
      @for (t of toastSvc.toasts(); track t.id) {
        <div class="toast toast--{{ t.type }}" (click)="toastSvc.dismiss(t.id)">
          <span class="toast-icon">
            @if (t.type === 'success') { ✓ }
            @else if (t.type === 'error') { ✕ }
            @else { ℹ }
          </span>
          {{ t.message }}
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-icon { font-weight: 700; flex-shrink: 0; cursor: pointer; }
  `]
})
export class ToastContainerComponent {
  readonly toastSvc = inject(ToastService);
}
