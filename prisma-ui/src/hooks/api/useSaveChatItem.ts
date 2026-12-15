import { QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { getChatStrategyPayload, type ChatItemToSave } from '../../utils/chatInterview';
import type { Issue } from '../../validators';
import { saveChatDiagram } from './useChatDiagram';

const collections = {
	stakeholder: 'stakeholder-matrix-entry',
	objective: 'objectives',
	issue: 'issues',
	strategy: 'strategies',
} as const;

const invalidateDiagram = (queryClient: QueryClient) =>
	Promise.all(
		['edges', 'nodes', 'probabilityTables', 'utilityTables', 'decisionTree', 'solution'].map(
			key => queryClient.invalidateQueries({ queryKey: [key] }),
		),
	);

export const useSaveChatItem = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (draft: ChatItemToSave) => {
			if (draft.kind === 'influence_diagram') return saveChatDiagram(draft);
			const item =
				draft.kind === 'strategy'
					? getChatStrategyPayload(draft, (await apiClient.get<Issue[]>('/issues')).data)
					: draft.item;
			const collection = collections[draft.kind];
			if (draft.update) await apiClient.put(`/${collection}`, [item]);
			else await apiClient.post(`/${collection}`, [item]);
			// Awaited so the chat reads the saved item from the cache when it continues.
			await queryClient.invalidateQueries({
				queryKey: [draft.kind === 'stakeholder' ? 'stakeholderMatrixes' : collection],
			});
		},
		onSettled: () => invalidateDiagram(queryClient),
	});
};

// Undo of an item the chat saved.
export const useDeleteChatItem = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (draft: Exclude<ChatItemToSave, { kind: 'influence_diagram' }>) => {
			const collection = collections[draft.kind];
			const id =
				draft.kind === 'stakeholder' ? draft.item.stakeholder_matrix_id : draft.item.id;
			await apiClient.delete(`/${collection}/${id}`);
			await queryClient.invalidateQueries({
				queryKey: [draft.kind === 'stakeholder' ? 'stakeholderMatrixes' : collection],
			});
		},
		onSettled: () => invalidateDiagram(queryClient),
	});
};
