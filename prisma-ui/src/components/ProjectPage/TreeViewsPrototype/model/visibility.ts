import { atom } from 'jotai';

export type TreeVisibility = {
	nodeNames: boolean;
	expectedValues: boolean;
	branchNames: boolean;
	probabilities: boolean;
	utilities: boolean;
	endValues: boolean;
	cumulativeProbabilities: boolean;
	prunedCounts: boolean;
};

export type VisibilityGroup<K extends string> = {
	label: string;
	options: { key: K; label: string }[];
};

// Grouped by where the data sits in the tree, so the list is quick to scan
export const visibilityGroups: VisibilityGroup<keyof TreeVisibility>[] = [
	{
		label: 'Nodes',
		options: [
			{ key: 'nodeNames', label: 'Names' },
			{ key: 'expectedValues', label: 'Expected values (EV)' },
			{ key: 'prunedCounts', label: 'Pruned counts' },
		],
	},
	{
		label: 'Branches',
		options: [
			{ key: 'branchNames', label: 'Names' },
			{ key: 'probabilities', label: 'Probabilities' },
			{ key: 'utilities', label: 'Utilities' },
		],
	},
	{
		label: 'End nodes',
		options: [
			{ key: 'endValues', label: 'End values' },
			{ key: 'cumulativeProbabilities', label: 'Cumulative probabilities' },
		],
	},
];

// Defaults and persistence are still undefined in the spec: all on, kept for the session only
export const allVisible: TreeVisibility = {
	nodeNames: true,
	expectedValues: true,
	branchNames: true,
	probabilities: true,
	utilities: true,
	endValues: true,
	cumulativeProbabilities: true,
	prunedCounts: true,
};

export const decisionTreeVisibilityAtom = atom<TreeVisibility>(allVisible);

/** Compact tree: names are always on; values are opt-in (all off by default). */
export type CompactVisibility = {
	probabilities: boolean;
	utilities: boolean;
	expectedValues: boolean;
};

export const compactVisibilityGroups: VisibilityGroup<keyof CompactVisibility>[] = [
	{
		label: 'Branches',
		options: [
			{ key: 'probabilities', label: 'Probabilities' },
			{ key: 'utilities', label: 'Utilities' },
		],
	},
	{
		label: 'Nodes and line ends',
		options: [{ key: 'expectedValues', label: 'Expected values (EV)' }],
	},
];

export const noCompactValues: CompactVisibility = {
	probabilities: false,
	utilities: false,
	expectedValues: false,
};
