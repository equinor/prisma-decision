import { useState } from 'react';
import { CompactVisibility, noCompactValues } from './model/visibility';

const storageKey = (projectId: string) => `tree-views-prototype-compact-visibility:${projectId}`;

const read = (projectId: string): CompactVisibility => {
	try {
		return {
			...noCompactValues,
			...JSON.parse(localStorage.getItem(storageKey(projectId)) ?? '{}'),
		};
	} catch {
		return noCompactValues;
	}
};

/** What the Compact tree shows, remembered per project (working assumption in the spec). */
export const useCompactVisibility = (projectId: string) => {
	const [state, setState] = useState(() => ({ projectId, value: read(projectId) }));
	// Re-read when switching project
	const value = state.projectId === projectId ? state.value : read(projectId);
	const set = (key: keyof CompactVisibility, checked: boolean) => {
		const next = { ...value, [key]: checked };
		localStorage.setItem(storageKey(projectId), JSON.stringify(next));
		setState({ projectId, value: next });
	};
	return [value, set] as const;
};
