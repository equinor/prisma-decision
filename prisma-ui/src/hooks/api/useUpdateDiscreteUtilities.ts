import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { DiscreteUtilityRow } from '../../validators';
import { showErrorToast } from '../../components/ShowToast';

export const useUpdateDiscreteUtilities = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (util: DiscreteUtilityRow) => {
			const res = await apiClient.put('/discrete_utilities', [util]);
			return res.data[0];
		},
		onError: () => {
			showErrorToast('Failed to update utilities');
		},
		onSettled: () => {
			queryClient.invalidateQueries({ queryKey: ['decisionTree'] });
			queryClient.invalidateQueries({ queryKey: ['utilityTables'] });
			queryClient.invalidateQueries({ queryKey: ['solution'] });
		},
	});
};

export const useBulkUpdateDiscreteUtilities = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (utilities: DiscreteUtilityRow[]) => {
			const res = await apiClient.put('/discrete_utilities', utilities);
			return res.data;
		},
		onError: () => {
			showErrorToast('Failed to update utilities');
		},
		onSettled: () => {
			queryClient.invalidateQueries({ queryKey: ['decisionTree'] });
			queryClient.invalidateQueries({ queryKey: ['utilityTables'] });
			queryClient.invalidateQueries({ queryKey: ['solution'] });
		},
	});
};

export const useDeleteDiscreteUtility = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (id: string) => apiClient.delete(`/discrete_utilities/${id}`),
		onError: () => showErrorToast('Failed to unset utility value'),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['utilityTables'] });
			queryClient.invalidateQueries({ queryKey: ['solution'] });
		},
	});
};

export const useDeleteDiscreteUtilities = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (ids: string[]) =>
			apiClient.delete('/discrete_utilities', { params: { ids } }),
		onError: () => showErrorToast('Failed to reset utility values'),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['utilityTables'] });
			queryClient.invalidateQueries({ queryKey: ['solution'] });
		},
	});
};
