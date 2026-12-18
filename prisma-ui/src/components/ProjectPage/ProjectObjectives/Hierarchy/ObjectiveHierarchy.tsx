import '@xyflow/react/dist/style.css';
import { LoadingSpinner } from '../../../common/LoadingSpinner';
import { useSelectedProjectObjectiveEdges } from '../../../../hooks/useSelectedProjectObjectiveEdges';
import { EditObjectiveDialog } from './EditObjectiveDialog';
import { ObjectiveDiagram } from './ObjectiveDiagram';
import { ObjectiveLinkMenu } from './ObjectiveLinkMenu';
import { ObjectiveTree } from './ObjectiveTree';

export type HierarchyView = 'diagram' | 'tree';

export const ObjectiveHierarchy = ({ view }: { view: HierarchyView }) => {
	const { isLoading } = useSelectedProjectObjectiveEdges();
	if (isLoading) return <LoadingSpinner />;
	return (
		<>
			{view === 'tree' ? <ObjectiveTree /> : <ObjectiveDiagram />}
			<ObjectiveLinkMenu />
			<EditObjectiveDialog />
		</>
	);
};
