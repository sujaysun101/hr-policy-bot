"""Summarize differences between two handbook versions, section by section."""
import re
def _normalize(text):
    return re.sub(r"\s+", " ", str(text).strip().lower())
def diff_sections(old, new):
    """old/new: {section: text}. Return {added, removed, changed, unchanged} sorted section lists."""
    added = sorted(set(new) - set(old))
    removed = sorted(set(old) - set(new))
    changed, unchanged = [], []
    for section in sorted(set(old) & set(new)):
        (changed if _normalize(old[section]) != _normalize(new[section]) else unchanged).append(section)
    return {"added": added, "removed": removed, "changed": changed, "unchanged": unchanged}
def changed_word_counts(old, new):
    """For changed sections, map section -> (old_word_count, new_word_count)."""
    d = diff_sections(old, new)
    return {s: (len(str(old[s]).split()), len(str(new[s]).split())) for s in d["changed"]}
def summary(old, new):
    d = diff_sections(old, new)
    return (f"{len(d['added'])} added, {len(d['removed'])} removed, "
            f"{len(d['changed'])} changed, {len(d['unchanged'])} unchanged")
def needs_review(old, new):
    """Sections a human should re-check: anything added or changed."""
    d = diff_sections(old, new)
    return sorted(d["added"] + d["changed"])
