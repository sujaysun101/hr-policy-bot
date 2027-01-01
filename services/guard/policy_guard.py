"""Handbook-locked escalation guard and payload size verifier for Ombud."""

from __future__ import annotations

import re

MAX_QUESTION_CHARS = 2000

_ESCALATION_PATTERNS = (
    re.compile(r"\b(termination|wrongful\s+discharge|lawsuit|harassment|discrimination|eeoc|fmla|ada\s+accommodation)\b", re.I),
    re.compile(r"\b(severance|legal\s+counsel|attorney|subpoena|retaliation|whistleblower)\b", re.I),
)

ESCALATION_RESPONSE = (
    "This topic requires review by People Operations or legal counsel. "
    "I have flagged it for human HR follow-up rather than answering from the handbook."
)


def evaluate_policy_query(question: str, handbook_citations: list[str]) -> dict[str, object]:
    """Enforce payload limit, escalation triggers, and citation grounding."""
    if not isinstance(question, str) or not question.strip():
        return {"allowed": False, "reason": "empty_question", "escalate": False}
    if len(question) > MAX_QUESTION_CHARS:
        return {"allowed": False, "reason": "payload_too_large", "escalate": False}
    for pat in _ESCALATION_PATTERNS:
        m = pat.search(question)
        if m:
            return {
                "allowed": True,
                "escalate": True,
                "matched_term": m.group(1).lower(),
                "response": ESCALATION_RESPONSE,
            }
    if not handbook_citations:
        return {
            "allowed": True,
            "escalate": True,
            "matched_term": "no_handbook_citation",
            "response": ESCALATION_RESPONSE,
        }
    return {"allowed": True, "escalate": False, "citations": handbook_citations}
