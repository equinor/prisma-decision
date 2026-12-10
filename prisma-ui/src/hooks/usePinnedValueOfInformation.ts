import { useAtom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { atomWithStorage } from 'jotai/utils';
import { useSelectedProject } from '../components/ProjectPage/ProjectContext';

const pinnedValueOfInformation = atomFamily((projectId: string) =>
	atomWithStorage<string[]>(`prisma:evpi-pinned:${projectId}`, [], undefined, {
		getOnInit: true,
	}),
);

/** Whether the Uncertainty's EVPI chip is pinned to its node in the influence diagram. */
export const usePinnedValueOfInformation = (uncertaintyIssueId: string) => {
	const project = useSelectedProject();
	const [pinned, setPinned] = useAtom(pinnedValueOfInformation(project.id));
	const isPinned = pinned.includes(uncertaintyIssueId);
	const togglePinned = () =>
		setPinned(prev =>
			prev.includes(uncertaintyIssueId)
				? prev.filter(id => id !== uncertaintyIssueId)
				: [...prev, uncertaintyIssueId],
		);
	return { isPinned, togglePinned };
};
