import unittest

from services.guard.policy_guard import MAX_QUESTION_CHARS, evaluate_policy_query


class PolicyGuardTests(unittest.TestCase):
    def test_rejects_oversized_payload(self) -> None:
        res = evaluate_policy_query("a" * (MAX_QUESTION_CHARS + 1), ["sec-1.2"])
        self.assertFalse(res["allowed"])
        self.assertEqual(res["reason"], "payload_too_large")

    def test_escalates_sensitive_hr_topics(self) -> None:
        res = evaluate_policy_query("What should I do about a harassment complaint?", ["sec-4.1"])
        self.assertTrue(res["escalate"])

    def test_escalates_when_no_citation(self) -> None:
        res = evaluate_policy_query("What is the PTO rollover limit?", [])
        self.assertTrue(res["escalate"])
        self.assertEqual(res["matched_term"], "no_handbook_citation")

    def test_allows_cited_standard_query(self) -> None:
        res = evaluate_policy_query("How many floating holidays do full-time staff get?", ["handbook-p12"])
        self.assertTrue(res["allowed"])
        self.assertFalse(res["escalate"])


if __name__ == "__main__":
    unittest.main()
