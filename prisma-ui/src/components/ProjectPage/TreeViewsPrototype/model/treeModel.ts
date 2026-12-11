import { DecisionPath, DecisionTree } from '../../../../hooks/api/useGetDecisionTree';
import { sortByCreatedAt } from '../../../../utils/sortByCreatedAt';
import { Issue } from '../../../../validators';

export type TreeKind = 'decision' | 'solution';
export type IssueNodeKind = 'Decision' | 'Uncertainty';
export type PruneReason = 'probability' | 'restricted' | 'nothing-after' | 'unknown';

export type TreeEndNode = {
	kind: 'End';
	key: string;
	value: number;
	cumulativeProbability: number;
};

export type TreeIssueNode = {
	kind: IssueNodeKind;
	key: string;
	issueId: string;
	name: string;
	description?: string;
	ev: number;
	branches: TreeBranch[];
};

/** A skipped node whose continuation is not loaded yet: drawn as a + on the incoming branch. */
export type TreePendingNode = { kind: 'Pending'; key: string; path: DecisionPath };

export type TreeNode = TreeEndNode | TreeIssueNode | TreePendingNode;

export type TreeBranch = {
	key: string;
	path: DecisionPath;
	stateId: string;
	name: string;
	probability?: number;
	utility?: number;
	pruned?: PruneReason;
	/** The API's hidden N/A state, added after a total restriction. Never drawn or counted. */
	notApplicable?: boolean;
	// null on a valid branch = not loaded yet
	child: TreeNode | null;
};

export type TreeCounts = { branches: number; pruned: number; complete: boolean };

export const pathKey = (path: DecisionPath) => path.join('/');

export const pruneReasonLabel: Record<PruneReason, string> = {
	probability: 'Probability 0',
	restricted: 'Restricted',
	'nothing-after': 'Nothing possible after it',
	unknown: 'Restricted, or nothing possible after it',
};

/** A node whose only valid branch is the hidden N/A state is skipped: its child takes its place. */
export const skipNotApplicable = (node: TreeNode): TreeNode => {
	if (node.kind === 'End' || node.kind === 'Pending') return node;
	const valid = node.branches.filter(branch => !branch.pruned);
	if (valid.length !== 1 || !valid[0].notApplicable) return node;
	return valid[0].child
		? skipNotApplicable(valid[0].child)
		: { kind: 'Pending', key: valid[0].key, path: valid[0].path };
};

/** The branches people see: the hidden N/A state is left out. */
export const visibleBranches = (node: TreeIssueNode) =>
	node.branches.filter(branch => !branch.notApplicable);

export const countLoadedTree = (node: TreeNode | null): TreeCounts => {
	const counts: TreeCounts = { branches: 0, pruned: 0, complete: true };
	const walk = (current: TreeNode) => {
		if (current.kind === 'End') {
			counts.branches += 1;
			return;
		}
		if (current.kind === 'Pending') {
			counts.branches += 1;
			counts.complete = false;
			return;
		}
		current.branches.forEach(branch => {
			if (branch.pruned) {
				if (!branch.notApplicable) counts.pruned += 1;
			} else if (branch.child) walk(branch.child);
			else {
				counts.branches += 1;
				counts.complete = false;
			}
		});
	};
	if (node) walk(node);
	return counts;
};

export const collectUnloadedPaths = (node: TreeNode | null): DecisionPath[] => {
	const paths: DecisionPath[] = [];
	const walk = (current: TreeNode) => {
		if (current.kind === 'End') return;
		if (current.kind === 'Pending') {
			paths.push(current.path);
			return;
		}
		current.branches.forEach(branch => {
			if (branch.pruned) return;
			if (branch.child) walk(branch.child);
			else paths.push(branch.path);
		});
	};
	if (node) walk(node);
	return paths;
};

/** Converts the API's partial decision/solution tree to the prototype model. */
export const fromApiTree = (tree: DecisionTree, issues: Issue[]): TreeNode => {
	const walk = (node: DecisionTree, path: DecisionPath): TreeNode => {
		const key = pathKey(path) || 'root';
		if (node.type === 'End')
			return {
				kind: 'End',
				key,
				value: node.endpoint_value,
				cumulativeProbability: node.cumulative_probability,
			};
		const issue = issues.find(candidate => candidate.id === node.issue_id);
		const states = sortByCreatedAt<{ id: string; name: string; created_at?: string }>(
			issue?.type === 'Decision'
				? issue.decision.options
				: issue?.type === 'Uncertainty'
					? issue.uncertainty.outcomes
					: [],
		);
		const branches = node.utilities.flatMap((utility): TreeBranch[] => {
			const stateId = utility.option_id ?? utility.outcome_id;
			if (!stateId) return [];
			const branchPath = [...path, stateId];
			const probability = node.probabilities?.find(
				p => p.outcome_id === stateId,
			)?.probability_value;
			const name =
				utility.option_name ??
				utility.outcome_name ??
				states.find(state => state.id === stateId)?.name ??
				'';
			const child = node.children.find(c => c.parent_state_id === stateId);
			return [
				{
					key: pathKey(branchPath),
					path: branchPath,
					stateId,
					name,
					probability: node.type === 'Uncertainty' ? probability : undefined,
					utility: utility.pruned ? undefined : utility.utility_value,
					pruned: utility.pruned
						? probability === 0
							? 'probability'
							: 'unknown'
						: undefined,
					// The tree response has no state names; a state the issue doesn't have is N/A
					notApplicable:
						name.startsWith('N/A') ||
						(!!issue && !states.some(state => state.id === stateId)),
					child: !utility.pruned && child ? walk(child, branchPath) : null,
				},
			];
		});
		// The API returns branches in its own order; show them in the order the app lists the states
		const order = (branch: TreeBranch) => {
			const index = states.findIndex(state => state.id === branch.stateId);
			return index === -1 ? states.length : index;
		};
		branches.sort((a, b) => order(a) - order(b));
		return skipNotApplicable({
			kind: node.type,
			key,
			issueId: node.issue_id,
			name: issue?.name ?? '',
			description: issue?.description,
			ev: node.expected_value,
			branches,
		});
	};
	return walk(tree, []);
};
