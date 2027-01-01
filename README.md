# Ombud *(formerly `hr-policy-bot`)*

Handbook-locked HR policy Q&A desk with citation enforcement, payload limits, and automatic human escalation guards.

## Architecture (V2)

| Layer | Technology | Location |
|---|---|---|
| **Escalation & Citation Guard** | Python 3.13 | `services/guard/policy_guard.py` |
| **Policy Utilities** | Python 3.13 (`citation_coverage`, `policy_diff`, `policy_log`) | `tools/` |
| **Database** | Standalone PostgreSQL 17 + `pgvector` | `db/schema.sql` |
| **Web Frontend** | Next.js + Tailwind CSS | `src/` |
| **Infra & Monitoring** | Terraform, Prometheus config, k6 smoke test | `infra/`, `monitoring/`, `loadtest/` |

## Verification

```bash
python -B -m unittest discover -s tests -p "test_policy_guard.py"
```
