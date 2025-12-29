import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ToastService, Toast } from '../../../core/services/toast.service';

@Component({
    selector: 'app-toast',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="toast-container position-fixed top-0 end-0 p-3" style="z-index: 9999;">
      <div *ngFor="let toast of toasts" 
           class="toast show align-items-center border-0 mb-2"
           [ngClass]="getToastClass(toast.type)"
           role="alert" 
           aria-live="assertive" 
           aria-atomic="true">
        <div class="d-flex">
          <div class="toast-body d-flex align-items-center">
            <i class="me-2" [ngClass]="getIconClass(toast.type)"></i>
            {{ toast.message }}
          </div>
          <button type="button" 
                  class="btn-close btn-close-white me-2 m-auto" 
                  (click)="removeToast(toast.id)"
                  aria-label="Close"></button>
        </div>
      </div>
    </div>
  `,
    styles: [`
    .toast-container {
      max-width: 350px;
    }
    
    .toast {
      min-width: 300px;
      animation: slideIn 0.3s ease-out;
    }
    
    .toast-success {
      background-color: #198754;
      color: white;
    }
    
    .toast-error {
      background-color: #dc3545;
      color: white;
    }
    
    .toast-info {
      background-color: #0dcaf0;
      color: white;
    }
    
    .toast-warning {
      background-color: #ffc107;
      color: #000;
    }
    
    @keyframes slideIn {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }
  `]
})
export class ToastComponent implements OnInit, OnDestroy {
    toasts: Toast[] = [];
    private subscription: Subscription = new Subscription();

    constructor(private toastService: ToastService) { }

    ngOnInit() {
        this.subscription = this.toastService.toasts$.subscribe(toasts => {
            this.toasts = toasts;
        });
    }

    ngOnDestroy() {
        this.subscription.unsubscribe();
    }

    removeToast(id: string) {
        this.toastService.remove(id);
    }

    getToastClass(type: string): string {
        return `toast-${type}`;
    }

    getIconClass(type: string): string {
        switch (type) {
            case 'success':
                return 'fas fa-check-circle';
            case 'error':
                return 'fas fa-exclamation-circle';
            case 'warning':
                return 'fas fa-exclamation-triangle';
            case 'info':
            default:
                return 'fas fa-info-circle';
        }
    }
}