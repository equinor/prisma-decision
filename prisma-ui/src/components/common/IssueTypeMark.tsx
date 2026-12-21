import { cn } from '../../utils/cn';
import { IssueType } from '../../validators';

export const IssueTypeMark = ({ type }: { type: IssueType }) => (
	<span
		aria-hidden
		className={cn('relative size-5 shrink-0 border-current text-(--eds-icon-primary)', {
			'h-3.75 rounded-full border border-dashed': type === 'Unassigned',
			border: type === 'Decision',
			'bg-current mask-[url(/issue-uncertainty.svg)]': type === 'Uncertainty',
			'bg-current mask-[url(/issue-fact.svg)]': type === 'Fact',
			'before:absolute before:inset-[-6.25%] before:bg-current before:mask-[url(/issue-utility-mark.svg)]':
				type === 'Utility',
		})}
	/>
);
