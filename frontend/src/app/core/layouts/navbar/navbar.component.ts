import { Component, OnInit, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './navbar.component.html',
  styleUrls: [] // Styles are global or can be added here if specific
})
export class NavbarComponent implements OnInit {
  darkmode = localStorage.getItem('darkmode') === 'true';

  @Output() toggleMobileMenu = new EventEmitter<void>();

  ngOnInit() {
    this.applyTheme();
  }

  toggleDarkmode() {
    this.darkmode = !this.darkmode;
    localStorage.setItem('darkmode', String(this.darkmode));
    this.applyTheme();
  }

  private applyTheme() {
    // Apply to body class
    document.body.classList.toggle('light-theme', !this.darkmode);

    // Apply to html data-theme attribute (matching design.html)
    const theme = this.darkmode ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  }
}
