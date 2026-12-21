import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { apiClient } from '../../api';
import { useHasInfluenceDiagramError } from '../useHasInfluenceDiagramError';
import { DecisionTree } from './useGetDecisionTree';
import { useInferenceMode } from '../useInferenceMode';

export type DecisionPath = string[];

export const getSolutionTreeQueryKey = (
	projectId: string,
	paths: DecisionPath[] = [],
	enforceNoForgetting = false,
) => ['decisionTree', 'solution', projectId, paths, enforceNoForgetting] as const;

export const fetchSolutionTree = async (
	projectId: string,
	paths: DecisionPath[],
	enforceNoForgetting = false,
) => {
	const res = await apiClient.post<DecisionTree>(
		`solvers/project/${projectId}/partial_decision_tree/v3`,
		paths,
		{ params: { enforce_no_forgetting: enforceNoForgetting } },
	);
	return res.data;
};
export const useGetSolutionTree = (projectId: string, paths: DecisionPath[] = []) => {
	const { hasError: hasValidationError } = useHasInfluenceDiagramError();
	const { enforceNoForgetting } = useInferenceMode();
	const { data, ...rest } = useQuery({
		queryKey: getSolutionTreeQueryKey(projectId, paths, enforceNoForgetting),
		placeholderData: keepPreviousData,
		queryFn: async () => fetchSolutionTree(projectId!, paths, enforceNoForgetting),
		retry: false,
		enabled: !!projectId && !hasValidationError,
		meta: {
			errorMessage: 'Failed to fetch solution tree',
		},
	});
	return { data, ...rest };
};

export const usePrefetchSolutionTree = () => {
	const queryClient = useQueryClient();
	const { hasError: hasValidationError } = useHasInfluenceDiagramError();
	const { enforceNoForgetting } = useInferenceMode();
	return useCallback(
		(projectId: string | undefined, paths: DecisionPath[]) => {
			if (!projectId || hasValidationError) {
				return;
			}
			const queryKey = getSolutionTreeQueryKey(projectId, paths, enforceNoForgetting);
			const queryState = queryClient.getQueryState(queryKey);

			if (queryState?.fetchStatus === 'fetching' || queryClient.getQueryData(queryKey)) {
				return;
			}

			queryClient.prefetchQuery({
				queryKey,
				queryFn: () => fetchSolutionTree(projectId, paths, enforceNoForgetting),
				retry: false,
				meta: {
					errorMessage: 'Failed to fetch solution tree',
				},
			});
		},
		[enforceNoForgetting, hasValidationError, queryClient],
	);
};
