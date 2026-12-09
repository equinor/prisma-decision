import { Popover } from '@equinor/eds-core-react';
import { useId, useState } from 'react';
import { Issue } from '../../../../validators';
import { StateUtilityTable } from '../StateUtilityTable';
import { cn } from '../../../../utils/cn';

const MARKER_SIZE = 28;

export const StateUtilityMarker = ({
	issue,
	inline = false,
}: {
	issue: Issue;
	/** Sits inside the shape beside the name instead of on its right edge */
	inline?: boolean;
}) => {
	const [open, setOpen] = useState(false);
	const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
	const id = useId();
	return (
		<>
			<button
				ref={setAnchorEl}
				type='button'
				aria-label={`State utilities: ${issue.name}`}
				aria-haspopup='dialog'
				aria-expanded={open}
				aria-controls={id}
				// The edge marker overlaps the parent by 1/8 of its width, per the Figma marker.
				style={inline ? undefined : { right: `calc(12.5% - ${MARKER_SIZE}px)` }}
				className={cn(
					'influence-shape-marker nodrag nopan flex cursor-pointer items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--eds-color-border-focus)',
					inline
						? 'pointer-events-auto relative size-6 shrink-0 text-(--eds-color-text-strong)'
						: 'absolute top-1/2 z-20 size-7 -translate-y-1/2',
				)}
				onClick={event => {
					event.stopPropagation();
					setOpen(previous => !previous);
				}}
			>
				{inline ? (
					<span
						aria-hidden
						className="size-6 bg-current mask-[url('/state-utility-indicator.svg')] mask-center mask-no-repeat"
					/>
				) : (
					<svg
						aria-hidden
						width={MARKER_SIZE}
						height={MARKER_SIZE}
						viewBox='0 0 28 28'
						className='fill-(--eds-color-bg-info-canvas) stroke-(--eds-color-border-info-strong) hover:fill-(--eds-color-bg-info-fill-muted-hover)'
					>
						<path d='M14 1L27 14L14 27L1 14Z' strokeWidth='2' strokeLinejoin='miter' />
					</svg>
				)}
			</button>
			<Popover
				id={id}
				role='dialog'
				aria-label={`State utilities: ${issue.name}`}
				open={open}
				anchorEl={anchorEl}
				placement={inline ? 'bottom' : 'right'}
				onClose={() => setOpen(false)}
				onClick={event => event.stopPropagation()}
				className='nodrag nopan nowheel'
			>
				<Popover.Content className='p-0!'>
					<StateUtilityTable issue={issue} onClose={setOpen} />
				</Popover.Content>
			</Popover>
		</>
	);
};
