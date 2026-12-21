import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { useHasInfluenceDiagramError } from '../useHasInfluenceDiagramError';
import { SolutionEvidenceResponse } from '../../validators';
import { useInferenceMode } from '../useInferenceMode';

export const useGetExpectedValue = (
	evidence: SolutionEvidenceResponse[],
	projectId?: string,
	allowEmptyStateIds?: boolean,
) => {
	const { hasError: hasValidationError } = useHasInfluenceDiagramError();
	const { enforceNoForgetting } = useInferenceMode();
	const hasEvidence = evidence.some(item => item.state_ids.length > 0);
	const runBaseEvidence = allowEmptyStateIds && evidence.length > 0;
	const { data, ...rest } = useQuery({
		queryKey: ['solution', projectId, evidence, enforceNoForgetting],
		placeholderData: keepPreviousData,
		queryFn: async () => {
			const res = await apiClient.post<SolutionEvidenceResponse[]>(
				`/solvers/project/${projectId}/with_evidence`,
				evidence,
				{ params: { enforce_no_forgetting: enforceNoForgetting } },
			);
			return res.data;
		},
		retry: false,
		enabled: !!projectId && (hasEvidence || runBaseEvidence) && !hasValidationError,
		meta: {
			errorMessage: 'Failed to fetch solutions with evidence',
		},
	});
	return { data, ...rest };
};
