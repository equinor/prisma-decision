import { Objective, ObjectiveEdge, objectiveTypes } from '../validators';

export type ObjectiveType = Objective['type'];
export type LinkDirection = 'supportedBy' | 'contributesTo';

export const objectiveLevel = (type: ObjectiveType) => objectiveTypes.indexOf(type);

export const objectiveTypeLabel = (type: ObjectiveType) => (type === 'Mean' ? 'Means' : type);

export const linkDirectionLabel = (direction: LinkDirection) =>
	direction === 'supportedBy' ? 'Supported by' : 'Contributes to';

/** The level an objective can link to in the given direction, if any. */
export const linkTargetType = (
	type: ObjectiveType,
	direction: LinkDirection,
): ObjectiveType | undefined =>
	objectiveTypes[objectiveLevel(type) + (direction === 'supportedBy' ? 1 : -1)];

/** Orders two objectives as parent and child, or undefined when they cannot be linked. */
export const getLinkEnds = (a: Objective, b: Objective) => {
	if (a.project_id !== b.project_id) return undefined;
	const difference = objectiveLevel(b.type) - objectiveLevel(a.type);
	if (difference === 1) return { parent: a, child: b };
	if (difference === -1) return { parent: b, child: a };
	return undefined;
};

export const isLinked = (edges: readonly ObjectiveEdge[], parentId: string, childId: string) =>
	edges.some(
		edge => edge.parent_objective_id === parentId && edge.child_objective_id === childId,
	);

export const canLink = (edges: readonly ObjectiveEdge[], a: Objective, b: Objective) => {
	const ends = getLinkEnds(a, b);
	return !!ends && !isLinked(edges, ends.parent.id, ends.child.id);
};

export const getEdgesOf = (edges: readonly ObjectiveEdge[], objectiveId: string) =>
	edges.filter(
		edge => edge.parent_objective_id === objectiveId || edge.child_objective_id === objectiveId,
	);

export const getLinkedObjectives = (
	objective: Objective,
	direction: LinkDirection,
	objectives: readonly Objective[],
	edges: readonly ObjectiveEdge[],
) =>
	edges.flatMap(edge => {
		const linkedId =
			direction === 'supportedBy'
				? edge.parent_objective_id === objective.id && edge.child_objective_id
				: edge.child_objective_id === objective.id && edge.parent_objective_id;
		const linkedObjective = linkedId && objectives.find(item => item.id === linkedId);
		return linkedObjective ? [{ edge, objective: linkedObjective }] : [];
	});

export const getAvailableLinkTargets = (
	objective: Objective,
	direction: LinkDirection,
	objectives: readonly Objective[],
	edges: readonly ObjectiveEdge[],
) => {
	const targetType = linkTargetType(objective.type, direction);
	if (!targetType) return [];
	return objectives.filter(item => item.type === targetType && canLink(edges, objective, item));
};

export const toObjectiveEdge = (a: Objective, b: Objective): ObjectiveEdge | undefined => {
	const ends = getLinkEnds(a, b);
	if (!ends) return undefined;
	return {
		id: crypto.randomUUID(),
		project_id: ends.parent.project_id,
		parent_objective_id: ends.parent.id,
		child_objective_id: ends.child.id,
	};
};
