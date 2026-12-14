import { Button, Icon, TextArea, TextField } from '@equinor/eds-core-react/next';
import { close } from '@equinor/eds-icons';
import { useHotkey } from '@tanstack/react-hotkeys';
import { useClickAway } from '@uidotdev/usehooks';
import { useFormState } from 'react-hook-form';
import { useObjectiveForm } from '../../../../hooks/useObjectiveForm';
import { objectiveTypeLabel, ObjectiveType } from '../../../../utils/objectiveHierarchy';

export const QuickAddObjective = ({
	type,
	ordering,
	onClose,
}: {
	type: ObjectiveType;
	ordering: number;
	onClose: () => void;
}) => {
	const { register, handleSubmit, isPending, control } = useObjectiveForm({
		type,
		ordering,
		onSuccess: onClose,
	});
	const { errors, isValid, isDirty } = useFormState({ control });
	const title = `New ${objectiveTypeLabel(type).toLowerCase()} objective`;

	useHotkey('Escape', onClose, { ignoreInputs: false, conflictBehavior: 'allow' });
	const formRef = useClickAway<HTMLFormElement>(() => {
		if (!isDirty) onClose();
	});

	return (
		<form
			ref={formRef}
			aria-label={title}
			noValidate
			className='bg-background-default border-primary shadow-raised pointer-events-auto flex flex-col gap-2.5 rounded-sm border-2 px-3 pt-2 pb-3'
			onSubmit={handleSubmit}
		>
			<div className='flex items-center justify-between'>
				<h4 className='text-text-tertiary text-[10px] font-medium tracking-[1.1px] uppercase'>
					{title}
				</h4>
				<Button icon variant='ghost' type='button' aria-label='Close' onClick={onClose}>
					<Icon data={close} />
				</Button>
			</div>
			<TextField
				label='Name'
				{...register('name')}
				invalid={!!errors.name}
				helperMessage={errors.name?.message}
				required
				autoFocus
			/>
			<TextArea
				label='Description'
				{...register('description')}
				invalid={!!errors.description}
				helperMessage={errors.description?.message}
				required
				rows={2}
			/>
			<Button
				type='submit'
				className='self-end'
				disabled={!isValid || isPending}
				aria-busy={isPending}
			>
				Add
			</Button>
		</form>
	);
};
