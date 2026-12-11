import { useQuery } from '@tanstack/react-query';
import { DecisionPath, fetchDecisionTree } from '../../../hooks/api/useGetDecisionTree';
import { fetchSolutionTree } from '../../../hooks/api/useGetSolutionTree';
import { useHasInfluenceDiagramError } from '../../../hooks/useHasInfluenceDiagramError';
import { collectUnloadedPaths, fromApiTree, TreeKind } from './model/treeModel';

// Stop opening paths beyond this; very large trees stay partly loaded
const PATH_LIMIT = 3000;

/**
 * Loads the whole tree in the background, one level per request, as the API only returns
 * the paths it is asked for. Stand-in for an API that can report totals up front.
 */
export const useFullTree = (projectId: string, kind: TreeKind) => {
	const { hasError } = useHasInfluenceDiagramError();
	return useQuery({
		// Under 'decisionTree' so mutations that invalidate the trees also refresh this
		queryKey: ['decisionTree', 'full', kind, projectId],
		enabled: !hasError,
		retry: false,
		staleTime: 60_000,
		queryFn: async () => {
			const fetchTree = kind === 'solution' ? fetchSolutionTree : fetchDecisionTree;
			let paths: DecisionPath[] = [];
			for (;;) {
				const tree = await fetchTree(projectId, paths);
				const missing = collectUnloadedPaths(fromApiTree(tree, []));
				if (missing.length === 0) return { tree, complete: true };
				if (paths.length + missing.length > PATH_LIMIT) return { tree, complete: false };
				paths = [...paths, ...missing];
			}
		},
	});
};
