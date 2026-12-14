import { Icon } from '@equinor/eds-core-react/next';
import { collapse_screen, subdirectory_arrow_right } from '@equinor/eds-icons';
import { Menu } from '@equinor/eds-core-react';
import { createContext, use, useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../../../../utils/cn';
import { CompactGroup, CompactNode, CompactState, Range } from '../model/compactModel';
import { CompactVisibility } from '../model/visibility';
import { CompactLook } from '../usePrototypeSettings';
import { fitNodeNames } from './fitNodeNames';
import { formatProbability, formatRange } from './format';
import { segActionProps } from './segAction';
import { EndLabel, FanHeader, LineAction, NodeLayout, SlimNode, Value } from './TreeParts';

type CompactTreeContextValue = {
	selectedKey: string | null;
	onOpenNode: (issueId: string, nodeKey: string) => void;
	onBranchOff: (nodeKey: string, stateId: string) => void;
	onMerge: (nodeKey: string, stateId: string, implicit?: boolean) => void;
	onZoom?: (node: CompactNode) => void;
	/**
	 * brackets = options/outcomes in a bracket that closes again, names in the line;
	 * lines = they fan out and end on their own (as the current app); picker = hidden behind a count
	 */
	states: CompactLook;
	visibility: CompactVisibility;
	nodeLayout: NodeLayout;
};

const CompactTreeContext = createContext<CompactTreeContextValue | null>(null);
const useCompactTree = () => use(CompactTreeContext)!;

type Pos = 'only' | 'first' | 'middle' | 'last';
const position = (index: number, length: number): Pos =>
	length === 1 ? 'only' : index === 0 ? 'first' : index === length - 1 ? 'last' : 'middle';

export const CompactTree = ({
	root,
	...context
}: CompactTreeContextValue & { root: CompactNode }) => {
	const ref = useRef<HTMLDivElement>(null);
	// Line up nodes and lines by depth across the whole tree, not just among siblings:
	// measure natural widths, then give every node/line at a depth the widest one's width
	useLayoutEffect(() => {
		const alignColumns = () => {
			if (!ref.current) return;
			const columns = [...ref.current.querySelectorAll<HTMLElement>('[data-col]')];
			columns.forEach(el => (el.style.minWidth = ''));
			fitNodeNames(ref.current);
			const widest = new Map<string, number>();
			columns.forEach(el => {
				const key = el.dataset.col!;
				widest.set(key, Math.max(widest.get(key) ?? 0, el.offsetWidth));
			});
			columns.forEach(el => (el.style.minWidth = `${widest.get(el.dataset.col!)}px`));
		};
		alignColumns();
		if (document.fonts?.status === 'loading') void document.fonts.ready.then(alignColumns);
	});
	return (
		<CompactTreeContext value={context}>
			<div ref={ref} className='w-max'>
				<NodeView node={root} depth={0} inBranch={false} lineEv={root.ev} />
			</div>
		</CompactTreeContext>
	);
};

const NodeView = ({
	node,
	depth,
	inBranch,
	lineEv,
}: {
	node: CompactNode;
	depth: number;
	/** On a line the user branched off: values show here (a range where paths differ) */
	inBranch: boolean;
	/** EV from where this line starts, shown at its end */
	lineEv?: Range;
}) => {
	const { selectedKey, onOpenNode, onZoom, states, visibility, nodeLayout } = useCompactTree();
	if (node.kind === 'End')
		return (
			<EndLabel
				name={node.name}
				value={
					visibility.expectedValues && lineEv !== undefined
						? formatRange(lineEv)
						: undefined
				}
			/>
		);
	const value =
		inBranch && visibility.expectedValues && node.ev !== undefined ? (
			<Value label='EV' value={formatRange(node.ev)} size='entered' />
		) : undefined;
	// Name over fan needs a fan to sit over; without one the name stays beside the symbol
	const fan = nodeLayout === 'fan' && node.groups.length > 0;
	return (
		<div className='flex items-center'>
			<div
				className='tvp-node-col flex items-center'
				data-col={node.groups.length > 0 ? `node-${depth}` : undefined}
			>
				<SlimNode
					kind={node.kind}
					name={node.name}
					description={node.description}
					value={fan ? undefined : value}
					selected={selectedKey === node.key}
					layout={fan ? 'fan' : nodeLayout === 'fan' ? 'beside' : nodeLayout}
					onOpen={() => onOpenNode(node.issueId!, node.key)}
					onZoom={onZoom && (() => onZoom(node))}
				/>
				{node.groups.length > 0 && (
					<div className='tvp-stub'>
						<span className='tvp-line' />
					</div>
				)}
			</div>
			{node.groups.length > 0 && (
				<div className='tvp-compact-groups'>
					{node.groups.map((group, index) => {
						// In the Lines look a fan ends on its own: nothing joins it to the next node
						const fanEnds =
							states === 'lines' && group.split !== 'user' && group.states.length > 1;
						return (
							<div
								key={group.key}
								className='tvp-row tvp-compact-row py-1'
								data-pos={position(index, node.groups.length)}
							>
								<span className='tvp-rail' />
								<div className='tvp-line-col' data-col={`line-${depth}`}>
									{fan && index === 0 ? (
										// Header over the first line's fan; the same height below keeps the line centred
										<div className='flex flex-col'>
											<div className='pl-2'>
												<FanHeader name={node.name} value={value} />
											</div>
											<Fan
												node={node}
												group={group}
												showValues={inBranch || group.split === 'user'}
											/>
											<div aria-hidden='true' className='invisible pl-2'>
												<FanHeader name={node.name} value={value} />
											</div>
										</div>
									) : (
										<Fan
											node={node}
											group={group}
											showValues={inBranch || group.split === 'user'}
										/>
									)}
								</div>
								{/* A branched-off line has a button straddling its end; keep it off the next node */}
								<div
									className={cn(
										'tvp-stub ml-0!',
										group.split === 'user' && group.states.length === 1
											? 'w-4'
											: 'w-3',
									)}
								>
									{!fanEnds && <span className='tvp-line' />}
								</div>
								<div className='ml-1 flex items-center'>
									<NodeView
										node={group.next}
										depth={depth + 1}
										inBranch={inBranch || group.split === 'user'}
										// A line that still covers all of this node continues; any
										// split (by the user or automatic) starts new lines, each with its own EV
										lineEv={
											group.split === 'together' && node.groups.length === 1
												? lineEv
												: group.ev
										}
									/>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
};

const Fan = ({
	node,
	group,
	showValues,
}: {
	node: CompactNode;
	group: CompactGroup;
	showValues: boolean;
}) => {
	const { states } = useCompactTree();
	if (states === 'picker' && group.split !== 'user')
		return <PickerLine node={node} group={group} />;
	if (group.states.length === 1)
		return (
			<StateLine
				node={node}
				state={group.states[0]}
				action={group.split === 'user' ? 'merge' : undefined}
				implicit={group.implicit}
				showValues={showValues}
			/>
		);
	return (
		<div className='tvp-fan flex flex-col'>
			{group.states.map((state, index) => (
				<div
					key={state.id}
					className={cn('tvp-row tvp-fan-row', states === 'lines' && 'py-1')}
					data-pos={position(index, group.states.length)}
				>
					<span className='tvp-rail' />
					<StateLine
						node={node}
						state={state}
						action='branch-off'
						showValues={showValues}
						fill
						arrow={states === 'lines'}
					/>
					{states === 'brackets' && <span className='tvp-rail-end' />}
				</div>
			))}
		</div>
	);
};

const StateValues = ({ node, state }: { node: CompactNode; state: CompactState }) => {
	const { visibility } = useCompactTree();
	const showProbability = visibility.probabilities && state.probability !== undefined;
	// Outcomes only show a utility when they have one; options always do (as the Decision tree)
	const showUtility =
		visibility.utilities &&
		state.utility !== undefined &&
		(node.kind === 'Decision' || state.utility.min !== 0 || state.utility.max !== 0);
	if (!showProbability && !showUtility) return null;
	return (
		<>
			{showProbability && (
				<Value
					label='Prob'
					value={formatRange(state.probability!, formatProbability)}
					size='entered'
				/>
			)}
			{showUtility && (
				<Value label='Utility' value={formatRange(state.utility!)} size='entered' />
			)}
		</>
	);
};

const StateLine = ({
	node,
	state,
	action,
	implicit,
	showValues,
	fill,
	arrow,
}: {
	node: CompactNode;
	state: CompactState;
	action?: 'branch-off' | 'merge';
	implicit?: boolean;
	showValues: boolean;
	// Inside a bracket every line reaches the closing side
	fill?: boolean;
	/** Lines look: the line ends in an arrow towards the next node */
	arrow?: boolean;
}) => {
	const { onBranchOff, onMerge, states } = useCompactTree();
	const onAction =
		action === 'merge'
			? () => onMerge(node.key, state.id, implicit)
			: action === 'branch-off'
				? () => onBranchOff(node.key, state.id)
				: undefined;
	const lineAction = onAction && (
		<LineAction
			label={action === 'merge' ? `Close the ${state.name} line` : `Branch off ${state.name}`}
			icon={action === 'merge' ? collapse_screen : subdirectory_arrow_right}
			onAction={onAction}
		/>
	);
	const values = showValues && <StateValues node={node} state={state} />;

	// Brackets look: the name sits in the line; values go below without moving the line
	// (equal 1fr rows above and below keep the line in the middle, where the bracket meets it)
	if (states === 'brackets')
		return (
			<div
				className={cn(
					'tvp-seg relative grid min-w-14 grid-rows-[1fr_auto_1fr]',
					fill && 'flex-1',
				)}
				{...(onAction && segActionProps(onAction))}
			>
				<div />
				<div className='flex items-center'>
					<span className='relative h-0 min-w-2 flex-1'>
						<span className='tvp-line' />
					</span>
					<span className='px-1.5 py-0.5 text-center'>
						<span className='tvp-branch-name'>{state.name}</span>
					</span>
					<span className='relative h-0 min-w-2 flex-1'>
						<span className='tvp-line' />
						{lineAction}
					</span>
				</div>
				<div className='flex justify-center gap-2 self-start px-1.5'>{values}</div>
			</div>
		);
	return (
		<div
			className={cn('tvp-seg relative grid min-w-14 grid-rows-[1fr_0_1fr]', fill && 'flex-1')}
			{...(onAction && segActionProps(onAction))}
		>
			<div className='flex items-end self-end px-2 pb-0.5'>
				<span className='tvp-branch-name'>{state.name}</span>
			</div>
			<div className='relative'>
				<span className='tvp-line' />
				{arrow && <span className='tvp-arrow' />}
				{lineAction}
			</div>
			<div className='flex flex-col self-start px-2 pt-0.5'>{values}</div>
		</div>
	);
};

/** A line with only an indicator; the options/outcomes are picked from it to branch off. */
const PickerLine = ({ node, group }: { node: CompactNode; group: CompactGroup }) => {
	const { onBranchOff } = useCompactTree();
	const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
	const [open, setOpen] = useState(false);
	const menuId = useId();
	const noun =
		node.kind === 'Decision'
			? group.states.length === 1
				? 'option'
				: 'options'
			: group.states.length === 1
				? 'outcome'
				: 'outcomes';

	return (
		<div className='tvp-seg relative grid min-w-8 grid-rows-[1fr_0_1fr]'>
			<div />
			<div className='relative'>
				<span className='tvp-line' />
				<button
					ref={setAnchor}
					type='button'
					aria-label={`${group.states.length} ${noun}: choose one to branch off`}
					aria-haspopup='menu'
					aria-expanded={open}
					aria-controls={menuId}
					data-open={open || undefined}
					onClick={() => setOpen(!open)}
					className='tvp-picker absolute top-0 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2'
				>
					{group.states.length}
				</button>
				<Menu
					id={menuId}
					open={open}
					anchorEl={anchor}
					placement='bottom'
					onClose={() => setOpen(false)}
					role='menu'
					aria-label={`Branch off ${noun}`}
					className='nodrag nopan nowheel bg-background-default! pointer-events-auto min-w-44! [&>div]:p-0!'
					data-no-dnd
				>
					<h5 className='px-4 pt-2 pb-1 text-xs text-(--eds-text-tertiary)'>
						Branch off
					</h5>
					{group.states.map(state => (
						<Menu.Item
							key={state.id}
							className='flex! h-10! items-center gap-2 px-4! py-0! text-sm! [&>div]:flex! [&>div]:items-center [&>div]:gap-2'
							onClick={() => {
								setOpen(false);
								onBranchOff(node.key, state.id);
							}}
						>
							<Icon data={subdirectory_arrow_right} size='sm' />
							<span>{state.name}</span>
						</Menu.Item>
					))}
				</Menu>
			</div>
			<div />
		</div>
	);
};
