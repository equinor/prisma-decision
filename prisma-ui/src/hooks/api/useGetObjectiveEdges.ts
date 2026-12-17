import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api';
import { ObjectiveEdge } from '../../validators';

const defaultObjectiveEdges: ObjectiveEdge[] = [];

export const objectiveEdgesQueryKey = ['objective_edges'];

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
