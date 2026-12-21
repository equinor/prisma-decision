import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { ObjectiveEdge } from '../../validators';
import { showErrorToast } from '../../components/ShowToast';
import { objectiveEdgesQueryKey } from './useGetObjectiveEdges';

export const useDeleteObjectiveEdges = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (ids: string[]) => {
			const params = new URLSearchParams();
			ids.forEach(id => params.append('ids', id));
			await apiClient.delete(`/objective-edges?${params.toString()}`);
			return ids;
		},
		onMutate: async (ids: string[]) => {
			await queryClient.cancelQueries({ queryKey: objectiveEdgesQueryKey });
			const previousEdges =
				queryClient.getQueryData<ObjectiveEdge[]>(objectiveEdgesQueryKey) ?? [];
			queryClient.setQueryData(
				objectiveEdgesQueryKey,
				previousEdges.filter(edge => !ids.includes(edge.id)),
			);
			return { previousEdges };
		},
		onError: (_error, _ids, context) => {
			queryClient.setQueryData(objectiveEdgesQueryKey, context?.previousEdges);
			queryClient.invalidateQueries({ queryKey: objectiveEdgesQueryKey });
			showErrorToast('Failed to remove link');
		},
	});
};
