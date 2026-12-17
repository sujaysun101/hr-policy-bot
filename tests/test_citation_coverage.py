import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","tools"))
from citation_coverage import *
HB={"4.2":{"current":True},"3.1":{"current":False}}
def test_good_citation():
    assert check_answer("You get 15 days [Section 4.2].",HB,"pto?")["ok"]
def test_missing_and_stale():
    assert "no_citation" in check_answer("15 days.",HB)["issues"]
    assert "stale_section:3.1" in check_answer("x [Section 3.1]",HB)["issues"]
def test_sensitive_escalation():
    r=check_answer("Here is the rule [Section 4.2].",HB,"can I be fired during leave?")
    assert r["escalate_to_hr"] and not r["ok"]
    assert check_answer("This is not covered, contact HR [Section 4.2].",HB,"termination?")["ok"]
def test_report():
    assert coverage_report([{"answer":"a [Section 4.2]"},{"answer":"b"}],HB)["coverage"]==0.5
