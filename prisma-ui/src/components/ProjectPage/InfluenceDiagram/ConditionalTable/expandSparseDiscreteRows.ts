import {
	DiscreteProbability,
	DiscreteProbabilityRow,
	DiscreteUtility,
	DiscreteUtilityRow,
	Edge,
	Issue,
} from '../../../../validators';
import { sortByCreatedAt } from '../../../../utils/sortByCreatedAt';
import { buildRowKey } from '../ProbabilityTable/utils';

const defaultValueMetricId = '288e0811-7ab6-5d24-b80c-9fa925b848a6';

type ParentCoordinate = {
	parent_option_ids: string[];
	parent_outcome_ids: string[];
};

export const getParentIssues = (issue: Issue, issues: Issue[], edges: Edge[]): Issue[] => {
	const parentIssueIds = new Set(
		edges
			.filter(edge => edge.head_issue_id === issue.id || edge.head_id === issue.node.id)
			.flatMap(edge => {
				if (edge.tail_issue_id) return [edge.tail_issue_id];
				const parent = issues.find(candidate => candidate.node.id === edge.tail_id);
				return parent ? [parent.id] : [];
			}),
	);
	return issues
		.filter(candidate => parentIssueIds.has(candidate.id))
		.filter(
			candidate =>
				(candidate.type === 'Uncertainty' && candidate.uncertainty.is_key) ||
				(candidate.type === 'Decision' && candidate.decision.type === 'Focus'),
		)
		.sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
};

export const expandSparseProbabilityRows = (
	issue: Issue,
	parentIssues: Issue[],
	rows: DiscreteProbabilityRow[],
): DiscreteProbability[] => {
	const rowsByKey = Map.groupBy(rows, row =>
		buildRowKey(row.parent_option_ids, row.parent_outcome_ids),
	);

	return buildParentCoordinates(parentIssues).flatMap(coordinate => {
		const rowKey = buildRowKey(coordinate.parent_option_ids, coordinate.parent_outcome_ids);
		const matchingRows = findMatchingRows(rows, rowsByKey, coordinate);
		return sortByCreatedAt(issue.uncertainty.outcomes).map(outcome => ({
			id: `${matchingRows[0]?.id ?? rowKey}:${outcome.id}`,
			outcome_id: outcome.id,
			uncertainty_id: issue.uncertainty.id,
			project_id: issue.project_id,
			parent_option_ids: coordinate.parent_option_ids,
			parent_outcome_ids: coordinate.parent_outcome_ids,
			probability:
				matchingRows
					.map(row => {
						const value = row.values?.[outcome.id];
						if (value !== undefined) return value;
						const legacyRow = row as unknown as {
							outcome_id?: string;
							probability?: number;
						};
						return legacyRow.outcome_id === outcome.id
							? legacyRow.probability
							: undefined;
					})
					.find(value => value !== undefined) ?? 0,
		}));
	});
};

export const expandSparseUtilityRows = (
	issue: Issue,
	parentIssues: Issue[],
	rows: DiscreteUtilityRow[],
): DiscreteUtility[] => {
	const rowsByKey = Map.groupBy(rows, row =>
		buildRowKey(row.parent_option_ids, row.parent_outcome_ids),
	);

	return buildParentCoordinates(parentIssues).map(coordinate => {
		const rowKey = buildRowKey(coordinate.parent_option_ids, coordinate.parent_outcome_ids);
		const matchingRows = findMatchingRows(rows, rowsByKey, coordinate);
		const row = matchingRows[0];
		return {
			id: `${row?.id ?? rowKey}:${defaultValueMetricId}`,
			utility_id: issue.utility.id,
			project_id: issue.project_id,
			value_metric_id: defaultValueMetricId,
			parent_option_ids: coordinate.parent_option_ids,
			parent_outcome_ids: coordinate.parent_outcome_ids,
			utility_value:
				row?.values?.[defaultValueMetricId] ??
				(row as unknown as { utility_value?: number } | undefined)?.utility_value ??
				0,
		};
	});
};

const buildParentCoordinates = (parentIssues: Issue[]): ParentCoordinate[] => {
	let coordinates: ParentCoordinate[] = [{ parent_option_ids: [], parent_outcome_ids: [] }];

	for (const issue of parentIssues) {
		if (issue.type === 'Decision') {
			coordinates = coordinates.flatMap(coordinate =>
				sortByCreatedAt(issue.decision.options).map(option => ({
					parent_option_ids: [...coordinate.parent_option_ids, option.id],
					parent_outcome_ids: coordinate.parent_outcome_ids,
				})),
			);
		}

		if (issue.type === 'Uncertainty') {
			coordinates = coordinates.flatMap(coordinate =>
				sortByCreatedAt(issue.uncertainty.outcomes).map(outcome => ({
					parent_option_ids: coordinate.parent_option_ids,
					parent_outcome_ids: [...coordinate.parent_outcome_ids, outcome.id],
				})),
			);
		}
	}

	return coordinates;
};

const findMatchingRows = <TRow extends ParentCoordinate>(
	rows: TRow[],
	rowsByKey: Map<string, TRow[]>,
	coordinate: ParentCoordinate,
): TRow[] => {
	const exactMatches = rowsByKey.get(
		buildRowKey(coordinate.parent_option_ids, coordinate.parent_outcome_ids),
	);
	if (exactMatches) return exactMatches;

	const outcomeIds = new Set(coordinate.parent_outcome_ids);
	const optionIds = new Set(coordinate.parent_option_ids);
	const candidates = rows
		.filter(
			row =>
				row.parent_outcome_ids.every(id => outcomeIds.has(id)) &&
				row.parent_option_ids.every(id => optionIds.has(id)),
		)
		.toSorted(
			(left, right) =>
				right.parent_outcome_ids.length +
				right.parent_option_ids.length -
				(left.parent_outcome_ids.length + left.parent_option_ids.length),
		);
	if (candidates.length === 0) return [];

	const coordinateSize =
		candidates[0].parent_outcome_ids.length + candidates[0].parent_option_ids.length;
	const mostSpecific = candidates.filter(
		row => row.parent_outcome_ids.length + row.parent_option_ids.length === coordinateSize,
	);
	const coordinateKeys = new Set(
		mostSpecific.map(row => buildRowKey(row.parent_option_ids, row.parent_outcome_ids)),
	);
	return coordinateKeys.size === 1 ? mostSpecific : [];
};
