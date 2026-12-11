import { Issue } from '../../../../validators';
import { TreeIssueNode, TreeNode } from './treeModel';

/** A1 = collapsed as code today; A2 = split automatically where the next node differs. */
export type CompactReading = 'A1' | 'A2';

/** A value over every path a compact node stands for; min and max differ where the paths differ. */
export type Range = { min: number; max: number };

export type CompactState = { id: string; name: string; probability?: Range; utility?: Range };

export type CompactGroup = {
	key: string;
	states: CompactState[];
	// together = one bracket; auto = A2 split; user = branched off by the user
	split: 'together' | 'auto' | 'user';
	/** The one left over after the others were branched off: it counts as branched off too */
	implicit?: boolean;
	/** EV from where this line starts, over the paths it covers */
	ev?: Range;
	next: CompactNode;
};

export type CompactNode = {
	key: string;
	kind: 'Decision' | 'Uncertainty' | 'End';
	issueId?: string;
	name: string;
	description?: string;
	ev?: Range;
	groups: CompactGroup[];
	/** Builds a compact tree that starts at this node (focus modal). */
	rebuild: (key: string, branchOffs: ReadonlySet<string>) => CompactNode;
};

export const branchOffKey = (nodeKey: string, stateId: string) => `${nodeKey}|${stateId}`;

/** Lowest and highest value over all paths; undefined if any path has no value. */
const spread = (values: (number | undefined)[]): Range | undefined =>
	values.length > 0 && values.every(value => value !== undefined)
		? { min: Math.min(...(values as number[])), max: Math.max(...(values as number[])) }
		: undefined;

const evOf = (node: TreeNode) =>
	node.kind === 'End' ? node.value : node.kind === 'Pending' ? undefined : node.ev;

/**
 * EV of one tree node when only these options/outcomes are followed: the best option, or the
 * outcomes weighted by their probability. Null when the node reaches none of them.
 */
const evOver = (node: TreeIssueNode, stateIds: string[]): number | undefined | null => {
	const followed = node.branches.filter(
		branch => stateIds.includes(branch.stateId) && !branch.pruned && branch.child,
	);
	if (followed.length === 0) return null;
	const evs = followed.map(branch => evOf(branch.child!));
	if (evs.some(ev => ev === undefined)) return undefined;
	if (node.kind === 'Decision') return Math.max(...(evs as number[]));
	const probabilities = followed.map(branch => branch.probability ?? 0);
	const total = probabilities.reduce((sum, p) => sum + p, 0);
	return total > 0
		? probabilities.reduce((sum, p, index) => sum + p * evs[index]!, 0) / total
		: undefined;
};

/**
 * Collapses the full decision tree: each compact node stands for every tree node of one issue
 * at that place, and shows the options/outcomes that are possible in at least one of them.
 */
export const buildCompactFromTree = (
	sources: TreeNode[],
	reading: CompactReading,
	key: string,
	branchOffs: ReadonlySet<string>,
	endName: string,
): CompactNode => {
	const rebuild = (focusKey: string, focusBranchOffs: ReadonlySet<string>) =>
		buildCompactFromTree(sources, reading, focusKey, focusBranchOffs, endName);
	const issueNodes = sources.filter(
		(node): node is TreeIssueNode => node.kind !== 'End' && node.kind !== 'Pending',
	);
	if (issueNodes.length === 0) return { key, kind: 'End', name: endName, groups: [], rebuild };

	// A1 can merge different next nodes into one line: follow the most common one
	const tally = new Map<string, number>();
	issueNodes.forEach(node => tally.set(node.issueId, (tally.get(node.issueId) ?? 0) + 1));
	const issueId = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
	const members = issueNodes.filter(node => node.issueId === issueId);
	const first = members[0];

	const branchesOf = (stateId: string) =>
		members.flatMap(node => node.branches.filter(branch => branch.stateId === stateId));
	const states: CompactState[] = [];
	members.forEach(node =>
		node.branches.forEach(branch => {
			if (branch.pruned || branch.notApplicable) return;
			if (states.some(state => state.id === branch.stateId)) return;
			const all = branchesOf(branch.stateId);
			const valid = all.filter(candidate => !candidate.pruned);
			states.push({
				id: branch.stateId,
				name: branch.name,
				// Pruned (probability 0) on some paths counts in the range
				probability: spread(all.map(candidate => candidate.probability)),
				utility: spread(valid.map(candidate => candidate.utility)),
			});
		}),
	);
	const childrenOf = (stateId: string) =>
		members.flatMap(node =>
			node.branches
				.filter(branch => branch.stateId === stateId && !branch.pruned && branch.child)
				.map(branch => branch.child!),
		);

	const groups = new Map<string, { states: CompactState[]; user: boolean }>();
	states.forEach(state => {
		if (branchOffs.has(branchOffKey(key, state.id))) {
			groups.set(`user:${state.id}`, { states: [state], user: true });
			return;
		}
		const signature =
			reading === 'A2'
				? [
						...new Set(
							childrenOf(state.id).map(child =>
								child.kind === 'End' || child.kind === 'Pending'
									? 'END'
									: child.issueId,
							),
						),
					]
						.sort()
						.join(',')
				: 'all';
		const group = groups.get(signature) ?? { states: [], user: false };
		group.states.push(state);
		groups.set(signature, group);
	});

	const autoGroups = [...groups.values()].filter(group => !group.user).length;
	const anyUser = [...groups.values()].some(group => group.user);
	return {
		key,
		kind: first.kind,
		issueId,
		name: first.name,
		description: first.description,
		ev: spread(members.map(node => node.ev)),
		rebuild,
		// Lines the user branched off go below the others
		groups: [...groups.entries()]
			.sort((a, b) => Number(a[1].user) - Number(b[1].user))
			.map(([signature, group]) => {
				const groupKey = `${key}>${signature}`;
				const implicit =
					!group.user && autoGroups === 1 && anyUser && group.states.length === 1;
				return {
					key: groupKey,
					states: group.states,
					split: group.user || implicit ? 'user' : autoGroups > 1 ? 'auto' : 'together',
					implicit,
					ev: spread(
						members
							.map(node =>
								evOver(
									node,
									group.states.map(state => state.id),
								),
							)
							.filter(ev => ev !== null),
					),
					next: buildCompactFromTree(
						group.states.flatMap(state => childrenOf(state.id)),
						reading,
						groupKey,
						branchOffs,
						endName,
					),
				};
			}),
	};
};

/** Fallback when the full tree is too big to load: only the issue order, collapsed (A1). */
export const buildCompactFromOrder = (
	issues: Issue[],
	index: number,
	key: string,
	branchOffs: ReadonlySet<string>,
	endName: string,
): CompactNode => {
	const rebuild = (focusKey: string, focusBranchOffs: ReadonlySet<string>) =>
		buildCompactFromOrder(issues, index, focusKey, focusBranchOffs, endName);
	const issue = issues[index];
	if (!issue) return { key, kind: 'End', name: endName, groups: [], rebuild };
	const states =
		issue.type === 'Decision'
			? issue.decision.options
			: issue.type === 'Uncertainty'
				? issue.uncertainty.outcomes
				: [];
	const together = states.filter(state => !branchOffs.has(branchOffKey(key, state.id)));
	const implicit = together.length === 1 && together.length < states.length;
	const groups: CompactGroup[] = [];
	if (together.length > 0)
		groups.push({
			key: `${key}>all`,
			states: together.map(state => ({ id: state.id, name: state.name })),
			split: implicit ? 'user' : 'together',
			implicit,
			next: buildCompactFromOrder(issues, index + 1, `${key}>all`, branchOffs, endName),
		});
	states
		.filter(state => branchOffs.has(branchOffKey(key, state.id)))
		.forEach(state =>
			groups.push({
				key: `${key}>user:${state.id}`,
				states: [{ id: state.id, name: state.name }],
				split: 'user',
				next: buildCompactFromOrder(
					issues,
					index + 1,
					`${key}>user:${state.id}`,
					branchOffs,
					endName,
				),
			}),
		);
	return {
		key,
		kind: issue.type === 'Decision' ? 'Decision' : 'Uncertainty',
		issueId: issue.id,
		name: issue.name,
		description: issue.description,
		groups,
		rebuild,
	};
};
