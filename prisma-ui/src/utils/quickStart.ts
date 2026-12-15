import { z } from 'zod';
import type { Issue, Objective, Project, StakeholderMatrixEntry } from '../validators';
import { projectSchema } from '../validators';
import {
	getChatItemToSave,
	issueInformationSchema,
	objectiveInformationSchema,
	stakeholderInformationSchema,
	strategyInformationSchema,
	type ChatItemToSave,
} from './chatInterview';
import { chatShortcutSchema } from './chatShortcut';
import { diagramInformationSchema, type ChatDiagram } from './diagramInformation';
import { getProjectFromIntake } from './projectDefaults';

const projectInformationSchema = z.object({
	project_name: z.string().trim().min(1),
	opportunity_statement: z.string().trim().min(1),
	end_date: z.iso.date().nullable(),
	public_project: z.boolean(),
});
const note = z.string().nullable();
const path = z.string().min(1);

export const quickStartResponseSchema = z.object({
	// Empty after undo or edits on the cards, which get no new message.
	reply: z.string(),
	// Shown before the cards of the added items; the reply comes after them.
	intro: z.string().nullable().default(null),
	// Python validates the full snapshot; the browser only returns it.
	// `confirmed` maps each approved item's path to its JSON.
	state: z
		.object({ project: z.unknown(), confirmed: z.record(z.string(), z.string()) })
		.catchall(z.unknown()),
	pending: z
		.discriminatedUnion('kind', [
			z.object({
				kind: z.literal('influence_diagram'),
				path,
				item: diagramInformationSchema,
				note,
			}),
			z.object({
				kind: z.literal('tables'),
				path,
				item: z.object({
					probabilities: z.array(
						z.object({
							name: z.string(),
							rows: diagramInformationSchema.shape.discrete_probabilities,
						}),
					),
					utilities: z.array(
						z.object({
							name: z.string(),
							rows: diagramInformationSchema.shape.discrete_utilities,
						}),
					),
				}),
				note,
			}),
		])
		.nullable(),
	shortcuts: z.array(chatShortcutSchema),
	progress: z.object({
		project_information: z.boolean(),
		stakeholders: z.number().int(),
		objectives: z.number().int(),
		issues: z.number().int(),
		strategies: z.number().int(),
		influence_connections: z.number().int(),
	}),
	// Every item found so far, including drafts that still miss details.
	items: z.array(
		z.object({
			path,
			// Values known so far; fields not given yet are null.
			value: z.record(z.string(), z.unknown()),
			status: z.enum(['missing', 'review', 'approved']),
			missing: z.array(z.string()),
			current: z.boolean(),
		}),
	),
	// Paths of the new items this turn: approved already and shown as cards.
	added: z.array(path).default([]),
	complete: z.boolean(),
});

const quickStartResultSchema = z.object({
	project_information: projectInformationSchema,
	stakeholders: z.object({ stakeholders: z.array(stakeholderInformationSchema) }),
	objectives: z.object({ objectives: z.array(objectiveInformationSchema).min(1) }),
	issues: z.object({ issues: z.array(issueInformationSchema).min(1) }),
	strategies: z.object({ strategies: z.array(strategyInformationSchema) }),
	influence_diagram: diagramInformationSchema,
});

export type QuickStartResponse = z.infer<typeof quickStartResponseSchema>;
export type QuickStartReview = NonNullable<QuickStartResponse['pending']>;
export type QuickStartItem = QuickStartResponse['items'][number];
export type QuickStartRecords = {
	project: Project;
	stakeholders: StakeholderMatrixEntry[];
	objectives: Objective[];
	issues: Issue[];
	strategies: Extract<ChatItemToSave, { kind: 'strategy' }>[];
	diagram: ChatDiagram;
};

export const getApprovedItems = ({ confirmed }: QuickStartResponse['state']) => {
	const approved = <T extends z.ZodType>(prefix: string, schema: T) =>
		Object.entries(confirmed)
			.filter(([path]) => path.startsWith(prefix))
			.map(([, json]) => schema.parse(JSON.parse(json)));
	return {
		project: approved('project_information', projectInformationSchema)[0],
		stakeholders: approved('stakeholders.', stakeholderInformationSchema),
		objectives: approved('objectives.', objectiveInformationSchema),
		issues: approved('issues.', issueInformationSchema),
		strategies: approved('strategies.', strategyInformationSchema),
		diagram: confirmed.influence_diagram
			? diagramInformationSchema.parse(JSON.parse(confirmed.influence_diagram))
			: undefined,
	};
};

// Mirrors diagram_issues in prisma-decision-ai.
export const isDiagramIssue = (issue: z.infer<typeof issueInformationSchema>) =>
	(issue.boundary === 'in' || issue.boundary === 'on') &&
	(issue.type === 'Utility' ||
		(issue.type === 'Decision' && issue.decision?.type === 'Focus') ||
		(issue.type === 'Uncertainty' && !!issue.uncertainty?.is_key));

// IDs are generated once, so retrying creation never makes duplicates.
export const getQuickStartRecords = (
	response: QuickStartResponse,
	defaults: Project,
): QuickStartRecords => {
	const result = quickStartResultSchema.parse(response.state.project);
	const project = projectSchema.parse(getProjectFromIntake(defaults, result.project_information));
	const stakeholders: StakeholderMatrixEntry[] = [];
	for (const item of result.stakeholders.stakeholders) {
		const saved = getChatItemToSave(
			{ kind: 'stakeholder', path: item.name, item, note: null },
			project.id,
			[],
			[],
		);
		if (saved.kind === 'stakeholder') stakeholders.push(saved.item);
	}
	const objectives: Objective[] = [];
	for (const item of result.objectives.objectives) {
		const saved = getChatItemToSave(
			{ kind: 'objective', path: item.name, item, note: null },
			project.id,
			objectives,
			[],
		);
		if (saved.kind === 'objective') objectives.push(saved.item);
	}
	const issues: Issue[] = [];
	for (const item of result.issues.issues) {
		const saved = getChatItemToSave(
			{ kind: 'issue', path: item.name, item, note: null },
			project.id,
			[],
			issues,
		);
		if (saved.kind === 'issue') issues.push(saved.item);
	}
	return {
		project,
		stakeholders,
		objectives,
		issues,
		strategies: result.strategies.strategies.map(item => ({
			kind: 'strategy',
			path: item.name,
			item: { ...item, id: crypto.randomUUID(), project_id: project.id },
		})),
		diagram: result.influence_diagram,
	};
};
