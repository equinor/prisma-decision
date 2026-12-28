import { useCreateObjectiveEdges } from '../../../../hooks/api/useCreateObjectiveEdges';
import { useDeleteObjectiveEdges } from '../../../../hooks/api/useDeleteObjectiveEdges';
import { useSelectedProjectObjectiveEdges } from '../../../../hooks/useSelectedProjectObjectiveEdges';
import { canLink, toObjectiveEdge } from '../../../../utils/objectiveHierarchy';
import { Objective } from '../../../../validators';

export const useObjectiveLinking = () => {
	const { selectedObjectiveEdges } = useSelectedProjectObjectiveEdges();
	const { mutate: createEdges } = useCreateObjectiveEdges();
	const { mutate: deleteEdges } = useDeleteObjectiveEdges();

	const link = (a: Objective, b: Objective) => {
		if (!canLink(selectedObjectiveEdges, a, b)) return;
		const edge = toObjectiveEdge(a, b);
		if (edge) createEdges([edge]);
	};

	const unlink = (edgeIds: string[]) => {
		if (edgeIds.length > 0) deleteEdges(edgeIds);
	};

	return { link, unlink, edges: selectedObjectiveEdges };
};
