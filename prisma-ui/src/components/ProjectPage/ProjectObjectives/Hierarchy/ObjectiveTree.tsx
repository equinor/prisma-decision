import { ReactFlow } from '@xyflow/react';
import { objectiveTypeLabel } from '../../../../utils/objectiveHierarchy';
import { objectiveTypes } from '../../../../validators';
import { HierarchyConnectionLine } from './HierarchyConnectionLine';
import { ObjectiveCard } from './ObjectiveCard';
import { ObjectiveEdgeLine } from './ObjectiveEdgeLine';
import { fixedBoardProps, useHierarchyFlow } from './useHierarchyFlow';
import { useGlidingPositions } from './useGlidingPositions';
import { useObjectiveHierarchyLayout } from './useObjectiveHierarchyLayout';

const nodeTypes = { objective: ObjectiveCard };
const edgeTypes = { objective: ObjectiveEdgeLine };

const cardWidth = 140;
const cardHeight = 40;
const cardGap = 16;
const lanePaddingX = 28;
const lanePaddingY = 16;
const laneHeight = cardHeight + 2 * lanePaddingY;
const laneGap = 40;
const rowHeight = laneHeight + laneGap;

export const ObjectiveTree = () => {
	const { objectives, positions } = useObjectiveHierarchyLayout({
		direction: 'DOWN',
		cardWidth,
		cardHeight,
		gap: cardGap,
	});
	const flow = useHierarchyFlow('tree');
	const targets = positions.map(({ id, level, offset }) => ({
		id,
		position: { x: lanePaddingX + offset, y: level * rowHeight + lanePaddingY },
	}));
	const { cards } = useGlidingPositions(targets);
	const nodes = flow.buildNodes(cards, cardWidth);
	const width =
		Math.max(0, ...positions.map(({ offset }) => offset + cardWidth)) + 2 * lanePaddingX;
	const height = objectiveTypes.length * rowHeight - laneGap;

	return (
		<div className='flex w-full gap-4'>
			<div className='flex w-36 shrink-0 flex-col' style={{ gap: laneGap }}>
				{objectiveTypes.map(type => (
					<h3
						key={type}
						className='flex items-center gap-3 font-medium'
						style={{ height: laneHeight }}
					>
						{objectiveTypeLabel(type)}
						<span className='bg-background-light flex h-6 min-w-8 items-center justify-center rounded-full px-2 text-sm'>
							{objectives.filter(objective => objective.type === type).length}
						</span>
					</h3>
				))}
			</div>
			<div className='min-w-0 flex-1 overflow-x-auto' aria-label='Objective tree'>
				<div className='relative min-w-full' style={{ width, height }}>
					{objectiveTypes.map((type, level) => (
						<div
							key={type}
							className='bg-background-light absolute inset-x-0 rounded-sm'
							style={{ top: level * rowHeight, height: laneHeight }}
						/>
					))}
					<ReactFlow
						{...fixedBoardProps}
						nodes={nodes}
						edges={flow.edges}
						nodeTypes={nodeTypes}
						edgeTypes={edgeTypes}
						nodesDraggable={false}
						connectionLineComponent={HierarchyConnectionLine}
						onNodesChange={flow.onNodesChange}
						onConnectEnd={flow.onConnectEnd}
						onPaneClick={flow.onPaneClick}
						onEdgeMouseEnter={flow.onEdgeMouseEnter}
						onEdgeMouseLeave={flow.onEdgeMouseLeave}
						className='bg-transparent!'
					/>
				</div>
			</div>
		</div>
	);
};
