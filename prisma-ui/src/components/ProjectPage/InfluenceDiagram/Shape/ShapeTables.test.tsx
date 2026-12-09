import { QueryClient } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosAdapter, AxiosError } from 'axios';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiClient } from '../../../../api';
import { DiscreteProbability, DiscreteUtility } from '../../../../validators';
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
let utilities: DiscreteUtility[];
let restoreDom: () => void;
let tableTransport: AxiosAdapter;

beforeEach(() => {
	restoreDom = installDiagramDom();
	localStorage.clear();
	localStorage.setItem('influenceDiagramView', JSON.stringify('shape'));
	queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	fixture = createDiagramFixture();
	utilities = [
		{
			id: crypto.randomUUID(),
			project_id: fixture.project.id,
			utility_id: fixture.issues[2].utility.id,
			value_metric_id: fixture.issues[2].value_metric?.id ?? crypto.randomUUID(),
			parent_option_ids: [fixture.issues[0].decision.options[0].id],
			parent_outcome_ids: [fixture.issues[1].uncertainty.outcomes[0].id],
			utility_value: 85,
		},
	];
	apiClient.interceptors.request.clear();
	const transport = diagramTransport(fixture);
	tableTransport = async config => {
		if (config.method === 'put' && config.url === '/discrete_probabilities') {
			const updates: DiscreteProbability[] = JSON.parse(config.data);
			fixture.probabilities = fixture.probabilities.map(
				probability => updates.find(update => update.id === probability.id) ?? probability,
			);
		}
		if (config.method === 'put' && config.url === '/discrete_utilities') {
			const updates: DiscreteUtility[] = JSON.parse(config.data);
			utilities = utilities.map(
				utility => updates.find(update => update.id === utility.id) ?? utility,
			);
		}
		const response = await transport(config);
		if (config.url === '/discrete_utilities') response.data = structuredClone(utilities);
		if (config.url?.endsWith('/policy_table')) {
			response.data = [
				{
					decision_id: fixture.issues[0].id,
					option_id: fixture.issues[0].decision.options[0].id,
					parent_state_ids: [],
					value: 1,
				},
			];
		}
		return response;
	};
	apiClient.defaults.adapter = tableTransport;
});

afterEach(() => {
	cleanup();
	queryClient.clear();
	apiClient.defaults.adapter = originalAdapter;
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	restoreDom();
});

const openTableInSheet = async (
	user: ReturnType<typeof userEvent.setup>,
	node: HTMLElement,
	label: string,
) => {
	await user.click(within(node).getByRole('button', { name: label }));
	const sheet = await screen.findByRole('dialog', { name: 'Edit Issue' });
	expect(within(sheet).getByRole('button', { name: label })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	return sheet;
};

test.each([
	[0, 'Policy table'],
	[1, 'Probability table'],
	[2, 'Utility table'],
] as const)(
	'the %i shape table chip opens the Issue sheet on its %s tab instead of an inline table',
	async (index, label) => {
		const user = userEvent.setup();
		renderInfluenceDiagram(queryClient, fixture.project);
		const node = await screen.findByTestId(`rf__node-${fixture.issues[index].node.id}`);
		const chip = within(node).getByRole('button', { name: label });
		expect(chip).toHaveAttribute('aria-haspopup', 'dialog');
		expect(chip).not.toHaveAttribute('aria-expanded');
		const sheet = await openTableInSheet(user, node, label);
		expect(within(sheet).getByRole('heading', { level: 1 })).toHaveTextContent(
			fixture.issues[index].name,
		);
		expect(within(node).queryByRole('table')).toBeNull();
		expect(within(sheet).getAllByRole('table')[0]).toBeVisible();
	},
);

test('the table chip switches an open sheet from Details to its table without losing unsaved edits', async () => {
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const uncertainty = await screen.findByTestId(`rf__node-${fixture.issues[1].node.id}`);
	await user.click(within(uncertainty).getByRole('button', { name: 'Issue actions' }));
	await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
	const sheet = await screen.findByRole('dialog', { name: 'Edit Issue' });
	const name = within(sheet).getByRole('textbox', { name: 'Issue name' });
	await user.clear(name);
	await user.type(name, 'Gas price');
	await openTableInSheet(user, uncertainty, 'Probability table');
	await user.click(within(sheet).getByRole('button', { name: 'Details' }));
	expect(within(sheet).getByRole('textbox', { name: 'Issue name' })).toHaveValue('Gas price');
});

test('Probability tables in the sheet retain blur saving and the same saved values in Card view', async () => {
	const savedProbability = { ...fixture.probabilities[0], probability: 0.6 };
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const uncertainty = await screen.findByTestId(`rf__node-${fixture.issues[1].node.id}`);
	const table = await openTableInSheet(user, uncertainty, 'Probability table');
	const value = await within(table).findByRole('textbox', { name: 'Existing outcome' });
	expect(value).toHaveValue('1.00');
	await user.clear(value);
	await user.type(value, '0.6');
	await user.click(within(table).getByRole('heading', { level: 1 }));
	await waitFor(() =>
		expect(fixture.requests).toContainEqual({
			method: 'put',
			url: '/discrete_probabilities',
			data: [savedProbability],
		}),
	);
	expect(await within(table).findByRole('cell', { name: '∑=0.6' })).toBeVisible();
	await user.click(within(table).getByRole('button', { name: 'Close' }));
	await user.click(screen.getByRole('radio', { name: 'Card view' }));
	const card = await screen.findByTestId(`rf__node-${fixture.issues[1].node.id}`);
	within(card).getByRole('button', { name: 'Issue actions' }).focus();
	await user.keyboard('{Enter}');
	await user.click(await screen.findByRole('menuitem', { name: 'Probabilities' }));
	expect(await within(card).findByRole('textbox')).toHaveValue('0.60');
});

test('a Decision table chip shows the read-only solver Policy table in the sheet', async () => {
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const decision = await screen.findByTestId(`rf__node-${fixture.issues[0].node.id}`);
	const table = await openTableInSheet(user, decision, 'Policy table');
	const header = await within(table).findByRole('columnheader', { name: /Existing option/ });
	const policy = header.closest('table')!;
	expect(within(policy).getByRole('cell', { name: '1' })).toBeVisible();
	expect(within(policy).queryByRole('spinbutton')).toBeNull();
});

test.each([0, 1])(
	'a Utility with %i parents cannot open its table and explains why',
	async count => {
		fixture.edges = fixture.edges.slice(0, count);
		const user = userEvent.setup();
		renderInfluenceDiagram(queryClient, fixture.project);
		const utility = await screen.findByTestId(`rf__node-${fixture.issues[2].node.id}`);
		await user.hover(within(utility).getByText('NPV'));
		const trigger = within(utility).getByRole('button', { name: 'Utility table' });
		expect(trigger).toBeDisabled();
		fireEvent.click(trigger);
		expect(screen.queryByRole('dialog', { name: 'Edit Issue' })).toBeNull();
		await user.hover(within(utility).getByRole('img', { name: 'Warning: NPV' }));
		expect(await screen.findByRole('tooltip')).toHaveTextContent(
			'Connect 2+ parent nodes to enable utility table and solver',
		);
	},
);

test('an eligible Utility table in the sheet retains its parent rows, blur saving, and Reset all', async () => {
	const savedUtility = { ...utilities[0], utility_value: 90 };
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const utility = await screen.findByTestId(`rf__node-${fixture.issues[2].node.id}`);
	const table = await openTableInSheet(user, utility, 'Utility table');
	expect(await within(table).findByRole('cell', { name: 'Existing option' })).toBeVisible();
	expect(within(table).getByRole('cell', { name: 'Existing outcome' })).toBeVisible();
	const value = within(table).getByRole('spinbutton');
	expect(value).toHaveValue(85);
	await user.clear(value);
	await user.type(value, '90');
	await user.click(within(table).getByRole('heading', { level: 1 }));
	await waitFor(() =>
		expect(fixture.requests).toContainEqual({
			method: 'put',
			url: '/discrete_utilities',
			data: [savedUtility],
		}),
	);
	await user.click(within(table).getByRole('button', { name: 'Reset all' }));
	await waitFor(() =>
		expect(fixture.requests).toContainEqual({
			method: 'put',
			url: '/discrete_utilities',
			data: [{ ...savedUtility, utility_value: 0 }],
		}),
	);
	await waitFor(() => expect(within(table).getByRole('spinbutton')).toHaveValue(0));
	expect(within(table).getByRole('button', { name: 'Reset all' })).toBeDisabled();
});

test('Probability Reset all in the sheet keeps the existing bulk-saving behavior', async () => {
	const user = userEvent.setup();
	renderInfluenceDiagram(queryClient, fixture.project);
	const uncertainty = await screen.findByTestId(`rf__node-${fixture.issues[1].node.id}`);
	const table = await openTableInSheet(user, uncertainty, 'Probability table');
	await user.click(within(table).getByRole('button', { name: 'Set all rows to' }));
	await user.click(await screen.findByRole('menuitem', { name: 'Reset all' }));
	await waitFor(() =>
		expect(fixture.requests).toContainEqual({
			method: 'put',
			url: '/discrete_probabilities',
			data: [expect.objectContaining({ id: fixture.probabilities[0].id, probability: 0 })],
		}),
	);
	await waitFor(() =>
		expect(within(table).getByRole('textbox', { name: 'Existing outcome' })).toHaveValue(
			'0.00',
		),
	);
});

test.each([
	[
		1,
		'Probability table',
		'/discrete_probabilities',
		'probabilities',
		'textbox',
		'1.00',
		'Existing outcome',
	],
	[2, 'Utility table', '/discrete_utilities', 'utilities', 'spinbutton', 85, undefined],
] as const)(
	'a failed Issue %i table save reports the existing error and does not persist the edited value',
	async (index, triggerName, endpoint, errorName, cellRole, originalValue, cellName) => {
		apiClient.defaults.adapter = async config => {
			if (config.method === 'put' && config.url === endpoint) {
				fixture.requests.push({
					method: config.method,
					url: config.url,
					data: JSON.parse(config.data),
				});
				throw new AxiosError('Service unavailable', 'ERR_NETWORK', config);
			}
			return tableTransport(config);
		};
		const user = userEvent.setup();
		renderInfluenceDiagram(queryClient, fixture.project);
		const node = await screen.findByTestId(`rf__node-${fixture.issues[index].node.id}`);
		const table = await openTableInSheet(user, node, triggerName);
		const value = await within(table).findByRole(cellRole, { name: cellName });
		await user.clear(value);
		await user.type(value, '0.7');
		await user.click(within(table).getByRole('heading', { level: 1 }));
		expect(await screen.findByText(`Failed to update ${errorName}`)).toBeVisible();
		expect(fixture.requests).toContainEqual(
			expect.objectContaining({ method: 'put', url: endpoint }),
		);
		await user.click(within(table).getByRole('button', { name: 'Close' }));
		await waitFor(() =>
			expect(screen.queryByRole('dialog', { name: 'Edit Issue' })).toBeNull(),
		);
		const reopened = await openTableInSheet(user, node, triggerName);
		expect(await within(reopened).findByRole(cellRole, { name: cellName })).toHaveValue(
			originalValue,
		);
	},
);
