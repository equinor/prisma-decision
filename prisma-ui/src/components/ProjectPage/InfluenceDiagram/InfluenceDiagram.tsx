import { Background, ConnectionMode, ReactFlow, SelectionMode } from '@xyflow/react';
import { useState } from 'react';

import { useSelectedProjectIssues } from '../../../hooks/useSelectedProjectIssues';
import { EditIssueSheet } from '../../common/EditIssueSheet/EditIssueSheet';
import { ConnectionLine, ShapeConnectionLine } from './ConnectingLine';
import { DecisionNode } from './DecisionNode';
import { InfluenceEdge } from './InfluenceEdge';
import { UncertaintyNode } from './UncertaintyNode';
import { UtilityNode } from './UtilityNode';
import { useInfluenceDiagram } from './useInfluenceDiagram';
import { InfluenceDiagramTool, InfluenceDiagramToolbar } from './InfluenceDiagramToolbar';
import { useInfluenceDiagramView } from './useInfluenceDiagramView';
import { ShapeEdge } from './Shape/ShapeEdge';
import { ShapeNode } from './Shape/ShapeNode';
import { ShapeSheetContext } from './Shape/ShapeSheetContext';
import { SheetView } from '../../common/EditIssueSheet/useIssueSheetTable';
import { StateUtilityEdge } from './Shape/StateUtilityEdge';

const nodeTypes = {
	decision: DecisionNode,
	uncertainty: UncertaintyNode,
	utility: UtilityNode,
};

const edgeTypes = { 'issue-edge': InfluenceEdge };
const shapeEdgeTypes = { 'issue-edge': ShapeEdge, 'state-utility': StateUtilityEdge };
const shapeNodeTypes = {
	decision: ShapeNode,
	uncertainty: ShapeNode,
	utility: ShapeNode,
	'state-utility': ShapeNode,
};

export const InfluenceDiagram = () => {
	const [view, setView] = useInfluenceDiagramView();
	const [tool, setTool] = useState<InfluenceDiagramTool>('pan');
	const {
		nodes,
		edges,
		onConnect,
		onEdgesDelete,
		isValidConnection,
		onNodesChange,
		onEdgesChange,
		onReconnect,
		onReconnectStart,
		onReconnectEnd,
		onEdgeMouseEnter,
		onEdgeMouseLeave,
	} = useInfluenceDiagram();
	const issues = useSelectedProjectIssues();
	// A new object per request, so asking for a view again switches an already open sheet
	const [sheetRequest, setSheetRequest] = useState<{ issueId: string; view: SheetView } | null>(
		null,
	);
	const sheetIssueId = sheetRequest?.issueId ?? null;
	const openSheet = (issueId: string, view: SheetView = 'details') =>
		setSheetRequest({ issueId, view });
	// The sheet closes when its Issue leaves the diagram (deleted, or moved out of the boundary)
	const sheetIssue =
		view === 'shape' && nodes.some(node => node.data.issue_id === sheetIssueId)
			? issues.find(issue => issue.id === sheetIssueId)
			: undefined;

	return (
		<ShapeSheetContext value={view === 'shape' ? openSheet : null}>
			<div
				className='influence-diagram bg-background-light absolute
			inset-0 rounded-sm'
			>
				<ReactFlow
					minZoom={0.1}
					nodes={nodes}
					edges={edges}
					defaultEdgeOptions={{
						type: 'issue-edge',
					}}
					selectionMode={SelectionMode.Partial}
					connectionMode={ConnectionMode.Strict}
					onEdgesChange={onEdgesChange}
					onEdgesDelete={onEdgesDelete}
					zoomOnDoubleClick={false}
					connectOnClick={false}
					nodesDraggable={false}
					selectionKeyCode={['Control']}
					onReconnect={onReconnect}
					panOnDrag={tool === 'pan'}
					selectionOnDrag={tool === 'selection'}
					onNodesChange={onNodesChange}
					onReconnectStart={onReconnectStart}
					onReconnectEnd={onReconnectEnd}
					onEdgeMouseEnter={onEdgeMouseEnter}
					onEdgeMouseLeave={onEdgeMouseLeave}
					onNodeClick={(event, node) => {
						// Only the shape itself opens the sheet, not its controls or inline tables
						if (view !== 'shape') return;
						if (!(event.target as Element).closest('.influence-shape-body')) return;
						if (sheetIssueId === node.data.issue_id) {
							onNodesChange([{ id: node.id, type: 'select', selected: false }]);
							setSheetRequest(null);
						} else {
							openSheet(node.data.issue_id);
						}
					}}
					nodeTypes={view === 'shape' ? shapeNodeTypes : nodeTypes}
					edgeTypes={view === 'shape' ? shapeEdgeTypes : edgeTypes}
					connectionLineComponent={
						view === 'shape' ? ShapeConnectionLine : ConnectionLine
					}
					onConnect={onConnect}
					isValidConnection={isValidConnection}
					proOptions={{ hideAttribution: true }}
					fitView
				>
					<Background />
					<InfluenceDiagramToolbar
						view={view}
						onViewChange={setView}
						tool={tool}
						onToolChange={setTool}
					/>
				</ReactFlow>
				{sheetIssue && (
					<EditIssueSheet
						issue={sheetIssue}
						open
						dialog={false}
						requestedView={sheetRequest ?? undefined}
						onClose={() => setSheetRequest(null)}
					/>
				)}
			</div>
		</ShapeSheetContext>
	);
};
