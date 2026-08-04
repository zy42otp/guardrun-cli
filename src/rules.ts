export type RuleKind = "regex" | "length";
export type Severity = "warn" | "error";

export interface Rule {
  id: string;
  kind: RuleKind;
  severity: Severity;
  message: string;
  pattern?: string;
  flags?: string;
  min?: number;
  max?: number;
}

export class RuleParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuleParseError";
  }
}

interface Section {
  id: string;
  values: Map<string, string>;
}

function parseSections(text: string): Section[] {
  const sections: Section[] = [];
  let current: Section | null = null;
  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith(";") || line.startsWith("#")) continue;
    if (line.startsWith("[") && line.endsWith("]")) {
      const id = line.slice(1, -1).trim();
      if (!/^[a-z0-9][a-z0-9_-]*$/i.test(id)) {
        throw new RuleParseError(`invalid rule id: ${id}`);
      }
      current = { id, values: new Map() };
      sections.push(current);
      continue;
    }
    if (!current) throw new RuleParseError("property outside a rule section");
    const equals = line.indexOf("=");
    if (equals <= 0) throw new RuleParseError(`invalid property line: ${line}`);
    const key = line.slice(0, equals).trim().toLowerCase();
    const value = line.slice(equals + 1).trim();
    if (current.values.has(key)) {
      throw new RuleParseError(`duplicate property ${key} in ${current.id}`);
    }
    current.values.set(key, value);
  }
  if (sections.length === 0) throw new RuleParseError("no rule sections found");
  return sections;
}

function readSeverity(section: Section): Severity {
  const value = (section.values.get("severity") ?? "error").toLowerCase();
  if (value !== "warn" && value !== "error") {
    throw new RuleParseError(`invalid severity in ${section.id}: ${value}`);
  }
  return value;
}

function readNumber(section: Section, key: string): number | undefined {
  const raw = section.values.get(key);
  if (raw === undefined) return undefined;
  if (!/^\d+$/.test(raw)) {
    throw new RuleParseError(`invalid ${key} in ${section.id}: ${raw}`);
  }
  return Number(raw);
}

function buildRule(section: Section): Rule {
  const kind = (section.values.get("type") ?? "").toLowerCase();
  const message = section.values.get("message") ?? `rule ${section.id} failed`;
  const severity = readSeverity(section);
  if (kind === "regex") {
    const pattern = section.values.get("pattern");
    if (!pattern) throw new RuleParseError(`missing pattern in ${section.id}`);
    const flags = section.values.get("flags") ?? "";
    if (!/^[dgimsuvy]*$/.test(flags)) {
      throw new RuleParseError(`invalid regex flags in ${section.id}: ${flags}`);
    }
    try {
      new RegExp(pattern, flags);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new RuleParseError(`invalid pattern in ${section.id}: ${reason}`);
    }
    return { id: section.id, kind, severity, message, pattern, flags };
  }
  if (kind === "length") {
    const min = readNumber(section, "min");
    const max = readNumber(section, "max");
    if (min === undefined && max === undefined) {
      throw new RuleParseError(`length rule ${section.id} needs min or max`);
    }
    if (min !== undefined && max !== undefined && min > max) {
      throw new RuleParseError(`min exceeds max in ${section.id}`);
    }
    return { id: section.id, kind, severity, message, min, max };
  }
  throw new RuleParseError(`unknown rule type in ${section.id}: ${kind}`);
}

export function parseRules(text: string): Rule[] {
  return parseSections(text).map(buildRule);
}
