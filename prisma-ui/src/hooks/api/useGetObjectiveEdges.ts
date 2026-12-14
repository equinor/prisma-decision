import { QueryClient, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { ObjectiveEdge } from '../../validators';

const defaultObjectiveEdges: ObjectiveEdge[] = [];

export const objectiveEdgesQueryKey = ['objective_edges'];

/**
 * The server deletes an objective's edges when the objective is deleted or changes type.
 * Mirrors that in the cache so edges never point at missing objectives or invalid levels.
 * Returns the previous edges for rollback.
 */
export const removeCachedEdgesOf = async (queryClient: QueryClient, objectiveIds: string[]) => {
	await queryClient.cancelQueries({ queryKey: objectiveEdgesQueryKey });
	const previousEdges = queryClient.getQueryData<ObjectiveEdge[]>(objectiveEdgesQueryKey);
	if (objectiveIds.length > 0) {
		queryClient.setQueryData<ObjectiveEdge[]>(objectiveEdgesQueryKey, edges =>
			edges?.filter(
				edge =>
					!objectiveIds.includes(edge.parent_objective_id) &&
					!objectiveIds.includes(edge.child_objective_id),
			),
		);
	}
	return previousEdges;
};

export const useGetObjectiveEdges = () => {
	const { data: objectiveEdges = defaultObjectiveEdges, ...rest } = useQuery({
		queryKey: objectiveEdgesQueryKey,
		queryFn: async () => {
			const res = await apiClient.get<ObjectiveEdge[]>('/objective-edges');
			return res.data;
		},
		meta: {
			errorMessage: 'Failed to fetch objective links',
		},
	});
	return {
		objectiveEdges,
		...rest,
	};
};
