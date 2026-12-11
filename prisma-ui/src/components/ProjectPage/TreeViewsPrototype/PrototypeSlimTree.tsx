import { Banner, Icon } from '@equinor/eds-core-react/next';
import { warning_outlined } from '@equinor/eds-icons';
import { SetStateAction, useAtom } from 'jotai';
import { useMemo, useState } from 'react';
import {
	DecisionPath,
	DecisionTree,
	useGetDecisionTree,
} from '../../../hooks/api/useGetDecisionTree';
import { useGetSolutionTree } from '../../../hooks/api/useGetSolutionTree';
import {
	expandedDecisionTreeNodes,
	isSameDecisionPath,
	startsWithDecisionPath,
} from '../../../hooks/useExpandedTreeNodes';
import { useHasInfluenceDiagramError } from '../../../hooks/useHasInfluenceDiagramError';
import { useSelectedProjectIssues } from '../../../hooks/useSelectedProjectIssues';
import { InvalidDiagramDialog } from '../../common/DecisionTree/InvalidDiagramDialog';
import { DraggableToolbar } from '../../common/DraggableToolbar/DraggableToolbar';
import {
	ToolbarButton,
	ToolbarGroup,
	ToolbarSeparator,
} from '../../common/DraggableToolbar/Toolbar';
import { ZoomControls } from '../../common/DraggableToolbar/ZoomControls';
import { EditIssueSheet } from '../../common/EditIssueSheet/EditIssueSheet';
import { BarMetrics } from '../InfluenceDiagram/InfluenceDiagramToolbar';
import { useSelectedProject } from '../ProjectContext';
import { formatCount } from './components/format';
import { NodeLayoutSelect } from './components/NodeLayoutSelect';
import { SlimTree } from './components/SlimTree';
import { TreeCanvas } from './components/TreeCanvas';
import { VisibilityPopover } from './components/VisibilityPopover';
import {
	collectUnloadedPaths,
	countLoadedTree,
	fromApiTree,
	TreeCounts,
	TreeKind,
} from './model/treeModel';
import { allVisible, decisionTreeVisibilityAtom, visibilityGroups } from './model/visibility';
import { useTreeViewsPrototypeSettings } from './usePrototypeSettings';
import { useFullTree } from './useFullTree';

// For now (spec): above this many branches the tree is too big to be useful
const TOO_BIG = 100;

export const PrototypeSlimTree = ({ treeKind }: { treeKind: TreeKind }) =>
	treeKind === 'decision' ? <LiveDecisionTree /> : <LiveSolutionTree />;

const LiveDecisionTree = () => {
	const project = useSelectedProject();
	const [expanded, setExpanded] = useAtom(
		expandedDecisionTreeNodes({ projectId: project.id, treeType: 'decision' }),
	);
	const { data } = useGetDecisionTree(project.id, expanded);
	return <SlimTreeScreen treeKind='decision' tree={data} setExpanded={setExpanded} />;
};

const LiveSolutionTree = () => {
	const project = useSelectedProject();
	const [expanded, setExpanded] = useAtom(
		expandedDecisionTreeNodes({ projectId: project.id, treeType: 'solution' }),
	);
	const { data } = useGetSolutionTree(project.id, expanded);
	return <SlimTreeScreen treeKind='solution' tree={data} setExpanded={setExpanded} />;
};

const SlimTreeScreen = ({
	treeKind,
	tree,
	setExpanded,
}: {
	treeKind: TreeKind;
	tree: DecisionTree | undefined;
	setExpanded: (update: SetStateAction<DecisionPath[]>) => void;
}) => {
	const project = useSelectedProject();
	const issues = useSelectedProjectIssues();
	const { hasError } = useHasInfluenceDiagramError();
	const { data: full } = useFullTree(project.id, treeKind);
	const [decisionVisibility, setDecisionVisibility] = useAtom(decisionTreeVisibilityAtom);
	const { nodeLayout } = useTreeViewsPrototypeSettings();
	// Only the Decision tree has the visibility popover for now
	const visibility = treeKind === 'decision' ? decisionVisibility : allVisible;
	const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
	const [sheet, setSheet] = useState<{ issueId: string; nodeKey: string } | null>(null);

	const root = useMemo(() => (tree ? fromApiTree(tree, issues) : null), [tree, issues]);
	const counts: TreeCounts = useMemo(() => {
		if (full?.complete) return countLoadedTree(fromApiTree(full.tree, issues));
		const loaded = countLoadedTree(full ? fromApiTree(full.tree, issues) : root);
		return { ...loaded, complete: false };
	}, [full, root, issues]);
	const unloaded = collectUnloadedPaths(root);
	const sheetIssue = sheet && issues.find(issue => issue.id === sheet.issueId);

	const addPaths = (paths: DecisionPath[]) =>
		setExpanded(prev => [
			...prev,
			...paths.filter(path => !prev.some(existing => isSameDecisionPath(existing, path))),
		]);

	const toolbar =
		treeKind === 'decision' ? (
			<DraggableToolbar aria-label='Decision tree toolbar'>
				<NodeLayoutSelect />
				<ToolbarSeparator />
				<ToolbarGroup aria-label='Decision tree controls'>
					<ZoomControls />
					<ToolbarButton
						onClick={() => addPaths(unloaded)}
						disabled={unloaded.length === 0}
					>
						Expand All
					</ToolbarButton>
					<VisibilityPopover
						groups={visibilityGroups}
						value={decisionVisibility}
						onChange={(key, checked) =>
							setDecisionVisibility(prev => ({ ...prev, [key]: checked }))
						}
					/>
				</ToolbarGroup>
				<ToolbarSeparator />
				<ToolbarGroup aria-label='Expected value metrics'>
					<BarMetrics />
				</ToolbarGroup>
			</DraggableToolbar>
		) : undefined;

	return (
		<>
			<TreeCanvas
				fitKey={root ? 'tree' : 'empty'}
				toolbar={toolbar}
				overlay={
					counts.branches > TOO_BIG && (
						<div className='pointer-events-none absolute top-20 left-3 z-10 w-[min(360px,calc(100%-24px))]'>
							<Banner
								tone='warning'
								className='pointer-events-auto rounded-sm border! px-3! py-2!'
							>
								<Banner.Icon>
									<Icon data={warning_outlined} />
								</Banner.Icon>
								<Banner.Message>
									This tree has {formatCount(counts.branches)}
									{counts.complete ? '' : '+'} branches, too many to be useful to
									read in full. You can still expand it.
								</Banner.Message>
							</Banner>
						</div>
					)
				}
			>
				{root && (
					<SlimTree
						root={root}
						visibility={visibility}
						nodeLayout={nodeLayout}
						revealed={revealed}
						toggleReveal={key =>
							setRevealed(prev => {
								const next = new Set(prev);
								if (next.has(key)) next.delete(key);
								else next.add(key);
								return next;
							})
						}
						selectedKey={sheet?.nodeKey ?? null}
						onOpenNode={(issueId, nodeKey) =>
							setSheet(prev =>
								prev?.nodeKey === nodeKey ? null : { issueId, nodeKey },
							)
						}
						onExpand={path => addPaths([path])}
						onClose={path =>
							setExpanded(prev =>
								prev.filter(existing => !startsWithDecisionPath(existing, path)),
							)
						}
					/>
				)}
			</TreeCanvas>
			{hasError && <InvalidDiagramDialog />}
			{sheetIssue && (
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
