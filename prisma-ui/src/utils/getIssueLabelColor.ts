import { IssueType } from '../validators';
import { cn } from './cn';

export const getIssueLabelColor = (type: IssueType) =>
	cn('inset-ring text-(--eds-text-primary)', {
		'bg-decision inset-ring-decision-border': type === 'Decision',
		'bg-uncertainty inset-ring-uncertainty-border': type === 'Uncertainty',
		'bg-utility inset-ring-utility-border': type === 'Utility',
		'bg-fact inset-ring-fact-border': type === 'Fact',
		'bg-unassigned inset-ring-(--eds-border-non-interactive-neutral-muted)':
			type === 'Unassigned',
	});
