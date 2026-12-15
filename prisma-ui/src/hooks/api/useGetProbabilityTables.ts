import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiClient } from '../../api';
import { showErrorToast } from '../../components/ShowToast';
import {
	expandSparseProbabilityRows,
	getParentIssues,
} from '../../components/ProjectPage/InfluenceDiagram/ConditionalTable/expandSparseDiscreteRows';
import { DiscreteProbabilityRow, ProbabilityTable } from '../../validators';
import { useGetEdges } from './useGetEdges';
import { useGetIssues } from './useGetIssues';

const defaultRows: DiscreteProbabilityRow[] = [];

export const useGetProbabilityTables = () => {
	const { issues } = useGetIssues();
	const { edges } = useGetEdges();
	const { data: rows = defaultRows, ...rest } = useQuery({
		queryKey: ['probabilityTables'],
		queryFn: async () => {
			try {
				const response =
					await apiClient.get<DiscreteProbabilityRow[]>('/discrete_probabilities');
				return response.data;
			} catch {
				showErrorToast('Failed to fetch probability tables');
			}
		},
	});
	const data = useMemo<ProbabilityTable[]>(
		() =>
			issues
				.filter(issue => issue.type === 'Uncertainty')
				.map(issue => ({
					issue_id: issue.id,
					discrete_probabilities: expandSparseProbabilityRows(
						issue,
						getParentIssues(issue, issues, edges),
						rows.filter(row => row.uncertainty_id === issue.uncertainty.id),
					),
				})),
		[edges, issues, rows],
	);
	return { data, rows, ...rest };
};
