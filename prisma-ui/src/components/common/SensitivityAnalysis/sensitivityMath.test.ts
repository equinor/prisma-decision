import { describe, expect, it } from 'vitest';
import { DiscreteProbability } from '../../../validators';
import { getBaseProbabilities, sensitivityLine } from './sensitivityMath';

const entry = (outcome_id: string, probability: number, parent_outcome_ids: string[] = []) =>
	({
		outcome_id,
		probability,
		parent_option_ids: [],
		parent_outcome_ids,
	}) as unknown as DiscreteProbability;

describe('getBaseProbabilities', () => {
	it('averages the rows of a table with parents', () => {
		const { base, averaged } = getBaseProbabilities(
			['a', 'b'],
			[
				entry('a', 0.2, ['x']),
				entry('b', 0.8, ['x']),
				entry('a', 0.6, ['y']),
				entry('b', 0.4, ['y']),
			],
		);
		expect(base.a).toBeCloseTo(0.4);
		expect(base.b).toBeCloseTo(0.6);
		expect(averaged).toBe(true);
	});

	it('falls back to equal probabilities without a table', () => {
		expect(getBaseProbabilities(['a', 'b'], []).base).toEqual({ a: 0.5, b: 0.5 });
	});
});

describe('sensitivityLine', () => {
	it('keeps the other outcomes in proportion and matches the current EV at the current probability', () => {
		const base = { a: 0.5, b: 0.3, c: 0.2 };
		const evByOutcome = { a: 100, b: 0, c: 50 };
		const line = sensitivityLine({
			outcomeIds: ['a', 'b', 'c'],
			selectedOutcomeId: 'a',
			base,
			evByOutcome,
			steps: 10,
		});
		expect(line[0]).toEqual({ p: 0, ev: 20 });
		expect(line[10].ev).toBe(100);
		expect(line[5].ev).toBeCloseTo(0.5 * 100 + 0.3 * 0 + 0.2 * 50);
	});
});
