const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Play money, e.g. 502,000. */
export function money(n: number | string): string {
  return whole.format(Number(n));
}
