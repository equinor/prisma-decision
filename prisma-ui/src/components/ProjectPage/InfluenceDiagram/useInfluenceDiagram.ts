import {
	applyEdgeChanges,
	applyNodeChanges,
	Connection,
	EdgeChange,
	EdgeMouseHandler,
	Edge as FlowEdge,
	IsValidConnection,
	NodeChange,
	OnConnect,
	OnEdgesDelete,
	OnReconnect,
} from '@xyflow/react';
import { MouseEvent, useRef } from 'react';
import { useCreateEdge } from '../../../hooks/api/useCreateEdge';
import { useBulkDeleteEdges } from '../../../hooks/api/useDeleteEdge';
import { useUpdateEdge } from '../../../hooks/api/useUpdateEdge';
import { useInfluenceDiagramLayout } from '../../../hooks/useInfluenceDiagramLayout';
import { useInfluenceDiagramSettings } from '../../../hooks/useInfluenceDiagramSettings';
import { useSelectedProjectIssues } from '../../../hooks/useSelectedProjectIssues';
import { ReactFlowInfluenceNode } from '../../../types';
import { getInfluenceDiagramLayout } from '../../../utils/getInfluenceDiagramLayout';
import { useSelectedProject } from '../ProjectContext';

export const useInfluenceDiagram = () => {
	const issues = useSelectedProjectIssues();
	const { mutate: createEdge } = useCreateEdge();
	const { mutate: deleteEdges } = useBulkDeleteEdges();
	const { mutate: updateEdge } = useUpdateEdge();
	const selectedProject = useSelectedProject();
	const [layoutOptions] = useInfluenceDiagramSettings();
	const { positionedNodes, positionedEdges, updateInfluenceDiagram } =
		useInfluenceDiagramLayout();

	const draggingEdge = useRef<FlowEdge | null>(null);
	const hoveredEdgeId = useRef<string | null>(null);
	const layoutRevision = useRef(0);

	const updateHoveredEdge = (edgeId: string | null) => {
		hoveredEdgeId.current = edgeId;
		updateInfluenceDiagram((positionedNodes, positionedEdges) => {
			return {
				positionedNodes,
				positionedEdges: positionedEdges.map(edge => ({
					...edge,
					data: {
						...edge.data,
						hovered: edge.id === edgeId,
					},
				})),
			};
		});
	};

	const sourceIsUtility = (sourceId: string) => {
		const sourceNode = positionedNodes.find(node => node.id === sourceId);
		const sourceIssue = issues.find(issue => issue.id === sourceNode?.data.issue_id);
		return !!sourceNode?.data.stateUtilityParentId || sourceIssue?.type === 'Utility';
	};
	const targetIsGenerated = (targetId: string) =>
		positionedNodes.some(node => node.id === targetId && node.data.stateUtilityParentId);

	const onConnect: OnConnect = async params => {
		if (sourceIsUtility(params.source) || targetIsGenerated(params.target)) return;
		const newEdge = {
			head_id: params.target,
			tail_id: params.source,
			project_id: selectedProject.id,
			id: crypto.randomUUID(),
		};
		createEdge(newEdge);
	};

	const onEdgesDelete: OnEdgesDelete = edges => {
		const modelEdges = edges.filter(edge => edge.type !== 'state-utility');
		if (modelEdges.length) deleteEdges(modelEdges.map(edge => edge.id));
	};

	const onReconnect: OnReconnect = async (oldEdge, newConnection) => {
		if (
			oldEdge.type === 'state-utility' ||
			sourceIsUtility(newConnection.source) ||
			targetIsGenerated(newConnection.target)
		)
			return;
		const updatedEdge = {
			id: oldEdge.id,
			tail_id: newConnection.source,
			head_id: newConnection.target,
			project_id: selectedProject.id,
		};

		updateEdge(updatedEdge);
	};

	const onReconnectStart = (_: MouseEvent, edge: FlowEdge) => {
		draggingEdge.current = edge;
	};

	const onReconnectEnd = () => {
		draggingEdge.current = null;
	};

	const onEdgeMouseEnter: EdgeMouseHandler = (_, edge) => {
		if (hoveredEdgeId.current === edge.id) return;
		updateHoveredEdge(edge.id);
	};

	const onEdgeMouseLeave: EdgeMouseHandler = (_, edge) => {
		if (hoveredEdgeId.current !== edge.id) return;
		updateHoveredEdge(null);
	};

	const relayout = async (snapshot: ReturnType<typeof updateInfluenceDiagram>) => {
		if (!snapshot) return;
		const revision = ++layoutRevision.current;
		const layout = await getInfluenceDiagramLayout(
			snapshot.positionedNodes,
			snapshot.positionedEdges,
			layoutOptions,
		);
		if (revision !== layoutRevision.current) return;
		const nodesById = new Map(layout.positionedNodes.map(node => [node.id, node]));
		const edgesById = new Map(layout.positionedEdges.map(edge => [edge.id, edge]));
		updateInfluenceDiagram((nodes, edges) => ({
			positionedNodes: nodes.map(node => ({
				...node,
				position: nodesById.get(node.id)?.position ?? node.position,
			})),
			positionedEdges: edges.map(edge => ({
				...edge,
				data: { ...edge.data, route: edgesById.get(edge.id)?.data?.route },
			})),
		}));
	};

	const onEdgesChange = (changes: EdgeChange[]) => {
		const snapshot = updateInfluenceDiagram((nodes, edges) => ({
			positionedNodes: nodes,
			positionedEdges: applyEdgeChanges(changes, edges),
		}));
		if (changes.some(change => change.type !== 'select')) return relayout(snapshot);
	};

	const onNodesChange = (changes: NodeChange<ReactFlowInfluenceNode>[]) => {
		// Commit measurement batches before routing so concurrent batches cannot erase them.
		const snapshot = updateInfluenceDiagram((nodes, edges) => ({
			positionedNodes: applyNodeChanges(changes, nodes),
			positionedEdges: edges,
		}));
		if (changes.some(change => change.type !== 'select')) return relayout(snapshot);
	};
	const isValidConnection: IsValidConnection = (connection: Connection | FlowEdge) => {
		if (
			positionedNodes.some(
				node =>
					node.data.stateUtilityParentId &&
					(node.id === connection.source || node.id === connection.target),
			)
		)
			return false;
		if (connection.source === connection.target) return false;
		const edgeExists = positionedEdges.some(edge => {
			if (draggingEdge.current && edge.id === draggingEdge.current.id) return false;
			return (
				(edge.source === connection.source && edge.target === connection.target) ||
				(edge.source === connection.target && edge.target === connection.source)
			);
		});
		return !edgeExists;
	};
	return {
		nodes: positionedNodes,
		edges: positionedEdges,
		onConnect,
		onEdgesDelete,
		onReconnect,
		onReconnectStart,
		onReconnectEnd,
		onNodesChange,
		onEdgesChange,
		isValidConnection,
		onEdgeMouseEnter,
		onEdgeMouseLeave,
	};
};
