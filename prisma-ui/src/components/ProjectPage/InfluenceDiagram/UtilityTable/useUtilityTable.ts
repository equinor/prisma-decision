import { useGetUtilityTables } from '../../../../hooks/api/useGetUtilityTables';
import { useSelectedProjectIssues } from '../../../../hooks/useSelectedProjectIssues';
import { Issue } from '../../../../validators';
import { getDiscreteValueRows } from '../ConditionalTable/getDiscreteValueRows';

export const useUtilityTable = (issue: Issue) => {
	const issues = useSelectedProjectIssues();
	const { data, rows } = useGetUtilityTables();
	const discreteUtilities = data.find(pt => pt.issue_id === issue.id)?.discrete_utilities || [];
	return {
		sparseRows: rows.filter(row => row.utility_id === issue.utility.id),
		...getDiscreteValueRows(discreteUtilities, issues),
	};
};
