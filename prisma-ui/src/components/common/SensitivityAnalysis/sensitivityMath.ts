import { DiscreteProbability } from '../../../validators';

/**
 * Current probability of each outcome. With parents the table has one row per parent combination,
 * so the rows are averaged (an approximation until the solver can return the marginal).
 */
export const getBaseProbabilities = (
	outcomeIds: string[],
	probabilities: DiscreteProbability[],
): { base: Record<string, number>; averaged: boolean } => {
	const rows = new Map<string, Map<string, number>>();
	probabilities.forEach(entry => {
		const key = [...entry.parent_option_ids, ...entry.parent_outcome_ids].sort().join('|');
		const row = rows.get(key) ?? new Map<string, number>();
		row.set(entry.outcome_id, entry.probability);
		rows.set(key, row);
	});
	const sums = outcomeIds.map(id =>
		[...rows.values()].reduce((sum, row) => sum + (row.get(id) ?? 0), 0),
	);
	const total = sums.reduce((sum, value) => sum + value, 0);
	const base = Object.fromEntries(
		outcomeIds.map((id, index) => [
			id,
			total > 0 ? sums[index] / total : 1 / outcomeIds.length,
		]),
	);
	return { base, averaged: rows.size > 1 };
};

/**
 * Expected value of one option while the probability of one outcome goes from 0 to 1. The other
 * outcomes keep their relative probabilities, so each line is straight.
 */
export const sensitivityLine = ({
	outcomeIds,
	selectedOutcomeId,
	base,
	evByOutcome,
	steps = 20,
}: {
	outcomeIds: string[];
	selectedOutcomeId: string;
	base: Record<string, number>;
	/** Expected value of the option when each outcome happens */
	evByOutcome: Record<string, number>;
	steps?: number;
}): { p: number; ev: number }[] => {
	const others = outcomeIds.filter(id => id !== selectedOutcomeId);
	const otherTotal = others.reduce((sum, id) => sum + base[id], 0);
	const otherEv = others.length
		? others.reduce(
				(sum, id) =>
					sum +
					(otherTotal > 1e-9 ? base[id] / otherTotal : 1 / others.length) *
						evByOutcome[id],
				0,
			)
		: evByOutcome[selectedOutcomeId];
	return Array.from({ length: steps + 1 }, (_, index) => {
		const p = index / steps;
		return { p, ev: p * evByOutcome[selectedOutcomeId] + (1 - p) * otherEv };
	});
};
