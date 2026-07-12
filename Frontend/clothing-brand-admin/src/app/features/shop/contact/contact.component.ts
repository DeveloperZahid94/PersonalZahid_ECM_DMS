import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ThemeService } from '../../../core/services/theme.service';
import { ContactService } from '../../../core/services/contact.service';
import { StoreInfo } from '../../../core/models/brand-settings.model';

interface ContactForm {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, MatSnackBarModule],
  template: `
    <div class="contact-page">
      <!-- Hero Section -->
      <section class="hero-section">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <span class="hero-badge">Get In Touch</span>
          <h1 class="hero-title">Contact Us</h1>
          <p class="hero-subtitle">
            We'd love to hear from you. Let us know how we can help.
          </p>
        </div>
      </section>

      <!-- Main Content -->
      <section class="contact-section">
        <div class="container">
          <div class="contact-grid">
            <!-- Contact Form -->
            <div class="form-container">
              <div class="form-header">
                <h2>Send Us a Message</h2>
                <p>Fill out the form below and we'll get back to you as soon as possible.</p>
              </div>

              <form (ngSubmit)="submitForm()" #contactForm="ngForm" class="contact-form">
                <div class="form-row">
                  <div class="form-group">
                    <label for="name">Full Name <span class="required">*</span></label>
                    <div class="input-wrapper">
                      <i class="bi bi-person"></i>
                      <input
                        type="text"
                        id="name"
                        name="name"
                        [(ngModel)]="form.name"
                        required
                        placeholder="John Doe"
                        [class.error]="nameInput.invalid && nameInput.touched"
                        #nameInput="ngModel">
                    </div>
                    @if (nameInput.invalid && nameInput.touched) {
                      <span class="error-message">Please enter your name</span>
                    }
                  </div>

                  <div class="form-group">
                    <label for="email">Email Address <span class="required">*</span></label>
                    <div class="input-wrapper">
                      <i class="bi bi-envelope"></i>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        [(ngModel)]="form.email"
                        required
                        email
                        placeholder="john@example.com"
                        [class.error]="emailInput.invalid && emailInput.touched"
                        #emailInput="ngModel">
                    </div>
                    @if (emailInput.invalid && emailInput.touched) {
                      <span class="error-message">Please enter a valid email</span>
                    }
                  </div>
                </div>

                <div class="form-row">
                  <div class="form-group">
                    <label for="phone">Phone Number</label>
                    <div class="input-wrapper">
                      <i class="bi bi-telephone"></i>
                      <input
                        type="tel"
                        id="phone"
                        name="phone"
                        [(ngModel)]="form.phone"
                        placeholder="+1 (555) 000-0000">
                    </div>
                  </div>

                  <div class="form-group">
                    <label for="subject">Subject <span class="required">*</span></label>
                    <div class="input-wrapper">
                      <i class="bi bi-chat-text"></i>
                      <select
                        id="subject"
                        name="subject"
                        [(ngModel)]="form.subject"
                        required
                        [class.error]="subjectInput.invalid && subjectInput.touched"
                        #subjectInput="ngModel">
                        <option value="">Select a subject</option>
                        <option value="general">General Inquiry</option>
                        <option value="order">Order Status</option>
                        <option value="return">Returns & Exchanges</option>
                        <option value="product">Product Information</option>
                        <option value="feedback">Feedback</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    @if (subjectInput.invalid && subjectInput.touched) {
                      <span class="error-message">Please select a subject</span>
                    }
                  </div>
                </div>

                <div class="form-group full-width">
                  <label for="message">Message <span class="required">*</span></label>
                  <div class="input-wrapper textarea-wrapper">
                    <i class="bi bi-pencil"></i>
                    <textarea
                      id="message"
                      name="message"
                      [(ngModel)]="form.message"
                      required
                      minlength="10"
                      rows="5"
                      placeholder="How can we help you?"
                      [class.error]="messageInput.invalid && messageInput.touched"
                      #messageInput="ngModel"></textarea>
                  </div>
                  @if (messageInput.invalid && messageInput.touched) {
                    <span class="error-message">Please enter your message (min 10 characters)</span>
                  }
                </div>

                <button
                  type="submit"
                  class="submit-btn"
                  [disabled]="contactForm.invalid || submitting()">
                  @if (submitting()) {
                    <span class="spinner"></span>
                    Sending...
                  } @else {
                    <i class="bi bi-send"></i>
                    Send Message
                  }
                </button>
              </form>
            </div>

            <!-- Contact Info -->
            <div class="info-container">
              <div class="info-card main-card">
                <div class="card-header">
                  <div class="header-icon">
                    <i class="bi bi-headset"></i>
                  </div>
                  <div class="header-text">
                    <h3>Need Help?</h3>
                    <p>Our support team is ready to assist you</p>
                  </div>
                </div>

                <div class="info-items">
                  @if (storeInfo()?.storeAddress) {
                    <div class="info-item">
                      <div class="item-icon">
                        <i class="bi bi-geo-alt"></i>
                      </div>
                      <div class="item-content">
                        <h4>Visit Our Store</h4>
                        <p>{{ storeInfo()?.storeAddress }}</p>
                      </div>
                    </div>
                  }

                  @if (storeInfo()?.supportEmail) {
                    <div class="info-item">
                      <div class="item-icon">
                        <i class="bi bi-envelope"></i>
                      </div>
                      <div class="item-content">
                        <h4>Email Us</h4>
                        <a href="mailto:{{ storeInfo()?.supportEmail }}">{{ storeInfo()?.supportEmail }}</a>
                      </div>
                    </div>
                  }

                  @if (storeInfo()?.supportPhone) {
                    <div class="info-item">
                      <div class="item-icon">
                        <i class="bi bi-telephone"></i>
                      </div>
                      <div class="item-content">
                        <h4>Call Us</h4>
                        <a href="tel:{{ storeInfo()?.supportPhone }}">{{ storeInfo()?.supportPhone }}</a>
                      </div>
                    </div>
                  }

                  <div class="info-item">
                    <div class="item-icon">
                      <i class="bi bi-clock"></i>
                    </div>
                    <div class="item-content">
                      <h4>Business Hours</h4>
                      <p>Mon - Fri: 9:00 AM - 6:00 PM</p>
                      <p>Sat - Sun: 10:00 AM - 4:00 PM</p>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Social Links Card -->
              <div class="info-card social-card">
                <h3>Follow Us</h3>
                <p>Stay connected for the latest updates and exclusive offers</p>
                <div class="social-links">
                  <a href="#" class="social-link" title="Facebook">
                    <i class="bi bi-facebook"></i>
                  </a>
                  <a href="#" class="social-link" title="Instagram">
                    <i class="bi bi-instagram"></i>
                  </a>
                  <a href="#" class="social-link" title="Twitter">
                    <i class="bi bi-twitter-x"></i>
                  </a>
                  <a href="#" class="social-link" title="YouTube">
                    <i class="bi bi-youtube"></i>
                  </a>
                </div>
              </div>

              <!-- Dynamic Content Card -->
              @if (storeInfo()?.contactContent) {
                <div class="info-card content-card">
                  <div [innerHTML]="formatContent(storeInfo()?.contactContent || '')"></div>
                </div>
              }
            </div>
          </div>
        </div>
      </section>

      <!-- FAQ Section -->
      <section class="faq-section">
        <div class="container">
          <div class="section-header">
            <span class="section-label">Common Questions</span>
            <h2 class="section-title">Frequently Asked Questions</h2>
          </div>

          <div class="faq-grid">
            <div class="faq-item" (click)="toggleFaq(0)" [class.open]="openFaq() === 0">
              <div class="faq-question">
                <h4>What are your shipping options?</h4>
                <i class="bi bi-chevron-down"></i>
              </div>
              <div class="faq-answer">
                <p>We offer standard shipping (5-7 business days), express shipping (2-3 business days), and same-day delivery in select areas.</p>
              </div>
            </div>

            <div class="faq-item" (click)="toggleFaq(1)" [class.open]="openFaq() === 1">
              <div class="faq-question">
                <h4>What is your return policy?</h4>
                <i class="bi bi-chevron-down"></i>
              </div>
              <div class="faq-answer">
                <p>We accept exchanges within 7 days of purchase. Items must be unworn, unwashed, and in original packaging with tags attached.</p>
              </div>
            </div>

            <div class="faq-item" (click)="toggleFaq(2)" [class.open]="openFaq() === 2">
              <div class="faq-question">
                <h4>How can I track my order?</h4>
                <i class="bi bi-chevron-down"></i>
              </div>
              <div class="faq-answer">
                <p>Once your order ships, you'll receive an email with tracking information. You can also track your order through your account dashboard or use our Track Order feature.</p>
              </div>
            </div>

            <div class="faq-item" (click)="toggleFaq(3)" [class.open]="openFaq() === 3">
              <div class="faq-question">
                <h4>Do you offer international shipping?</h4>
                <i class="bi bi-chevron-down"></i>
              </div>
              <div class="faq-answer">
                <p>Yes, we ship to most countries worldwide. International shipping rates and delivery times vary by destination. Please check our shipping page for more details.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Map Section (Optional - placeholder) -->
      <section class="map-section">
        <div class="map-placeholder">
          <div class="map-overlay">
            <div class="map-content">
              <i class="bi bi-geo-alt-fill"></i>
              <h3>Find Us</h3>
              @if (storeInfo()?.storeAddress) {
                <p>{{ storeInfo()?.storeAddress }}</p>
              } @else {
                <p>Visit our store for a personalized shopping experience</p>
              }
              <a href="https://maps.google.com" target="_blank" class="directions-btn">
                Get Directions
                <i class="bi bi-arrow-right"></i>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    /* ==========================================
       CONTACT PAGE STYLES
       ========================================== */
    :host {
      /* Gilded Orchard — dark + gold tokens (mapped onto the existing var names) */
      --luxury-gold: var(--go-gold, #f2ca50);
      --luxury-gold-light: var(--go-gold-dim, #e9c349);
      --luxury-on-gold: var(--go-on-gold, #3c2f00);
      --luxury-dark: var(--go-surface-lowest, #080807);
      --luxury-charcoal: var(--go-surface-low, #1c1b1b);
      --luxury-cream: var(--go-surface-container, #1a1918);
      --luxury-warm-white: var(--go-bg, #0f0f0e);
      --text-primary: var(--go-on-surface, #e5e2e1);
      --text-secondary: var(--go-on-surface-variant, #d0c5af);
      --text-muted: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      --border-subtle: var(--go-hairline, rgba(242, 202, 80, 0.12));
      --shadow-soft: 0 4px 20px rgba(0, 0, 0, 0.4);
      --shadow-medium: 0 8px 40px rgba(0, 0, 0, 0.5);
      --shadow-luxury: 0 20px 60px rgba(0, 0, 0, 0.55);
      --transition-smooth: cubic-bezier(0.4, 0, 0.2, 1);
    }

    .contact-page {
      width: 100%;
      min-height: 100vh;
      background: var(--luxury-warm-white);
    }

    .container {
      max-width: 1400px;
      margin: 0 auto;
      padding: 0 2rem;
    }

    /* ==========================================
       HERO SECTION
       ========================================== */
    .hero-section {
      position: relative;
      height: 50vh;
      min-height: 350px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #0c0c0b 0%, #131313 100%);
      background-image: url('https://lh3.googleusercontent.com/aida-public/AB6AXuBQNsznAuokZYzo3qtUrMHuqmGkhRqeca-gOA2u0r0mLx3TFhLXtLy4O52gYDx08y_m_DSw2NA7Esx9YYg2bMlvuLE46RpoyJlbMFY5SfAQUdczwf4aNqZmoNLrFL1lzLD5XBAXnXmUrMX3FX2pXxUhvS03MFvE2_5c3GWn3PjVGYCzDMiCKkiAxLzkzrbbzJG3mlW07_ArA8rH85_2ZrYFIfQV1n82X15UG7hlgGdygNSifKKfn0M8');
      background-size: cover;
      background-position: center;
      overflow: hidden;
    }

    .hero-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(0, 0, 0, 0.5) 0%,
        rgba(0, 0, 0, 0.6) 100%
      );
    }

    .hero-content {
      position: relative;
      z-index: 2;
      text-align: center;
      padding: 2rem;
    }

    .hero-badge {
      display: inline-block;
      color: var(--luxury-gold);
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.4em;
      margin-bottom: 1.5rem;
      font-weight: 600;
      padding: 0.5rem 1.5rem;
      border: 1px solid rgba(242, 202, 80, 0.3);
      background: rgba(242, 202, 80, 0.08);
      backdrop-filter: blur(10px);
    }

    .hero-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(2.5rem, 8vw, 4.5rem);
      font-weight: 300;
      color: white;
      line-height: 1.1;
      margin-bottom: 1rem;
      letter-spacing: -0.02em;
    }

    .hero-subtitle {
      color: rgba(255, 255, 255, 0.85);
      font-size: 1.125rem;
      max-width: 500px;
      margin: 0 auto;
      line-height: 1.7;
    }

    /* ==========================================
       CONTACT SECTION
       ========================================== */
    .contact-section {
      padding: 6rem 0;
      background: var(--go-surface-dim, #0c0c0b);
    }

    .contact-grid {
      display: grid;
      grid-template-columns: 1.2fr 0.8fr;
      gap: 4rem;
      align-items: start;
    }

    /* Form Container */
    .form-container {
      background: var(--go-surface-container, #1a1918);
      padding: 3rem;
      border-radius: 4px;
      border: 1px solid var(--border-subtle);
    }

    .form-header {
      margin-bottom: 2.5rem;
    }

    .form-header h2 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.75rem;
      font-style: italic;
      color: var(--text-primary);
      margin-bottom: 0.5rem;
    }

    .form-header p {
      color: var(--text-muted);
      font-size: 0.9375rem;
    }

    .contact-form {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .form-group.full-width {
      grid-column: span 2;
    }

    .form-group label {
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      color: var(--luxury-gold);
    }

    .required {
      color: var(--go-error, #ffb4ab);
    }

    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }

    .input-wrapper i {
      position: absolute;
      left: 0.25rem;
      color: var(--luxury-gold);
      opacity: 0.7;
      font-size: 1rem;
      pointer-events: none;
      z-index: 1;
    }

    .input-wrapper input,
    .input-wrapper select,
    .input-wrapper textarea {
      width: 100%;
      padding: 0.75rem 0.25rem 0.75rem 2rem;
      border: 0;
      border-bottom: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0;
      font-size: 0.9375rem;
      color: var(--text-primary);
      background: transparent;
      transition: all 0.3s var(--transition-smooth);
    }

    .input-wrapper input:focus,
    .input-wrapper select:focus,
    .input-wrapper textarea:focus {
      outline: none;
      border-bottom-color: var(--luxury-gold);
      box-shadow: 0 1px 0 0 var(--luxury-gold);
    }

    .input-wrapper input.error,
    .input-wrapper select.error,
    .input-wrapper textarea.error {
      border-bottom-color: var(--go-error, #ffb4ab);
    }

    .input-wrapper input::placeholder,
    .input-wrapper textarea::placeholder {
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      opacity: 0.5;
      font-style: italic;
    }

    .input-wrapper select {
      cursor: pointer;
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%23f2ca50' viewBox='0 0 16 16'%3E%3Cpath d='M7.247 11.14 2.451 5.658C1.885 5.013 2.345 4 3.204 4h9.592a1 1 0 0 1 .753 1.659l-4.796 5.48a1 1 0 0 1-1.506 0z'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 0.5rem center;
      padding-right: 2rem;
    }

    /* Dark dropdown option list */
    .input-wrapper select option {
      background: var(--go-surface-container, #1a1918);
      color: var(--text-primary);
    }

    .textarea-wrapper {
      align-items: flex-start;
    }

    .textarea-wrapper i {
      top: 0.75rem;
    }

    .textarea-wrapper textarea {
      min-height: 120px;
      resize: vertical;
    }

    .error-message {
      font-size: 0.8125rem;
      color: var(--go-error, #ffb4ab);
    }

    .submit-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      padding: 1rem 2.5rem;
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      border: none;
      border-radius: 2px;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
      margin-top: 1rem;
    }

    .submit-btn:hover:not(:disabled) {
      filter: brightness(1.1);
      transform: translateY(-2px);
    }

    .submit-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .spinner {
      width: 18px;
      height: 18px;
      border: 2px solid rgba(60, 47, 0, 0.3);
      border-top-color: var(--luxury-on-gold);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Info Container */
    .info-container {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .info-card {
      background: var(--go-surface-container, #1a1918);
      border-radius: 4px;
      padding: 2rem;
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-soft);
      transition: all 0.3s var(--transition-smooth);
    }

    .info-card:hover {
      border-color: rgba(242, 202, 80, 0.35);
      box-shadow: var(--shadow-medium);
    }

    .info-card.main-card {
      background: linear-gradient(135deg, var(--go-surface-lowest, #080807) 0%, var(--go-surface-low, #1c1b1b) 100%);
      border-color: rgba(242, 202, 80, 0.22);
      color: var(--text-primary);
    }

    .card-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 2rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .header-icon {
      width: 56px;
      height: 56px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      border-radius: 4px;
      font-size: 1.5rem;
    }

    .header-text h3 {
      font-size: 1.25rem;
      font-weight: 600;
      margin-bottom: 0.25rem;
    }

    .header-text p {
      font-size: 0.875rem;
      opacity: 0.7;
    }

    .info-items {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .info-item {
      display: flex;
      gap: 1rem;
    }

    .item-icon {
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      font-size: 1.125rem;
      flex-shrink: 0;
    }

    .item-content h4 {
      font-size: 0.9375rem;
      font-weight: 600;
      margin-bottom: 0.25rem;
    }

    .item-content p,
    .item-content a {
      font-size: 0.875rem;
      opacity: 0.8;
      color: inherit;
      text-decoration: none;
      display: block;
      line-height: 1.5;
    }

    .item-content a:hover {
      opacity: 1;
      color: var(--luxury-gold);
    }

    /* Social Card */
    .social-card h3 {
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 0.5rem;
    }

    .social-card p {
      font-size: 0.875rem;
      color: var(--text-muted);
      margin-bottom: 1.5rem;
    }

    .social-links {
      display: flex;
      gap: 0.75rem;
    }

    .social-link {
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-high, #242321);
      border: 1px solid var(--border-subtle);
      border-radius: 4px;
      color: var(--luxury-gold);
      font-size: 1.125rem;
      text-decoration: none;
      transition: all 0.3s var(--transition-smooth);
    }

    .social-link:hover {
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      border-color: var(--luxury-gold);
      transform: translateY(-3px);
    }

    /* Content Card */
    .content-card {
      color: var(--text-secondary);
      font-size: 0.9375rem;
      line-height: 1.7;
    }

    .content-card p {
      margin-bottom: 1rem;
    }

    .content-card p:last-child {
      margin-bottom: 0;
    }

    /* ==========================================
       FAQ SECTION
       ========================================== */
    .faq-section {
      padding: 6rem 0;
      background: var(--luxury-cream);
    }

    .section-header {
      text-align: center;
      margin-bottom: 4rem;
    }

    .section-label {
      display: inline-block;
      color: var(--luxury-gold);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.25em;
      margin-bottom: 1rem;
    }

    .section-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(1.75rem, 4vw, 2.5rem);
      font-weight: 400;
      font-style: italic;
      color: var(--text-primary);
    }

    .faq-grid {
      max-width: 800px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .faq-item {
      background: var(--go-surface-container, #1a1918);
      border-radius: 4px;
      overflow: hidden;
      border: 1px solid var(--border-subtle);
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
    }

    .faq-item:hover {
      border-color: rgba(242, 202, 80, 0.35);
      box-shadow: var(--shadow-soft);
    }

    .faq-item.open {
      border-color: rgba(242, 202, 80, 0.35);
    }

    .faq-question {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.5rem;
    }

    .faq-question h4 {
      font-size: 1rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 0;
    }

    .faq-question i {
      color: var(--luxury-gold);
      font-size: 1rem;
      transition: transform 0.3s var(--transition-smooth);
    }

    .faq-item.open .faq-question i {
      transform: rotate(180deg);
    }

    .faq-answer {
      max-height: 0;
      overflow: hidden;
      transition: max-height 0.3s var(--transition-smooth);
    }

    .faq-item.open .faq-answer {
      max-height: 200px;
    }

    .faq-answer p {
      padding: 0 1.5rem 1.25rem;
      color: var(--text-secondary);
      font-size: 0.9375rem;
      line-height: 1.7;
      margin: 0;
    }

    /* ==========================================
       MAP SECTION
       ========================================== */
    .map-section {
      height: 400px;
      position: relative;
    }

    .map-placeholder {
      width: 100%;
      height: 100%;
      background: linear-gradient(135deg, #0c0c0b 0%, #131313 100%);
      background-image: url('https://lh3.googleusercontent.com/aida-public/AB6AXuA3M84JRpraS7VMfxwnumuVbYTLGltJqQ2U349HchjJ-3acwOL9Qo83SKsPuaTpi1cy7Sn0jugGUwr42Qqf9f2nwr5Wts8AvlsXgPLVCnoPDmaWTWYzFTyiDvVIaLp5PtYLoYr7gA1QkgOXPUdFaBwBY8Gw9c5ixzMiicCxjZ8ZhHSjADloJwMpp9wKclXB8tQtgebJ9_86ruRgUSO_5WwYHOTxCpKs5pRRLzdLrSVqfs15zwfWVTXs');
      background-size: cover;
      background-position: center;
    }

    .map-overlay {
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.6);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .map-content {
      text-align: center;
      color: white;
      padding: 2rem;
    }

    .map-content i {
      font-size: 3rem;
      color: var(--luxury-gold);
      margin-bottom: 1rem;
    }

    .map-content h3 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 2rem;
      font-style: italic;
      margin-bottom: 0.5rem;
    }

    .map-content p {
      opacity: 0.8;
      margin-bottom: 1.5rem;
      max-width: 400px;
    }

    .directions-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.875rem 2rem;
      background: var(--luxury-gold);
      color: var(--luxury-on-gold);
      text-decoration: none;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      border-radius: 2px;
      transition: all 0.3s var(--transition-smooth);
    }

    .directions-btn:hover {
      background: var(--luxury-gold-light);
      filter: brightness(1.08);
      transform: translateY(-2px);
    }

    .directions-btn i {
      font-size: 1rem;
      color: var(--luxury-on-gold);
      margin: 0;
    }

    /* ==========================================
       RESPONSIVE STYLES
       ========================================== */
    @media (max-width: 1199px) {
      .contact-grid {
        gap: 3rem;
      }
    }

    @media (max-width: 991px) {
      .contact-grid {
        grid-template-columns: 1fr;
      }

      .form-container {
        order: 1;
      }

      .info-container {
        order: 0;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.5rem;
      }

      .info-card.main-card {
        grid-column: span 2;
      }
    }

    @media (max-width: 767px) {
      .hero-section {
        height: 40vh;
        min-height: 300px;
      }

      .contact-section,
      .faq-section {
        padding: 4rem 0;
      }

      .container {
        padding: 0 1rem;
      }

      .form-container {
        padding: 2rem 1.5rem;
      }

      .form-row {
        grid-template-columns: 1fr;
      }

      .form-group.full-width {
        grid-column: span 1;
      }

      .info-container {
        grid-template-columns: 1fr;
      }

      .info-card.main-card {
        grid-column: span 1;
      }

      .map-section {
        height: 300px;
      }
    }

    @media (max-width: 575px) {
      .hero-title {
        font-size: 2rem;
      }

      .form-header h2 {
        font-size: 1.5rem;
      }

      .info-card {
        padding: 1.5rem;
      }

      .card-header {
        flex-direction: column;
        text-align: center;
      }
    }
  `]
})
export class ContactComponent implements OnInit {
  themeService = inject(ThemeService);
  private snackBar = inject(MatSnackBar);
  private contactService = inject(ContactService);

  loading = signal(true);
  storeInfo = signal<StoreInfo | null>(null);
  submitting = signal(false);
  openFaq = signal<number | null>(null);

  form: ContactForm = {
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  };

  ngOnInit(): void {
    this.loadStoreInfo();
  }

  private loadStoreInfo(): void {
    this.themeService.getStoreInfo().subscribe({
      next: (info) => {
        this.storeInfo.set(info);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  toggleFaq(index: number): void {
    if (this.openFaq() === index) {
      this.openFaq.set(null);
    } else {
      this.openFaq.set(index);
    }
  }

  submitForm(): void {
    if (this.submitting()) return;
    this.submitting.set(true);

    this.contactService.submit({
      name: this.form.name.trim(),
      email: this.form.email.trim(),
      phone: this.form.phone?.trim() || undefined,
      subject: this.form.subject,
      message: this.form.message.trim()
    }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.snackBar.open('Thank you! Your message has been sent — we\'ll get back to you shortly.', 'Close', {
          duration: 5000,
          horizontalPosition: 'center',
          verticalPosition: 'top',
          panelClass: ['success-snackbar']
        });

        // Reset form
        this.form = { name: '', email: '', phone: '', subject: '', message: '' };
      },
      error: (err) => {
        this.submitting.set(false);
        const msg = err?.error?.message
          || 'Sorry, we couldn\'t send your message right now. Please try again or email us directly.';
        this.snackBar.open(msg, 'Close', {
          duration: 6000,
          horizontalPosition: 'center',
          verticalPosition: 'top',
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  formatContent(content: string): string {
    if (!content) return '';
    return content
      .split('\n\n')
      .filter(p => p.trim())
      .map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`)
      .join('');
  }
}
