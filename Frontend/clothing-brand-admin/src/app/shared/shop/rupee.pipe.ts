import { Pipe, PipeTransform } from '@angular/core';

const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

/** ₹1,392 for whole amounts, ₹132.50 when there are paise. */
export function rupee(value: number | null | undefined): string {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return (Number.isInteger(n) ? whole : exact).format(n);
}

@Pipe({ name: 'rupee' })
export class RupeePipe implements PipeTransform {
  transform = rupee;
}
