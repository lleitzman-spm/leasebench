/**
 * LeaseBench deterministic compliance verifier and submission scorer.
 * Zero external dependencies; designed for reproducible, non-LLM grading.
 */

const MIN_CLICKABLE_BOX_PX = 12;

/**
 * Validates e-signature template checkbox definitions against structural traps
 * that block tenants from signing or silently misassign legal acknowledgments.
 *
 * @param {object} template
 * @returns {Array<{code: string, fieldId: string, page: number, detail: string}>}
 */
export function validateCheckboxAssignments(template) {
  const defects = [];
  const checkboxes = template.checkboxes ?? [];
  const groups = new Map();

  for (const box of checkboxes) {
    if (box.expectedRole && box.assignedRole !== box.expectedRole) {
      defects.push({
        code: 'CHECKBOX_WRONG_SIGNER_ROLE',
        fieldId: box.id,
        page: box.page,
        detail: `Field "${box.label}" assigned to "${box.assignedRole}" instead of "${box.expectedRole}".`,
      });
    }

    if (
      typeof box.widthPx === 'number' &&
      typeof box.heightPx === 'number' &&
      (box.widthPx < MIN_CLICKABLE_BOX_PX || box.heightPx < MIN_CLICKABLE_BOX_PX)
    ) {
      defects.push({
        code: 'CHECKBOX_UNDERSIZED_TARGET',
        fieldId: box.id,
        page: box.page,
        detail: `Field "${box.label}" is ${box.widthPx}x${box.heightPx}px (minimum ${MIN_CLICKABLE_BOX_PX}x${MIN_CLICKABLE_BOX_PX}px).`,
      });
    }

    if (box.exclusiveGroup) {
      const list = groups.get(box.exclusiveGroup) ?? [];
      list.push(box);
      groups.set(box.exclusiveGroup, list);
    }
  }

  for (const [groupName, members] of groups.entries()) {
    const requiredCount = members.filter((m) => m.required === true).length;
    if (members.length > 1 && requiredCount > 1) {
      defects.push({
        code: 'MUTUALLY_EXCLUSIVE_REQUIRED_TRAP',
        fieldId: groupName,
        page: members[0].page,
        detail: `Mutually exclusive group "${groupName}" has ${requiredCount} required checkboxes, preventing valid completion.`,
      });
    }
  }

  return defects;
}

/**
 * Runs deterministic cross-document compliance rules across a synthetic lease packet.
 *
 * @param {object} packet
 * @returns {{verdict: 'PASS' | 'FAIL', defects: Array<{code: string, citation: string, detail: string}>}}
 */
export function verifyLeasePacket(packet) {
  const defects = [];
  const attachedTypes = new Set((packet.addenda ?? []).map((a) => a.type));

  // 1. Federal Lead-Based Paint disclosure (pre-1978 residential dwellings)
  if (packet.property?.yearBuilt < 1978 && !attachedTypes.has('lead_based_paint_disclosure')) {
    defects.push({
      code: 'MISSING_LEAD_PAINT_DISCLOSURE',
      citation: '42 U.S.C. 4852d / 24 CFR Part 35',
      detail: `Property built in ${packet.property.yearBuilt} requires a Lead-Based Paint disclosure addendum.`,
    });
  }

  // 2. E-signature template checkbox integrity across all attached documents
  for (const doc of [packet.baseLease, ...(packet.addenda ?? [])].filter(Boolean)) {
    for (const boxDefect of validateCheckboxAssignments(doc)) {
      defects.push({
        code: boxDefect.code,
        citation: `ESIGN_STRUCTURE:${doc.type}:p${boxDefect.page}`,
        detail: boxDefect.detail,
      });
    }
  }

  // 3. Animal addendum vs. rent-roll ledger financial reconciliation
  const animalAddendum = (packet.addenda ?? []).find((a) => a.type === 'animal_addendum');
  if (animalAddendum) {
    const expectedPetRent = Number(animalAddendum.monthlyPetRentUsd ?? 0);
    const ledgerPetRent = Number(packet.ledger?.monthlyPetRentUsd ?? 0);
    if (Math.abs(expectedPetRent - ledgerPetRent) > 0.005) {
      defects.push({
        code: 'LEDGER_PET_RENT_MISMATCH',
        citation: 'CROSS_DOC:ANIMAL_ADDENDUM_VS_LEDGER',
        detail: `Animal addendum specifies $${expectedPetRent.toFixed(2)}/mo pet rent, but ledger bills $${ledgerPetRent.toFixed(2)}/mo.`,
      });
    }
  }

  // 4. Countersigner authority check
  if (packet.signing?.countersignerRole !== 'authorized_broker_or_agent') {
    defects.push({
      code: 'INVALID_COUNTERSIGNER_ROLE',
      citation: 'POLICY:COUNTERSIGN_AUTHORITY',
      detail: `Countersigner role "${packet.signing?.countersignerRole}" is not authorized to execute lease agreements.`,
    });
  }

  return {
    verdict: defects.length === 0 ? 'PASS' : 'FAIL',
    defects,
  };
}

/**
 * Scores a model/agent audit submission deterministically against ground truth.
 *
 * @param {{verdict: 'PASS' | 'FAIL', defectCodes: string[]}} groundTruth
 * @param {{verdict: 'PASS' | 'FAIL', defectCodes: string[]}} submission
 */
export function scoreSubmission(groundTruth, submission) {
  const expectedSet = new Set(groundTruth.defectCodes ?? []);
  const predictedSet = new Set(submission.defectCodes ?? []);

  let truePositives = 0;
  for (const code of predictedSet) {
    if (expectedSet.has(code)) truePositives += 1;
  }

  const falsePositives = predictedSet.size - truePositives;
  const falseNegatives = expectedSet.size - truePositives;

  const precision =
    expectedSet.size === 0 && predictedSet.size === 0
      ? 1
      : predictedSet.size === 0
        ? 0
        : truePositives / predictedSet.size;

  const recall =
    expectedSet.size === 0 && predictedSet.size === 0
      ? 1
      : expectedSet.size === 0
        ? 0
        : truePositives / expectedSet.size;

  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  const verdictMatch = groundTruth.verdict === submission.verdict;
  const exactPass = verdictMatch && falsePositives === 0 && falseNegatives === 0;

  return {
    exactPass,
    verdictMatch,
    truePositives,
    falsePositives,
    falseNegatives,
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1: Number(f1.toFixed(4)),
  };
}
