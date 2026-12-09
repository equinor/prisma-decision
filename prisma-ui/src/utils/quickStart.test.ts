import { expect, test } from 'vitest';
import type { ChatDiagram } from './diagramInformation';
import { getDefaultProjectValues } from './projectDefaults';
import { getApprovedItems, getQuickStartRecords, type QuickStartResponse } from './quickStart';

test('the project setup panel only lists approved items', () => {
	const { project, objectives, issues } = getApprovedItems({
		project: {},
		confirmed: {
			project_information: JSON.stringify({
				project_name: 'Event',
				opportunity_statement: 'Plan the event.',
				end_date: null,
				public_project: false,
			}),
			'objectives.Profit': JSON.stringify({
				name: 'Profit',
				type: 'Fundamental',
				description: 'Earn',
			}),
		},
	});

	expect(project?.project_name).toBe('Event');
	expect(objectives.map(objective => objective.name)).toEqual(['Profit']);
	expect(issues).toEqual([]);
});

test('the created project keeps the approved probability tables, not only the connections', () => {
	const diagram: ChatDiagram = {
		edges: [{ tail_issue_name: 'Weather', head_issue_name: 'Value' }],
		discrete_probabilities: ['Dry', 'Wet', 'Windy'].map(outcome_name => ({
			uncertainty_name: 'Weather',
			outcome_name,
			probability: 1 / 3,
			parent_states: [],
		})),
		discrete_utilities: [],
	};
	const response = {
		state: {
			project: {
				project_information: {
					project_name: 'Event',
					opportunity_statement: 'Plan the event.',
					end_date: null,
					public_project: false,
				},
				stakeholders: { stakeholders: [] },
				objectives: {
					objectives: [{ name: 'Profit', type: 'Fundamental', description: 'Earn' }],
				},
				issues: {
					issues: [
						{
							name: 'Weather',
							description: 'Event weather',
							type: 'Uncertainty',
							boundary: 'in',
							decision: null,
							uncertainty: {
								is_key: true,
								outcomes: ['Dry', 'Wet', 'Windy'].map(name => ({
									name,
									utility: 0,
								})),
							},
						},
					],
				},
				strategies: { strategies: [] },
				influence_diagram: diagram,
			},
		},
	} as unknown as QuickStartResponse;

	expect(getQuickStartRecords(response, getDefaultProjectValues()).diagram).toEqual(diagram);
});

test('an approved stakeholder is created with its placement on the matrix', () => {
	const response = {
		state: {
			project: {
				project_information: {
					project_name: 'Event',
					opportunity_statement: 'Plan the event.',
					end_date: null,
					public_project: false,
				},
				stakeholders: {
					stakeholders: [
						{
							name: 'Venue',
							role: 'Hosts the event',
							affecting_the_decision: 0.8,
							affected_by_the_decision: 0.3,
						},
					],
				},
				objectives: {
					objectives: [{ name: 'Profit', type: 'Fundamental', description: 'Earn' }],
				},
				issues: {
					issues: [
						{
							name: 'Budget',
							description: 'Money available',
							type: 'Fact',
							boundary: 'in',
							decision: null,
							uncertainty: null,
						},
					],
				},
				strategies: { strategies: [] },
				influence_diagram: {
					edges: [],
					discrete_probabilities: [],
					discrete_utilities: [],
				},
			},
		},
	} as unknown as QuickStartResponse;

	const { project, stakeholders } = getQuickStartRecords(response, getDefaultProjectValues());

	expect(stakeholders).toEqual([
		expect.objectContaining({
			project_id: project.id,
			stakeholder_name: 'Venue',
			stakeholder_role: 'Hosts the event',
			affecting_the_decision: 0.8,
			affected_by_the_decision: 0.3,
		}),
	]);
});
