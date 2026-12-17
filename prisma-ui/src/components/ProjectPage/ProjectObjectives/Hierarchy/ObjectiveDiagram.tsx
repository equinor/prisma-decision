import { Icon } from '@equinor/eds-core-react';
import { add } from '@equinor/eds-icons';
import { useMeasure } from '@uidotdev/usehooks';
import { CoordinateExtent, ReactFlow } from '@xyflow/react';
import { useSetAtom } from 'jotai';
import { useState } from 'react';
import { useUpdateObjective } from '../../../../hooks/api/useUpdateObjective';
import {
	diagramSpacing,
	getDiagramLayout,
	QuickAdd,
} from '../../../../utils/getObjectiveHierarchyLayout';
import { objectiveTypeLabel } from '../../../../utils/objectiveHierarchy';
import { objectiveTypes } from '../../../../validators';
import { cn } from '../../../../utils/cn';
import { HierarchyConnectionLine } from './HierarchyConnectionLine';
import { toggleCardAtom } from './hierarchyAtoms';
import { ObjectiveCard, objectiveCardTitle, ObjectiveCardNode } from './ObjectiveCard';
import { ObjectiveEdgeLine } from './ObjectiveEdgeLine';
import { QuickAddObjective } from './QuickAddObjective';
import { fixedBoardProps, useHierarchyFlow } from './useHierarchyFlow';
import { PositionedCard, useGlidingPositions } from './useGlidingPositions';
import { useObjectiveHierarchyLayout } from './useObjectiveHierarchyLayout';

const nodeTypes = { objective: ObjectiveCard };
const edgeTypes = { objective: ObjectiveEdgeLine };

const { columnGap, columnPadding, cardHeight, cardGap, quickAddTop } = diagramSpacing;
const addButtonHeight = 40;

export const ObjectiveDiagram = () => {
	const [boardRef, { width: boardWidth }] = useMeasure<HTMLDivElement>();
	const [quickAddRef, { height: quickAddHeight }] = useMeasure<HTMLDivElement>();
	const columnCount = objectiveTypes.length;
	const columnWidth = Math.max(
		0,
		((boardWidth ?? 0) - (columnCount - 1) * columnGap) / columnCount,
	);
	const cardWidth = Math.max(0, columnWidth - 2 * columnPadding);

	const [quickAdd, setQuickAdd] = useState<(QuickAdd & { ordering: number }) | null>(null);
	const [drag, setDrag] = useState<PositionedCard | null>(null);
	const typeAt = (x: number) => {
		const level = Math.floor((x + cardWidth / 2) / (columnWidth + columnGap));
		return objectiveTypes[Math.min(columnCount - 1, Math.max(0, level))];
	};
	const preview = drag ? { id: drag.id, type: typeAt(drag.position.x) } : undefined;
	const toggleCard = useSetAtom(toggleCardAtom);
	const { mutate: updateObjective } = useUpdateObjective();

	const flow = useHierarchyFlow('diagram');
	const { objectives, positions } = useObjectiveHierarchyLayout({
		direction: 'RIGHT',
		cardWidth,
		cardHeight,
		gap: cardGap,
		sizes: flow.sizes,
	});

	const { targets, columns } = getDiagramLayout(positions, columnWidth, quickAdd, quickAddHeight);
	const { cards, placeCard, glide } = useGlidingPositions(targets);
	const nodes = flow.buildNodes(
		drag ? cards.map(card => (card.id === drag.id ? drag : card)) : cards,
		cardWidth,
		preview,
	);

	const addTop = ({ level, place }: QuickAdd) =>
		place === 'top' ? quickAddTop : columns[level].bottomAddY;
	const buttonsBottom = Math.max(...columns.map(column => column.bottomAddY)) + addButtonHeight;
	const formBottom = quickAdd ? addTop(quickAdd) + (quickAddHeight ?? 0) : 0;
	const boardHeight = Math.max(buttonsBottom, formBottom) + columnPadding;

	// An expanding card can outgrow the previous layout before ELK returns the new height.
	const nodeExtent: CoordinateExtent = [
		[columnPadding, columnPadding],
		[(boardWidth ?? 0) - columnPadding, drag ? boardHeight - columnPadding : Infinity],
	];

	const onNodeDragStop = (_: unknown, { data: { objective }, position }: ObjectiveCardNode) => {
		setDrag(null);
		placeCard({ id: objective.id, position });
		const type = typeAt(position.x);
		if (type === objective.type) glide();
		else updateObjective({ ...objective, type }, { onError: glide });
	};

	const orderings = objectives.map(objective => objective.ordering);
	const newOrdering = (place: QuickAdd['place']) =>
		place === 'top' ? Math.min(1, ...orderings) - 1 : Math.max(-1, ...orderings) + 1;

	return (
		<div ref={boardRef} className='flex w-full flex-col gap-2'>
			<div className='flex' style={{ gap: columnGap }}>
				{objectiveTypes.map(type => (
					<h3 key={type} className='flex flex-1 items-center gap-2 text-lg font-medium'>
						{objectiveTypeLabel(type)}
						<span className='bg-background-light flex h-6 min-w-8 items-center justify-center rounded-full px-2 text-sm'>
							{objectives.filter(objective => objective.type === type).length}
						</span>
					</h3>
				))}
			</div>
			<div className='relative' style={{ height: boardHeight }}>
				{objectiveTypes.map((type, level) => (
					<div
						key={type}
						aria-label={`${objectiveTypeLabel(type)} column`}
						className={cn(
							'bg-background-light absolute top-0 bottom-0 rounded-sm outline-2 outline-transparent transition-[outline-color]',
							preview?.type === type && 'outline-primary-resting',
						)}
						style={{ left: columns[level].left, width: columnWidth }}
					/>
				))}
				<ReactFlow
					{...fixedBoardProps}
					nodes={nodes}
					edges={flow.edges.map(edge => ({
						...edge,
						hidden: edge.source === drag?.id || edge.target === drag?.id,
					}))}
					nodeTypes={nodeTypes}
					edgeTypes={edgeTypes}
					connectionLineComponent={HierarchyConnectionLine}
					nodeExtent={nodeExtent}
					onNodesChange={flow.onNodesChange}
					onNodeDrag={(_, { id, position }) => setDrag({ id, position })}
					onNodeDragStop={onNodeDragStop}
					onNodeClick={(event, node) => {
						const onTitle =
							event.target instanceof Element &&
							!!event.target.closest(`.${objectiveCardTitle}`);
						if (!onTitle || flow.isIgnoredClick(event)) return;
						toggleCard(node.id, 'showContent');
					}}
					onConnectEnd={flow.onConnectEnd}
					onPaneClick={flow.onPaneClick}
					onEdgeClick={flow.onEdgeClick}
					onEdgeMouseEnter={flow.onEdgeMouseEnter}
					onEdgeMouseLeave={flow.onEdgeMouseLeave}
					className={cn('bg-transparent!', drag && 'z-1!')}
				/>
				<div className='pointer-events-none absolute inset-0'>
					{objectiveTypes.map((type, level) => {
						const hasCards = objectives.some(objective => objective.type === type);
						const places: QuickAdd['place'][] = hasCards ? ['top', 'bottom'] : ['top'];
						return places.map(place => {
							const isOpen = quickAdd?.level === level && quickAdd.place === place;
							return (
								<div
									key={`${type}-${place}`}
									ref={isOpen ? quickAddRef : undefined}
									className='absolute'
									style={{
										left: columns[level].x,
										top: addTop({ level, place }),
										width: cardWidth,
										zIndex: isOpen ? 20 : undefined,
									}}
								>
									{isOpen ? (
										<QuickAddObjective
											type={type}
											ordering={quickAdd.ordering}
											onClose={() => setQuickAdd(null)}
										/>
									) : (
										<button
											type='button'
											className='text-primary-resting hover:bg-primary-hover-alt pointer-events-auto flex h-10 w-full items-center gap-2 rounded-sm px-2 text-sm'
											onClick={() =>
												setQuickAdd({
													level,
													place,
													ordering: newOrdering(place),
												})
											}
										>
											<Icon data={add} size={16} />
											Add objective
										</button>
									)}
								</div>
							);
						});
					})}
				</div>
			</div>
		</div>
	);
};
