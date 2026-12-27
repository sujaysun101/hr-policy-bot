import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const MAX_QUESTION_CHARS = 2_000;
const MAX_POLICY_CHARS = 100_000;
const SENSITIVE_TOPICS = [
  "termination",
  "discipline",
  "immigration",
  "accommodation",
  "harassment",
  "leave",
  "fmla",
  "ada",
  "discrimination",
];

function isSensitiveQuestion(question: string): boolean {
  const lower = question.toLowerCase();
  return SENSITIVE_TOPICS.some((term) => lower.includes(term));
}

export async function POST(req: NextRequest) {
  let body: { question?: unknown; policies?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const question =
    typeof body?.question === "string" ? body.question.trim() : "";
  if (!question) {
    return NextResponse.json(
      { error: "question is required and must be a non-empty string" },
      { status: 400 }
    );
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return NextResponse.json(
      {
        error: `Question exceeds the ${MAX_QUESTION_CHARS.toLocaleString()} character limit`,
      },
      { status: 413 }
    );
  }

  const policies =
    typeof body?.policies === "string" ? body.policies.trim() : "";
  if (policies.length > MAX_POLICY_CHARS) {
    return NextResponse.json(
      {
        error: `Policy text exceeds the ${MAX_POLICY_CHARS.toLocaleString()} character limit. Upload a shorter excerpt or split by section.`,
      },
      { status: 413 }
    );
  }

  const escalateToHr = isSensitiveQuestion(question);
  if (escalateToHr) {
    return NextResponse.json({
      answer:
        "This question touches a sensitive topic (such as leave, accommodations, harassment, discipline, termination, or immigration). Please contact HR directly for guidance tailored to your situation.",
      citations: [],
      escalateToHr: true,
      followUpQuestions: [],
    });
  }

  if (!policies) {
    return NextResponse.json({
      answer:
        "Not covered: no company policy text was provided. Please upload or paste the relevant handbook section, or contact HR directly.",
      citations: [],
      escalateToHr: false,
      followUpQuestions: [],
    });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "HR policy service is not configured (missing API key)" },
      { status: 503 }
    );
  }

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  let message: Anthropic.Message;
  try {
    message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: `You are an HR policy assistant. Answer ONLY from the company policy text provided below. Do NOT invent rules or rely on outside HR best practices. Cite exact section references as [Section X.Y] when present. If the provided policy does not cover the question, respond clearly that it is not covered and advise the employee to contact HR.

Company policies provided:
${policies}

Employee question: ${question}

Return JSON with: {"answer": "your grounded answer with [Section X.Y] citations", "citations": ["X.Y"], "followUpQuestions": ["optional follow-up Q1"]}`,
        },
      ],
    });
  } catch {
    return NextResponse.json(
      { error: "HR policy provider request failed. Please retry." },
      { status: 502 }
    );
  }

  const content = message.content[0];
  if (!content || content.type !== "text") {
    return NextResponse.json(
      { error: "Unexpected response from provider" },
      { status: 502 }
    );
  }

  try {
    const text = content.text.trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
      return NextResponse.json({
        answer: typeof parsed.answer === "string" ? parsed.answer : text,
        citations: Array.isArray(parsed.citations) ? parsed.citations : [],
        escalateToHr: false,
        followUpQuestions: Array.isArray(parsed.followUpQuestions)
          ? parsed.followUpQuestions
          : [],
      });
    }
    return NextResponse.json({
      answer: text,
      citations: [],
      escalateToHr: false,
      followUpQuestions: [],
    });
  } catch {
    return NextResponse.json({
      answer: content.text,
      citations: [],
      escalateToHr: false,
      followUpQuestions: [],
    });
  }
}
