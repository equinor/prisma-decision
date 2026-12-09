import { useLocalStorage } from '@uidotdev/usehooks';

export const useShowStateUtilityNodes = () =>
	useLocalStorage<boolean>('influenceDiagramShowStateUtilityNodes', true);

export const stateUtilityIndicators = [
	{ label: 'Diamond on right edge', value: 'edge' },
	{ label: 'Icon before name', value: 'before' },
	{ label: 'Icon after name', value: 'after' },
] as const;

export type StateUtilityIndicator = (typeof stateUtilityIndicators)[number]['value'];

/** How state utilities show on their parent shape when generated Utility nodes are hidden */
export const useStateUtilityIndicator = () =>
	useLocalStorage<StateUtilityIndicator>('influenceDiagramStateUtilityIndicator', 'edge');
