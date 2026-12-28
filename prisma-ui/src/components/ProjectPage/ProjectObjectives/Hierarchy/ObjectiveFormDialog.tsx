import { Dialog } from '@equinor/eds-core-react';
import { Button, TextArea, TextField } from '@equinor/eds-core-react/next';
import { useFormState, useWatch } from 'react-hook-form';
import { useObjectiveForm } from '../../../../hooks/useObjectiveForm';
import { objectiveTypeLabel } from '../../../../utils/objectiveHierarchy';
import { Objective, objectiveTypes } from '../../../../validators';
import { SegmentedSelector } from '../../../common/SegmentedSelector';

export const ObjectiveFormDialog = ({
	objective,
	onClose,
}: {
	objective?: Objective;
	onClose: () => void;
}) => {
	const {
		register,
		handleSubmit,
		control,
		formState: { errors },
		isPending,
	} = useObjectiveForm({ objective, onSuccess: onClose });
	const { isValid } = useFormState({ control });
	const type = useWatch({ control, name: 'type' });
	const title = objective ? 'Edit objective' : 'Create objective';

	return (
		<Dialog
			open
			onClose={onClose}
			isDismissable
			className='fixed top-1/2 left-1/2 max-h-[90vh] w-[min(560px,90vw)]! -translate-x-1/2 -translate-y-1/2 overflow-auto'
		>
			<Dialog.Header className='[&>div]:pt-3!'>
				<Dialog.Title>{title}</Dialog.Title>
			</Dialog.Header>
			<form aria-label={title} onSubmit={handleSubmit}>
				<Dialog.CustomContent className='flex flex-col gap-3 pt-0! pb-4!'>
					<TextField
						label='Name'
						{...register('name')}
						invalid={!!errors.name}
						helperMessage={errors.name?.message}
					/>
					<TextArea
						label='Description'
						rows={3}
						{...register('description')}
						invalid={!!errors.description}
						helperMessage={errors.description?.message}
					/>
					<SegmentedSelector
						label='Objective type'
						{...register('type')}
						value={type}
						options={objectiveTypes.map(value => ({
							value,
							label: objectiveTypeLabel(value),
						}))}
					/>
				</Dialog.CustomContent>
				<Dialog.Actions className='flex w-full! justify-end gap-2'>
					<Button variant='secondary' onClick={onClose}>
						Cancel
					</Button>
					<Button type='submit' disabled={!isValid || isPending}>
						{objective ? 'Save' : 'Create'}
					</Button>
				</Dialog.Actions>
			</form>
		</Dialog>
	);
};
