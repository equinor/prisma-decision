import { ReactNode } from 'react';
import { PrototypeCompactTree } from './PrototypeCompactTree';
import { PrototypeControlBar } from './PrototypeControlBar';
import { PrototypeSlimTree } from './PrototypeSlimTree';
import { TreeView, useTreeViewsPrototypeSettings } from './usePrototypeSettings';

/** Renders the current tree view or the prototype, picked with `?variant=current|prototype`. */
export const TreeViewGate = ({ view, current }: { view: TreeView; current: ReactNode }) => {
	const { variant, reading, states } = useTreeViewsPrototypeSettings();
	return (
		<>
			{variant === 'current' ? (
				current
			) : view === 'compact' ? (
				<PrototypeCompactTree reading={reading} states={states} />
			) : (
				<PrototypeSlimTree treeKind={view} />
			)}
			{import.meta.env.DEV && <PrototypeControlBar view={view} />}
		</>
	);
};
