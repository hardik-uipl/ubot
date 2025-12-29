import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent implements OnInit, OnDestroy {
  userId = '';
  password = '';
  errorMessage = '';
  isLoading = false;
  showPassword = false;
  circles = Array(15).fill(0);

  constructor(private router: Router) { }

  ngOnInit() {
    this.initBackgroundAnimation();
    // Apply light mode theme on login page
    const darkmode = localStorage.getItem('darkmode') === 'true';
    document.body.classList.toggle('light-theme', !darkmode);
    document.documentElement.setAttribute('data-theme', darkmode ? 'dark' : 'light');
  }

  ngOnDestroy() {
    // Clean up animations if needed
  }

  initBackgroundAnimation() {
    // Animation removed
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  login() {
    if (!this.userId || !this.password) return;
    this.isLoading = true;
    this.errorMessage = '';

    setTimeout(() => {
      if (this.userId === 'admin@admin.com' && this.password === 'admin') {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userId', this.userId);
        this.router.navigate(['/chat']);
      } else {
        this.errorMessage = 'Invalid credentials. Please try again.';
      }
      this.isLoading = false;
    }, 900);
  }
}
