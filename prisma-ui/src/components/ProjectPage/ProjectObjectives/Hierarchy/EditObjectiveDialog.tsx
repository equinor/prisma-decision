import { useAtom } from 'jotai';
import { useSelectedProjectObjectives } from '../../../../hooks/useSelectedProjectObjectives';
import { editingObjectiveIdAtom } from './hierarchyAtoms';
import { ObjectiveFormDialog } from './ObjectiveFormDialog';

export const EditObjectiveDialog = () => {
	const [editingObjectiveId, setEditingObjectiveId] = useAtom(editingObjectiveIdAtom);
	const { selectedObjectives } = useSelectedProjectObjectives();
	const objective = selectedObjectives.find(item => item.id === editingObjectiveId);
	if (!objective) return null;
	return (
		<ObjectiveFormDialog objective={objective} onClose={() => setEditingObjectiveId(null)} />
	);
};
