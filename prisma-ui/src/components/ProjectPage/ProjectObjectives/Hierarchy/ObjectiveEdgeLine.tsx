import { Icon } from '@equinor/eds-core-react';
import { close } from '@equinor/eds-icons';
import {
	BaseEdge,
	Edge,
	EdgeLabelRenderer,
	EdgeProps,
	getBezierPath,
	getSmoothStepPath,
} from '@xyflow/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { cn } from '../../../../utils/cn';
import { hoverEdgeAtom, hoveredEdgeIdAtom } from './hierarchyAtoms';
import { useObjectiveLinking } from './useObjectiveLinking';

export type ObjectiveEdgeLineData = {
	variant: 'diagram' | 'tree';
	highlighted: boolean;
};
export type ObjectiveEdgeLine = Edge<ObjectiveEdgeLineData, 'objective'>;

const arrowStub = 12;

// The curve stops short of the card and ends in a straight stub, so the arrowhead lies level
// instead of following the curve's bend.
const getDiagramPath = (geometry: Parameters<typeof getBezierPath>[0]) => {
	const [curve, labelX, labelY] = getBezierPath({
		...geometry,
		targetX: geometry.targetX - arrowStub,
	});
	return [`${curve} L ${geometry.targetX},${geometry.targetY}`, labelX, labelY] as const;
};

export const ObjectiveEdgeLine = ({
	id,
	data,
	selected,
	...geometry
}: EdgeProps<ObjectiveEdgeLine>) => {
	const hoveredEdgeId = useAtomValue(hoveredEdgeIdAtom);
	const hoverEdge = useSetAtom(hoverEdgeAtom);
	const { unlink } = useObjectiveLinking();
	const isDiagram = data?.variant === 'diagram';
	const [path, labelX, labelY] = isDiagram
		? getDiagramPath(geometry)
		: getSmoothStepPath({ ...geometry, borderRadius: 4 });
	const isHovered = hoveredEdgeId === id;
	const isActive = isHovered || selected || data?.highlighted;
	const markerId = `objective-edge-arrow-${id}`;

	return (
		<>
			<defs>
				<marker
					id={markerId}
					markerWidth='10'
					markerHeight='10'
					viewBox='-10 -10 20 20'
					orient='auto-start-reverse'
					refX='0'
					refY='0'
				>
					<polyline
						className='fill-primary-resting stroke-primary-resting'
						strokeLinecap='round'
						strokeLinejoin='round'
						points='-8,-5 0,0 -8,5 -8,-5'
					/>
				</marker>
			</defs>
			<BaseEdge
				id={id}
				path={path}
				interactionWidth={16}
				markerEnd={`url(#${markerId})`}
				className={cn(
					'stroke-primary-resting! transition-[stroke-width]',
					isActive ? 'stroke-[2.5px]!' : 'stroke-[1.5px]!',
				)}
			/>
			{isDiagram && isHovered && (
				<EdgeLabelRenderer>
					<button
						type='button'
						aria-label='Remove link'
						className='nodrag nopan bg-background-default border-primary-resting text-primary-resting hover:bg-primary-hover-alt pointer-events-auto absolute flex size-6 items-center justify-center rounded-full border'
						style={{
							transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
							// Above highlighted edges, which are raised to z-index 1000.
							zIndex: 1001,
						}}
						onMouseEnter={() => hoverEdge(id)}
						onMouseLeave={() => hoverEdge(null)}
						onClick={() => {
							hoverEdge(null);
							unlink([id]);
						}}
					>
						<Icon data={close} size={16} />
					</button>
				</EdgeLabelRenderer>
			)}
		</>
	);
};
