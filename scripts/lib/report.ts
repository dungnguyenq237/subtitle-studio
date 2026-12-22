/** Collects errors/warnings for a static check and prints a grouped summary. */

export interface Finding { rule: string; where: string; message: string }

export class Report {
  readonly errors: Finding[] = [];
  readonly warnings: Finding[] = [];
  readonly notes: string[] = [];

  constructor(readonly name: string) {}

  error(rule: string, where: string, message: string): void {
    this.errors.push({ rule, where, message });
  }

  warn(rule: string, where: string, message: string): void {
    this.warnings.push({ rule, where, message });
  }

  info(message: string): void {
    this.notes.push(message);
  }

  /** Print findings grouped by rule and set process.exitCode (1 when there are errors). */
  finish(maxPerRule = Number(process.env.CHECK_MAX_PER_RULE || 25)): void {
    for (const note of this.notes) console.log(note);
    printGroup('ERROR', this.errors, maxPerRule);
    printGroup('WARN', this.warnings, maxPerRule);
    const status = this.errors.length ? 'FAILED' : 'passed';
    console.log(`\n[${this.name}] ${status}: ${this.errors.length} error(s), ${this.warnings.length} warning(s)`);
    if (this.warnings.length) console.log(`[${this.name}] warnings by rule: ${summarize(this.warnings)}`);
    if (this.errors.length) {
      console.log(`[${this.name}] errors by rule: ${summarize(this.errors)}`);
      process.exitCode = 1;
    }
  }
}

function summarize(list: Finding[]): string {
  const counts = new Map<string, number>();
  for (const f of list) counts.set(f.rule, (counts.get(f.rule) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([rule, n]) => `${rule}=${n}`).join(', ');
}

function printGroup(label: string, list: Finding[], max: number): void {
  if (!list.length) return;
  const byRule = new Map<string, Finding[]>();
  for (const f of list) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f]);
  console.log(`\n${label}S (${list.length})`);
  for (const [rule, items] of byRule) {
    console.log(`  ${label} [${rule}] ×${items.length}`);
    for (const f of items.slice(0, max)) console.log(`    ${f.where}: ${f.message}`);
    if (items.length > max) console.log(`    … ${items.length - max} more (set CHECK_MAX_PER_RULE to show all)`);
  }
}
