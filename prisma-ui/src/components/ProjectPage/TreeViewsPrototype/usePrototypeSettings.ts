import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { CompactReading } from './model/compactModel';
import { NodeLayout } from './components/TreeParts';

export type TreeVariant = 'current' | 'prototype';
export type TreeView = 'decision' | 'compact' | 'solution';
/**
 * Compact tree look, a user choice in its toolbar: brackets that close again (names in the line),
 * lines that fan out and end on their own (as the current app), or a picker on the line
 */
export type CompactLook = 'brackets' | 'lines' | 'picker';

const STORAGE_KEY = 'tree-views-prototype';
const KEYS = ['variant', 'reading', 'states', 'node'] as const;
type Key = (typeof KEYS)[number];

const allowed: Record<Key, readonly string[]> = {
	variant: ['current', 'prototype'],
	reading: ['A1', 'A2'],
	states: ['brackets', 'lines', 'picker'],
	node: ['beside', 'above', 'fan'],
};
const defaults: Record<Key, string> = {
	variant: 'prototype',
	reading: 'A2',
	states: 'brackets',
	node: 'beside',
};

const readStored = (): Partial<Record<Key, string>> => {
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
	} catch {
		return {};
	}
};

/**
 * `?variant=prototype|current` (and `reading=A1|A2`, `states=brackets|lines|picker` for the Compact tree,
 * `node=beside|above|fan` for the node style) picks what the tree
 * routes render. The choice is remembered, because step navigation links drop the query string.
 */
export const useTreeViewsPrototypeSettings = () => {
	const [params, setParams] = useSearchParams();
	const stored = readStored();
	const value = (key: Key) => {
		const candidate = params.get(key) ?? stored[key];
		return candidate && allowed[key].includes(candidate) ? candidate : defaults[key];
	};
	const variant = value('variant') as TreeVariant;
	const reading = value('reading') as CompactReading;
	const states = value('states') as CompactLook;
	const nodeLayout = value('node') as NodeLayout;

	const missingInUrl = KEYS.some(key => !params.has(key) && stored[key]);
	useEffect(() => {
		if (!missingInUrl) return;
		setParams(
			prev => {
				const next = new URLSearchParams(prev);
				KEYS.forEach(key => {
					const remembered = readStored()[key];
					if (!next.has(key) && remembered) next.set(key, remembered);
				});
				return next;
			},
			{ replace: true },
		);
	}, [missingInUrl, setParams]);

	const update = (patch: Partial<Record<Key, string>>) => {
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				...readStored(),
				variant,
				reading,
				states,
				node: nodeLayout,
				...patch,
			}),
		);
		setParams(
			prev => {
				const next = new URLSearchParams(prev);
				Object.entries(patch).forEach(([key, val]) => val && next.set(key, val));
				return next;
			},
			{ replace: true },
		);
	};

	return { variant, reading, states, nodeLayout, update };
};
