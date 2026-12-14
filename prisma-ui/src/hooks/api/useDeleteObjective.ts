import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { Objective } from '../../validators';
import { showErrorToast } from '../../components/ShowToast';
import { objectiveEdgesQueryKey, removeCachedEdgesOf } from './useGetObjectiveEdges';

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
