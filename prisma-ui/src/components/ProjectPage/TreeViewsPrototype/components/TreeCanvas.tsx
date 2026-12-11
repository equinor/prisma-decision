import { Background, Node, NodeProps, ReactFlow, ReactFlowProvider } from '@xyflow/react';
import { ReactNode, useMemo } from 'react';
import '../treeViewsPrototype.css';

type TreeNodeData = { content: ReactNode };

const TreeContentNode = ({ data }: NodeProps<Node<TreeNodeData>>) => (
	<div className='tvp-tree cursor-default p-6'>{data.content}</div>
);

const nodeTypes = { treeContent: TreeContentNode };

/**
 * Pan/zoom canvas for a tree laid out with HTML and CSS: the whole tree is one React Flow node,
 * so the existing toolbar and zoom controls keep working.
 */
export const TreeCanvas = ({
	children,
	toolbar,
	overlay,
	fitKey,
}: {
	children: ReactNode;
	toolbar?: ReactNode;
	overlay?: ReactNode;
	/** Fits the view again when this changes, e.g. when the data arrives. */
	fitKey?: string;
}) => {
	const nodes = useMemo<Node<TreeNodeData>[]>(
		() => [
			{
				id: 'tree',
				type: 'treeContent',
				position: { x: 0, y: 0 },
				data: { content: children },
				draggable: false,
				selectable: false,
				focusable: false,
			},
		],
		[children],
	);
	return (
		<div className='absolute inset-0 rounded-sm bg-(--eds-background-canvas)'>
			<ReactFlowProvider>
				<ReactFlow
					key={fitKey}
					nodes={nodes}
					edges={[]}
					nodeTypes={nodeTypes}
					minZoom={0.05}
					maxZoom={2}
					nodesDraggable={false}
					nodesConnectable={false}
					elementsSelectable={false}
					zoomOnDoubleClick={false}
					proOptions={{ hideAttribution: true }}
					fitView
					fitViewOptions={{
						maxZoom: 1,
						padding: { top: '72px', right: '24px', bottom: '24px', left: '24px' },
					}}
				>
					<Background />
					{toolbar}
				</ReactFlow>
			</ReactFlowProvider>
			{overlay}
		</div>
	);
};
