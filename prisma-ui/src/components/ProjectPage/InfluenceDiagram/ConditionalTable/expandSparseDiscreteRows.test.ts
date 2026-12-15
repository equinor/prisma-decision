import { expect, test } from 'vitest';
import { DiscreteProbabilityRow } from '../../../../validators';
import { existingIssue, project } from '../../../../test/issueFixtures';
import { expandSparseProbabilityRows } from './expandSparseDiscreteRows';

test('broadcasts an unconditional sparse row across a newly added parent dimension', () => {
	const { issue, parent } = createFixture();
	parent.decision.options.push({
		...structuredClone(parent.decision.options[0]),
		id: crypto.randomUUID(),
	});
	const outcomeId = issue.uncertainty.outcomes[0].id;
	const rows: DiscreteProbabilityRow[] = [
		{
			id: crypto.randomUUID(),
			project_id: project.id,
			uncertainty_id: issue.uncertainty.id,
			parent_option_ids: [],
			parent_outcome_ids: [],
			values: { [outcomeId]: 1 },
		},
	];

	const expanded = expandSparseProbabilityRows(issue, [parent], rows);

	expect(expanded).toHaveLength(2);
	expect(expanded.map(cell => cell.probability)).toEqual([1, 1]);
	expect(expanded.map(cell => cell.parent_option_ids[0])).toEqual(
		parent.decision.options.map(option => option.id),
	);
});

test('does not silently choose a row after a parent dimension is removed', () => {
	const { issue, parent } = createFixture();
	parent.decision.options.push({
		...structuredClone(parent.decision.options[0]),
		id: crypto.randomUUID(),
	});
	const outcomeId = issue.uncertainty.outcomes[0].id;
	const rows: DiscreteProbabilityRow[] = parent.decision.options.map((option, index) => ({
		id: crypto.randomUUID(),
		project_id: project.id,
		uncertainty_id: issue.uncertainty.id,
		parent_option_ids: [option.id],
		parent_outcome_ids: [],
		values: { [outcomeId]: index },
	}));

	const expanded = expandSparseProbabilityRows(issue, [], rows);

	expect(expanded).toHaveLength(1);
	expect(expanded[0].probability).toBe(0);
});

const createFixture = () => {
	const parent = existingIssue();
	parent.id = crypto.randomUUID();
	parent.type = 'Decision';
	parent.decision.id = crypto.randomUUID();
	parent.decision.issue_id = parent.id;
	parent.decision.options[0].id = crypto.randomUUID();
	parent.decision.options[0].decision_id = parent.decision.id;

	const issue = existingIssue();
	issue.id = crypto.randomUUID();
	issue.type = 'Uncertainty';
	issue.uncertainty.id = crypto.randomUUID();
	issue.uncertainty.issue_id = issue.id;
	issue.uncertainty.outcomes[0].id = crypto.randomUUID();
	issue.uncertainty.outcomes[0].uncertainty_id = issue.uncertainty.id;

	return { issue, parent };
};
