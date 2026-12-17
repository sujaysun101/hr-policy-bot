"""Check that HR answers cite current handbook sections and refuse when uncovered."""
import re
SENSITIVE={"termination","discipline","immigration","accommodation","harassment","leave"}
def cited_sections(answer):
    return re.findall(r"\[Section\s+([0-9]+(?:\.[0-9]+)*)\]",answer)
def check_answer(answer, handbook, question=""):
    """handbook: {section: {"version": int, "current": bool}}"""
    cites=cited_sections(answer); issues=[]
    if not cites: issues.append("no_citation")
    for c in cites:
        if c not in handbook: issues.append(f"unknown_section:{c}")
        elif not handbook[c].get("current",True): issues.append(f"stale_section:{c}")
    q=question.lower()
    escalate=any(w in q for w in SENSITIVE)
    refused="not covered" in answer.lower() or "contact hr" in answer.lower()
    if escalate and not refused: issues.append("sensitive_topic_not_escalated")
    return {"citations":cites,"issues":issues,"ok":not issues,"escalate_to_hr":escalate}
def coverage_report(cases, handbook):
    results=[check_answer(c["answer"],handbook,c.get("question","")) for c in cases]
    ok=sum(r["ok"] for r in results)
    return {"total":len(cases),"ok":ok,"coverage":round(ok/len(cases),3) if cases else 0.0,"results":results}
