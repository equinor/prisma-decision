import { useHotkey } from '@tanstack/react-hotkeys';
import { Dimensions, NodeChange, OnConnectEnd } from '@xyflow/react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { MouseEvent, useState } from 'react';
import { useSelectedProjectObjectives } from '../../../../hooks/useSelectedProjectObjectives';
import { ObjectiveType } from '../../../../utils/objectiveHierarchy';
import { useSelectedProject } from '../../ProjectContext';
import { ObjectiveCard, ObjectiveCardNode, objectiveCardTitle } from './ObjectiveCard';
import { PositionedCard } from './useGlidingPositions';
import { ObjectiveEdgeLine } from './ObjectiveEdgeLine';
import {
	hoverEdgeAtom,
	hoveredEdgeIdAtom,
	hoveredObjectiveIdAtom,
	openCardAtom,
	selectedEdgeIdAtom,
} from './hierarchyAtoms';
import { useObjectiveLinking } from './useObjectiveLinking';

const ignoredClickTargets = 'button, .react-flow__handle, [role=menu]';

/** State and handlers shared by the Diagram and the Tree. */
export const useHierarchyFlow = (variant: 'diagram' | 'tree') => {
	const project = useSelectedProject();
	const { selectedObjectives } = useSelectedProjectObjectives();
	const { link, unlink, edges } = useObjectiveLinking();
	const [sizes, setSizes] = useState<Record<string, Dimensions>>({});
	const [openCard, setOpenCard] = useAtom(openCardAtom);
	const [selectedEdgeId, setSelectedEdgeId] = useAtom(selectedEdgeIdAtom(project.id));
	const hoveredObjectiveId = useAtomValue(hoveredObjectiveIdAtom);
	const hoveredEdgeId = useAtomValue(hoveredEdgeIdAtom);
	const hoverEdge = useSetAtom(hoverEdgeAtom);
	const byId = Object.fromEntries(selectedObjectives.map(objective => [objective.id, objective]));

	const buildNodes = (
		cards: PositionedCard[],
		width: number,
		drag?: { id: string; type: ObjectiveType },
	): ObjectiveCardNode[] =>
		cards.flatMap(({ id, position }) => {
			const objective = byId[id];
			if (!objective) return [];
			const previewType = drag?.id === id ? drag.type : undefined;
			return [
				{
					id,
					type: objective.type,
					position,
					measured: sizes[id],
					data: { objective, variant, width, previewType },
					...(variant === 'diagram'
						? {
								dragHandle: `.${objectiveCardTitle}`,
								zIndex: drag?.id === id || openCard?.id === id ? 10 : 1,
							}
						: // Non-draggable, non-selectable tree nodes need explicit pointer events.
							{ style: { pointerEvents: 'all' } }),
				},
			];
		});

	const focusedObjectiveId = hoveredObjectiveId ?? openCard?.id;
	const flowEdges: ObjectiveEdgeLine[] = edges.map(edge => {
		const highlighted =
			edge.id === hoveredEdgeId ||
			edge.id === selectedEdgeId ||
			edge.parent_objective_id === focusedObjectiveId ||
			edge.child_objective_id === focusedObjectiveId;
		return {
			id: edge.id,
			type: 'objective',
			source: edge.parent_objective_id,
			sourceHandle: 'supportedBy',
			target: edge.child_objective_id,
			targetHandle: 'contributesTo',
			selected: edge.id === selectedEdgeId,
			zIndex: highlighted ? 1000 : 0,
			data: { variant, highlighted },
		};
	});

	const onNodesChange = (changes: NodeChange<ObjectiveCardNode>[]) => {
		const resized = changes.flatMap(change =>
			change.type === 'dimensions' && change.dimensions
				? [[change.id, change.dimensions] as const]
				: [],
		);
		if (resized.length > 0)
			setSizes(current => ({ ...current, ...Object.fromEntries(resized) }));
	};

	const onConnectEnd: OnConnectEnd = (event, connection) => {
		const point = 'changedTouches' in event ? event.changedTouches[0] : event;
		const toId =
			connection.toNode?.id ??
			document
				.elementFromPoint(point.clientX, point.clientY)
				?.closest('.react-flow__node')
				?.getAttribute('data-id');
		const from = connection.fromNode && byId[connection.fromNode.id];
		const to = toId && byId[toId];
		if (from && to) link(from, to);
	};

	const clearSelection = () => {
		setOpenCard(null);
		setSelectedEdgeId(null);
	};

	useHotkey('Escape', clearSelection);
	useHotkey('Delete', () => selectedEdgeId && unlink([selectedEdgeId]), {
		enabled: !!selectedEdgeId,
	});
	useHotkey('Backspace', () => selectedEdgeId && unlink([selectedEdgeId]), {
		enabled: !!selectedEdgeId,
	});

	return {
		buildNodes,
		sizes,
		edges: flowEdges,
		onNodesChange,
		onConnectEnd,
		onPaneClick: clearSelection,
		onEdgeClick: (_: MouseEvent, edge: { id: string }) => setSelectedEdgeId(edge.id),
		onEdgeMouseEnter: (_: MouseEvent, edge: { id: string }) => hoverEdge(edge.id),
		onEdgeMouseLeave: () => hoverEdge(null),
		isIgnoredClick: (event: MouseEvent) =>
			event.target instanceof Element && !!event.target.closest(ignoredClickTargets),
	};
};

/** Props that turn React Flow into a fixed, non-zoomable board. */
export const fixedBoardProps = {
	nodeTypes: {
		Strategic: ObjectiveCard,
		Fundamental: ObjectiveCard,
		Mean: ObjectiveCard,
	},
	proOptions: { hideAttribution: true },
	panOnDrag: false,
	panOnScroll: false,
	zoomOnScroll: false,
	zoomOnPinch: false,
	zoomOnDoubleClick: false,
	preventScrolling: false,
	elementsSelectable: false,
	connectOnClick: false,
	viewport: { x: 0, y: 0, zoom: 1 },
	minZoom: 1,
	maxZoom: 1,
} as const;
