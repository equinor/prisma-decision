import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { Objective } from '../../validators';
import { showErrorToast } from '../../components/ShowToast';
import { objectiveEdgesQueryKey } from './useGetObjectiveEdges';
import { removeCachedEdgesOf } from './useDeleteObjective';

const idsWithChangedType = (previous: Objective[] | undefined, updated: Objective[]) =>
	updated
		.filter(objective => {
			const before = previous?.find(item => item.id === objective.id);
			return before && before.type !== objective.type;
		})
		.map(objective => objective.id);

export const useUpdateObjective = (args: { onSuccess?: () => void; scope?: string } | void) => {
	const queryClient = useQueryClient();
	return useMutation({
		scope: args?.scope ? { id: args.scope } : undefined,
		mutationFn: async (objective: Objective) => {
			await apiClient.put('/objectives', [objective]);
			return objective;
		},
		onMutate: async (updatedObjective: Objective) => {
			await queryClient.cancelQueries({
				queryKey: ['objectives'],
			});

			const previousObjectives = queryClient.getQueryData<Objective[]>(['objectives']);
			const previousObjective = previousObjectives?.find(
				obj => obj.id === updatedObjective.id,
			);
			const updatedObjectives = previousObjectives?.map(obj =>
				obj.id === updatedObjective.id ? { ...obj, ...updatedObjective } : obj,
			);
			const previousEdges = await removeCachedEdgesOf(
				queryClient,
				idsWithChangedType(previousObjectives, [updatedObjective]),
			);
			queryClient.setQueryData(['objectives'], updatedObjectives);
			return { previousObjective, previousEdges };
		},
		onSuccess: async () => {
			await queryClient.refetchQueries({ queryKey: ['objectives'] });
			args?.onSuccess?.();
		},
		onError: (_error, _objective, context) => {
			const previousObjective = context?.previousObjective;
			if (previousObjective) {
				queryClient.setQueryData<Objective[]>(['objectives'], objectives =>
					objectives?.map(objective =>
						objective.id === previousObjective.id ? previousObjective : objective,
					),
				);
			}
			queryClient.setQueryData(objectiveEdgesQueryKey, context?.previousEdges);
			queryClient.invalidateQueries({ queryKey: objectiveEdgesQueryKey });
			showErrorToast('Failed to update objective');
		},
	});
};

export const useUpdateObjectives = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (objectives: Objective[]) => {
			await apiClient.put('/objectives', objectives);
			return objectives;
		},
		onMutate: async (objectives: Objective[]) => {
			await queryClient.cancelQueries({
				queryKey: ['objectives'],
			});

			const previousObjectives = queryClient.getQueryData<Objective[]>(['objectives']);
			const updatedObjectives = previousObjectives?.map(
				objective => objectives.find(updated => updated.id === objective.id) ?? objective,
			);
			const previousEdges = await removeCachedEdgesOf(
				queryClient,
				idsWithChangedType(previousObjectives, objectives),
			);
			queryClient.setQueryData(['objectives'], updatedObjectives);
			return { previousObjectives, previousEdges };
		},
		onSuccess: async () => {
			await queryClient.refetchQueries({ queryKey: ['projects'] });
		},
		onError: (_error, _objectives, context) => {
			queryClient.setQueryData(['objectives'], context?.previousObjectives);
			queryClient.setQueryData(objectiveEdgesQueryKey, context?.previousEdges);
			queryClient.invalidateQueries({ queryKey: objectiveEdgesQueryKey });
			showErrorToast('Failed to update objectives');
		},
	});
};
