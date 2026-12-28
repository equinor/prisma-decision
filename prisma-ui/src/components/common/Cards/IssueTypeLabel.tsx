import { IssueType, issueTypes } from '../../../validators';
import { cn } from '../../../utils/cn';
import { getIssueLabelColor } from '../../../utils/getIssueLabelColor';
import { IssueTypeIcon } from '../IssueTypeIcon';
import { CardLabelMenu } from './CardLabelMenu';

export const IssueTypeLabel = ({
	type,
	onChange,
}: {
	type: IssueType;
	onChange?: (type: IssueType) => void;
}) => (
	<CardLabelMenu
		title='ISSUE TYPE'
		label={`Issue type: ${type}`}
		value={type}
		options={issueTypes}
		onChange={onChange}
		tone='neutral'
		className={cn(
			getIssueLabelColor(type),
			onChange && {
				'hover:bg-decision-highlight aria-expanded:bg-decision-highlight aria-expanded:inset-ring-decision-selected':
					type === 'Decision',
				'hover:bg-uncertainty-highlight aria-expanded:bg-uncertainty-highlight aria-expanded:inset-ring-uncertainty-selected':
					type === 'Uncertainty',
				'hover:bg-utility-highlight aria-expanded:bg-utility-highlight aria-expanded:inset-ring-utility-selected':
					type === 'Utility',
				'hover:bg-fact-highlight aria-expanded:bg-fact-highlight aria-expanded:inset-ring-fact-selected':
					type === 'Fact',
				'hover:bg-unassigned-highlight aria-expanded:bg-unassigned-highlight aria-expanded:inset-ring-unassigned-selected hover:inset-ring-(--eds-border-interactive-neutral-muted-hover)':
					type === 'Unassigned',
			},
		)}
	>
		<IssueTypeIcon type={type} />
		{type}
	</CardLabelMenu>
);

export const DecisionLabel = () => <IssueTypeLabel type='Decision' />;
export const UnassignedLabel = () => <IssueTypeLabel type='Unassigned' />;
export const UncertaintyLabel = () => <IssueTypeLabel type='Uncertainty' />;
export const FactLabel = () => <IssueTypeLabel type='Fact' />;
export const UtilityLabel = () => <IssueTypeLabel type='Utility' />;
