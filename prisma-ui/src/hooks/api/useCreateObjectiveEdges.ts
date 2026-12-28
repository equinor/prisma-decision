import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { ObjectiveEdge } from '../../validators';
import { showErrorToast } from '../../components/ShowToast';
import { objectiveEdgesQueryKey } from './useGetObjectiveEdges';

export const useCreateObjectiveEdges = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (edges: ObjectiveEdge[]) => {
			const res = await apiClient.post<ObjectiveEdge[]>('/objective-edges', edges);
			return res.data;
		},
		onMutate: async (edges: ObjectiveEdge[]) => {
			await queryClient.cancelQueries({ queryKey: objectiveEdgesQueryKey });
			const previousEdges =
				queryClient.getQueryData<ObjectiveEdge[]>(objectiveEdgesQueryKey) ?? [];
			queryClient.setQueryData(objectiveEdgesQueryKey, [...previousEdges, ...edges]);
			return { previousEdges };
		},
		onError: (_error, _edges, context) => {
			queryClient.setQueryData(objectiveEdgesQueryKey, context?.previousEdges);
			queryClient.invalidateQueries({ queryKey: objectiveEdgesQueryKey });
			showErrorToast('Failed to link objectives');
		},
	});
};
