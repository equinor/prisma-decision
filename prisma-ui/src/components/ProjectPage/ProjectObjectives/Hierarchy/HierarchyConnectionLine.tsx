import { ConnectionLineComponentProps, getStraightPath } from '@xyflow/react';

export const HierarchyConnectionLine = ({
	fromX,
	fromY,
	toX,
	toY,
}: ConnectionLineComponentProps) => {
	const [path] = getStraightPath({ sourceX: fromX, sourceY: fromY, targetX: toX, targetY: toY });
	return (
		<path
			d={path}
			fill='none'
			strokeWidth={1.5}
			strokeDasharray='6 4'
			className='stroke-primary-resting'
		/>
	);
};
