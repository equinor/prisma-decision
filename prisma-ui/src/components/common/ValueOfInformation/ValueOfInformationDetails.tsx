import { Tooltip } from '@equinor/eds-core-react';
import { Button, Icon } from '@equinor/eds-core-react/next';
import { help_outline, thumb_pin } from '@equinor/eds-icons';
import { useGetValueOfPerfectInformation } from '../../../hooks/api/useGetValueOfPerfectInformation';
import { usePinnedValueOfInformation } from '../../../hooks/usePinnedValueOfInformation';
import { cn } from '../../../utils/cn';
import { Issue } from '../../../validators';
import { formatValueOfInformation } from './formatValueOfInformation';

const helpText =
	'How much the expected utility could increase if this uncertainty were known before any decision in the model.';

export const ValueOfInformationDetails = ({ issue }: { issue: Issue }) => {
	const { data, isLoading, isFetching, unavailable } = useGetValueOfPerfectInformation(issue.id);
	const { isPinned, togglePinned } = usePinnedValueOfInformation(issue.id);

	let value = '–';
	let note: string | undefined;
	if (unavailable) {
		value = 'Unavailable';
		note = 'Fix the errors in the influence diagram to calculate it.';
	} else if (isLoading) {
		value = '…';
	} else if (data) {
		value = formatValueOfInformation(data.value_of_information);
	} else if (!isFetching) {
		note = 'No decision can be made after this uncertainty is known.';
	}

	return (
		<section
			aria-label='Expected value of perfect information'
			className='flex flex-col gap-1 rounded-sm bg-(--eds-color-bg-info-surface,#f4ffff) px-4 py-3'
		>
			<div className='flex items-center gap-1.5'>
				<p className='text-sm leading-4 font-medium text-(--eds-color-text-neutral-subtle,#585858)'>
					Expected value of perfect information
				</p>
				<Tooltip title={helpText}>
					<span
						role='img'
						aria-label={helpText}
						tabIndex={0}
						className='flex size-4.5 fill-(--eds-color-text-neutral-subtle,#585858)'
					>
						<Icon data={help_outline} size='sm' className='size-4.5!' />
					</span>
				</Tooltip>
			</div>
			<div className='flex min-h-9 items-center justify-between gap-2'>
				<p
					aria-busy={isFetching}
					className={cn(
						'text-xl leading-8 text-(--eds-color-text-info-strong,#121e27) transition-opacity',
						isFetching && !isLoading && 'opacity-50',
					)}
				>
					{value}
				</p>
				{!unavailable && data && (
					<Button
						variant='ghost'
						aria-pressed={isPinned}
						onClick={togglePinned}
						className={cn(isPinned && 'bg-(--eds-color-bg-accent-fill-muted-default)!')}
					>
						<Icon data={thumb_pin} size='sm' />
						{isPinned ? 'Pinned to node' : 'Pin to node'}
					</Button>
				)}
			</div>
			{note && (
				<p className='text-xs leading-4 text-(--eds-color-text-neutral-subtle,#585858)'>
					{note}
				</p>
			)}
		</section>
	);
};
