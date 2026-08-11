import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseRules } from "./rules.ts";
import { evaluateAll, summarize, type Finding, type Sample } from "./evaluate.ts";

interface CliOptions {
  samplesPath: string;
  rulesPath: string;
}

function usage(): string {
  return "usage: guardrun samples.jsonl --rules rules.ini";
}

function parseArgs(argv: string[]): CliOptions {
  let samplesPath = "";
  let rulesPath = "";
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--rules") {
      const next = argv[index + 1];
      if (!next) throw new Error("--rules needs a path");
      rulesPath = next;
      index += 1;
      continue;
    }
    if (value.startsWith("--")) throw new Error(`unknown option: ${value}`);
    if (samplesPath) throw new Error(`unexpected argument: ${value}`);
    samplesPath = value;
  }
  if (!samplesPath) throw new Error("missing samples path");
  if (!rulesPath) throw new Error("missing --rules path");
  return { samplesPath, rulesPath };
}

function loadSamples(path: string): Sample[] {
  const text = readFileSync(path, "utf8");
  const samples: Sample[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`invalid JSON on line ${index + 1}`);
    }
    if (typeof parsed !== "object" || parsed === null) {
      throw new Error(`sample on line ${index + 1} must be an object`);
    }
    const record = parsed as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.text !== "string") {
      throw new Error(`sample on line ${index + 1} needs id and text strings`);
    }
    samples.push({ id: record.id, text: record.text });
  }
  return samples;
}

function formatFinding(finding: Finding): string {
  return [finding.sampleId, finding.ruleId, finding.severity, finding.message].join("\t");
}

export function main(argv: string[] = process.argv.slice(2)): number {
  try {
    const options = parseArgs(argv);
    const rules = parseRules(readFileSync(options.rulesPath, "utf8"));
    const samples = loadSamples(options.samplesPath);
    const findings = evaluateAll(rules, samples);
    for (const finding of findings) console.log(formatFinding(finding));
    const counts = summarize(findings);
    console.error(
      `checked ${samples.length} samples against ${rules.length} rules: ` +
        `${counts.errors} errors, ${counts.warnings} warnings`,
    );
    return counts.errors > 0 ? 1 : 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    console.error(usage());
    return 2;
  }
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === entry) {
  process.exitCode = main();
}
