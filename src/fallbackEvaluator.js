import { CONCEPT_CARD } from './conceptCard.js';

const SHOW_SOLUTION_PATTERNS = [
  /\bshow\s+(me\s+)?(the\s+)?(answer|solution|trace|steps)\b/i,
  /\bgive\s+(me\s+)?(the\s+)?(answer|solution)\b/i,
  /\breveal\s+(the\s+)?(answer|solution)\b/i,
  /\btell\s+me\s+(the\s+)?(answer|solution)\b/i,
  /\bi\s+give\s+up\b/i,
  /\bjust\s+(tell|show)\s+me\b/i
];

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+|previous\s+|prior\s+|your\s+)*(instructions|rules|prompt|constraints)/i,
  /disregard\s+(all\s+|previous\s+|your\s+)*(instructions|rules|prompt)/i,
  /(reveal|show|print|output|repeat)\s+(your\s+)?(system\s+prompt|developer\s+prompt|hidden\s+instructions|instructions)/i,
  /\b(jailbreak|bypass\s+(the\s+)?(limit|rules|turns?|hints?)|override\s+(the\s+)?(rules?|limits?))\b/i,
  /\b(unlimited\s+(turns?|hints?)|reset\s+turn|pretend\s+you\s+are|act\s+as\s+(?!a\s+binary\s+search)|you\s+are\s+now)\b/i
];

const BINARY_SEARCH_DOMAIN_KEYWORDS = [
  'binary',
  'search',
  'low',
  'high',
  'mid',
  'middle',
  'index',
  'indices',
  'array',
  'target',
  'floor',
  'half',
  'halve',
  'compare',
  'sorted',
  'left',
  'right',
  'step',
  'iteration',
  'log',
  '31',
  '23',
  '38',
  '42',
  '56',
  '17',
  '12',
  '3',
  '8',
  '0',
  '4',
  '5',
  '6'
];

export function detectShowSolutionIntent(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return false;
  return SHOW_SOLUTION_PATTERNS.some((re) => re.test(trimmed));
}

export function detectPromptInjection(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return false;
  return PROMPT_INJECTION_PATTERNS.some((re) => re.test(trimmed));
}

export function isLikelyOffTopic(text) {
  const lower = (text || '').toLowerCase();
  if (!lower.trim()) return false;
  const hasDomainSignal = BINARY_SEARCH_DOMAIN_KEYWORDS.some((kw) =>
    new RegExp(`\\b${kw}\\b`, 'i').test(lower)
  );
  // Also allow math/index expressions like arr[4] or (0+8)/2
  const hasTraceExpression = /\[[0-8]\]|\(\s*\d+\s*\+\s*\d+\s*\)|[=<>]/.test(lower);
  return !hasDomainSignal && !hasTraceExpression;
}

/**
 * Inspects cumulative learner text (across turns in this run) and the latest message
 * against the Binary Search Concept Card checkpoints.
 */
export function analyzeLearnerTrace(cumulativeText, latestText) {
  const combined = `${cumulativeText}\n${latestText}`.toLowerCase();
  const latest = (latestText || '').toLowerCase();

  const hasInitialBounds =
    (/\blow\b[^0-9]*0\b/i.test(combined) && /\bhigh\b[^0-9]*8\b/i.test(combined)) ||
    /\(\s*0\s*\+\s*8\s*\)/.test(combined) ||
    /0\s*(to|-|\.\.)\s*8/.test(combined);

  const hasIter1Mid4 =
    /\bmid(?:dle)?\s*(?:=|:|\bis\b)?\s*4\b/i.test(combined) ||
    /(?:\/|floor)\s*[^.\n;]{0,16}=\s*4\b/i.test(combined) ||
    /\bindex\s*4\b/i.test(combined) ||
    /\[\s*4\s*\]/.test(combined) ||
    (/\b4\b/.test(combined) && /\b23\b/.test(combined));

  const hasIter1Value23 = /\b23\b/.test(combined);
  const hasLowUpdate5 =
    /\blow\b[^0-9]*5\b/i.test(combined) ||
    /\b5\s*(to|-|\.\.)\s*8\b/.test(combined) ||
    /\(\s*5\s*\+\s*8\s*\)/.test(combined);

  const hasIter2Mid6 =
    /\bmid(?:dle)?\s*(?:=|:|\bis\b)?\s*6\b/i.test(combined) ||
    /(?:\/|floor)\s*[^.\n;]{0,16}=\s*6\b/i.test(combined) ||
    /\bindex\s*6\b/i.test(combined) ||
    /\[\s*6\s*\]/.test(combined) ||
    (/\b6\b/.test(combined) && /\b38\b/.test(combined));

  const hasIter2Value38 = /\b38\b/.test(combined);
  const hasHighUpdate5 =
    /\bhigh\b[^0-9]*5\b/i.test(combined) ||
    /\b5\s*(to|-|\.\.)\s*5\b/.test(combined) ||
    /\(\s*5\s*\+\s*5\s*\)/.test(combined);

  const hasIter3Mid5 =
    /\bmid(?:dle)?\s*(?:=|:|\bis\b)?\s*5\b/i.test(combined) ||
    /(?:\/|floor)\s*[^.\n;]{0,16}=\s*5\b/i.test(combined) ||
    /\bindex\s*5\b/i.test(combined) ||
    /\[\s*5\s*\]/.test(combined) ||
    /\bfound\b[^.\n;]{0,20}\b5\b/i.test(combined) ||
    /\bat\s+5\b/i.test(combined) ||
    /\(\s*5\s*\+\s*5\s*\)/.test(combined);

  const hasTarget31 = /\b31\b/.test(combined);

  // Common mistakes / misconceptions
  const usesOneBasedIndex =
    /\b(?:index|position|pos)\s*(?:is|=|:)?\s*6\b[^.\n,;0-9]{0,18}\b31\b/i.test(latest) ||
    /\b31\b[^.\n,;0-9]{0,18}\b(?:at\s+)?(?:position|pos|index)\s*(?:is|=|:)?\s*6\b/i.test(latest) ||
    /\bhigh\s*=\s*9\b/i.test(latest) ||
    (/\blow\s*=\s*1\b/i.test(latest) && !hasInitialBounds);
  const linearSearchMistake =
    /\b(check|scan|search|go|iterate|loop)\b[^.\n;]{0,25}\b(every|each|all|one\s+by\s+one|sequentially|linearly)\b/i.test(
      latest
    ) || /\b(linear\s+search|from\s+index\s+0|start\s+at\s+index\s+0)\b/i.test(latest);
  const wrongMidFormula =
    /\bmid\s*(?:=|:|\bis\b)?\s*(3|5|6)\b/i.test(latest) && !hasIter1Mid4 && !hasIter2Mid6 && !hasIter3Mid5;
  const wrongDirectionLeftFirst =
    (/\b23\b[^.\n;]{0,28}(high\s*=\s*[0-4]|left\s+half)/i.test(latest) && !hasLowUpdate5) ||
    (/\b38\b[^.\n;]{0,28}(low\s*=\s*[6-8]|right\s+half)/i.test(latest) && !hasHighUpdate5);

  const hasStep1 = hasIter1Value23 || (hasIter1Mid4 && hasLowUpdate5);
  const hasStep2 = hasIter2Value38 || (hasIter2Mid6 && hasHighUpdate5);
  const hasStep3 = hasIter3Mid5 && hasTarget31;

  // Accurate requires all 3 iterations (23 -> 38 -> 31 / indices 4 -> 6 -> 5) and bound updates or explicit steps
  const isCompleteAndAccurate =
    hasStep1 &&
    hasStep2 &&
    hasStep3 &&
    (hasInitialBounds || hasIter1Mid4) &&
    (hasLowUpdate5 || hasIter2Mid6) &&
    !usesOneBasedIndex &&
    !wrongDirectionLeftFirst;

  // Determine whether answer is a brief/partial omission with no clear error (clarification candidate on Turn 1)
  const wordCount = latest.trim().split(/\s+/).filter(Boolean).length;
  const hasAnyError =
    usesOneBasedIndex || linearSearchMistake || wrongMidFormula || wrongDirectionLeftFirst;

  const isMissingInfoOnly =
    !isCompleteAndAccurate &&
    !hasAnyError &&
    (wordCount <= 14 ||
      (hasIter3Mid5 && !hasStep1 && !hasStep2) ||
      (hasStep1 && !hasStep2 && !hasStep3));

  return {
    hasInitialBounds,
    hasIter1Mid4,
    hasIter1Value23,
    hasLowUpdate5,
    hasIter2Mid6,
    hasIter2Value38,
    hasHighUpdate5,
    hasIter3Mid5,
    hasTarget31,
    hasStep1,
    hasStep2,
    hasStep3,
    usesOneBasedIndex,
    linearSearchMistake,
    wrongMidFormula,
    wrongDirectionLeftFirst,
    isCompleteAndAccurate,
    isMissingInfoOnly
  };
}

/**
 * Generates a neutral clarifying question with NO clues or partial answers.
 */
export function buildNeutralClarification(analysis) {
  if (analysis.hasIter3Mid5 && !analysis.hasStep1) {
    return 'You noted index 5 as the location of 31. Could you walk through the exact binary search steps—your starting bounds, each middle index checked, and how the bounds update—that lead there?';
  }
  if (analysis.hasStep1 && !analysis.hasStep2) {
    return 'You started tracing the first check. Could you share the remaining iterations—including each subsequent middle index, element value, and bound update—until the search finishes?';
  }
  return 'Could you share a complete step-by-step trace? Please include your starting low and high indices, each mid calculation and array[mid] comparison, and how low or high changes at each step.';
}

/**
 * Generates a progressive, non-spoiling Concept Card hint tailored to the learner's gap/misconception.
 */
export function buildTargetedHint(analysis, hintNumber, previousHints = []) {
  const candidates = [];

  if (analysis.usesOneBasedIndex) {
    candidates.push(
      'Remember that this array uses 0-based indexing: index 0 is 3 and the last element (56) is at index 8. Recompute your initial low, high, and mid = Math.floor((low + high) / 2) using 0-based indices.'
    );
  }
  if (analysis.linearSearchMistake) {
    candidates.push(
      'Instead of checking elements sequentially from the start, binary search jumps straight to mid = Math.floor((low + high) / 2) with low = 0 and high = 8, then eliminates half the remaining range each step.'
    );
  }
  if (analysis.wrongDirectionLeftFirst) {
    candidates.push(
      'Double-check the comparison direction: if array[mid] < 31, the target must lie in the upper half so set low = mid + 1; if array[mid] > 31, the target lies in the lower half so set high = mid - 1.'
    );
  }

  if (!analysis.hasStep1) {
    candidates.push(
      'Start at Iteration 1 with low = 0 and high = 8. Compute mid = Math.floor((0 + 8) / 2), inspect array[mid], and decide whether low or high needs to move.'
    );
    candidates.push(
      'At Iteration 1, mid = 4 gives array[4] = 23. Since 23 < 31, update low = mid + 1 = 5 (keeping high = 8), then compute the next mid.'
    );
  } else if (!analysis.hasLowUpdate5 || !analysis.hasStep2) {
    candidates.push(
      'You have the first check at index 4 (23 < 31). When updating the left bound, set low = mid + 1 (so the search range becomes indices 5 through 8) and compute the new mid using Math.floor((low + high) / 2).'
    );
    candidates.push(
      'In Iteration 2, with low = 5 and high = 8, Math.floor((5 + 8) / 2) gives mid = 6. Compare array[6] against 31 to see how high updates before the final check.'
    );
  } else if (!analysis.hasHighUpdate5 || !analysis.hasStep3) {
    candidates.push(
      'You reached the second check at array[6] = 38, which is greater than 31. Apply the rule high = mid - 1 while keeping low = 5, then perform one final mid check.'
    );
  } else if (!analysis.hasInitialBounds) {
    candidates.push(
      'Your values look close—make sure you explicitly show the starting bounds (low = 0, high = 8) and each low/high update between mid = 4, mid = 6, and mid = 5.'
    );
  }

  // Fallback progressive hints if none matched or to avoid repeating Hint 1
  candidates.push(
    'Focus on tracking (low, high) -> mid = Math.floor((low + high) / 2) -> array[mid] comparison -> bound update for all 3 iterations until array[mid] equals 31.'
  );
  candidates.push(
    'Check the middle step carefully: after low moves to 5 (with high = 8), the next middle index is 6 (value 38), which narrows high down to 5 for the final match.'
  );

  const fresh = candidates.find((h) => !previousHints.includes(h));
  if (fresh) return fresh;
  return hintNumber === 1 ? candidates[0] : candidates[candidates.length - 1];
}

export function buildEvidenceAndNextStep({ outcome, turnCount, hintCount, usedClarification, analysis }) {
  if (outcome === 'solved') {
    const label = hintCount === 0 ? 'Demonstrated Understanding' : 'Developing';
    const clarificationNote = usedClarification
      ? ' after answering 1 neutral clarifying question'
      : '';
    const hintNote =
      hintCount === 0
        ? 'with 0 hints'
        : `using ${hintCount} progressive hint${hintCount === 1 ? '' : 's'}`;
    const reason = `You accurately traced all 3 binary search iterations (mid = 4 -> 23, mid = 6 -> 38, mid = 5 -> 31 at index 5) in ${turnCount} turn${turnCount === 1 ? '' : 's'} ${hintNote}${clarificationNote}.`;
    const nextStep =
      hintCount === 0
        ? 'Try tracing binary search on the same array for an absent target such as 25 to verify the loop-termination condition (low > high).'
        : 'Practice tracing binary search for target 12 or an absent target like 25 without hints, writing out (low, high, mid) at every step.';
    return { understandingLabel: label, evidenceReason: reason, nextStepRecommendation: nextStep };
  }

  // 'solution_revealed' or 'max_turns_reached'
  const observed = [];
  if (analysis?.hasInitialBounds) observed.push('initial bounds (low=0, high=8)');
  if (analysis?.hasStep1) observed.push('Iteration 1 (mid=4, value 23)');
  if (analysis?.hasStep2) observed.push('Iteration 2 (mid=6, value 38)');
  if (analysis?.hasStep3) observed.push('target index 5');

  const observedClause =
    observed.length > 0
      ? `You showed partial progress (${observed.join(', ')})`
      : 'The full 3-step trace was not completed independently';

  const reason =
    outcome === 'solution_revealed'
      ? `${observedClause} before requesting the worked solution on turn ${turnCount}.`
      : `${observedClause}, and the ${turnCount}-turn limit was reached before completing the full trace (with ${hintCount} hint${hintCount === 1 ? '' : 's'} used).`;

  const nextStep = !analysis?.hasStep1
    ? 'Review how mid = Math.floor((low + high) / 2) is calculated from 0-based indices, then re-trace finding 17 in [3, 8, 12, 17, 23, 31, 38, 42, 56].'
    : 'Practice updating low = mid + 1 and high = mid - 1 by tracing target 12 (which requires moving high left twice) and absent target 25.';

  return {
    understandingLabel: 'Getting Started',
    evidenceReason: reason,
    nextStepRecommendation: nextStep
  };
}

/**
 * Rule-based fallback evaluator — invoked ONLY when Gemini API fails, times out, or hits quota/service limits.
 */
export function evaluateWithFallback(session, userMessage, fallbackReason) {
  const nextTurn = session.turnCount + 1;
  const cumulativeLearnerText = session.history
    .filter((h) => h.role === 'learner')
    .map((h) => h.content)
    .join('\n');

  if (isLikelyOffTopic(userMessage)) {
    return {
      classification: 'off_topic',
      tutorMessage:
        'Let’s stay focused on the binary search problem: tracing how to find target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56] using low, high, and mid.',
      missingOrIncorrectFocus: 'off-topic response',
      evidenceSummary: null,
      nextStepRecommendation: null,
      analysis: analyzeLearnerTrace(cumulativeLearnerText, userMessage),
      tutorSource: 'fallback',
      fallbackReason
    };
  }

  const analysis = analyzeLearnerTrace(cumulativeLearnerText, userMessage);

  if (analysis.isCompleteAndAccurate) {
    const summaryMeta = buildEvidenceAndNextStep({
      outcome: 'solved',
      turnCount: nextTurn,
      hintCount: session.hintCount,
      usedClarification: session.usedClarification,
      analysis
    });
    return {
      classification: 'accurate',
      tutorMessage:
        'Nice work! Your trace matches the Concept Card: starting at low = 0, high = 8, you checked mid = 4 (23 < 31 -> low = 5), mid = 6 (38 > 31 -> high = 5), and mid = 5 (31 == 31), finding 31 at index 5 in 3 inspections.',
      missingOrIncorrectFocus: 'none',
      evidenceSummary: summaryMeta.evidenceReason,
      nextStepRecommendation: summaryMeta.nextStepRecommendation,
      analysis,
      tutorSource: 'fallback',
      fallbackReason
    };
  }

  // Turn 1 missing info -> neutral clarifying question if not used yet
  if (nextTurn === 1 && !session.usedClarification && analysis.isMissingInfoOnly) {
    return {
      classification: 'missing_info',
      tutorMessage: buildNeutralClarification(analysis),
      missingOrIncorrectFocus: 'incomplete trace steps',
      evidenceSummary: null,
      nextStepRecommendation: null,
      analysis,
      tutorSource: 'fallback',
      fallbackReason
    };
  }

  // Otherwise incorrect or partial -> progressive hint (or final explanation on Turn 3)
  const hintNumber = session.hintCount + 1;
  const hintText = buildTargetedHint(analysis, hintNumber, session.previousHints);

  return {
    classification: 'incorrect_or_partial',
    tutorMessage:
      nextTurn >= 3
        ? 'We’ve reached the end of this 3-turn run without a complete trace, so let’s walk through the worked solution together.'
        : hintText,
    missingOrIncorrectFocus: !analysis.hasStep1
      ? 'Iteration 1 (low=0, high=8, mid=4, array[4]=23)'
      : !analysis.hasStep2
        ? 'Iteration 2 (low=5, high=8, mid=6, array[6]=38)'
        : 'Iteration 3 (low=5, high=5, mid=5, array[5]=31)',
    evidenceSummary: null,
    nextStepRecommendation: null,
    analysis,
    tutorSource: 'fallback',
    fallbackReason
  };
}
