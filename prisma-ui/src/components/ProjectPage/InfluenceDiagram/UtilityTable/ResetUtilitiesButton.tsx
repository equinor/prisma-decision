import { Button } from '@equinor/eds-core-react';
import { useDeleteDiscreteUtilities } from '../../../../hooks/api/useUpdateDiscreteUtilities';
import { Issue } from '../../../../validators';
import { useUtilityTable } from './useUtilityTable';

export const ResetUtilitiesButton = ({ issue }: { issue: Issue }) => {
	const { sparseRows } = useUtilityTable(issue);
	const { mutate: deleteUtilities, isPending } = useDeleteDiscreteUtilities();
	return (
		<Button
			variant='outlined'
			disabled={!sparseRows.length || isPending}
			onClick={() => deleteUtilities(sparseRows.map(row => row.id))}
		>
			Reset all
		</Button>
	);
};
