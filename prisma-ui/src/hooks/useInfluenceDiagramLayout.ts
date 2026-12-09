import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edge } from '@xyflow/react';
import { useMemo, useRef } from 'react';
import { ReactFlowInfluenceNode } from '../types';
import { convertToInfluenceEdges } from '../utils/convertToInfluenceEdges';
import { getInfluenceDiagramLayout } from '../utils/getInfluenceDiagramLayout';
import { isIssueInInfluenceDiagram } from '../utils/isIssueInInfluenceDiagram';
import { useSelectedProjectEdges } from './useSelectedProjectEdges';
import { useSelectedProjectInfluenceNodes } from './useSelectedProjectInfluenceNodes';
import { useSelectedProjectIssues } from './useSelectedProjectIssues';
import { useInfluenceDiagramSettings } from './useInfluenceDiagramSettings';
import { useInfluenceDiagramView } from '../components/ProjectPage/InfluenceDiagram/useInfluenceDiagramView';
import { useShowStateUtilityNodes } from '../components/ProjectPage/InfluenceDiagram/useShowStateUtilityNodes';
import { addStateUtilityNodes } from '../components/ProjectPage/InfluenceDiagram/stateUtilities';

const defaultNodes = [] as ReactFlowInfluenceNode[];
const defaultEdges = [] as Edge[];
type DiagramLayout = { positionedNodes: ReactFlowInfluenceNode[]; positionedEdges: Edge[] };

export const useInfluenceDiagramLayout = () => {
	const issues = useSelectedProjectIssues();
	const { nodes, isFetching: isFetchingNodes } = useSelectedProjectInfluenceNodes();
	const { edges, isFetching: isFetchingEdges } = useSelectedProjectEdges();
	const queryClient = useQueryClient();
	const latestLayoutNodesRef = useRef<ReactFlowInfluenceNode[]>(defaultNodes);
	const [layoutOptions] = useInfluenceDiagramSettings();
	const [view] = useInfluenceDiagramView();
	const [showStateUtilityNodes] = useShowStateUtilityNodes();

	const graph = useMemo(() => {
		const filteredIssues = issues.filter(isIssueInInfluenceDiagram);
		const filteredNodes = nodes.filter(node =>
			filteredIssues.some(issue => issue.id === node.data.issue_id),
		);
		const filteredEdges = convertToInfluenceEdges(edges, filteredNodes);
		return view === 'shape' && showStateUtilityNodes
			? addStateUtilityNodes(filteredNodes, filteredEdges, filteredIssues)
			: { nodes: filteredNodes, edges: filteredEdges };
	}, [issues, nodes, edges, view, showStateUtilityNodes]);
	const filteredNodes = graph.nodes;
	const queryKey = [
		'influenceDiagramLayout',
		{ nodes: filteredNodes, edges: graph.edges, layoutOptions, view },
	] as const;

	const {
		isPlaceholderData,
		data: { positionedNodes, positionedEdges } = {
			positionedNodes: defaultNodes,
			positionedEdges: defaultEdges,
		},
	} = useQuery({
		queryKey,
		// Different views must remount nodes so React Flow measures their new shapes.
		placeholderData: (previousData, previousQuery) =>
			previousQuery?.queryKey[1].view === view ? previousData : undefined,
		queryFn: async () => {
			const measuredNodes = mergeMeasuredNodes(filteredNodes, latestLayoutNodesRef.current);
			const layout = await getInfluenceDiagramLayout(
				measuredNodes,
				graph.edges,
				layoutOptions,
			);

			latestLayoutNodesRef.current = layout.positionedNodes;
			return layout;
		},
		enabled: !isFetchingNodes && !isFetchingEdges,
	});

	const updateInfluenceDiagram = (
		cb: (
			positionedNodes: ReactFlowInfluenceNode[],
			positionedEdges: Edge[],
		) => { positionedNodes: ReactFlowInfluenceNode[]; positionedEdges: Edge[] },
	) => {
		if (isPlaceholderData) return;
		return queryClient.setQueryData<DiagramLayout>(queryKey, current => {
			if (!current) return current;
			const nextLayout = cb(current.positionedNodes, current.positionedEdges);
			// A pending layout must not restore nodes or arcs from a previous graph.
			if (
				nextLayout.positionedNodes.length !== graph.nodes.length ||
				nextLayout.positionedEdges.length !== graph.edges.length ||
				graph.nodes.some(
					node => !nextLayout.positionedNodes.some(next => next.id === node.id),
				) ||
				graph.edges.some(
					edge => !nextLayout.positionedEdges.some(next => next.id === edge.id),
				)
			)
				return current;
			latestLayoutNodesRef.current = nextLayout.positionedNodes;
			return nextLayout;
		});
	};

	return {
		positionedNodes,
		positionedEdges,
		updateInfluenceDiagram,
	};
};

const mergeMeasuredNodes = (
	nodes: ReactFlowInfluenceNode[],
	previousNodes: ReactFlowInfluenceNode[],
) => {
	if (previousNodes.length === 0) return nodes;

	const previousNodesById = new Map(previousNodes.map(node => [node.id, node]));

	return nodes.map(node => {
		const previousNode = previousNodesById.get(node.id);
		if (!previousNode?.measured) return node;

		return {
			...node,
			measured: previousNode.measured,
			width: previousNode.width,
			height: previousNode.height,
		};
	});
};
