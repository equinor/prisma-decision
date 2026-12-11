import { QueryClient } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiClient } from '../../../../api';
import {
	createDiagramFixture,
	diagramTransport,
	installDiagramDom,
	renderInfluenceDiagram,
} from '../__test__/diagramTestUtils';

vi.hoisted(() => {
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
});

const originalAdapter = apiClient.defaults.adapter;
let queryClient: QueryClient;
let fixture: ReturnType<typeof createDiagramFixture>;
let restoreDom: () => void;

beforeEach(() => {
	restoreDom = installDiagramDom();
	localStorage.clear();
	localStorage.setItem('influenceDiagramView', JSON.stringify('shape'));
	queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	fixture = createDiagramFixture();
	const uncertainty = fixture.issues[1];
	fixture.valueOfInformation = [
		{
			uncertainty_issue_id: uncertainty.id,
			base_meu: 1000,
			meu_with_information: 3000,
			value_of_information: 2000,
			information_arcs: [],
		},
	];
	apiClient.interceptors.request.clear();
	apiClient.defaults.adapter = diagramTransport(fixture);
});

afterEach(() => {
	cleanup();
	queryClient.clear();
	apiClient.defaults.adapter = originalAdapter;
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	restoreDom();
});

const openEditSheet = async (user: ReturnType<typeof userEvent.setup>, nodeId: string) => {
	// fireEvent skips the mousedown that d3-zoom cannot handle in jsdom on the card view trigger.
	fireEvent.click(
		within(await screen.findByTestId(`rf__node-${nodeId}`)).getByRole('button', {
			name: 'Issue actions',
		}),
	);
	await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
	return screen.findByRole('dialog', { name: 'Edit Issue' });
};

test('an Uncertainty shows its EVPI and pinning it adds a chip that reopens the sheet', async () => {
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const uncertaintyNodeId = fixture.issues[1].node.id;

	const sheet = await openEditSheet(user, uncertaintyNodeId);
	const evpi = within(sheet).getByRole('region', {
		name: 'Expected value of perfect information',
	});
	expect(await within(evpi).findByText('2,000')).toBeInTheDocument();
	expect(fixture.requests).toContainEqual(
		expect.objectContaining({
			method: 'post',
			url: `/solvers/project/${fixture.project.id}/value_of_perfect_information`,
			data: { evidence: [] },
		}),
	);

	const pin = within(evpi).getByRole('button', { name: 'Pin to node' });
	await user.click(pin);
	expect(within(evpi).getByRole('button', { name: 'Pinned to node' })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	await user.click(within(sheet).getByRole('button', { name: 'Close' }));

	const node = screen.getByTestId(`rf__node-${uncertaintyNodeId}`);
	const chip = within(node).getByRole('button', {
		name: 'Expected value of perfect information for Oil price: 2,000',
	});
	expect(chip).toHaveTextContent('EVPI: 2,000');
	await user.click(chip);
	expect(await screen.findByRole('dialog', { name: 'Edit Issue' })).toBeInTheDocument();
});

test('a pinned EVPI chip also shows on the card view node', async () => {
	localStorage.setItem('influenceDiagramView', JSON.stringify('card'));
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const uncertaintyNodeId = fixture.issues[1].node.id;

	const sheet = await openEditSheet(user, uncertaintyNodeId);
	await user.click(await within(sheet).findByRole('button', { name: 'Pin to node' }));
	await user.click(within(sheet).getByRole('button', { name: 'Close' }));

	const chip = within(screen.getByTestId(`rf__node-${uncertaintyNodeId}`)).getByRole('button', {
		name: 'Expected value of perfect information for Oil price: 2,000',
	});
	await user.click(chip);
	expect(await screen.findByRole('dialog', { name: 'Edit Issue' })).toBeInTheDocument();
});

test('a Decision has no EVPI', async () => {
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const sheet = await openEditSheet(user, fixture.issues[0].node.id);
	expect(
		within(sheet).queryByRole('region', { name: 'Expected value of perfect information' }),
	).toBeNull();
});
