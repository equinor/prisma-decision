import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { DiscreteProbability } from '../../validators';
import { showErrorToast } from '../../components/ShowToast';

const DISCRETE_PROBABILITIES_MUTATION_KEY = ['discreteProbabilities'] as const;
const DISCRETE_PROBABILITIES_SCOPE = { id: 'discreteProbabilities' } as const;

export const useUpdateDiscreteProbabilities = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: DISCRETE_PROBABILITIES_MUTATION_KEY,
		scope: DISCRETE_PROBABILITIES_SCOPE,
		mutationFn: async (prob: DiscreteProbability) => {
			const res = await apiClient.put('/discrete_probabilities', [prob]);
			return res.data[0];
		},
		onMutate: async newProb => {
			await queryClient.cancelQueries({ queryKey: ['probabilityTables'] });
			const previousProbs = queryClient.getQueryData<DiscreteProbability[]>([
				'probabilityTables',
			]);
			if (previousProbs) {
				queryClient.setQueryData(
					['probabilityTables'],
					previousProbs.map(p => (p.id === newProb.id ? newProb : p)),
				);
			}
			return { previousProbs };
		},
		onError: (_err, _newProb, context) => {
			showErrorToast('Failed to update probabilities');
			if (
				context?.previousProbs &&
				queryClient.isMutating({ mutationKey: DISCRETE_PROBABILITIES_MUTATION_KEY }) === 1
			) {
				queryClient.setQueryData(['probabilityTables'], context.previousProbs);
			}
		},
		onSettled: () => {
			// Only refetch once the last queued probability edit finishes so earlier saves don't
			// pull back stale values over a newer optimistic edit.
			if (
				queryClient.isMutating({ mutationKey: DISCRETE_PROBABILITIES_MUTATION_KEY }) === 1
			) {
				queryClient.invalidateQueries({ queryKey: ['decisionTree'] });
				queryClient.invalidateQueries({ queryKey: ['probabilityTables'] });
				queryClient.invalidateQueries({ queryKey: ['solution'] });
			}
		},
	});
};

export const useBulkUpdateDiscreteProbabilities = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: DISCRETE_PROBABILITIES_MUTATION_KEY,
		scope: DISCRETE_PROBABILITIES_SCOPE,
		mutationFn: async (probabilities: DiscreteProbability[]) => {
			const res = await apiClient.put('/discrete_probabilities', probabilities);
			return res.data;
		},

		onMutate: async newProbs => {
			await queryClient.cancelQueries({ queryKey: ['probabilityTables'] });
			const previousProbs = queryClient.getQueryData<DiscreteProbability[]>([
				'probabilityTables',
			]);
			if (previousProbs) {
				queryClient.setQueryData(
					['probabilityTables'],
					previousProbs.map(p => {
						const updatedProb = newProbs.find(np => np.id === p.id);
						return updatedProb ? updatedProb : p;
					}),
				);
			}
			return { previousProbs };
		},
		onError: (_err, _newProb, context) => {
			showErrorToast('Failed to update probabilities');
			if (
				context?.previousProbs &&
				queryClient.isMutating({ mutationKey: DISCRETE_PROBABILITIES_MUTATION_KEY }) === 1
			) {
				queryClient.setQueryData(['probabilityTables'], context.previousProbs);
			}
		},
		onSettled: () => {
			if (
				queryClient.isMutating({ mutationKey: DISCRETE_PROBABILITIES_MUTATION_KEY }) === 1
			) {
				queryClient.invalidateQueries({ queryKey: ['decisionTree'] });
				queryClient.invalidateQueries({ queryKey: ['probabilityTables'] });
				queryClient.invalidateQueries({ queryKey: ['solution'] });
			}
		},
	});
};
