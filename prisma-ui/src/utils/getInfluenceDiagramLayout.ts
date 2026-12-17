import { Edge as FlowEdge } from '@xyflow/react';
import ELK, { ElkExtendedEdge, ElkNode, ElkPort, LayoutOptions } from 'elkjs/lib/elk.bundled.js';
import { ReactFlowInfluenceNode } from '../types';
import { buildRoundedPolylinePath } from './buildRoundedPolylinePath';
import { InfluenceEdgeData, InfluenceEdgePoint } from './convertToInfluenceEdges';
import { getEdgeLabelPosition } from './getEdgeLabelPosition';
import { createUtilityRouter } from './routeAroundStateUtilities';

const elk = new ELK();

const defaultNodeWidth = 350;
const defaultNodeHeight = 140;

const getInfluenceEdgePoints = (edge: ElkExtendedEdge) => {
	const section = edge.sections?.[0];
	if (!section) return;

	const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint].filter(
		point => !!point,
	);

	if (points.length < 2) return;
	return points.map<InfluenceEdgePoint>(point => [point.x, point.y]);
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
	const utilityByParent = new Map(
		stateUtilityNodes.map(node => [node.data.stateUtilityParentId, node]),
	);
	const algorithm = layoutOptions['elk.algorithm'] ?? 'layered';
	const layered = algorithm === 'layered';
	const tree = algorithm === 'mrtree';
	const direction = layoutOptions['elk.direction'] ?? 'RIGHT';
	// Tree routes from the original node bounds and needs space for the overhang.
	const utilityClearance = tree
		? 40 +
			Math.max(
				0,
				...modelNodes.map(node => {
					const utility = utilityByParent.get(node.id);
					return utility
						? Math.max(height(utility) + utilityGap, width(utility) - width(node))
						: 0;
				}),
			)
		: 40;
	if (nodes.length < 2) {
		return {
			positionedNodes: nodes,
			positionedEdges: edges,
		};
	}

	// Give ELK the full footprint, but keep each model arc on the parent shape.
	const children = modelNodes.map((node): ElkNode => {
		const utility = utilityByParent.get(node.id);
		const w = width(node);
		const h = height(node);
		if (!utility || tree) return { id: node.id, width: w, height: h };
		const span = Math.max(w, width(utility));
		const group = { id: node.id, width: span, height: h + utilityGap + height(utility) };
		if (!layered) return group;
		const ports = (outgoing: boolean): ElkPort[] => {
			const north = direction === (outgoing ? 'UP' : 'DOWN');
			const east = outgoing !== (direction === 'LEFT');
			return modelEdges
				.filter(edge => (outgoing ? edge.source : edge.target) === node.id)
				.map((edge, index, edges) => {
					const fraction = (index + 1) / (edges.length + 1);
					return {
						id: `${edge.id}:${outgoing ? 'out' : 'in'}`,
						width: 0,
						height: 0,
						x: north ? (span - w) / 2 + w * fraction : east ? span : 0,
						y: north ? 0 : h * fraction,
						layoutOptions: {
							'elk.port.side': north ? 'NORTH' : east ? 'EAST' : 'WEST',
						},
					};
				});
		};
		return {
			...group,
			layoutOptions: { 'elk.portConstraints': 'FIXED_POS' },
			ports: [...ports(false), ...ports(true)],
		};
	});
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
			...(stateUtilityNodes.length > 0 && {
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
				'elk.layered.spacing.edgeNodeBetweenLayers': String(
					Math.max(
						Number(layoutOptions['elk.layered.spacing.edgeNodeBetweenLayers'] ?? 100),
						20,
					),
				),
			}),
		},
		children,
		edges: modelEdges.map(edge => ({
			id: edge.id,
			sources: [layered && utilityByParent.has(edge.source) ? `${edge.id}:out` : edge.source],
			targets: [layered && utilityByParent.has(edge.target) ? `${edge.id}:in` : edge.target],
		})),
	};

	let layoutedGraph = await elk.layout(graph);
	if (stateUtilityNodes.length && !layered && !tree) {
		// Force, Stress and Radial can put an endpoint inside another node's Utility.
		// Separate the groups before drawing straight arcs from the actual shapes.
		layoutedGraph = await elk.layout({
			id: graph.id,
			layoutOptions: { 'elk.algorithm': 'sporeOverlap', 'elk.spacing.nodeNode': '40' },
			children: layoutedGraph.children,
		});
	}
	const layoutedNodesById = new Map(
		(layoutedGraph.children ?? []).map(layoutedNode => [layoutedNode.id, layoutedNode]),
	);
	const pointsByEdgeId = new Map(
		(layoutedGraph.edges ?? [])
			.map(layoutedEdge => {
				const points = getInfluenceEdgePoints(layoutedEdge);
				return points ? ([layoutedEdge.id, points] as const) : undefined;
			})
			.filter(entry => entry !== undefined),
	);

	const positionedModelNodes = modelNodes.map(node => {
		const layoutedNode = layoutedNodesById.get(node.id);
		if (!layoutedNode) return node;
		return {
			...node,
			position: {
				x:
					(layoutedNode.x ?? node.position.x) +
					((layoutedNode.width ?? width(node)) - width(node)) / 2,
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
	const positionedUtilityByParent = new Map(
		positionedUtilityNodes.map(node => [node.data.stateUtilityParentId, node]),
	);
	const bounds = (node: ReactFlowInfluenceNode) => ({
		left: node.position.x,
		right: node.position.x + width(node),
		top: node.position.y,
		bottom: node.position.y + height(node),
	});
	const avoidUtilities =
		positionedUtilityNodes.length && !layered
			? createUtilityRouter(
					new Map(
						positionedModelNodes.map(node => {
							const utility = positionedUtilityByParent.get(node.id);
							return [
								node.id,
								{ body: bounds(node), utility: utility && bounds(utility) },
							];
						}),
					),
				)
			: undefined;
	const getRoute = (edge: FlowEdge<InfluenceEdgeData>) => {
		const source = parentById.get(edge.source);
		if (edge.type === 'state-utility') {
			return getStateUtilityRoute(source, utilityById.get(edge.target));
		}
		const base =
			pointsByEdgeId.get(edge.id) ?? getStraightPoints(source, parentById.get(edge.target));
		if (!base) return;
		const points = avoidUtilities?.(base, edge.source, edge.target) ?? base;
		return { points, path: buildRoundedPolylinePath(points), ...getEdgeLabelPosition(points) };
	};
	return {
		positionedNodes: [...positionedModelNodes, ...positionedUtilityNodes],
		positionedEdges: edges.map(edge => ({
			...edge,
			data: { ...edge.data, route: getRoute(edge) },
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
const getStraightPoints = (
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
	return [toBorder(from, 1), toBorder(to, -1)];
};
