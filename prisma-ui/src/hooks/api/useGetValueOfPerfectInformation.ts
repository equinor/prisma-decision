import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { useSelectedProject } from '../../components/ProjectPage/ProjectContext';
import { ValueOfPerfectInformation } from '../../validators';
import { useHasInfluenceDiagramError } from '../useHasInfluenceDiagramError';
import { useInfluenceDiagramEvidence } from '../useInfluenceDiagramEvidence';
import { useInferenceMode } from '../useInferenceMode';

export const useGetValueOfPerfectInformation = (uncertaintyIssueId: string) => {
	const project = useSelectedProject();
	const { evidence } = useInfluenceDiagramEvidence();
	const { hasError } = useHasInfluenceDiagramError();
	const { enforceNoForgetting } = useInferenceMode();
	const query = useQuery({
		queryKey: [
			'solution',
			'valueOfPerfectInformation',
			project.id,
			evidence,
			enforceNoForgetting,
		],
		placeholderData: keepPreviousData,
		queryFn: async () => {
			const res = await apiClient.post<ValueOfPerfectInformation[]>(
				`/solvers/project/${project.id}/value_of_perfect_information`,
				{ evidence },
				{ params: { enforce_no_forgetting: enforceNoForgetting } },
			);
			return res.data;
		},
		retry: false,
		enabled: !hasError,
		meta: {
			errorMessage: 'Failed to calculate expected value of perfect information',
		},
	});
	return {
		...query,
		data: query.data?.find(item => item.uncertainty_issue_id === uncertaintyIssueId),
		unavailable: hasError,
	};
};
