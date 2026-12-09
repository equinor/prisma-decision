import { Edge as FlowEdge } from '@xyflow/react';
import ELK, { ElkExtendedEdge, ElkNode, LayoutOptions } from 'elkjs/lib/elk.bundled.js';
import { ReactFlowInfluenceNode } from '../types';
import { buildRoundedPolylinePath } from './buildRoundedPolylinePath';
import { InfluenceEdgeData, InfluenceEdgePoint } from './convertToInfluenceEdges';
import { getEdgeLabelPosition } from './getEdgeLabelPosition';

const elk = new ELK();

const defaultNodeWidth = 350;
const defaultNodeHeight = 140;

const getInfluenceEdgeRoute = (edge: ElkExtendedEdge) => {
	const section = edge.sections?.[0];
	if (!section) return;

	const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint].filter(
		point => !!point,
	);

	if (points.length < 2) return;
	const pathPoints = points.map(point => [point.x, point.y] as InfluenceEdgePoint);
	const { labelX, labelY } = getEdgeLabelPosition(pathPoints);

	const path = buildRoundedPolylinePath(pathPoints);
	return {
		path,
		points: pathPoints,
		labelX,
		labelY,
	};
};

export const getInfluenceDiagramLayout = async (
	nodes: ReactFlowInfluenceNode[],
	edges: FlowEdge<InfluenceEdgeData>[],
	layoutOptions: LayoutOptions,
) => {
	const stateUtilityNodes = nodes.filter(node => node.data.stateUtilityParentId);
	const modelNodes = nodes.filter(node => !node.data.stateUtilityParentId);
	const modelEdges = edges.filter(edge => edge.type !== 'state-utility');
	const width = (node: ReactFlowInfluenceNode) => node.measured?.width ?? defaultNodeWidth;
	const height = (node: ReactFlowInfluenceNode) => node.measured?.height ?? defaultNodeHeight;
	const utilityGap = 48;
	const utilityClearance = stateUtilityNodes.length
		? Math.max(...stateUtilityNodes.map(height)) + utilityGap + 40
		: 0;
	if (nodes.length < 2) {
		return {
			positionedNodes: nodes,
			positionedEdges: edges,
		};
	}

	const graph: ElkNode = {
		id: 'influence-diagram',
		layoutOptions: {
			...layoutOptions,
			'elk.algorithm.graphviz': 'dot',
			'elk.spacing.edgeEdge': '35',
			'elk.layered.spacing.edgeEdgeBetweenLayers': '35',
			// Stress ignores node sizes and spacing; tie its arc length to the spacing slider.
			'elk.stress.desiredEdgeLength': String(
				Number(layoutOptions['elk.spacing.nodeNode'] ?? 100) + 200,
			),
			...(utilityClearance > 0 && {
				'elk.spacing.nodeNode': String(
					Math.max(
						Number(layoutOptions['elk.spacing.nodeNode'] ?? 100),
						utilityClearance,
					),
				),
				'elk.layered.spacing.nodeNodeBetweenLayers': String(
					Math.max(
						Number(layoutOptions['elk.layered.spacing.nodeNodeBetweenLayers'] ?? 250),
						utilityClearance,
					),
				),
			}),
		},
		children: modelNodes.map(node => ({
			id: node.id,
			width: width(node),
			height: height(node),
		})),
		edges: modelEdges.map(edge => ({
			id: edge.id,
			sources: [edge.source],
			targets: [edge.target],
		})),
	};

	const layoutedGraph = await elk.layout(graph);
	const layoutedNodesById = new Map(
		(layoutedGraph.children ?? []).map(layoutedNode => [layoutedNode.id, layoutedNode]),
	);
	const routeByEdgeId = new Map(
		(layoutedGraph.edges ?? [])
			.map(layoutedEdge => {
				const route = getInfluenceEdgeRoute(layoutedEdge);
				return route ? ([layoutedEdge.id, route] as const) : undefined;
			})
			.filter(entry => entry !== undefined),
	);

	const positionedModelNodes = modelNodes.map(node => {
		const layoutedNode = layoutedNodesById.get(node.id);
		if (!layoutedNode) return node;
		return {
			...node,
			position: {
				x: layoutedNode.x ?? node.position.x,
				y: layoutedNode.y ?? node.position.y,
			},
		};
	});
	const parentById = new Map(positionedModelNodes.map(node => [node.id, node]));
	const positionedUtilityNodes = stateUtilityNodes.map(node => {
		const parent = node.data.stateUtilityParentId
			? parentById.get(node.data.stateUtilityParentId)
			: undefined;
		if (!parent) return node;
		return {
			...node,
			position: {
				x: parent.position.x + (width(parent) - width(node)) / 2,
				y: parent.position.y + height(parent) + utilityGap,
			},
		};
	});
	const utilityById = new Map(positionedUtilityNodes.map(node => [node.id, node]));
	return {
		positionedNodes: [...positionedModelNodes, ...positionedUtilityNodes],
		positionedEdges: edges.map(edge => ({
			...edge,
			data: {
				...edge.data,
				route:
					edge.type === 'state-utility'
						? getStateUtilityRoute(
								parentById.get(edge.source),
								utilityById.get(edge.target),
							)
						: (routeByEdgeId.get(edge.id) ??
							getStraightRoute(
								parentById.get(edge.source),
								parentById.get(edge.target),
							)),
			},
		})),
	};
};

const getStateUtilityRoute = (
	parent: ReactFlowInfluenceNode | undefined,
	utility: ReactFlowInfluenceNode | undefined,
) => {
	if (!parent || !utility) return;
	const points: InfluenceEdgePoint[] = [
		[
			parent.position.x + (parent.measured?.width ?? defaultNodeWidth) / 2,
			parent.position.y + (parent.measured?.height ?? defaultNodeHeight),
		],
		[
			utility.position.x + (utility.measured?.width ?? defaultNodeWidth) / 2,
			utility.position.y,
		],
	];
	return { points, path: buildRoundedPolylinePath(points), ...getEdgeLabelPosition(points) };
};

// Some ELK algorithms (e.g. force, stress, radial) only place nodes and return no arc routes.
const getStraightRoute = (
	source: ReactFlowInfluenceNode | undefined,
	target: ReactFlowInfluenceNode | undefined,
) => {
	if (!source || !target) return;
	const box = (node: ReactFlowInfluenceNode) => {
		const w = node.measured?.width ?? defaultNodeWidth;
		const h = node.measured?.height ?? defaultNodeHeight;
		return { cx: node.position.x + w / 2, cy: node.position.y + h / 2, w, h };
	};
	const from = box(source);
	const to = box(target);
	const dx = to.cx - from.cx;
	const dy = to.cy - from.cy;
	if (!dx && !dy) return;
	const toBorder = (
		{ cx, cy, w, h }: ReturnType<typeof box>,
		sign: number,
	): InfluenceEdgePoint => {
		const scale = Math.min(
			dx ? w / 2 / Math.abs(dx) : Infinity,
			dy ? h / 2 / Math.abs(dy) : Infinity,
		);
		return [cx + sign * dx * scale, cy + sign * dy * scale];
	};
	const points = [toBorder(from, 1), toBorder(to, -1)];
	return { points, path: buildRoundedPolylinePath(points), ...getEdgeLabelPosition(points) };
};
