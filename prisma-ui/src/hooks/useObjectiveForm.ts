import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { Objective, objectiveSchema } from '../validators';
import { ObjectiveType } from '../utils/objectiveHierarchy';
import { useUpdateObjective } from './api/useUpdateObjective';
import { useCreateObjectiveOptimistic } from './api/useCreateObjective';
import { useSelectedProject } from '../components/ProjectPage/ProjectContext';

export const useObjectiveForm = (props: UseObjectiveFormArgs) => {
	const selectedProject = useSelectedProject();
	const { objective, type = 'Fundamental', ordering = 0, onSuccess } = props || {};

	const defaultValues = useMemo(
		() => objective || getDefaultValues(selectedProject.id, type, ordering),
		[selectedProject.id, objective, type, ordering],
	);

	const formMethods = useForm({
		mode: 'onChange',
		values: defaultValues,
		resolver: zodResolver(objectiveSchema),
	});

	const { mutate: createObjective, isPending: isCreating } = useCreateObjectiveOptimistic({
		onSuccess: () => {
			formMethods.reset(
				getDefaultValues(selectedProject.id, formMethods.getValues('type'), ordering),
			);
			onSuccess?.();
		},
	});

	const { mutate: updateObjective, isPending: isUpdating } = useUpdateObjective({
		onSuccess: onSuccess,
		scope: objective?.id,
	});

	const handleSubmit = formMethods.handleSubmit(
		data => {
			const mutationFn = objective ? updateObjective : createObjective;
			return mutationFn({
				...data,
			});
		},
		errors => {
			// eslint-disable-next-line no-console
			console.error('Form errors:', errors);
		},
	);

	return {
		...formMethods,
		handleSubmit,
		isPending: isCreating || isUpdating,
	};
};

const getDefaultValues = (projectId: string, type: ObjectiveType, ordering: number): Objective => ({
	project_id: projectId,
	name: '',
	description: '',
	type,
	id: crypto.randomUUID(),
	ordering,
});

type UseObjectiveFormArgs = {
	objective?: Objective;
	type?: ObjectiveType;
	ordering?: number;
	onSuccess?: () => void;
} | void;
