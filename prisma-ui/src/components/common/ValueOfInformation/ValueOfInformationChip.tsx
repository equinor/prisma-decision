import { Tooltip } from '@equinor/eds-core-react';
import { Icon } from '@equinor/eds-core-react/next';
import { thumb_pin } from '@equinor/eds-icons';
import { useGetValueOfPerfectInformation } from '../../../hooks/api/useGetValueOfPerfectInformation';
import { usePinnedValueOfInformation } from '../../../hooks/usePinnedValueOfInformation';
import { cn } from '../../../utils/cn';
import { Issue } from '../../../validators';
import { useIssueCardContext } from '../Cards/useIssueCardContext';
import { formatValueOfInformation } from './formatValueOfInformation';

/** Pinned EVPI chip shown above an Uncertainty node. Renders nothing unless pinned. */
export const ValueOfInformationChip = ({
	issue,
	className,
}: {
	issue: Issue;
	className?: string;
}) => {
	const { isPinned } = usePinnedValueOfInformation(issue.id);
	if (issue.type !== 'Uncertainty' || !isPinned) return null;
	return <PinnedChip issue={issue} className={className} />;
};

const PinnedChip = ({ issue, className }: { issue: Issue; className?: string }) => {
	const { setEditOpen } = useIssueCardContext();
	const { data, isLoading, isFetching, unavailable } = useGetValueOfPerfectInformation(issue.id);

	let value = '–';
	if (unavailable) value = 'Unavailable';
	else if (isLoading) value = '…';
	else if (data) value = formatValueOfInformation(data.value_of_information);

	return (
		<Tooltip title='Expected value of perfect information'>
			<button
				type='button'
				data-color-scheme='light'
				aria-label={`Expected value of perfect information for ${issue.name}: ${value}`}
				aria-busy={isFetching}
				onClick={event => {
					event.stopPropagation();
					setEditOpen(true, false);
				}}
				className={cn(
					'nodrag nopan nowheel flex cursor-pointer items-center gap-1.5 rounded-xl bg-(--eds-color-bg-info-fill-muted-default,#cae6fa) px-2.5 py-1 text-xs leading-4 font-medium whitespace-nowrap text-(--eds-color-text-info-strong,#121e27) hover:bg-(--eds-color-bg-info-fill-muted-hover,#b5daf5) focus-visible:outline-2 focus-visible:outline-(--eds-color-border-focus,#007079)',
					isFetching && !isLoading && 'opacity-60',
					className,
				)}
			>
				<Icon data={thumb_pin} size='xs' className='size-3! fill-current' />
				EVPI: {value}
			</button>
		</Tooltip>
	);
};
