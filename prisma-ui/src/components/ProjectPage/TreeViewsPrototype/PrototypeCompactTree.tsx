import { Dialog, DialogDismiss, DialogHeading } from '@ariakit/react';
import { Button, Icon } from '@equinor/eds-core-react/next';
import { close } from '@equinor/eds-icons';
import { atom, PrimitiveAtom, useAtom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { useMemo, useState } from 'react';
import { useGetPartialOrder } from '../../../hooks/api/useGetPartialOrder';
import { useHasInfluenceDiagramError } from '../../../hooks/useHasInfluenceDiagramError';
import { useSelectedProjectIssues } from '../../../hooks/useSelectedProjectIssues';
import { InvalidDiagramDialog } from '../../common/DecisionTree/InvalidDiagramDialog';
import { DraggableToolbar } from '../../common/DraggableToolbar/DraggableToolbar';
import {
	ToolbarGroup,
	ToolbarSeparator,
	ToolbarToolButton,
	ToolbarToolGroup,
} from '../../common/DraggableToolbar/Toolbar';
import { ZoomControls } from '../../common/DraggableToolbar/ZoomControls';
import { EditIssueSheet } from '../../common/EditIssueSheet/EditIssueSheet';
import { useSelectedProject } from '../ProjectContext';
import { CompactTree } from './components/CompactTreeView';
import { NodeLayoutSelect, segmentClass, segmentGroupClass } from './components/NodeLayoutSelect';
import { TreeCanvas } from './components/TreeCanvas';
import { VisibilityPopover } from './components/VisibilityPopover';
import {
	branchOffKey,
	buildCompactFromOrder,
	buildCompactFromTree,
	CompactNode,
	CompactReading,
} from './model/compactModel';
import { fromApiTree } from './model/treeModel';
import { compactVisibilityGroups, CompactVisibility } from './model/visibility';
import { useCompactVisibility } from './useCompactVisibility';
import { CompactLook, useTreeViewsPrototypeSettings } from './usePrototypeSettings';
import { useFullTree } from './useFullTree';

const branchOffsAtom = atomFamily<string, PrimitiveAtom<string[]>>(() => atom<string[]>([]));

type Sheet = { issueId: string; nodeKey: string } | null;

const toggleSheet = (issueId: string, nodeKey: string) => (prev: Sheet) =>
	prev?.nodeKey === nodeKey ? null : { issueId, nodeKey };

const merge = (nodeKey: string, stateId: string) => (prev: string[]) =>
	prev.filter(
		key =>
			key !== branchOffKey(nodeKey, stateId) &&
			// Lines branched off inside the closed line go with it
			!key.startsWith(`${nodeKey}>user:${stateId}`),
	);

/**
 * Closes a line. The one left over after branching off has no bracket to return to on its own,
 * so closing it brings back the latest line branched off this node, and they form a bracket again.
 */
const closeLine = (nodeKey: string, stateId: string, implicit?: boolean) => (prev: string[]) => {
	if (!implicit) return merge(nodeKey, stateId)(prev);
	const latest = prev.findLast(key => key.startsWith(`${nodeKey}|`));
	return latest ? merge(nodeKey, latest.slice(nodeKey.length + 1))(prev) : prev;
};

const looks: { value: CompactLook; label: string; tooltip: string }[] = [
	{ value: 'brackets', label: 'Brackets', tooltip: 'Options/outcomes together in a bracket' },
	{ value: 'lines', label: 'Lines', tooltip: 'Options/outcomes fan out as separate lines' },
	{
		value: 'picker',
		label: 'Picker',
		tooltip: 'Options/outcomes hidden; pick one to branch off',
	},
];

const CompactToolbar = ({
	visibility,
	onVisibilityChange,
}: {
	visibility: CompactVisibility;
	onVisibilityChange: (key: keyof CompactVisibility, checked: boolean) => void;
}) => {
	const { states, update } = useTreeViewsPrototypeSettings();
	return (
		<DraggableToolbar aria-label='Compact tree toolbar'>
			<ToolbarToolGroup
				aria-label='How options and outcomes are shown'
				className={segmentGroupClass}
			>
				{looks.map(look => (
					<ToolbarToolButton
						key={look.value}
						tone='neutral'
						tooltip={look.tooltip}
						selected={states === look.value}
						onClick={() => update({ states: look.value })}
						className={segmentClass}
					>
						{look.label}
					</ToolbarToolButton>
				))}
			</ToolbarToolGroup>
			<NodeLayoutSelect />
			<ToolbarSeparator />
			<ToolbarGroup aria-label='Compact tree controls'>
				<ZoomControls />
				<VisibilityPopover
					groups={compactVisibilityGroups}
					value={visibility}
					onChange={onVisibilityChange}
					note='Values show on lines you branch off; a range where paths differ. Every line ends with its EV.'
				/>
			</ToolbarGroup>
		</DraggableToolbar>
	);
};

export const PrototypeCompactTree = ({
	reading,
	states,
}: {
	reading: CompactReading;
	states: CompactLook;
}) => {
	const project = useSelectedProject();
	const issues = useSelectedProjectIssues();
	const { hasError } = useHasInfluenceDiagramError();
	const [visibility, setVisibility] = useCompactVisibility(project.id);
	const { nodeLayout } = useTreeViewsPrototypeSettings();
	const { data: partialOrder = [], isError: orderError } = useGetPartialOrder(project.id);
	const { data: full } = useFullTree(project.id, 'decision');
	// The full tree leaves out impossible options/outcomes and lets A2 split; too-big trees fall back to the order
	const fromTree = !!full?.complete;
	const [branchOffs, setBranchOffs] = useAtom(
		branchOffsAtom(`${project.id}-${fromTree ? reading : 'A1'}`),
	);
	const [sheet, setSheet] = useState<Sheet>(null);
	const [focusNode, setFocusNode] = useState<CompactNode | null>(null);

	const utilities = issues.filter(issue => issue.type === 'Utility' && issue.boundary !== 'out');
	const endName = utilities.length === 1 ? utilities[0].name : 'End';
	const root = useMemo(() => {
		const offs = new Set(branchOffs);
		if (full?.complete)
			return buildCompactFromTree(
				[fromApiTree(full.tree, issues)],
				reading,
				'root',
				offs,
				endName,
			);
		const ordered = partialOrder
			.map(id => issues.find(issue => issue.id === id))
			.filter(issue => issue !== undefined);
		return ordered.length && full
			? buildCompactFromOrder(ordered, 0, 'root', offs, endName)
			: null;
	}, [full, issues, partialOrder, reading, branchOffs, endName]);
	const sheetIssue = sheet && issues.find(issue => issue.id === sheet.issueId);

	return (
		<>
			<TreeCanvas
				fitKey={root ? `tree-${reading}-${states}-${nodeLayout}-${fromTree}` : 'empty'}
				toolbar={
					<CompactToolbar visibility={visibility} onVisibilityChange={setVisibility} />
				}
			>
				{root && (
					<CompactTree
						root={root}
						states={states}
						visibility={visibility}
						nodeLayout={nodeLayout}
						selectedKey={sheet?.nodeKey ?? null}
						onOpenNode={(issueId, nodeKey) => setSheet(toggleSheet(issueId, nodeKey))}
						onBranchOff={(nodeKey, stateId) =>
							setBranchOffs(prev => [...prev, branchOffKey(nodeKey, stateId)])
						}
						onMerge={(nodeKey, stateId, implicit) =>
							setBranchOffs(closeLine(nodeKey, stateId, implicit))
						}
						onZoom={setFocusNode}
					/>
				)}
			</TreeCanvas>
			{(hasError || orderError) && <InvalidDiagramDialog />}
			{focusNode && (
				<FocusModal
					node={focusNode}
					states={states}
					visibility={visibility}
					onClose={() => setFocusNode(null)}
				/>
			)}
			{sheetIssue && !focusNode && (
				<EditIssueSheet
					issue={sheetIssue}
					open
					dialog={false}
					onClose={() => setSheet(null)}
				/>
			)}
		</>
	);
};

/** A compact tree from one node, for detailed exploration that does not change the tree as a whole. */
const FocusModal = ({
	node,
	states,
	visibility,
	onClose,
}: {
	node: CompactNode;
	states: CompactLook;
	visibility: CompactVisibility;
	onClose: () => void;
}) => {
	const issues = useSelectedProjectIssues();
	const { nodeLayout } = useTreeViewsPrototypeSettings();
	const [branchOffs, setBranchOffs] = useState<string[]>([]);
	const [sheet, setSheet] = useState<Sheet>(null);
	const root = useMemo(() => node.rebuild('focus', new Set(branchOffs)), [node, branchOffs]);
	const sheetIssue = sheet && issues.find(issue => issue.id === sheet.issueId);

	return (
		<Dialog
			open
			onClose={onClose}
			portal
			backdrop={<div className='bg-black/40' />}
			hideOnInteractOutside={!sheet}
			hideOnEscape={!sheet}
			data-no-dnd
			className='nodrag nopan nowheel bg-background-default fixed inset-6 z-40 flex flex-col rounded-sm shadow-[0_4px_8px_0_rgba(0,0,0,0.12),0_1px_8px_0_rgba(0,0,0,0.2)] outline-none'
		>
			<div className='flex items-start gap-2 px-4 pt-3 pb-2'>
				<div className='mr-auto'>
					<DialogHeading className='text-lg font-medium'>
						Focus: {node.name}
					</DialogHeading>
					<p className='text-sm text-(--eds-text-secondary)'>
						Exploring here does not change the compact tree.
					</p>
				</div>
				<DialogDismiss
					render={
						<Button variant='ghost' tone='neutral' icon aria-label='Close focus'>
							<Icon data={close} />
						</Button>
					}
				/>
			</div>
			<div className='relative mx-4 mb-4 min-h-0 flex-1'>
				<TreeCanvas>
					<CompactTree
						root={root}
						states={states}
						visibility={visibility}
						nodeLayout={nodeLayout}
						selectedKey={sheet?.nodeKey ?? null}
						onOpenNode={(issueId, nodeKey) => setSheet(toggleSheet(issueId, nodeKey))}
						onBranchOff={(nodeKey, stateId) =>
							setBranchOffs(prev => [...prev, branchOffKey(nodeKey, stateId)])
						}
						onMerge={(nodeKey, stateId, implicit) =>
							setBranchOffs(closeLine(nodeKey, stateId, implicit))
						}
					/>
				</TreeCanvas>
			</div>
			{sheetIssue && (
				<EditIssueSheet
					issue={sheetIssue}
					open
					dialog={false}
					onClose={() => setSheet(null)}
				/>
			)}
		</Dialog>
	);
};
