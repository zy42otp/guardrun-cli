import type { Rule } from "./rules.ts";

export interface Sample {
  id: string;
  text: string;
}

export interface Finding {
  sampleId: string;
  ruleId: string;
  severity: "warn" | "error";
  message: string;
}

export function evaluateSample(rule: Rule, sample: Sample): Finding | null {
  if (rule.kind === "regex") {
    const expression = new RegExp(rule.pattern ?? "", rule.flags ?? "");
    if (!expression.test(sample.text)) {
      return {
        sampleId: sample.id,
        ruleId: rule.id,
        severity: rule.severity,
        message: rule.message,
      };
    }
    return null;
  }
  const length = [...sample.text].length;
  if (rule.min !== undefined && length < rule.min) {
    return {
      sampleId: sample.id,
      ruleId: rule.id,
      severity: rule.severity,
      message: rule.message,
    };
  }
  if (rule.max !== undefined && length > rule.max) {
    return {
      sampleId: sample.id,
      ruleId: rule.id,
      severity: rule.severity,
      message: rule.message,
    };
  }
  return null;
}

export function evaluateAll(rules: Rule[], samples: Sample[]): Finding[] {
  const findings: Finding[] = [];
  for (const sample of samples) {
    for (const rule of rules) {
      const finding = evaluateSample(rule, sample);
      if (finding) findings.push(finding);
    }
  }
  return findings;
}

export function summarize(findings: Finding[]): { total: number; errors: number; warnings: number } {
  let errors = 0;
  let warnings = 0;
  for (const finding of findings) {
    if (finding.severity === "error") errors += 1;
    else warnings += 1;
  }
  return { total: findings.length, errors, warnings };
}
