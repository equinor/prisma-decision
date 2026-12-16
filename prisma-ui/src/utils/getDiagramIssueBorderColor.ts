import { IssueType } from '../validators';
import { cn } from './cn';

export const getDiagramIssueBorderColor = (type: IssueType, selected: boolean) =>
	cn(
		type === 'Decision' && (selected ? 'border-decision-selected' : 'border-decision-border'),
		type === 'Uncertainty' &&
			(selected ? 'border-uncertainty-selected' : 'border-uncertainty-border'),
		type === 'Utility' && (selected ? 'border-utility-selected' : 'border-utility-border'),
		type === 'Fact' && (selected ? 'border-fact-selected' : 'border-fact-border'),
		type === 'Unassigned' &&
			(selected ? 'border-unassigned-selected' : 'border-unassigned-border'),
	);
