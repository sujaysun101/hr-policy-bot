export const REFUSE_CATEGORIES = [
  "accommodation",
  "medical",
  "disability",
  "statutory_leave",
  "wage_and_hour",
  "investigation",
  "discipline",
  "pay",
] as const;

export type RefuseCategory = (typeof REFUSE_CATEGORIES)[number];

export type GrantOutcome = "approve" | "narrower" | "decline";

export type RecordedOutcome = GrantOutcome | "refuse_to_log";

export type PriorDecision = {
  id: string;
  outcome: GrantOutcome;
  clauseName: string;
  scope: string;
  start: string;
  end: string;
  reason: string;
  distinction: string;
  request: string;
  expired: boolean;
};

export type SimilarHit = {
  id: string;
  why: string;
};

export type ClauseHit = {
  name: string;
  version: string;
  excerpt: string;
};

export type MemoDraft = {
  proposedOutcome: GrantOutcome;
  scope: string;
  start: string;
  end: string;
  conditions: string;
  reason: string;
  distinction: string;
  managerReply: string;
};

export type DecisionDeskResult =
  | {
      status: "handbook_silent";
      message: string;
      clause: null;
      similar: [];
      memo: null;
    }
  | {
      status: "refuse_to_log";
      message: string;
      clause: null;
      similar: [];
      memo: null;
    }
  | {
      status: "draft";
      clause: ClauseHit;
      similar: SimilarHit[];
      memo: MemoDraft;
    };

export type DecisionRecord = {
  id: string;
  decidedAt: string;
  approver: string;
  outcome: RecordedOutcome;
  request: string;
  clauseName: string;
  clauseVersion: string;
  clauseExcerpt: string;
  scope: string;
  start: string;
  end: string;
  conditions: string;
  reason: string;
  distinction: string;
  managerReply: string;
};

export const HANDBOOK_SILENT_MESSAGE =
  "The handbook shelf has no clause for this request. Alike will not answer it from general HR practice.";

const REFUSE_COPY: Record<RefuseCategory, string> = {
  accommodation:
    "This looks like an accommodation request. Alike does not log it.",
  medical: "This looks like a medical request. Alike does not log it.",
  disability: "This looks like a disability request. Alike does not log it.",
  statutory_leave:
    "This looks like statutory leave. Alike does not log it.",
  wage_and_hour:
    "This looks like a wage-and-hour question. Alike does not log it.",
  investigation: "This looks like an investigation. Alike does not log it.",
  discipline: "This looks like discipline. Alike does not log it.",
  pay: "This looks like a pay change. Alike does not log it.",
};

export const REFUSE_FALLBACK =
  "This request does not belong in the exception register. Alike did not log it.";

const GRANT_OUTCOMES = new Set<GrantOutcome>(["approve", "narrower", "decline"]);

export function compact(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

export function shelfContains(shelf: string, excerpt: string) {
  const quote = compact(excerpt);
  if (quote.length < 24) return false;
  return compact(shelf).includes(quote);
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function silent(): DecisionDeskResult {
  return {
    status: "handbook_silent",
    message: HANDBOOK_SILENT_MESSAGE,
    clause: null,
    similar: [],
    memo: null,
  };
}

function refused(category: string): DecisionDeskResult {
  const known = REFUSE_CATEGORIES.find((item) => item === category);
  return {
    status: "refuse_to_log",
    message: known ? REFUSE_COPY[known] : REFUSE_FALLBACK,
    clause: null,
    similar: [],
    memo: null,
  };
}

export function normalizeDecision(
  raw: unknown,
  clauses: string,
  priors: PriorDecision[],
): DecisionDeskResult {
  if (!raw || typeof raw !== "object") return silent();
  const body = raw as Record<string, unknown>;
  if (body.status === "refuse_to_log") return refused(text(body.category));
  if (body.status !== "draft") return silent();
  if (!compact(clauses)) return silent();

  const clauseRaw =
    body.clause && typeof body.clause === "object"
      ? (body.clause as Record<string, unknown>)
      : {};
  const excerpt = text(clauseRaw.excerpt);
  if (!shelfContains(clauses, excerpt)) return silent();

  const shelf = compact(clauses);
  const name = text(clauseRaw.name);
  const version = text(clauseRaw.version);
  const clause: ClauseHit = {
    name: name && shelf.includes(compact(name)) ? name : "",
    version: version && shelf.includes(compact(version)) ? version : "",
    excerpt,
  };

  const known = new Map(priors.map((prior) => [prior.id, prior]));
  const similar: SimilarHit[] = [];
  if (Array.isArray(body.similar)) {
    for (const hit of body.similar) {
      if (!hit || typeof hit !== "object") continue;
      const item = hit as Record<string, unknown>;
      const id = text(item.id);
      const why = text(item.why);
      if (!known.has(id) || !why) continue;
      if (similar.some((existing) => existing.id === id)) continue;
      similar.push({ id, why });
    }
  }

  const memoRaw =
    body.memo && typeof body.memo === "object"
      ? (body.memo as Record<string, unknown>)
      : {};
  const proposed = text(memoRaw.proposedOutcome);
  const proposedOutcome: GrantOutcome = GRANT_OUTCOMES.has(proposed as GrantOutcome)
    ? (proposed as GrantOutcome)
    : "decline";

  return {
    status: "draft",
    clause,
    similar,
    memo: {
      proposedOutcome,
      scope: text(memoRaw.scope),
      start: text(memoRaw.start),
      end: text(memoRaw.end),
      conditions: text(memoRaw.conditions),
      reason: text(memoRaw.reason),
      distinction: text(memoRaw.distinction),
      managerReply: text(memoRaw.managerReply),
    },
  };
}

export function localToday(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isExpired(end: string, today = localToday()) {
  return /^\d{4}-\d{2}-\d{2}$/.test(end) && end < today;
}

export function grantCount(records: DecisionRecord[], clauseName: string) {
  const name = compact(clauseName);
  if (!name) return 0;
  return records.filter(
    (record) =>
      (record.outcome === "approve" || record.outcome === "narrower") &&
      compact(record.clauseName) === name,
  ).length;
}

export function blocksBeforeRecord(
  outcome: GrantOutcome,
  fields: { approver: string; reason: string; end: string; distinction: string },
  similarCount: number,
) {
  const missing: string[] = [];
  if (!fields.approver.trim()) missing.push("your name");
  if (!fields.reason.trim()) missing.push("the reason for this decision");
  if ((outcome === "approve" || outcome === "narrower") && !/^\d{4}-\d{2}-\d{2}$/.test(fields.end)) {
    missing.push("an end date");
  }
  if (similarCount > 0 && !fields.distinction.trim()) {
    missing.push("how this compares with the prior decision");
  }
  return missing;
}

export function toPrior(record: DecisionRecord, today = localToday()): PriorDecision | null {
  if (record.outcome === "refuse_to_log") return null;
  return {
    id: record.id,
    outcome: record.outcome,
    clauseName: record.clauseName,
    scope: record.scope,
    start: record.start,
    end: record.end,
    reason: record.reason,
    distinction: record.distinction,
    request: record.request,
    expired: isExpired(record.end, today),
  };
}

const RECORDED = new Set<RecordedOutcome>(["approve", "narrower", "decline", "refuse_to_log"]);

export function parseRegister(raw: string | null): DecisionRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const record = item as DecisionRecord;
      if (!text(record.id) || !RECORDED.has(record.outcome)) return [];
      return [
        {
          id: text(record.id),
          decidedAt: text(record.decidedAt),
          approver: text(record.approver),
          outcome: record.outcome,
          request: record.outcome === "refuse_to_log" ? "" : text(record.request),
          clauseName: text(record.clauseName),
          clauseVersion: text(record.clauseVersion),
          clauseExcerpt: text(record.clauseExcerpt),
          scope: text(record.scope),
          start: text(record.start),
          end: text(record.end),
          conditions: text(record.conditions),
          reason: text(record.reason),
          distinction: text(record.distinction),
          managerReply: text(record.managerReply),
        },
      ];
    });
  } catch {
    return [];
  }
}

export function extractJson(textValue: string) {
  const trimmed = textValue.trim();
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as unknown;
  } catch {
    return null;
  }
}
