import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSelectedProjectObjectiveEdges } from '../../../../hooks/useSelectedProjectObjectiveEdges';
import { useSelectedProjectObjectives } from '../../../../hooks/useSelectedProjectObjectives';
import {
	getObjectiveHierarchyLayout,
	ObjectiveHierarchyLayoutOptions,
	ObjectiveHierarchyPosition,
} from '../../../../utils/getObjectiveHierarchyLayout';

const defaultPositions: ObjectiveHierarchyPosition[] = [];

export const useObjectiveHierarchyLayout = (options: ObjectiveHierarchyLayoutOptions) => {
	const { selectedObjectives: objectives } = useSelectedProjectObjectives();
	const { selectedObjectiveEdges: edges } = useSelectedProjectObjectiveEdges();
	const { data: positions = defaultPositions } = useQuery({
		queryKey: ['objectiveHierarchyLayout', { objectives, edges, options }],
		queryFn: () => getObjectiveHierarchyLayout(objectives, edges, options),
		placeholderData: keepPreviousData,
		staleTime: Infinity,
	});
	return { objectives, edges, positions };
};
