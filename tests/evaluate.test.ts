import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateAll, evaluateSample, summarize, type Sample } from "../src/evaluate.ts";
import { parseRules, RuleParseError, type Rule } from "../src/rules.ts";

const sample: Sample = { id: "sample-1", text: "hello world" };

test("regex rule reports a miss", () => {
  const rule: Rule = {
    id: "no-todo",
    kind: "regex",
    severity: "error",
    message: "todo text is not allowed",
    pattern: "todo",
    flags: "i",
  };
  const finding = evaluateSample(rule, sample);
  assert.ok(finding);
  assert.equal(finding.ruleId, "no-todo");
  assert.equal(finding.sampleId, "sample-1");
});

test("regex rule accepts a match", () => {
  const rule: Rule = {
    id: "greeting",
    kind: "regex",
    severity: "warn",
    message: "expected a greeting",
    pattern: "^hello",
  };
  assert.equal(evaluateSample(rule, sample), null);
});

test("length rule checks bounds", () => {
  const rule: Rule = {
    id: "short",
    kind: "length",
    severity: "warn",
    message: "text is too long",
    max: 5,
  };
  const finding = evaluateSample(rule, sample);
  assert.ok(finding);
  assert.equal(finding.message, "text is too long");
});

test("parseRules builds regex and length rules", () => {
  const rules = parseRules(
    [
      "[blocked]",
      "type=regex",
      "pattern=secret",
      "flags=i",
      "severity=error",
      "message=secret text found",
      "",
      "[short]",
      "type=length",
      "max=10",
      "severity=warn",
      "message=keep it short",
    ].join("\n"),
  );
  assert.equal(rules.length, 2);
  assert.equal(rules[0].kind, "regex");
  assert.equal(rules[1].max, 10);
});

test("parseRules rejects unknown rule types", () => {
  assert.throws(
    () => parseRules("[bad]\ntype=word\n"),
    (error: unknown) => error instanceof RuleParseError,
  );
});

test("evaluateAll and summarize combine findings", () => {
  const rules: Rule[] = [
    { id: "error-rule", kind: "length", severity: "error", message: "too long", max: 3 },
    { id: "warn-rule", kind: "length", severity: "warn", message: "too long", max: 4 },
  ];
  const findings = evaluateAll(rules, [sample]);
  assert.equal(findings.length, 2);
  assert.deepEqual(summarize(findings), { total: 2, errors: 1, warnings: 1 });
});
