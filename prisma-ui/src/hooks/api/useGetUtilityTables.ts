import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiClient } from '../../api';
import { showErrorToast } from '../../components/ShowToast';
import {
	expandSparseUtilityRows,
	getParentIssues,
} from '../../components/ProjectPage/InfluenceDiagram/ConditionalTable/expandSparseDiscreteRows';
import { DiscreteUtilityRow, UtilityTable } from '../../validators';
import { useGetEdges } from './useGetEdges';
import { useGetIssues } from './useGetIssues';

const defaultRows: DiscreteUtilityRow[] = [];

export const useGetUtilityTables = () => {
	const { issues } = useGetIssues();
	const { edges } = useGetEdges();
	const { data: rows = defaultRows, ...rest } = useQuery({
		queryKey: ['utilityTables'],
		queryFn: async () => {
			try {
				const response = await apiClient.get<DiscreteUtilityRow[]>('/discrete_utilities');
				return response.data;
			} catch {
				showErrorToast('Failed to fetch utility tables');
			}
		},
	});
	const data = useMemo<UtilityTable[]>(
		() =>
			issues
				.filter(issue => issue.type === 'Utility')
				.map(issue => ({
					issue_id: issue.id,
					discrete_utilities: expandSparseUtilityRows(
						issue,
						getParentIssues(issue, issues, edges),
						rows.filter(row => row.utility_id === issue.utility.id),
					),
				})),
		[edges, issues, rows],
	);
	return { data, rows, ...rest };
};
