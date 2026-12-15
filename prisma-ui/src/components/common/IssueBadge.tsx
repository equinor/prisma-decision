import type { ReactNode } from 'react';
import type { IssueType } from '../../validators';
import { IssueTypeIcon } from './IssueTypeIcon';

const badgeColors: Record<IssueType, string> = {
	Unassigned: 'bg-(--eds-color-bg-danger-canvas) border-(--eds-color-border-danger-subtle)',
	Decision: 'bg-(--eds-color-bg-warning-canvas) border-(--eds-color-border-warning-subtle)',
	Uncertainty: 'bg-(--eds-color-bg-success-canvas) border-(--eds-color-border-success-subtle)',
	Fact: 'bg-(--eds-color-bg-neutral-canvas) border-(--eds-color-border-neutral-subtle)',
	Utility: 'bg-(--eds-color-bg-info-canvas) border-(--eds-color-border-info-subtle)',
};

// A small badge in the colour of the issue type, as in the AI chat designs.
export const IssueBadge = ({ type, children }: { type: IssueType; children: ReactNode }) => (
	<span
		title={type}
		className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 align-middle text-xs leading-4 font-medium whitespace-nowrap text-(--eds-color-text-neutral-subtle) [&_.eds-icon]:size-3 [&>span]:size-3 ${badgeColors[type]}`}
	>
		<IssueTypeIcon type={type} />
		{children}
	</span>
);
