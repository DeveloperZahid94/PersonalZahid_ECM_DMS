import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="container-fluid px-4 go-account">
      <div class="go-account__panel go-reveal">
        <span class="go-account__eyebrow">Your Private Reserve</span>
        <h2 class="go-account__title">My Account</h2>
        <div class="go-account__rule"></div>
        <p class="go-account__note">Account management coming soon...</p>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
    .go-account {
      padding-top: 3rem;
      padding-bottom: 3rem;
    }
    .go-account__panel {
      position: relative;
      max-width: 720px;
      margin: 0 auto;
      padding: 3.5rem 3rem;
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
    }
    .go-account__panel::before {
      content: '';
      position: absolute;
      inset: 5px;
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      pointer-events: none;
    }
    .go-account__eyebrow {
      display: block;
      margin-bottom: 0.85rem;
      font-family: var(--go-font-body, 'Hanken Grotesk', 'Inter', system-ui, sans-serif);
      font-size: 0.66rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.3em;
      color: var(--go-gold, #f2ca50);
    }
    .go-account__title {
      margin: 0;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-weight: 600;
      font-size: clamp(2.1rem, 4vw, 3rem);
      line-height: 1.1;
      color: var(--go-on-surface, #e5e2e1);
    }
    .go-account__rule {
      width: 3rem;
      height: 2px;
      margin: 1.5rem 0;
      background: rgba(242, 202, 80, 0.35);
    }
    .go-account__note {
      margin: 0;
      font-family: var(--go-font-body, 'Hanken Grotesk', 'Inter', system-ui, sans-serif);
      font-style: italic;
      font-weight: 300;
      color: var(--go-on-surface-variant, #d0c5af);
    }
  `]
})
export class AccountComponent {}
