import { QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { Objective, ObjectiveEdge } from '../../validators';
import { showErrorToast } from '../../components/ShowToast';
import { objectiveEdgesQueryKey } from './useGetObjectiveEdges';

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

export const useDeleteObjective = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (objective: Objective) => {
			await apiClient.delete(`/objectives/${objective.id}`);
			return objective;
		},
		onMutate: async (deletedObjective: Objective) => {
			queryClient.cancelQueries({ queryKey: ['objectives'] });
			const previousEdges = await removeCachedEdgesOf(queryClient, [deletedObjective.id]);

			const previousObjectives = queryClient.getQueryData<Objective[]>(['objectives']) || [];
			const newObjectives = previousObjectives.filter(obj => obj.id !== deletedObjective.id);
			queryClient.setQueryData(['objectives'], newObjectives);
			return { previousObjectives, previousEdges };
		},
		onError: (_err, _deletedObjective, context) => {
			showErrorToast('Failed to delete objective');
			if (context?.previousObjectives) {
				queryClient.setQueryData(['objectives'], context.previousObjectives);
			}
			queryClient.setQueryData(objectiveEdgesQueryKey, context?.previousEdges);
			queryClient.invalidateQueries({ queryKey: objectiveEdgesQueryKey });
		},
	});
};
