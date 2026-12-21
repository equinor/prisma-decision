import { useMemo } from 'react';
import { useGetObjectiveEdges } from './api/useGetObjectiveEdges';
import { useSelectedProject } from '../components/ProjectPage/ProjectContext';

export const useSelectedProjectObjectiveEdges = () => {
	const selectedProject = useSelectedProject();
	const { objectiveEdges, isLoading } = useGetObjectiveEdges();
	const selectedObjectiveEdges = useMemo(
		() => objectiveEdges.filter(edge => edge.project_id === selectedProject.id),
		[objectiveEdges, selectedProject.id],
	);
	return { selectedObjectiveEdges, isLoading };
};
