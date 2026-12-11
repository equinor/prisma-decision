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
						? 'pointer-events-auto relative size-6 shrink-0'
						: 'absolute top-1/2 z-20 size-7 -translate-y-1/2',
				)}
				onClick={event => {
					event.stopPropagation();
					setOpen(previous => !previous);
				}}
			>
				{inline ? (
					// Utility icon in the Utility node colours: inner diamond filled, outline stroked.
					<svg aria-hidden width={24} height={24} viewBox='0 0 24 24'>
						<path
							className='fill-(--eds-color-bg-info-canvas)'
							d='M19.9475 12.8199C20.4002 12.3673 20.4002 11.6327 19.9475 11.1801L12.8199 4.05253C12.3673 3.59984 11.6327 3.59984 11.1801 4.05253L4.05253 11.1801C3.59984 11.6327 3.59984 12.3673 4.05253 12.8199L11.1801 19.9475C11.6327 20.4002 12.3673 20.4002 12.8199 19.9475L19.9475 12.8199Z'
						/>
						<path
							className='fill-(--eds-color-border-info-strong)'
							fillRule='evenodd'
							d='M19.9475 12.8199C20.4002 12.3673 20.4002 11.6327 19.9475 11.1801L12.8199 4.05253C12.3673 3.59984 11.6327 3.59984 11.1801 4.05253L4.05253 11.1801C3.59984 11.6327 3.59984 12.3673 4.05253 12.8199L11.1801 19.9475C11.6327 20.4002 12.3673 20.4002 12.8199 19.9475L19.9475 12.8199ZM14.0311 21.1586C12.9092 22.2805 11.0908 22.2805 9.96893 21.1586L2.84141 14.0311C1.71953 12.9092 1.71953 11.0908 2.84141 9.96893L9.96893 2.84141C11.0908 1.71953 12.9092 1.71953 14.0311 2.84141L21.1586 9.96893C22.2805 11.0908 22.2805 12.9092 21.1586 14.0311L14.0311 21.1586Z'
						/>
					</svg>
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
