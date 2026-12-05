/**
 * Single Source of Truth: Binary Search Concept Card.
 * All evaluation, hints, explanations, and worked solutions are strictly grounded here.
 */

export const CONCEPT_CARD = Object.freeze({
  id: 'binary-search-31',
  title: 'Binary Search Trace',
  array: Object.freeze([3, 8, 12, 17, 23, 31, 38, 42, 56]),
  target: 31,
  initialLow: 0,
  initialHigh: 8,
  rules: Object.freeze([
    'Start with low = 0 and high = 8 (0-based indices).',
    'Compute mid = Math.floor((low + high) / 2).',
    'Compare array[mid] with target: if equal, found; if array[mid] < target, set low = mid + 1; if array[mid] > target, set high = mid - 1.',
    'Repeat while low <= high; if low > high, target is absent.',
    'Time complexity: O(log n), iterative auxiliary space: O(1).'
  ]),
  complexity: Object.freeze({
    time: 'O(log n)',
    space: 'O(1)'
  }),
  referenceTrace: Object.freeze([
    Object.freeze({
      iteration: 1,
      low: 0,
      high: 8,
      mid: 4,
      value: 23,
      comparison: 'array[4] = 23 < 31 (31 > 23)',
      update: 'low = 5 (keep high = 8)'
    }),
    Object.freeze({
      iteration: 2,
      low: 5,
      high: 8,
      mid: 6,
      value: 38,
      comparison: 'array[6] = 38 > 31 (31 < 38)',
      update: 'high = 5 (keep low = 5)'
    }),
    Object.freeze({
      iteration: 3,
      low: 5,
      high: 5,
      mid: 5,
      value: 31,
      comparison: 'array[5] = 31 == 31',
      update: 'Found target 31 at index 5'
    })
  ]),
  summaryStats: Object.freeze({
    target: 31,
    foundIndex: 5,
    inspectedCount: 3,
    inspectedValues: Object.freeze([23, 38, 31]),
    inspectedIndices: Object.freeze([4, 6, 5])
  })
});

/**
 * Returns the public problem card shown to the learner at all times (never leaks solution trace).
 */
export function getPublicProblemCard() {
  return {
    title: CONCEPT_CARD.title,
    array: [...CONCEPT_CARD.array],
    target: CONCEPT_CARD.target,
    rules: [...CONCEPT_CARD.rules],
    prompt:
      'Trace binary search on the sorted array [3, 8, 12, 17, 23, 31, 38, 42, 56] to find target 31. Show your starting low and high, each mid calculation and array[mid] comparison, how the bounds update, and the final index.'
  };
}

/**
 * Returns the canonical worked solution & concise explanation grounded in the Concept Card.
 */
export function getWorkedSolutionText() {
  return [
    'Worked Solution (Binary Search for target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]):',
    '• Iteration 1: low = 0, high = 8 → mid = Math.floor((0 + 8) / 2) = 4. array[4] = 23. Since 31 > 23 (array[4] < 31), discard the left half by setting low = 5.',
    '• Iteration 2: low = 5, high = 8 → mid = Math.floor((5 + 8) / 2) = 6. array[6] = 38. Since 31 < 38 (array[6] > 31), discard the right half by setting high = 5.',
    '• Iteration 3: low = 5, high = 5 → mid = Math.floor((5 + 5) / 2) = 5. array[5] = 31. Target 31 is found at index 5.',
    'Summary stats: Target 31 found at index 5 with 3 middle elements inspected (23, 38, 31). Complexity: O(log n) time, O(1) iterative auxiliary space.'
  ].join('\n');
}

/**
 * Returns structured Concept Card text for inclusion in the server-side Gemini prompt.
 */
export function getConceptCardPromptBlock() {
  return `SOURCE OF TRUTH — BINARY SEARCH CONCEPT CARD:
- Sorted array (0-based index, ascending order, distinct elements): [3, 8, 12, 17, 23, 31, 38, 42, 56]
  Index map: 0->3, 1->8, 2->12, 3->17, 4->23, 5->31, 6->38, 7->42, 8->56
- Target element: 31
- Rules:
  * Start with low = 0 and high = 8.
  * Compute mid = Math.floor((low + high) / 2).
  * Compare array[mid] with target: if equal, found; if array[mid] < target, set low = mid + 1; if array[mid] > target, set high = mid - 1.
  * Repeat while low <= high; if low > high, target is absent.
  * Time complexity: O(log n), iterative auxiliary space: O(1).
- Expected reference trace for target 31:
  * Iteration 1: low = 0, high = 8, mid = 4, array[4] = 23 -> 31 > 23, set low = 5.
  * Iteration 2: low = 5, high = 8, mid = 6, array[6] = 38 -> 31 < 38, set high = 5.
  * Iteration 3: low = 5, high = 5, mid = 5, array[5] = 31 -> found at index 5.
  * Summary stats: target 31, found at index 5, 3 middle elements inspected (23, 38, 31).`;
}
