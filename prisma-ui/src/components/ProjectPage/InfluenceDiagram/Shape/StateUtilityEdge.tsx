import { BaseEdge, Edge, EdgeProps, useInternalNode } from '@xyflow/react';
import { useId } from 'react';
import { InfluenceEdgeData } from '../../../../utils/convertToInfluenceEdges';
import { getShapeEdgeRoute } from './getShapeEdgeRoute';

export const StateUtilityEdge = ({
	id,
	source,
	target,
	data,
}: EdgeProps<Edge<InfluenceEdgeData>>) => {
	const sourceNode = useInternalNode(source);
	const targetNode = useInternalNode(target);
	const markerId = useId();
	const route = getShapeEdgeRoute(data?.route, sourceNode, targetNode);
	if (!route) return null;
	return (
		<>
			<defs>
				<marker
					id={markerId}
					markerWidth='12.5'
					markerHeight='12.5'
					viewBox='-10 -10 20 20'
					markerUnits='strokeWidth'
					refX='0'
					refY='0'
					orient='auto-start-reverse'
				>
					<polyline
						points='-5,-4 0,0 -5,4 -5,-4'
						strokeLinecap='round'
						strokeLinejoin='round'
						className='fill-(--eds-background-interactive-neutral-emphasis-default) stroke-(--eds-background-interactive-neutral-emphasis-default)'
					/>
				</marker>
			</defs>
			<BaseEdge
				id={id}
				path={route.path}
				markerEnd={`url(#${markerId})`}
				interactionWidth={0}
				className='pointer-events-none stroke-(--eds-background-interactive-neutral-emphasis-default)! stroke-2!'
			/>
		</>
	);
};
