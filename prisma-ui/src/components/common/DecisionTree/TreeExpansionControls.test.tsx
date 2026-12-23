import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider } from 'jotai';
import { expect, test, vi } from 'vitest';
import { expandedDecisionTreeNodes } from '../../../hooks/useExpandedTreeNodes';
import { TreeExpansionControls } from './TreeExpansionControls';

vi.mock('../../ProjectPage/ProjectContext', () => ({
	useSelectedProject: () => ({ id: 'project' }),
}));

test('Expand Next adds the visible branches to the solution without changing the decision tree', async () => {
	const user = userEvent.setup();
	const store = createStore();
	const solution = expandedDecisionTreeNodes({ projectId: 'project', treeType: 'solution' });
	const decision = expandedDecisionTreeNodes({ projectId: 'project', treeType: 'decision' });
	store.set(solution, [['a']]);
	const nodes = ['b', 'c'].map(id => ({
		id,
		type: 'expandNode',
		position: { x: 0, y: 0 },
		data: { statePath: ['a'], expandPathSegment: id },
	}));
	render(
		<Provider store={store}>
			<TreeExpansionControls treeType='solution' nodes={nodes} />
		</Provider>,
	);

	await user.click(screen.getByRole('button', { name: 'Expand Next' }));
	expect(store.get(solution)).toEqual([['a'], ['a', 'b'], ['a', 'c']]);
	expect(store.get(decision)).toEqual([]);
});

test.each(['decision', 'solution'] as const)(
	'Collapse All returns a fully expanded %s tree to the root',
	async treeType => {
		const user = userEvent.setup();
		const store = createStore();
		const paths = expandedDecisionTreeNodes({ projectId: 'project', treeType });
		store.set(paths, [['a'], ['a', 'b']]);
		render(
			<Provider store={store}>
				<TreeExpansionControls treeType={treeType} nodes={[]} />
			</Provider>,
		);

		expect(screen.getByRole('button', { name: 'Expand Next' })).toBeDisabled();
		await user.click(screen.getByRole('button', { name: 'Collapse All' }));
		expect(store.get(paths)).toEqual([]);
		expect(screen.getByRole('button', { name: 'Collapse All' })).toBeEnabled();
	},
);
