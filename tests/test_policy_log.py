
import unittest,sys; sys.path.insert(0,"tools")
from policy_log import PolicyLog
class T(unittest.TestCase):
 def test_records_and_sorts(self):
  log=PolicyLog("2026-01-01"); log.record_unanswered("What is the leave policy?","2026-02-02"); log.record_unanswered("Remote days?","2026-01-15")
  self.assertEqual([e.asked_on for e in log.review_list()],["2026-01-15","2026-02-02"])
 def test_rejects_empty(self):
  with self.assertRaises(ValueError): PolicyLog("2026-01-01").record_unanswered("  ","2026-01-01")
 def test_header(self):
  self.assertIn("2026-01-01", PolicyLog("2026-01-01").header())
if __name__=="__main__": unittest.main()
