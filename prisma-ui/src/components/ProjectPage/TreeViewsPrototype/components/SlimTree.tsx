import { Button, Icon } from '@equinor/eds-core-react/next';
import { add, collapse_screen, cut } from '@equinor/eds-icons';
import { createContext, ReactNode, use, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DecisionPath } from '../../../../hooks/api/useGetDecisionTree';
import {
	pruneReasonLabel,
	TreeBranch,
	TreeIssueNode,
	TreeNode,
	visibleBranches,
} from '../model/treeModel';
import { TreeVisibility } from '../model/visibility';
import { fitNodeNames } from './fitNodeNames';
import { formatCumulative, formatProbability, formatValue } from './format';
import { segActionProps } from './segAction';
import {
	EndNode,
	FanHeader,
	LineAction,
	NodeLayout,
	PrunedCountInfo,
	SlimNode,
	Value,
} from './TreeParts';

type SlimTreeContextValue = {
	visibility: TreeVisibility;
	nodeLayout: NodeLayout;
	revealed: ReadonlySet<string>;
	toggleReveal: (nodeKey: string) => void;
	selectedKey: string | null;
	onOpenNode: (issueId: string, nodeKey: string) => void;
	onExpand: (path: DecisionPath) => void;
	onClose: (path: DecisionPath) => void;
};

const SlimTreeContext = createContext<SlimTreeContextValue | null>(null);
const useSlimTree = () => use(SlimTreeContext)!;

// Spacing, in px
const GAP = 12; // between sibling branches and their next nodes
const GROUP_GAP = 24; // between branches of different parents, so each group reads as one
const STUB_GAP = 8; // node to its outgoing line
const STUB = 12; // shortest outgoing line before the connector
const RAIL = 8; // connector corner
const AFTER_LINE = 4; // branch line end to the next node
const HEAD_INDENT = 8; // fan header, lined up with the branch names under it

const childId = (branchKey: string) => `c:${branchKey}`;

const shownBranches = (node: TreeIssueNode, revealed: ReadonlySet<string>) => {
	const branches = visibleBranches(node);
	const open = revealed.has(node.key);
	return { branches, open, shown: branches.filter(branch => !branch.pruned || open) };
};

/**
 * Laid out like the current tree: nodes sit in columns by depth, and each column is packed on
 * its own, so collapsed siblings stay together and an expanded branch spreads into the space
 * next to them. Everything is rendered flat and placed from measured sizes after each render.
 */
export const SlimTree = ({ root, ...context }: SlimTreeContextValue & { root: TreeNode }) => {
	const ref = useRef<HTMLDivElement>(null);
	const [hot, setHot] = useState<string | null>(null);
	const { visibility, revealed, nodeLayout } = context;

	useLayoutEffect(() => {
		applyLayout(ref.current!, toLayoutTree(root, 'root', revealed));
	}, [root, revealed, visibility, nodeLayout]);
	useEffect(() => {
		// Sizes change once the web font has loaded
		void document.fonts?.ready.then(() => {
			if (ref.current) applyLayout(ref.current, toLayoutTree(root, 'root', revealed));
		});
	}, [root, revealed]);

	const items: ReactNode[] = [];
	const isHot = (anc: string[]) => (hot !== null && anc.includes(hot) ? '' : undefined);

	const renderNode = (node: TreeNode, id: string, anc: string[]) => {
		items.push(
			<div key={`n:${id}`} data-lid={id}>
				<NodeContent node={node} />
			</div>,
		);
		if (node.kind === 'End' || node.kind === 'Pending') return;
		const { shown } = shownBranches(node, revealed);
		if (shown.length === 0) return;
		if (nodeLayout === 'fan')
			items.push(
				<div key={`h:${id}`} data-fanhead={id}>
					<FanHeader
						name={visibility.nodeNames ? node.name : undefined}
						value={
							visibility.expectedValues ? (
								<Value label='EV' value={formatValue(node.ev)} size='entered' />
							) : undefined
						}
						prunedCount={prunedCountInfo(
							node,
							visibility,
							revealed,
							context.toggleReveal,
						)}
					/>
				</div>,
			);
		items.push(
			<span key={`s:${id}`} data-stub={id} className='tvp-stub-line' data-hot={isHot(anc)} />,
		);
		shown.forEach(branch => {
			const branchAnc = [...anc, branch.key];
			const hotAttr = isHot(branchAnc);
			const pruned = branch.pruned ? '' : undefined;
			const closable =
				!!branch.child && branch.child.kind !== 'End' && branch.child.kind !== 'Pending';
			items.push(
				<span
					key={`e:${branch.key}`}
					data-elbow={branch.key}
					className='tvp-elbow'
					data-hot={hotAttr}
					data-lpruned={pruned}
				/>,
			);
			if (closable)
				items.push(
					// As in the current tree: on the connector, halfway between the node and the branch
					<div
						key={`a:${branch.key}`}
						data-act={branch.key}
						className='tvp-act'
						data-show={hot === branch.key ? '' : undefined}
						onMouseEnter={() => setHot(branch.key)}
						onMouseLeave={() => setHot(null)}
					>
						<LineAction
							label={`Close ${branch.name}`}
							icon={collapse_screen}
							onAction={() => context.onClose(branch.path)}
							className='top-0 left-0 -translate-x-1/2'
						/>
					</div>,
				);
			items.push(
				<BranchSegment
					key={`g:${branch.key}`}
					branch={branch}
					fromDecision={node.kind === 'Decision'}
					closable={closable}
					hot={hotAttr}
					onHover={over => !branch.pruned && setHot(over ? branch.key : null)}
				/>,
			);
			if (branch.pruned)
				items.push(
					<div key={`n:${childId(branch.key)}`} data-lid={childId(branch.key)}>
						<Icon data={cut} size='sm' className='text-(--eds-text-tertiary)' />
					</div>,
				);
			else if (branch.child) renderNode(branch.child, childId(branch.key), branchAnc);
			else
				items.push(
					<div key={`n:${childId(branch.key)}`} data-lid={childId(branch.key)}>
						<ExpandButton label={branch.name} path={branch.path} />
					</div>,
				);
		});
	};
	renderNode(root, 'root', []);

	return (
		<SlimTreeContext value={context}>
			<div ref={ref} className='tvp-laid'>
				{items}
			</div>
		</SlimTreeContext>
	);
};

const NodeContent = ({ node }: { node: TreeNode }) => {
	const { visibility, revealed, toggleReveal, selectedKey, onOpenNode, nodeLayout } =
		useSlimTree();
	if (node.kind === 'End')
		return (
			<EndNode
				value={visibility.endValues ? formatValue(node.value) : undefined}
				below={
					visibility.cumulativeProbabilities ? (
						<Value
							label='p'
							value={formatCumulative(node.cumulativeProbability)}
							size='entered'
						/>
					) : undefined
				}
			/>
		);
	if (node.kind === 'Pending') return <ExpandButton label='next node' path={node.path} />;

	const { shown } = shownBranches(node, revealed);
	// Name over fan: the name, EV and pruned count go in the header over the branches (if any)
	const fan = nodeLayout === 'fan' && shown.length > 0;
	return (
		<SlimNode
			kind={node.kind}
			name={visibility.nodeNames ? node.name : undefined}
			description={node.description}
			value={
				visibility.expectedValues && !fan ? (
					<Value label='EV' value={formatValue(node.ev)} size='entered' />
				) : undefined
			}
			selected={selectedKey === node.key}
			layout={fan ? 'fan' : nodeLayout === 'fan' ? 'beside' : nodeLayout}
			prunedCount={
				fan ? undefined : prunedCountInfo(node, visibility, revealed, toggleReveal)
			}
			onOpen={() => onOpenNode(node.issueId, node.key)}
		/>
	);
};

const prunedCountInfo = (
	node: TreeIssueNode,
	visibility: TreeVisibility,
	revealed: ReadonlySet<string>,
	toggleReveal: (nodeKey: string) => void,
): PrunedCountInfo | undefined => {
	const { branches, open } = shownBranches(node, revealed);
	const pruned = branches.filter(branch => branch.pruned);
	if (!visibility.prunedCounts || pruned.length === 0) return undefined;
	return {
		count: pruned.length,
		names: pruned
			.map(branch => `${branch.name}: ${pruneReasonLabel[branch.pruned!].toLowerCase()}`)
			.join(' · '),
		open,
		onToggle: () => toggleReveal(node.key),
	};
};

const BranchSegment = ({
	branch,
	fromDecision,
	closable,
	hot,
	onHover,
}: {
	branch: TreeBranch;
	fromDecision: boolean;
	closable: boolean;
	hot: '' | undefined;
	onHover: (over: boolean) => void;
}) => {
	const { visibility, onClose } = useSlimTree();
	const showProbability = visibility.probabilities && branch.probability !== undefined;
	// Outcomes only show a utility when they have one; options always do
	const showUtility =
		visibility.utilities &&
		branch.utility !== undefined &&
		(fromDecision || branch.utility !== 0);
	return (
		<div
			data-seg={branch.key}
			data-hot={hot}
			data-lpruned={branch.pruned ? '' : undefined}
			className='tvp-seg grid grid-rows-[auto_0_auto]'
			onMouseEnter={() => onHover(true)}
			onMouseLeave={() => onHover(false)}
			{...(closable && segActionProps(() => onClose(branch.path)))}
		>
			<div className='relative flex items-end self-end px-2 pb-0.5'>
				<span className='min-h-4'>
					{visibility.branchNames && (
						<span className='tvp-branch-name'>{branch.name}</span>
					)}
				</span>
			</div>
			<div className='relative' data-line>
				<span className='tvp-line' />
			</div>
			<div className='flex flex-col self-start px-2 pt-0.5'>
				{branch.pruned ? (
					<span className='tvp-entered'>{pruneReasonLabel[branch.pruned]}</span>
				) : (
					<>
						{showProbability && (
							<Value
								label='Prob'
								value={formatProbability(branch.probability!)}
								size='entered'
							/>
						)}
						{showUtility && (
							<Value
								label='Utility'
								value={formatValue(branch.utility!)}
								size='entered'
							/>
						)}
					</>
				)}
			</div>
		</div>
	);
};

const ExpandButton = ({ label, path }: { label: string; path: DecisionPath }) => {
	const { onExpand } = useSlimTree();
	return (
		<Button
			variant='ghost'
			tone='accent'
			icon
			size='small'
			aria-label={`Expand ${label}`}
			onClick={() => onExpand(path)}
		>
			<Icon data={add} size='sm' />
		</Button>
	);
};

type LayoutNode = { id: string; branches: { key: string; child: LayoutNode }[] };

const toLayoutTree = (
	node: TreeNode | null | undefined,
	id: string,
	revealed: ReadonlySet<string>,
): LayoutNode => ({
	id,
	branches:
		node && node.kind !== 'End' && node.kind !== 'Pending'
			? shownBranches(node, revealed).shown.map(branch => ({
					key: branch.key,
					child: toLayoutTree(
						branch.pruned ? undefined : branch.child,
						childId(branch.key),
						revealed,
					),
				}))
			: [],
});

/** Column index -> [top, bottom], relative to a node's line */
type Contour = Map<number, [number, number]>;

const merge = (into: Contour, from: Contour, shift: number) =>
	from.forEach(([top, bottom], column) => {
		const current = into.get(column);
		into.set(
			column,
			current
				? [Math.min(current[0], top + shift), Math.max(current[1], bottom + shift)]
				: [top + shift, bottom + shift],
		);
	});

const byAttribute = (container: HTMLElement, attribute: string) =>
	new Map(
		[...container.querySelectorAll<HTMLElement>(`[${attribute}]`)].map(el => [
			el.getAttribute(attribute)!,
			el,
		]),
	);

const applyLayout = (container: HTMLElement, tree: LayoutNode) => {
	const blocks = byAttribute(container, 'data-lid');
	const segments = byAttribute(container, 'data-seg');
	const elbows = byAttribute(container, 'data-elbow');
	const stubs = byAttribute(container, 'data-stub');
	const actions = byAttribute(container, 'data-act');
	const heads = byAttribute(container, 'data-fanhead');
	segments.forEach(el => (el.style.minWidth = ''));
	fitNodeNames(container);
	// Where the line sits in a branch: its label above and values below can differ in height
	const lineOffset = new Map(
		[...segments].map(([key, el]) => [
			key,
			el.querySelector<HTMLElement>('[data-line]')!.offsetTop,
		]),
	);

	// Columns: every node and every branch line at a depth shares the widest one's width
	const nodeWidth: number[] = [];
	const lineWidth: number[] = [];
	const measure = (node: LayoutNode, depth: number) => {
		nodeWidth[depth] = Math.max(nodeWidth[depth] ?? 0, blocks.get(node.id)!.offsetWidth);
		// A fan header sits over its branch lines, indented like the branch names
		const head = heads.get(node.id);
		if (head)
			lineWidth[depth] = Math.max(lineWidth[depth] ?? 0, head.offsetWidth + HEAD_INDENT);
		node.branches.forEach(branch => {
			lineWidth[depth] = Math.max(
				lineWidth[depth] ?? 0,
				segments.get(branch.key)!.offsetWidth,
			);
			measure(branch.child, depth + 1);
		});
	};
	measure(tree, 0);
	const nodeX = [0];
	const railX: number[] = [];
	nodeWidth.forEach((width, depth) => {
		railX[depth] = nodeX[depth] + width + STUB_GAP + STUB;
		nodeX[depth + 1] = railX[depth] + RAIL + (lineWidth[depth] ?? 0) + AFTER_LINE;
	});

	// Rows: pack each branch as close to the previous one as every column allows
	const offset = new Map<string, number>();
	const place = (node: LayoutNode, depth: number): Contour => {
		const height = blocks.get(node.id)!.offsetHeight;
		const own: Contour = new Map([[2 * depth, [-height / 2, height / 2]]]);
		if (node.branches.length === 0) return own;
		const packed: Contour = new Map();
		const positions = node.branches.map((branch, index) => {
			const unit = place(branch.child, depth + 1);
			const above = lineOffset.get(branch.key)!;
			const below = segments.get(branch.key)!.offsetHeight - above;
			merge(unit, new Map([[2 * depth + 1, [-above, below]]]), 0);
			let position = 0;
			if (index > 0) {
				position = -Infinity;
				unit.forEach(([top], column) => {
					const previous = packed.get(column);
					// Deeper columns hold the branches of different parents
					const gap = column <= 2 * depth + 2 ? GAP : GROUP_GAP;
					if (previous) position = Math.max(position, previous[1] - top + gap);
				});
			}
			merge(packed, unit, position);
			return position;
		});
		const middle = (positions[0] + positions[positions.length - 1]) / 2;
		node.branches.forEach((branch, index) =>
			offset.set(branch.key, Math.round(positions[index] - middle)),
		);
		// Keep room for the fan header above the first branch, so neighbours don't overlap it
		const head = heads.get(node.id);
		if (head) {
			const firstTop = positions[0] - lineOffset.get(node.branches[0].key)!;
			merge(packed, new Map([[2 * depth + 1, [firstTop - head.offsetHeight, firstTop]]]), 0);
		}
		const contour: Contour = new Map();
		merge(contour, packed, -middle);
		merge(contour, own, 0);
		return contour;
	};
	let top = Infinity;
	let bottom = -Infinity;
	place(tree, 0).forEach(([columnTop, columnBottom]) => {
		top = Math.min(top, columnTop);
		bottom = Math.max(bottom, columnBottom);
	});

	let right = 0;
	const move = (el: HTMLElement, x: number, y: number) => {
		el.style.left = `${x}px`;
		el.style.top = `${y}px`;
	};
	const draw = (node: LayoutNode, depth: number, y: number) => {
		const block = blocks.get(node.id)!;
		move(block, nodeX[depth], y - block.offsetHeight / 2);
		right = Math.max(right, nodeX[depth] + block.offsetWidth);
		if (node.branches.length === 0) return;
		const stub = stubs.get(node.id)!;
		const stubX = nodeX[depth] + block.offsetWidth + STUB_GAP;
		move(stub, stubX, y);
		stub.style.width = `${railX[depth] - stubX}px`;
		const head = heads.get(node.id);
		if (head) {
			const first = node.branches[0].key;
			move(
				head,
				railX[depth] + RAIL + HEAD_INDENT,
				y + offset.get(first)! - lineOffset.get(first)! - head.offsetHeight,
			);
		}
		node.branches.forEach(branch => {
			const childY = y + offset.get(branch.key)!;
			const segment = segments.get(branch.key)!;
			segment.style.minWidth = `${lineWidth[depth]}px`;
			move(segment, railX[depth] + RAIL, childY - lineOffset.get(branch.key)!);
			const elbow = elbows.get(branch.key)!;
			elbow.dataset.dir = childY < y ? 'up' : childY > y ? 'down' : 'flat';
			move(elbow, railX[depth], Math.min(y, childY));
			elbow.style.height = `calc(${Math.abs(childY - y)}px + var(--tvp-line-w))`;
			const action = actions.get(branch.key);
			if (action) move(action, railX[depth], (y + childY) / 2);
			draw(branch.child, depth + 1, childY);
		});
	};
	draw(tree, 0, -top);
	container.style.width = `${right}px`;
	container.style.height = `${bottom - top}px`;
};
