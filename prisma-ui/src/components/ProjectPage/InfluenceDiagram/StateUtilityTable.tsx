import { Button, Icon, TextField } from '@equinor/eds-core-react/next';
import { close } from '@equinor/eds-icons';
import { useState } from 'react';
import { useUpdateIssuesOptimistic } from '../../../hooks/api/useUpdateIssues';
import { Issue } from '../../../validators';
import { getUtilityStates } from './stateUtilities';

export const StateUtilityTable = ({
	issue,
	onClose,
}: {
	issue: Issue;
	onClose: (open: boolean) => void;
}) => {
	const { mutate: updateIssues, isPending } = useUpdateIssuesOptimistic();
	const updateUtility = (id: string, utility: number) => {
		const updatedIssue =
			issue.type === 'Decision'
				? {
						...issue,
						decision: {
							...issue.decision,
							options: issue.decision.options.map(state =>
								state.id === id ? { ...state, utility } : state,
							),
						},
					}
				: {
						...issue,
						uncertainty: {
							...issue.uncertainty,
							outcomes: issue.uncertainty.outcomes.map(state =>
								state.id === id ? { ...state, utility } : state,
							),
						},
					};
		updateIssues([updatedIssue]);
	};

	return (
		<div
			role='region'
			aria-label={`State utilities: ${issue.name}`}
			className='nodrag nopan nowheel w-80 max-w-[90vw] rounded-sm border border-(--eds-color-border-neutral-medium) bg-(--eds-color-bg-floating) p-2 text-(--eds-color-text-strong)'
			onClick={event => event.stopPropagation()}
		>
			<div className='mb-2 flex items-center justify-between gap-2'>
				<h3 className='text-sm font-bold'>{issue.name} · Utility table</h3>
				<Button
					icon
					size='small'
					variant='ghost'
					tone='neutral'
					aria-label='Close utility table'
					onClick={() => onClose(false)}
				>
					<Icon data={close} size='sm' />
				</Button>
			</div>
			<table className='w-full text-sm'>
				<thead>
					<tr className='text-left'>
						<th className='p-1'>{issue.type === 'Decision' ? 'Option' : 'Outcome'}</th>
						<th className='w-28 p-1'>Utility</th>
					</tr>
				</thead>
				<tbody>
					{getUtilityStates(issue).map(state => (
						<tr key={state.id}>
							<th scope='row' className='p-1 text-left font-normal'>
								{state.name}
							</th>
							<td className='p-1'>
								<UtilityInput
									key={`${state.id}-${state.utility ?? 0}`}
									name={state.name}
									value={state.utility ?? 0}
									disabled={isPending}
									onCommit={value => updateUtility(state.id, value)}
								/>
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
};

const UtilityInput = ({
	name,
	value,
	disabled,
	onCommit,
}: {
	name: string;
	value: number;
	disabled: boolean;
	onCommit: (value: number) => void;
}) => {
	const [text, setText] = useState(String(value));
	const invalid = text.trim() === '' || !Number.isFinite(Number(text));
	return (
		<TextField
			aria-label={`Utility: ${name}`}
			type='number'
			step='any'
			value={text}
			disabled={disabled}
			invalid={invalid}
			helperMessage={invalid ? 'Enter a finite number' : undefined}
			onChange={event => setText(event.target.value)}
			onKeyDown={event => {
				if (event.key === 'Enter') event.currentTarget.blur();
				if (event.key === 'Escape') {
					event.stopPropagation();
					setText(String(value));
				}
			}}
			onBlur={() => {
				if (!invalid && Number(text) !== value) onCommit(Number(text));
			}}
		/>
	);
};
