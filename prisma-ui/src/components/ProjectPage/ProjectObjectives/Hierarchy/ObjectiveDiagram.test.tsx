import { act, fireEvent, render, screen } from '@testing-library/react';
import { ReactFlowProps } from '@xyflow/react';
import { createStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vitest';
import { openCardAtom, selectedEdgeIdAtom, toggleCardAtom } from './hierarchyAtoms';
import { ObjectiveCardNode } from './ObjectiveCard';
import { ObjectiveDiagram } from './ObjectiveDiagram';

const { layout, update } = vi.hoisted(() => ({
	layout: {
		objectives: [
			{
				id: 'a',
				name: 'A',
				description: '',
				project_id: 'p',
				type: 'Strategic' as const,
				ordering: 0,
			},
		],
		sizes: {},
		positions: [{ id: 'a', level: 0, offset: 0, end: 40 }],
	},
	update: vi.fn(),
}));

vi.mock('@uidotdev/usehooks', () => ({ useMeasure: () => [null, { width: 696 }] }));
vi.mock('./useObjectiveHierarchyLayout', () => ({ useObjectiveHierarchyLayout: () => layout }));
vi.mock('./QuickAddObjective', () => ({
	QuickAddObjective: ({ ordering }: { ordering: number }) => <output>{ordering}</output>,
}));
vi.mock('../../../../hooks/api/useUpdateObjective', () => ({
	useUpdateObjective: () => ({ mutate: update }),
}));
vi.mock('./useHierarchyFlow', () => ({
	fixedBoardProps: {},
	useHierarchyFlow: () => ({
		sizes: layout.sizes,
		edges: [],
		buildNodes: (cards: ObjectiveCardNode[]) => cards,
	}),
}));
vi.mock('@xyflow/react', async importOriginal => ({
	...(await importOriginal<typeof import('@xyflow/react')>()),
	ReactFlow: ({ nodes, onNodeDrag, onNodeDragStop }: ReactFlowProps<ObjectiveCardNode>) => {
		const card = nodes![0];
		const dropped = {
			...card,
			position: { x: 240, y: 56 },
			data: { ...card.data, objective: layout.objectives[0] },
		};
		return (
			<button
				onMouseMove={event => onNodeDrag?.(event.nativeEvent, dropped, [dropped])}
				onMouseUp={event => onNodeDragStop?.(event.nativeEvent, dropped, [dropped])}
			>
				{card.position.x}
			</button>
		);
	},
}));

afterEach(() => vi.useRealTimers());

test('quick-add keeps its initial ordering when the new objective appears optimistically', () => {
	const { rerender } = render(<ObjectiveDiagram />);
	fireEvent.click(screen.getAllByRole('button', { name: 'Add objective' })[1]);
	expect(screen.getByRole('status')).toHaveTextContent('1');

	const original = layout.objectives;
	layout.objectives = [...original, { ...original[0], id: 'b', ordering: 1 }];
	try {
		rerender(<ObjectiveDiagram />);
		expect(screen.getByRole('status')).toHaveTextContent('1');
	} finally {
		layout.objectives = original;
	}
});

test('edge selection stays with the project it belongs to', () => {
	const store = createStore();
	store.set(selectedEdgeIdAtom('a'), 'edge-a');
	expect(store.get(selectedEdgeIdAtom('b'))).toBeNull();
	store.set(selectedEdgeIdAtom('b'), 'edge-b');
	expect(store.get(selectedEdgeIdAtom('a'))).toBe('edge-a');
});

test('details and connections toggle independently and reset when switching cards', () => {
	const store = createStore();
	store.set(toggleCardAtom, 'a', 'showLinks');
	expect(store.get(openCardAtom)).toEqual({ id: 'a', showContent: false, showLinks: true });
	store.set(toggleCardAtom, 'a', 'showContent');
	expect(store.get(openCardAtom)).toEqual({ id: 'a', showContent: true, showLinks: true });
	store.set(toggleCardAtom, 'b', 'showContent');
	expect(store.get(openCardAtom)).toEqual({ id: 'b', showContent: true, showLinks: false });
	store.set(toggleCardAtom, 'b', 'showContent');
	expect(store.get(openCardAtom)).toBeNull();
});

test('a cross-column drop stays at release until the new layout is ready', () => {
	vi.useFakeTimers();
	const { rerender } = render(<ObjectiveDiagram />);
	const card = screen.getByText('12');
	fireEvent.mouseMove(card);
	expect(card).toHaveTextContent('240');
	fireEvent.mouseUp(card);
	expect(update.mock.calls[0][0].type).toBe('Fundamental');
	act(() => {
		vi.advanceTimersByTime(250);
	});
	expect(card).toHaveTextContent('240');
	layout.positions = [{ id: 'a', level: 1, offset: 0, end: 40 }];
	rerender(<ObjectiveDiagram />);
	act(() => {
		vi.advanceTimersByTime(80);
	});
	expect(Number(card.textContent)).toBeGreaterThan(240);
	expect(Number(card.textContent)).toBeLessThan(260);
	act(() => {
		vi.advanceTimersByTime(250);
	});
	expect(card).toHaveTextContent('260');
});
