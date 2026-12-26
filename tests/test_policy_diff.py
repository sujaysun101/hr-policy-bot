import sys; sys.path.insert(0, "tools")
from policy_diff import diff_sections, changed_word_counts, summary, needs_review
OLD = {"pto": "Staff get 15 days of PTO.", "remote": "Work from home Fridays.", "old_rule": "Fax timesheets weekly."}
NEW = {"pto": "Staff get 18 days of PTO.", "remote": "Work  from   home Fridays.", "conduct": "Be kind."}
def test_diff_ignores_whitespace_only_changes():
    d = diff_sections(OLD, NEW)
    assert d["added"] == ["conduct"]
    assert d["removed"] == ["old_rule"]
    assert d["changed"] == ["pto"]
    assert d["unchanged"] == ["remote"]
def test_word_counts_and_summary():
    assert changed_word_counts(OLD, NEW) == {"pto": (6, 6)}
    assert summary(OLD, NEW) == "1 added, 1 removed, 1 changed, 1 unchanged"
def test_needs_review():
    assert needs_review(OLD, NEW) == ["conduct", "pto"]
    assert needs_review(OLD, OLD) == []
