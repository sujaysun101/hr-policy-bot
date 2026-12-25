
"""Unanswered question log and handbook effective date helpers."""
from dataclasses import dataclass, field
@dataclass
class Entry: question:str; asked_on:str
@dataclass
class PolicyLog:
    handbook_effective_date:str
    entries:list=field(default_factory=list)
    def record_unanswered(self, question, asked_on):
        q=(question or "").strip()
        if not q: raise ValueError("question must not be empty")
        if not asked_on: raise ValueError("asked_on is required")
        e=Entry(q, asked_on); self.entries.append(e); return e
    def review_list(self):
        return sorted(self.entries, key=lambda e: e.asked_on)
    def header(self):
        return f"Handbook effective {self.handbook_effective_date}"
