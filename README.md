# LeaseBench (Preview)

**LeaseBench** is a deterministic evaluation benchmark measuring whether frontier AI models and agents can accurately audit complex, multi-document residential lease packets (30–60+ pages combining base leases, statutory disclosures, addenda, and rent-roll ledgers) against real-world legal, visual, and financial compliance rules.

> **Status:** Public preview containing the deterministic verifier engine, schema, and 100% synthetic sample tasks (zero PII, zero client data). Full benchmark release (200 tasks: 50 public dev / 150 private Kaggle holdout) is proposed under the Kaggle Benchmark Fund.

## Why Frontier Models Fail Here

Real residential lease packets combine dense contract prose, visual PDF form controls (checkboxes, initials, signer-role assignments), and structured financial ledgers. Current frontier models fail systematically on four recurring error classes:

1. **Visual & E-Signature Role Traps:** Missing checkboxes assigned to the wrong signer role (e.g., tenant acknowledgment boxes locked to `internal_staff`) or mutually exclusive Yes/No checkboxes both marked `required: true` (making a document impossible to sign).
2. **Statutory Trigger Omissions:** Failing to cross-reference property metadata (e.g., `yearBuilt < 1978`) against attached addenda to catch a missing federal Lead-Based Paint disclosure.
3. **Cross-Document Financial Contradictions:** Approving packets where an Animal Addendum specifies monthly pet rent or deposits that do not match the move-in ledger or base lease summary.
4. **False-Positive Over-Flagging:** Hallucinating compliance defects on clean, compliant packets when prompted to audit strictly.

## Repository Structure

- `src/verifier.mjs` — Deterministic compliance verifier, e-signature checkbox guardrail validator, and submission scorer (precision, recall, F1, exact verdict match).
- `tasks/` — 100% synthetic sample tasks covering statutory omissions, cross-document financial contradictions, e-signature role traps, and clean true-negative packets.
- `test/verifier.test.mjs` — Runnable unit tests demonstrating deterministic grading on both passing and failing model outputs.

## Quickstart

Requires Node.js 20+ (zero external dependencies):

```bash
npm test
```

## Planned Full Benchmark Split

- **Total tasks:** 200
- **Public development split:** 50 tasks (25%)
- **Private holdout split:** 150 tasks (75%, hosted exclusively on Kaggle)
- **Privacy:** 100% synthetic and anonymized documents; zero PII or PHI.
