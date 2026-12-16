import { Node } from '@xyflow/react';
import { useSetAtom } from 'jotai';
import { expandedDecisionTreeNodes, isSameDecisionPath } from '../../../hooks/useExpandedTreeNodes';
import { useSelectedProject } from '../../ProjectPage/ProjectContext';
import { ToolbarButton, ToolbarGroup } from '../DraggableToolbar/Toolbar';

type ExpandNodeData = {
	statePath?: string[];
	expandPathSegment?: string;
};

export const TreeExpansionControls = ({
	nodes,
	treeType,
}: {
	nodes: Node[];
	treeType: 'decision' | 'solution';
}) => {
	const project = useSelectedProject();
	const setExpandedPaths = useSetAtom(
		expandedDecisionTreeNodes({ projectId: project.id, treeType }),
	);

	const expandablePaths = nodes.flatMap(node => {
		if (node.type !== 'expandNode') return [];

		const { statePath, expandPathSegment } = node.data as ExpandNodeData;
		if (!statePath || !expandPathSegment) return [];

		return [[...statePath, expandPathSegment]];
	});

	const expandNext = () => {
		setExpandedPaths(currentPaths => [
			...currentPaths,
			...expandablePaths.filter(
				path => !currentPaths.some(currentPath => isSameDecisionPath(currentPath, path)),
			),
		]);
	};

	return (
		<ToolbarGroup aria-label='Tree expansion controls'>
			<ToolbarButton onClick={expandNext} disabled={expandablePaths.length === 0}>
				Expand Next
			</ToolbarButton>
			<ToolbarButton onClick={() => setExpandedPaths([])}>Collapse All</ToolbarButton>
		</ToolbarGroup>
	);
};
