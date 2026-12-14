import ELK, { ElkNode } from 'elkjs/lib/elk.bundled.js';
import { Objective, ObjectiveEdge, objectiveTypes } from '../validators';
import { objectiveLevel } from './objectiveHierarchy';

const elk = new ELK();

export type ObjectiveHierarchyLayoutOptions = {
	/** RIGHT lays levels out as columns (Diagram), DOWN as rows (Tree). */
	direction: 'RIGHT' | 'DOWN';
	cardWidth: number;
	cardHeight: number;
	sizes?: Readonly<Record<string, { height: number }>>;
	gap: number;
};

/** `offset` is the position along the level: y in a column, x in a row. */
export type ObjectiveHierarchyPosition = { id: string; level: number; offset: number; end: number };

/**
 * Objectives are expected sorted by `ordering`. Linked objectives are laid out by ELK with one
 * layer per level. In the Diagram unlinked objectives ordered before the first linked one go above
 * them and the rest below; in the Tree they follow them, starting at the same x in every row.
 */
export const getObjectiveHierarchyLayout = async (
	objectives: readonly Objective[],
	edges: readonly ObjectiveEdge[],
	{ direction, cardWidth, cardHeight, gap, sizes }: ObjectiveHierarchyLayoutOptions,
): Promise<ObjectiveHierarchyPosition[]> => {
	const linkedIds = new Set(
		edges.flatMap(edge => [edge.parent_objective_id, edge.child_objective_id]),
	);
	const linked = objectives.filter(objective => linkedIds.has(objective.id));
	const levels = Object.fromEntries(linked.map(({ id, type }) => [id, objectiveLevel(type)]));
	const unlinked = objectives.filter(objective => !linkedIds.has(objective.id));
	const isAbove = (objective: Objective) =>
		direction === 'RIGHT' && (!linked.length || objective.ordering < linked[0].ordering);

	const heightOf = (id: string) => sizes?.[id]?.height ?? cardHeight;

	const graph: ElkNode =
		linked.length === 0
			? { id: 'objectives' }
			: await elk.layout({
					id: 'objectives',
					layoutOptions: {
						'elk.algorithm': 'layered',
						'elk.direction': direction,
						'elk.partitioning.activate': 'true',
						// Otherwise disconnected trees are stacked instead of sharing one layer per level.
						'elk.separateConnectedComponents': 'false',
						'elk.spacing.nodeNode': String(gap),
						'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
						'elk.padding': '[top=0,left=0,bottom=0,right=0]',
					},
					children: linked.map(objective => ({
						id: objective.id,
						width: cardWidth,
						height: heightOf(objective.id),
						layoutOptions: {
							'elk.partitioning.partition': String(levels[objective.id]),
						},
					})),
					edges: edges.map(edge => ({
						id: edge.id,
						sources: [edge.parent_objective_id],
						targets: [edge.child_objective_id],
					})),
				});
	const positions: ObjectiveHierarchyPosition[] = [];
	const nextOffset = objectiveTypes.map(() => 0);
	const place = (id: string, level: number, offset = nextOffset[level]) => {
		const end = offset + (direction === 'RIGHT' ? heightOf(id) : cardWidth);
		positions.push({ id, level, offset, end });
		nextOffset[level] = Math.max(nextOffset[level], end + gap);
	};
	const placeUnlinked = ({ id, type }: Objective) => place(id, objectiveLevel(type));
	unlinked.filter(isAbove).forEach(placeUnlinked);
	const linkedStart = Math.max(...nextOffset);
	for (const node of graph.children ?? []) {
		const offset = linkedStart + ((direction === 'RIGHT' ? node.y : node.x) ?? 0);
		place(node.id, levels[node.id], offset);
	}
	// In the tree, unlinked cards start beyond the widest row.
	if (direction === 'DOWN') nextOffset.fill(Math.max(...nextOffset));
	unlinked.filter(objective => !isAbove(objective)).forEach(placeUnlinked);
	return positions;
};

export type QuickAdd = { level: number; place: 'top' | 'bottom' };

export const diagramSpacing = {
	columnGap: 48,
	columnPadding: 12,
	cardHeight: 40,
	cardGap: 8,
	quickAddTop: 6,
	cardsTop: 56,
};

export const getDiagramLayout = (
	positions: readonly ObjectiveHierarchyPosition[],
	columnWidth: number,
	quickAdd: QuickAdd | null,
	quickAddHeight: number | null,
) => {
	const { columnGap, columnPadding, cardGap, quickAddTop, cardsTop } = diagramSpacing;
	const byLevel = Object.groupBy(positions, position => position.level);
	const columns = objectiveTypes.map((_, level) => {
		const left = level * (columnWidth + columnGap);
		const x = left + columnPadding;
		const top =
			quickAdd?.place === 'top' && quickAdd.level === level
				? Math.max(cardsTop, quickAddTop + (quickAddHeight ?? 0) + cardGap)
				: cardsTop;
		const cards = byLevel[level] ?? [];
		const bottomAddY = top + Math.max(0, ...cards.map(card => card.end + cardGap));
		const targets = cards.map(({ id, offset }) => ({ id, position: { x, y: top + offset } }));
		return { left, x, targets, bottomAddY };
	});
	return { columns, targets: columns.flatMap(column => column.targets) };
};
