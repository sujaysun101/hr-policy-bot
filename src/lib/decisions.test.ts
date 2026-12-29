import assert from "node:assert/strict";
import test from "node:test";
import {
  blocksBeforeRecord,
  grantCount,
  HANDBOOK_SILENT_MESSAGE,
  isExpired,
  normalizeDecision,
  parseRegister,
  type DecisionRecord,
  type PriorDecision,
} from "./decisions.ts";

const clauses = `Remote work, version 2026-03.
Employees work from their home state. Work from another country for more than two weeks needs a people-ops exception with an end date.`;

const prior: PriorDecision = {
  id: "ex-1",
  outcome: "approve",
  clauseName: "Remote work",
  scope: "One employee, Spain, four weeks",
  start: "2026-03-01",
  end: "2026-03-28",
  reason: "A family stay with a return ticket.",
  distinction: "",
  request: "Can Sam work from Spain for four weeks?",
  expired: true,
};

test("an excerpt that is not on the shelf becomes handbook silence", () => {
  const result = normalizeDecision(
    {
      status: "draft",
      clause: {
        name: "Vacation",
        version: "v9",
        excerpt: "Employees receive unlimited vacation whenever they ask for it.",
      },
      similar: [{ id: "ex-1", why: "Both mention travel." }],
      memo: { proposedOutcome: "approve", reason: "It seems fine.", managerReply: "Yes." },
    },
    clauses,
    [prior],
  );
  assert.equal(result.status, "handbook_silent");
  assert.equal(result.message, HANDBOOK_SILENT_MESSAGE);
  assert.equal(result.memo, null);
});

test("a verbatim clause is kept and invented prior ids are dropped", () => {
  const result = normalizeDecision(
    {
      status: "draft",
      category: "",
      clause: {
        name: "Remote work",
        version: "2026-03",
        excerpt:
          "Work from another country for more than two weeks needs a people-ops exception with an end date.",
      },
      similar: [
        { id: "ex-1", why: "Both ask for work from another country." },
        { id: "missing", why: "Not a real record." },
        { id: "ex-1", why: "Duplicate." },
      ],
      memo: {
        proposedOutcome: "narrower",
        scope: "One employee, six weeks",
        start: "",
        end: "",
        conditions: "",
        reason: "The request asks for six weeks.",
        distinction: "",
        managerReply: "I need an end date before I can answer.",
      },
    },
    clauses,
    [prior],
  );
  assert.equal(result.status, "draft");
  if (result.status !== "draft") return;
  assert.equal(result.clause.name, "Remote work");
  assert.equal(result.clause.version, "2026-03");
  assert.deepEqual(result.similar.map((hit) => hit.id), ["ex-1"]);
  assert.equal(result.memo.proposedOutcome, "narrower");
  assert.equal(result.memo.end, "");
});

test("refuse_to_log uses a fixed category line and drops the memo", () => {
  const result = normalizeDecision(
    {
      status: "refuse_to_log",
      category: "medical",
      memo: { proposedOutcome: "approve", reason: "Give them the leave.", managerReply: "Approved." },
      clause: { name: "Leave", excerpt: clauses },
    },
    clauses,
    [prior],
  );
  assert.equal(result.status, "refuse_to_log");
  assert.match(result.message, /does not log it/);
  assert.equal(result.memo, null);
});

test("recording is blocked until the reason, end date, and comparison are filled", () => {
  const missing = blocksBeforeRecord(
    "approve",
    { approver: "Ada", reason: "", end: "", distinction: "" },
    1,
  );
  assert.deepEqual(missing, [
    "the reason for this decision",
    "an end date",
    "how this compares with the prior decision",
  ]);
});

test("two grants on the same clause count toward a repeat", () => {
  const base: DecisionRecord = {
    id: "a",
    decidedAt: "2026-04-01T00:00:00.000Z",
    approver: "Ada",
    outcome: "approve",
    request: "Spain",
    clauseName: "Remote work",
    clauseVersion: "2026-03",
    clauseExcerpt: "Work from another country",
    scope: "Four weeks",
    start: "2026-03-01",
    end: "2026-03-28",
    conditions: "",
    reason: "Return ticket",
    distinction: "",
    managerReply: "",
  };
  assert.equal(isExpired("2026-03-28", "2026-12-09"), true);
  assert.equal(grantCount([base, { ...base, id: "b", outcome: "decline" }], "remote work"), 1);
  assert.equal(grantCount([base, { ...base, id: "c", outcome: "narrower" }], "Remote work"), 2);
});

test("a refused record does not keep the request text", () => {
  const records = parseRegister(
    JSON.stringify([
      {
        id: "r1",
        outcome: "refuse_to_log",
        request: "medical details that must not be stored",
        approver: "Ada",
        decidedAt: "2026-12-09T00:00:00.000Z",
      },
    ]),
  );
  assert.equal(records.length, 1);
  assert.equal(records[0].request, "");
});
