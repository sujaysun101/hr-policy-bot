"use client";

import { useEffect, useMemo, useState } from "react";
import {
  blocksBeforeRecord,
  grantCount,
  isExpired,
  localToday,
  parseRegister,
  toPrior,
  type DecisionDeskResult,
  type DecisionRecord,
  type GrantOutcome,
} from "@/lib/decisions";

const CLAUSES_KEY = "alike.clauses";
const REGISTER_KEY = "alike.register";
const APPROVER_KEY = "alike.approver";

const OUTCOME_LABEL: Record<DecisionRecord["outcome"], string> = {
  approve: "Approved",
  narrower: "Approved narrower",
  decline: "Declined",
  refuse_to_log: "Not logged",
};

type MemoFields = {
  scope: string;
  start: string;
  end: string;
  conditions: string;
  reason: string;
  distinction: string;
  managerReply: string;
};

const EMPTY_MEMO: MemoFields = {
  scope: "",
  start: "",
  end: "",
  conditions: "",
  reason: "",
  distinction: "",
  managerReply: "",
};

function dateOrBlank(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

function memoFromDraft(draft: MemoFields): MemoFields {
  return { ...draft, start: dateOrBlank(draft.start), end: dateOrBlank(draft.end) };
}

export default function DecisionDesk() {
  const [ready, setReady] = useState(false);
  const [clauses, setClauses] = useState("");
  const [request, setRequest] = useState("");
  const [approver, setApprover] = useState("");
  const [register, setRegister] = useState<DecisionRecord[]>([]);
  const [result, setResult] = useState<DecisionDeskResult | null>(null);
  const [memo, setMemo] = useState<MemoFields>(EMPTY_MEMO);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setClauses(localStorage.getItem(CLAUSES_KEY) ?? "");
      setApprover(localStorage.getItem(APPROVER_KEY) ?? "");
      setRegister(parseRegister(localStorage.getItem(REGISTER_KEY)));
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(CLAUSES_KEY, clauses);
  }, [clauses, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(APPROVER_KEY, approver);
  }, [approver, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(REGISTER_KEY, JSON.stringify(register));
  }, [register, ready]);

  const today = localToday();
  const priors = useMemo(
    () => register.flatMap((record) => {
      const prior = toPrior(record, today);
      return prior ? [prior] : [];
    }),
    [register, today],
  );

  const clauseName = result?.status === "draft" ? result.clause.name : "";
  const priorGrants = grantCount(register, clauseName);
  const similar = result?.status === "draft" ? result.similar : [];
  const proposed = result?.status === "draft" ? result.memo.proposedOutcome : "decline";

  async function draftMemo(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const response = await fetch("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request, clauses, priorDecisions: priors }),
      });
      const data = (await response.json()) as DecisionDeskResult & { error?: string };
      if (!response.ok) throw new Error(data.error || "Alike could not draft a memo.");
      setResult(data);
      setMemo(data.status === "draft" ? memoFromDraft(data.memo) : EMPTY_MEMO);
    } catch (err: unknown) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Alike could not draft a memo.");
    } finally {
      setLoading(false);
    }
  }

  function record(outcome: GrantOutcome | "refuse_to_log") {
    if (!result) return;
    setError("");
    if (outcome === "refuse_to_log") {
      const entry: DecisionRecord = {
        id: crypto.randomUUID(),
        decidedAt: new Date().toISOString(),
        approver: approver.trim(),
        outcome,
        request: "",
        clauseName: "",
        clauseVersion: "",
        clauseExcerpt: "",
        scope: "",
        start: "",
        end: "",
        conditions: "",
        reason: "",
        distinction: "",
        managerReply: "",
      };
      setRegister((current) => [entry, ...current]);
      setRequest("");
      setResult(null);
      setMemo(EMPTY_MEMO);
      setNotice("Not logged. The request text was not saved.");
      return;
    }

    if (result.status !== "draft") return;
    const missing = blocksBeforeRecord(
      outcome,
      { approver, reason: memo.reason, end: memo.end, distinction: memo.distinction },
      similar.length,
    );
    if (missing.length > 0) {
      setError(`Fill ${missing.join(", ")} before this becomes a record.`);
      return;
    }

    const entry: DecisionRecord = {
      id: crypto.randomUUID(),
      decidedAt: new Date().toISOString(),
      approver: approver.trim(),
      outcome,
      request: request.trim(),
      clauseName: result.clause.name || "Quoted clause",
      clauseVersion: result.clause.version,
      clauseExcerpt: result.clause.excerpt,
      scope: memo.scope.trim(),
      start: memo.start.trim(),
      end: memo.end.trim(),
      conditions: memo.conditions.trim(),
      reason: memo.reason.trim(),
      distinction: memo.distinction.trim(),
      managerReply: memo.managerReply.trim(),
    };
    setRegister((current) => [entry, ...current]);
    setNotice(`${OUTCOME_LABEL[outcome]}. This is the record. The draft is no longer a suggestion.`);
    setResult(null);
    setRequest("");
    setMemo(EMPTY_MEMO);
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-8 max-w-3xl">
        <p className="text-sm font-medium uppercase tracking-[0.16em] text-[var(--moss)]">Alike</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
          Decision desk
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--ink-soft)]">
          Before you grant a policy exception, Alike shows the last similar decisions and files a
          time-bounded record you still have to approve.
        </p>
      </header>

      <form onSubmit={draftMemo} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="space-y-6">
          <div className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
            <label htmlFor="clauses" className="block text-sm font-semibold text-[var(--ink)]">
              Company clauses
            </label>
            <p className="mt-1 text-sm leading-relaxed text-[var(--ink-soft)]">
              Paste the clauses you actually have, including the name and version. If none of them
              cover the request, Alike stops.
            </p>
            <textarea
              id="clauses"
              value={clauses}
              onChange={(event) => setClauses(event.target.value)}
              rows={8}
              placeholder="Remote work, version 2026-03. Employees work from their home state. Work from another country for more than two weeks needs a people-ops exception with an end date."
              className="mt-3 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--moss)]"
            />
          </div>

          <div className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
            <label htmlFor="request" className="block text-sm font-semibold text-[var(--ink)]">
              Manager&apos;s request
            </label>
            <textarea
              id="request"
              value={request}
              onChange={(event) => setRequest(event.target.value)}
              rows={5}
              required
              placeholder="Can Jordan work from Lisbon for six weeks?"
              className="mt-3 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--moss)]"
            />
            <label htmlFor="approver" className="mt-4 block text-sm font-semibold text-[var(--ink)]">
              Your name
            </label>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">
              If you are the only people lead, you are both the requester of record and the approver.
            </p>
            <input
              id="approver"
              value={approver}
              onChange={(event) => setApprover(event.target.value)}
              autoComplete="name"
              className="mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--moss)]"
            />
            <button
              type="submit"
              disabled={loading || !request.trim()}
              className="mt-4 w-full rounded-xl bg-[var(--moss)] px-4 py-3 text-sm font-semibold text-white disabled:bg-[var(--line)]"
            >
              {loading ? "Drafting…" : "Draft the memo"}
            </button>
          </div>
        </section>

        <section className="space-y-6">
          <div className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-[var(--ink)]">Prior decisions</h2>
            {priors.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">
                No prior decisions in this browser yet. The first record you approve is what the
                next request is compared with.
              </p>
            ) : result?.status === "draft" && similar.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">
                Nothing already on the register looks similar. Similarity is a suggestion. It does
                not approve anything.
              </p>
            ) : result?.status !== "draft" ? (
              <ul className="mt-3 space-y-3">
                {priors.slice(0, 4).map((prior) => (
                  <PriorCard key={prior.id} priorId={prior.id} register={register} why="" />
                ))}
              </ul>
            ) : (
              <ul className="mt-3 space-y-3">
                {similar.map((hit) => (
                  <PriorCard key={hit.id} priorId={hit.id} register={register} why={hit.why} />
                ))}
              </ul>
            )}
          </div>

          <DraftPanel
            result={result}
            error={error}
            notice={notice}
            memo={memo}
            setMemo={setMemo}
            proposed={proposed}
            priorGrants={priorGrants}
            onRecord={record}
          />
        </section>
      </form>

      <RegisterList register={register} today={today} />
    </main>
  );
}

function PriorCard({
  priorId,
  register,
  why,
}: {
  priorId: string;
  register: DecisionRecord[];
  why: string;
}) {
  const record = register.find((item) => item.id === priorId);
  if (!record) return null;
  const closed = isExpired(record.end);
  return (
    <li className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--ink-soft)]">
        <span>{OUTCOME_LABEL[record.outcome]}</span>
        <span>{closed ? "Closed" : "Open"}</span>
        {record.clauseName ? <span>{record.clauseName}</span> : null}
      </div>
      <p className="mt-2 text-sm text-[var(--ink)]">{record.scope || record.request}</p>
      <p className="mt-1 text-xs text-[var(--ink-soft)]">
        {record.start || "No start"} to {record.end || "no end date"}
        {record.approver ? ` · ${record.approver}` : ""}
      </p>
      {why ? <p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">{why}</p> : null}
      <p className="mt-2 text-xs text-[var(--ink-soft)]">History. A new decision is a separate act.</p>
    </li>
  );
}

function DraftPanel({
  result,
  error,
  notice,
  memo,
  setMemo,
  proposed,
  priorGrants,
  onRecord,
}: {
  result: DecisionDeskResult | null;
  error: string;
  notice: string;
  memo: MemoFields;
  setMemo: (memo: MemoFields) => void;
  proposed: GrantOutcome;
  priorGrants: number;
  onRecord: (outcome: GrantOutcome | "refuse_to_log") => void;
}) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-[var(--ink)]">Draft memo</h2>
      {error ? (
        <p className="mt-3 rounded-xl border border-[#e7c7c2] bg-[#fbf1ef] px-3 py-2 text-sm text-[#6d2c28]" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-xl border border-[#d5e4da] bg-[#f3f8f5] px-3 py-2 text-sm text-[var(--moss)]" role="status">
          {notice}
        </p>
      ) : null}

      {!result && !notice ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">
          A draft appears here. It is not a record until you approve, narrow, or decline it.
        </p>
      ) : null}

      {result?.status === "handbook_silent" ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--ink)]">{result.message}</p>
      ) : null}

      {result?.status === "refuse_to_log" ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-relaxed text-[var(--ink)]">{result.message}</p>
          <button
            type="button"
            onClick={() => onRecord("refuse_to_log")}
            className="rounded-xl border border-[var(--line)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
          >
            Leave it unlogged
          </button>
        </div>
      ) : null}

      {result?.status === "draft" ? (
        <div className="mt-3 space-y-4">
          <p className="rounded-xl bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink-soft)]">
            Draft. Proposed call: {OUTCOME_LABEL[proposed]}. Nothing is recorded until you choose.
          </p>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Clause</h3>
            <p className="mt-1 text-sm font-medium text-[var(--ink)]">
              {result.clause.name || "Quoted clause"}
              {result.clause.version ? ` · ${result.clause.version}` : ""}
            </p>
            <blockquote className="mt-2 border-l-2 border-[var(--moss)] pl-3 text-sm leading-relaxed text-[var(--ink)]">
              {result.clause.excerpt}
            </blockquote>
          </div>
          {priorGrants >= 2 ? (
            <p className="rounded-xl border border-[#ead7b8] bg-[#fbf6ee] px-3 py-2 text-sm text-[#6b4a1b]">
              This clause already has {priorGrants} grants. Another yes is the policy changing. Change
              the handbook, or stop granting it.
            </p>
          ) : null}
          <Field label="Scope" value={memo.scope} onChange={(scope) => setMemo({ ...memo, scope })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Start" value={memo.start} onChange={(start) => setMemo({ ...memo, start })} type="date" />
            <Field label="End" value={memo.end} onChange={(end) => setMemo({ ...memo, end })} type="date" />
          </div>
          <Field
            label="Conditions"
            value={memo.conditions}
            onChange={(conditions) => setMemo({ ...memo, conditions })}
          />
          <Field
            label="Reason"
            value={memo.reason}
            onChange={(reason) => setMemo({ ...memo, reason })}
            multiline
          />
          <Field
            label="How this compares with prior decisions"
            value={memo.distinction}
            onChange={(distinction) => setMemo({ ...memo, distinction })}
            multiline
          />
          <Field
            label="Reply you can send the manager"
            value={memo.managerReply}
            onChange={(managerReply) => setMemo({ ...memo, managerReply })}
            multiline
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => onRecord("approve")} className="rounded-xl bg-[var(--moss)] px-3 py-2 text-sm font-semibold text-white">
              Record approval
            </button>
            <button type="button" onClick={() => onRecord("narrower")} className="rounded-xl bg-[var(--moss)] px-3 py-2 text-sm font-semibold text-white">
              Record narrower approval
            </button>
            <button type="button" onClick={() => onRecord("decline")} className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm font-semibold text-[var(--ink)]">
              Record decline
            </button>
            <button type="button" onClick={() => onRecord("refuse_to_log")} className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm font-semibold text-[var(--ink)]">
              Refuse to log
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  type?: string;
}) {
  const className =
    "mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--moss)]";
  return (
    <label className="block text-sm font-medium text-[var(--ink)]">
      {label}
      {multiline ? (
        <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} className={className} />
      ) : (
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} className={className} />
      )}
    </label>
  );
}

function RegisterList({ register, today }: { register: DecisionRecord[]; today: string }) {
  const visible = register.filter((record) => record.outcome !== "refuse_to_log");
  const refused = register.filter((record) => record.outcome === "refuse_to_log").length;
  return (
    <section className="mt-8 rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-[var(--ink)]">Exception register</h2>
      <p className="mt-1 text-sm leading-relaxed text-[var(--ink-soft)]">
        Saved in this browser only. It is not a company system of record. Refused requests are counted
        and their text is not kept. Alike does not log accommodations, medical or disability facts,
        statutory leave, wage-and-hour questions, investigations, discipline, or pay changes.
      </p>
      {refused > 0 ? (
        <p className="mt-3 text-sm text-[var(--ink-soft)]">{refused} request{refused === 1 ? "" : "s"} not logged.</p>
      ) : null}
      {visible.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--ink-soft)]">No decisions recorded yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--line)]">
          {visible.map((record) => (
            <li key={record.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--ink-soft)]">
                <span>{OUTCOME_LABEL[record.outcome]}</span>
                <span>{isExpired(record.end, today) ? "Closed" : "Open"}</span>
                <span>{record.clauseName}</span>
              </div>
              <p className="mt-1 text-sm text-[var(--ink)]">{record.request}</p>
              <p className="mt-1 text-xs text-[var(--ink-soft)]">
                {record.scope ? `${record.scope}. ` : ""}
                {record.start || "No start"} to {record.end || "no end date"}. {record.approver}. {record.reason}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
