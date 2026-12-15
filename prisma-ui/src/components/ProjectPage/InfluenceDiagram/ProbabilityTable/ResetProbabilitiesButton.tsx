import { Button } from '@equinor/eds-core-react';
import { useDeleteDiscreteProbabilities } from '../../../../hooks/api/useUpdateDiscreteProbabilities';
import { Issue } from '../../../../validators';
import { useProbablityTable } from './useProbablityTable';

export const ResetProbabilitiesButton = ({ issue }: { issue: Issue }) => {
	const { childOutcomes, sparseRows } = useProbablityTable(issue);
	const { mutate: deleteProbabilities, isPending } = useDeleteDiscreteProbabilities();
	if (!childOutcomes.length) return null;
	return (
		<Button
			variant='outlined'
			disabled={!sparseRows.length || isPending}
			onClick={() => deleteProbabilities(sparseRows.map(row => row.id))}
		>
			Reset all
		</Button>
	);
};
