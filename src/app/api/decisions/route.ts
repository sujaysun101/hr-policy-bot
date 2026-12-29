import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import {
  extractJson,
  HANDBOOK_SILENT_MESSAGE,
  normalizeDecision,
  type PriorDecision,
} from "@/lib/decisions";

export const runtime = "nodejs";

const PRIOR_LIMIT = 30;

const INSTRUCTIONS = `You are Alike, a decision desk for a people lead. You prepare a draft. A person still has to approve it. You do not decide, and you do not give advice.

Use only the company clauses and prior decisions in this message. Do not use general HR knowledge, employment law, or best practices to fill a gap. Do not invent a clause, a date, a reason, a condition, or a prior decision. If a fact is not written in the request or the clauses, leave that string empty.

Name a clause only by copying an excerpt of at least one full sentence verbatim from the company clauses. If no clause covers the request, set status to "handbook_silent".

If the request is about an accommodation, medical or disability facts, statutory leave, wage-and-hour rules, an investigation, discipline, or a pay change, set status to "refuse_to_log" and set category to one of: accommodation, medical, disability, statutory_leave, wage_and_hour, investigation, discipline, pay. Do not repeat the request or the sensitive facts.

Otherwise set status to "draft". proposedOutcome is "approve", "narrower", or "decline". Choose "narrower" when the request asks for more time or more people than a bounded exception needs. Choose "decline" when a comparable prior decision was a decline, unless the request states a factual difference. Expired priors are history, not permission to grant the exception again. An old approval can be a mistake. Say so in distinction when the request conflicts with it, and do not copy it forward.

similar may include only ids from the prior decisions. why must quote the overlapping words from the request and that record. If none are similar, return an empty array. Do not add a score.

managerReply is what the people lead could send the manager. It must not name any other employee or describe another person's exception. Leave it empty if the request does not support a specific reply.

Return only JSON:
{"status":"draft"|"handbook_silent"|"refuse_to_log","category":"","clause":{"name":"","version":"","excerpt":""},"similar":[{"id":"","why":""}],"memo":{"proposedOutcome":"approve"|"narrower"|"decline","scope":"","start":"","end":"","conditions":"","reason":"","distinction":"","managerReply":""}}`;

function priorFromUnknown(value: unknown): PriorDecision | null {
  if (!value || typeof value !== "object") return null;
  const item = value as PriorDecision;
  if (typeof item.id !== "string" || !item.id.trim()) return null;
  if (item.outcome !== "approve" && item.outcome !== "narrower" && item.outcome !== "decline") {
    return null;
  }
  return {
    id: item.id.trim(),
    outcome: item.outcome,
    clauseName: typeof item.clauseName === "string" ? item.clauseName.slice(0, 200) : "",
    scope: typeof item.scope === "string" ? item.scope.slice(0, 500) : "",
    start: typeof item.start === "string" ? item.start.slice(0, 40) : "",
    end: typeof item.end === "string" ? item.end.slice(0, 40) : "",
    reason: typeof item.reason === "string" ? item.reason.slice(0, 1000) : "",
    distinction: typeof item.distinction === "string" ? item.distinction.slice(0, 1000) : "",
    request: typeof item.request === "string" ? item.request.slice(0, 1000) : "",
    expired: Boolean(item.expired),
  };
}

export async function POST(req: NextRequest) {
  let body: {
    request?: unknown;
    clauses?: unknown;
    priorDecisions?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "The request body must be JSON." }, { status: 400 });
  }

  const request = typeof body.request === "string" ? body.request.trim() : "";
  const clauses = typeof body.clauses === "string" ? body.clauses.trim() : "";
  if (!request) {
    return NextResponse.json({ error: "Paste the manager's request." }, { status: 400 });
  }
  if (request.length > 8000 || clauses.length > 20000) {
    return NextResponse.json({ error: "That text is too long to draft from." }, { status: 400 });
  }
  if (!clauses) {
    return NextResponse.json({
      status: "handbook_silent",
      message: HANDBOOK_SILENT_MESSAGE,
      clause: null,
      similar: [],
      memo: null,
    });
  }

  const priorDecisions = Array.isArray(body.priorDecisions)
    ? body.priorDecisions.flatMap((item) => {
        const prior = priorFromUnknown(item);
        return prior ? [prior] : [];
      }).slice(0, PRIOR_LIMIT)
    : [];

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not set, so Alike cannot draft a memo." },
      { status: 500 },
    );
  }

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `${INSTRUCTIONS}

Company clauses:
${clauses}

Prior decisions (JSON):
${JSON.stringify(priorDecisions)}

Manager's request:
${request}`,
      },
    ],
  });

  const content = message.content[0];
  if (!content || content.type !== "text") {
    return NextResponse.json(
      { error: "Alike did not return a draft. Nothing was recorded." },
      { status: 502 },
    );
  }

  const parsed = extractJson(content.text);
  if (!parsed) {
    return NextResponse.json(
      { error: "Alike did not return a draft. Nothing was recorded." },
      { status: 502 },
    );
  }

  return NextResponse.json(normalizeDecision(parsed, clauses, priorDecisions));
}
