import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/** Password input with a show/hide button. */
@Component({
  selector: 'app-password-field',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="sh-field">
      <label [attr.for]="name()">{{ label() }}</label>
      <div class="sh-reveal">
        <input [id]="name()" [type]="shown() ? 'text' : 'password'" class="sh-input" [formControl]="control()" [attr.autocomplete]="autocomplete()">
        <button type="button" class="sh-icon" (click)="shown.set(!shown())" [attr.aria-label]="shown() ? 'Hide password' : 'Show password'"><i class="bi" [class]="shown() ? 'bi-eye-slash' : 'bi-eye'" aria-hidden="true"></i></button>
      </div>
      @if (control().touched && control().hasError('required')) { <span class="sh-error">Enter your password</span> }
      @else if (control().touched && control().getError('minlength'); as e) { <span class="sh-error">Use at least {{ control().getError('minlength')?.requiredLength }} characters</span> }
      @else if (hint()) { <small>{{ hint() }}</small> }
    </div>
  `,
})
export class PasswordFieldComponent {
  readonly control = input.required<FormControl<string>>();
  readonly name = input.required<string>();
  readonly label = input('Password');
  readonly hint = input('');
  readonly autocomplete = input('current-password');
  protected readonly shown = signal(false);
}
