import { describe, expect, test } from 'vitest';
import { Objective, ObjectiveEdge } from '../validators';
import { getAvailableLinkTargets, getLinkEnds } from './objectiveHierarchy';
import { getDiagramLayout, getObjectiveHierarchyLayout } from './getObjectiveHierarchyLayout';

const projectId = '00000000-0000-4000-8000-000000000000';
const objective = (id: string, type: Objective['type'], ordering = 0): Objective => ({
	id,
	name: id,
	description: id,
	type,
	ordering,
	project_id: projectId,
});
const edge = (parent: string, child: string): ObjectiveEdge => ({
	id: `${parent}-${child}`,
	project_id: projectId,
	parent_objective_id: parent,
	child_objective_id: child,
});
const at = (positions: { id: string; offset: number }[], id: string) =>
	positions.find(position => position.id === id)!;
const options = { cardWidth: 200, cardHeight: 40, gap: 16 };

describe('link rules', () => {
	test.each([
		['Strategic', 'Fundamental', true],
		['Fundamental', 'Mean', true],
		['Mean', 'Fundamental', true],
		['Strategic', 'Mean', false],
		['Fundamental', 'Fundamental', false],
	] as const)('%s and %s can be linked: %s', (a, b, expected) => {
		expect(!!getLinkEnds(objective('a', a), objective('b', b))).toBe(expected);
	});

	test('available targets are on the neighbouring level and not linked yet', () => {
		const s1 = objective('s1', 'Strategic');
		const s2 = objective('s2', 'Strategic');
		const f = objective('f', 'Fundamental');
		const m = objective('m', 'Mean');
		const objectives = [s1, s2, f, m];
		const edges = [edge('s1', 'f')];
		expect(getAvailableLinkTargets(f, 'contributesTo', objectives, edges)).toEqual([s2]);
		expect(getAvailableLinkTargets(f, 'supportedBy', objectives, edges)).toEqual([m]);
		expect(getAvailableLinkTargets(s1, 'contributesTo', objectives, edges)).toEqual([]);
	});
});

describe('Diagram layout', () => {
	test('unlinked objectives ordered before the linked ones are above them, the rest below', async () => {
		const objectives = [
			objective('first', 'Fundamental', -2),
			objective('second', 'Fundamental', -1),
			objective('s', 'Strategic', 0),
			objective('linked', 'Fundamental', 0),
			objective('last', 'Fundamental', 1),
		];
		const positions = await getObjectiveHierarchyLayout(objectives, [edge('s', 'linked')], {
			...options,
			direction: 'RIGHT',
		});
		expect(at(positions, 'first').offset).toBe(0);
		expect(at(positions, 'second').offset).toBe(56);
		expect(at(positions, 'linked').offset).toBe(112);
		expect(at(positions, 's').offset).toBe(112);
		expect(at(positions, 'last').offset).toBe(168);
	});

	test.each([300, 40])(
		'ELK spaces linked cards using their measured height of %i',
		async height => {
			const positions = await getObjectiveHierarchyLayout(
				[
					objective('s', 'Strategic'),
					objective('a', 'Fundamental'),
					objective('b', 'Fundamental'),
				],
				[edge('s', 'a'), edge('s', 'b')],
				{ ...options, direction: 'RIGHT', sizes: { a: { height }, b: { height } } },
			);
			expect(Math.abs(at(positions, 'a').offset - at(positions, 'b').offset)).toBe(
				height + options.gap,
			);
		},
	);

	test('expanded unlinked cards leave room for the next card and the add button', async () => {
		const positions = await getObjectiveHierarchyLayout(
			[objective('a', 'Strategic'), objective('b', 'Strategic')],
			[],
			{ ...options, direction: 'RIGHT', gap: 8, sizes: { a: { height: 300 } } },
		);
		const { targets, columns } = getDiagramLayout(positions, 200, null, null);
		expect(targets.map(card => card.position.y)).toEqual([56, 364]);
		expect(columns[0].bottomAddY).toBe(412);
	});

	test('a top quick-add form only shifts cards in its own column', () => {
		const positions = [
			{ id: 'a', level: 0, offset: 0, end: 40 },
			{ id: 'b', level: 1, offset: 0, end: 40 },
		];
		const { targets } = getDiagramLayout(positions, 200, { level: 1, place: 'top' }, 100);
		expect(targets.map(card => card.position.y)).toEqual([56, 114]);
	});
});

describe('Tree layout', () => {
	test('unlinked objectives follow all trees at the same x in every row', async () => {
		const objectives = [
			objective('s', 'Strategic'),
			objective('f1', 'Fundamental'),
			objective('f2', 'Fundamental'),
			objective('lonelyS', 'Strategic'),
			objective('lonelyM1', 'Mean'),
			objective('lonelyM2', 'Mean'),
		];
		const positions = await getObjectiveHierarchyLayout(
			objectives,
			[edge('s', 'f1'), edge('s', 'f2')],
			{ ...options, direction: 'DOWN' },
		);
		const treeEnd = Math.max(...['s', 'f1', 'f2'].map(id => at(positions, id).offset)) + 200;
		expect(at(positions, 'lonelyS').offset).toBe(treeEnd + 16);
		expect(at(positions, 'lonelyM1').offset).toBe(treeEnd + 16);
		expect(at(positions, 'lonelyM2').offset).toBe(treeEnd + 16 + 216);
	});

	test('without links every row lists objectives from the left in the given order', async () => {
		const objectives = [objective('b', 'Fundamental'), objective('a', 'Fundamental')];
		const positions = await getObjectiveHierarchyLayout(objectives, [], {
			...options,
			direction: 'DOWN',
		});
		expect(at(positions, 'b').offset).toBe(0);
		expect(at(positions, 'a').offset).toBe(216);
	});

	test('separate trees sit side by side without overlapping cards', async () => {
		const objectives = [
			objective('s1', 'Strategic'),
			objective('f1', 'Fundamental'),
			objective('s2', 'Strategic'),
			objective('f2', 'Fundamental'),
		];
		const positions = await getObjectiveHierarchyLayout(
			objectives,
			[edge('s1', 'f1'), edge('s2', 'f2')],
			{ ...options, direction: 'DOWN' },
		);
		const gapBetween = (a: string, b: string) =>
			Math.abs(at(positions, a).offset - at(positions, b).offset);
		expect(gapBetween('s1', 's2')).toBeGreaterThanOrEqual(216);
		expect(gapBetween('f1', 'f2')).toBeGreaterThanOrEqual(216);
	});
});
