import { Edge } from '@xyflow/react';
import { ReactFlowInfluenceNode } from '../../../types';
import { Issue } from '../../../validators';

export const getUtilityStates = (issue: Issue) =>
	issue.type === 'Decision'
		? issue.decision.options
		: issue.type === 'Uncertainty'
			? issue.uncertainty.outcomes
			: [];

export const hasStateUtilities = (issue: Issue) =>
	getUtilityStates(issue).some(state => state.utility !== undefined && state.utility !== 0);

export const addStateUtilityNodes = (
	nodes: ReactFlowInfluenceNode[],
	edges: Edge[],
	issues: Issue[],
) => {
	const utilityNodes = nodes.flatMap(node => {
		const issue = issues.find(issue => issue.id === node.data.issue_id);
		if (!issue || !hasStateUtilities(issue)) return [];
		const id = `state-utility-${node.id}`;
		return [
			{
				id,
				type: 'state-utility',
				position: node.position,
				selectable: false,
				deletable: false,
				draggable: false,
				connectable: false,
				data: {
					...node.data,
					id,
					name: `Utility: ${issue.name}`,
					stateUtilityParentId: node.id,
				},
			} satisfies ReactFlowInfluenceNode,
		];
	});

	return {
		nodes: [...nodes, ...utilityNodes],
		edges: [
			...edges,
			...utilityNodes.map(node => ({
				id: `state-utility-edge-${node.data.stateUtilityParentId}`,
				source: node.data.stateUtilityParentId,
				target: node.id,
				type: 'state-utility',
				selectable: false,
				focusable: false,
				deletable: false,
				reconnectable: false,
			})),
		],
	};
};
