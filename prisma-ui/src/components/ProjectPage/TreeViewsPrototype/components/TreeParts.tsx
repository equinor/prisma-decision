import { Button, Icon, Tooltip } from '@equinor/eds-core-react/next';
import { cut, IconData, zoom_in } from '@equinor/eds-icons';
import { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { cn } from '../../../../utils/cn';

// SVG strokes keep 1.5px at any zoom (CSS borders round down to 1px).
// The diamond's tips reach past the 16px slot so it reads as big as the circle and square.
const symbolShapes = {
	Decision: <rect x={0.75} y={0.75} width={14.5} height={14.5} rx={1} />,
	Uncertainty: <circle cx={8} cy={8} r={7.25} />,
	End: <polygon points='8,-1 17,8 8,17 -1,8' strokeLinejoin='round' />,
};

export const TreeSymbol = ({ kind }: { kind: 'Decision' | 'Uncertainty' | 'End' }) => (
	<svg className='tvp-symbol' data-kind={kind} viewBox='0 0 16 16' aria-hidden='true'>
		{symbolShapes[kind]}
	</svg>
);

export const Value = ({
	label,
	value,
	size,
}: {
	label?: string;
	value: string;
	size: 'result' | 'entered';
}) => (
	<span className='inline-flex items-baseline whitespace-nowrap'>
		{label && <span className='tvp-prefix'>{label}</span>}
		<span className={size === 'result' ? 'tvp-result' : 'tvp-entered'}>{value}</span>
	</span>
);

/** Keeps the symbol and name on the line: an invisible copy of the value row sits above. */
const Balanced = ({ below, children }: { below?: ReactNode; children: ReactNode }) => (
	<div className='tvp-node-wrap flex flex-col'>
		{below && (
			<div aria-hidden='true' className='invisible pl-6'>
				{below}
			</div>
		)}
		{children}
	</div>
);

export type PrunedCountInfo = { count: number; names: string; open: boolean; onToggle: () => void };

/**
 * beside = name next to the symbol (shorter tree); above = name above, value below (narrower tree);
 * fan = symbol only, with the name as a header over its options/outcomes (FanHeader)
 */
export type NodeLayout = 'beside' | 'above' | 'fan';

/** Name over fan: the node's name (and value, pruned count) above its options/outcomes. */
export const FanHeader = ({
	name,
	value,
	prunedCount,
}: {
	name?: string;
	value?: ReactNode;
	prunedCount?: PrunedCountInfo;
}) => (
	<div className='tvp-fan-head flex items-baseline gap-2 pb-1 whitespace-nowrap'>
		{name && <span className='tvp-name'>{name}</span>}
		{value}
		{prunedCount && prunedCount.count > 0 && (
			<span className='tvp-reveal self-center'>
				<PrunedCount {...prunedCount} />
			</span>
		)}
	</div>
);

export const SlimNode = ({
	kind,
	name,
	description,
	value,
	selected,
	prunedCount,
	layout = 'beside',
	onOpen,
	onZoom,
}: {
	kind: 'Decision' | 'Uncertainty';
	name?: string;
	description?: string;
	value?: ReactNode;
	selected?: boolean;
	prunedCount?: PrunedCountInfo;
	layout?: NodeLayout;
	onOpen: () => void;
	onZoom?: () => void;
}) => {
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.target !== event.currentTarget) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onOpen();
		}
	};
	const content =
		layout === 'fan' ? (
			<div className='relative'>
				<TreeSymbol kind={kind} />
			</div>
		) : layout === 'above' ? (
			// Equal rows above and below keep the symbol on the branch line
			<div className='relative grid grid-rows-[1fr_auto_1fr] gap-y-1'>
				<span className='tvp-name max-w-[130px] self-end wrap-break-word'>{name}</span>
				<div className='relative'>
					<TreeSymbol kind={kind} />
					{/* Joins the symbol to the outgoing line, past the gap after the node */}
					<span className='tvp-line top-1/2! right-[-8px]! left-4!' />
				</div>
				<div className='self-start'>{value}</div>
			</div>
		) : (
			<div className='relative grid grid-cols-[16px_auto] items-center gap-x-2'>
				<TreeSymbol kind={kind} />
				{name ? (
					<span className='tvp-name max-w-[106px] wrap-break-word' data-beside-name>
						<span>{name}</span>
					</span>
				) : (
					<span />
				)}
				{value && (
					<>
						<span />
						<div>{value}</div>
					</>
				)}
			</div>
		);
	return (
		<Balanced below={layout === 'beside' ? value : undefined}>
			<div
				className='tvp-node'
				role='button'
				tabIndex={0}
				aria-label={`${kind} ${name ?? ''}`}
				data-selected={selected || undefined}
				onClick={onOpen}
				onKeyDown={onKeyDown}
			>
				<span className='tvp-card' />
				{content}
				{prunedCount && prunedCount.count > 0 && (
					// pb instead of mb, so moving the pointer from the node to the count keeps the hover
					<div
						className='tvp-reveal absolute bottom-full left-0 pb-1'
						onClick={event => event.stopPropagation()}
					>
						<PrunedCount {...prunedCount} />
					</div>
				)}
				{onZoom && (
					<div
						className='tvp-hover-only tvp-zoom absolute bottom-full left-1/2 -translate-x-1/2 pb-1.5'
						onClick={event => event.stopPropagation()}
					>
						<Tooltip title='Focus on this node' placement='top'>
							<Button
								variant='ghost'
								tone='neutral'
								icon
								size='small'
								aria-label={`Focus on ${name}`}
								onClick={onZoom}
							>
								<Icon data={zoom_in} size='sm' />
							</Button>
						</Tooltip>
					</div>
				)}
				{description?.trim() && (
					<div className='tvp-hover-only pointer-events-none absolute top-full left-1/2 w-80 -translate-x-1/2 pt-3'>
						<div
							role='note'
							className='rounded-sm border border-(--eds-color-border-neutral-subtle) bg-(--eds-color-bg-floating) px-2 py-1 text-sm leading-5 text-(--eds-color-text-subtle)'
						>
							<p className='line-clamp-2 whitespace-pre-line'>{description}</p>
						</div>
					</div>
				)}
			</div>
		</Balanced>
	);
};

const PrunedCount = ({ count, names, open, onToggle }: PrunedCountInfo) => (
	<Tooltip title={names} placement='top'>
		<button
			type='button'
			aria-pressed={open}
			onClick={onToggle}
			className={cn(
				'tvp-meta flex cursor-pointer items-center gap-0.5 rounded-sm px-1 py-0.5 hover:bg-(--eds-background-interactive-neutral-muted-hover) focus-visible:outline-2 focus-visible:outline-(--eds-border-interactive-accent-emphasis-default)',
				open && 'bg-(--eds-background-interactive-neutral-selected-default)',
			)}
		>
			<Icon data={cut} size='xs' />
			{count} pruned
		</button>
	</Tooltip>
);

export const EndNode = ({ value, below }: { value?: string; below?: ReactNode }) => (
	<Balanced below={below}>
		<div className='grid grid-cols-[16px_auto] items-center gap-x-2'>
			<TreeSymbol kind='End' />
			{value ? <span className='tvp-result'>{value}</span> : <span />}
			{below && (
				<>
					<span />
					<div>{below}</div>
				</>
			)}
		</div>
	</Balanced>
);

export const EndLabel = ({ name, value }: { name: string; value?: string }) => (
	<div className='flex items-center gap-2'>
		<TreeSymbol kind='End' />
		<span className='tvp-name'>{name}</span>
		{value && <Value label='EV' value={value} size='result' />}
	</div>
);

/** Action button on a branch line. Its canvas-coloured fill hides the line behind it. */
export const LineAction = ({
	label,
	icon,
	onAction,
	className = 'top-0 -right-4',
	style,
}: {
	label: string;
	icon: IconData;
	onAction: () => void;
	/** Position; by default it straddles the right end of the line */
	className?: string;
	style?: CSSProperties;
}) => (
	<span
		className={cn(
			'tvp-seg-action absolute z-10 flex -translate-y-1/2 rounded-sm bg-(--eds-background-canvas)',
			className,
		)}
		style={style}
	>
		<Button
			variant='ghost'
			tone='neutral'
			icon
			size='small'
			aria-label={label}
			className='size-5! min-h-5! p-0!'
			onClick={event => {
				// The segment itself is clickable too; don't run the action twice
				event.stopPropagation();
				onAction();
			}}
		>
			<Icon data={icon} size='sm' />
		</Button>
	</span>
);
