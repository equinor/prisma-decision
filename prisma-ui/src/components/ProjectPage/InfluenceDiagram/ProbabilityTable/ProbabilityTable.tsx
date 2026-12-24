import { Button, Icon } from '@equinor/eds-core-react';
import { close } from '@equinor/eds-icons';
import { useMemo, useState } from 'react';
import { useUpdateDiscreteProbabilities } from '../../../../hooks/api/useUpdateDiscreteProbabilities';
import { DiscreteProbability, DiscreteProbabilityRow, Issue, Outcome } from '../../../../validators';
import { CardContainer } from '../../../common/Cards/CardContainer';
import { ConditionalTable } from '../ConditionalTable/ConditionalTable';
import { RandomizeProbabilitiesButton } from './RandomizeProbabilitiesButton';
import { ResetProbabilitiesButton } from './ResetProbabilitiesButton';
import { useProbablityTable } from './useProbablityTable';
import { isRowSumValid } from './utils';
import { buildRowKey } from './utils';

export const ProbabilityTable = ({ issue, selected, onClose }: ProbabilityTableProps) => (
	<CardContainer
		issueType={issue.type}
		selected={selected}
		className='w-auto rounded-sm border-2 px-2 pt-1 pb-2'
	>
		<div className='flex flex-col'>
			<div className='flex items-center gap-1 pt-1 pb-2 pl-2'>
				<h6 className='mr-auto pr-2 leading-6 font-medium'>{`${issue.name} Probability Table`}</h6>
				<RandomizeProbabilitiesButton issue={issue} />
				<ResetProbabilitiesButton issue={issue} />
				<Button variant='ghost_icon' onClick={() => onClose(false)}>
					<Icon data={close} />
				</Button>
			</div>
			<ProbabilityConditionalTable issue={issue} />
		</div>
	</CardContainer>
);

export const ProbabilityConditionalTable = ({ issue }: { issue: Issue }) => {
	const { childOutcomes, parents, rows, lookups, restrictedCells, sparseRows } =
		useProbablityTable(issue);
	if (!childOutcomes.length) {
		return (
			<p className='text-text-tertiary px-2 py-1 text-xs'>
				Add at least one outcome to this uncertainty to configure probabilities.
			</p>
		);
	}
	return (
		<ConditionalTable
			parents={parents}
			rows={rows}
			lookups={lookups}
			restrictedCells={restrictedCells}
		>
			<ConditionalTable.Head>
				{childOutcomes.map(outcome => (
					<ConditionalTable.Column key={outcome.id} eyebrow={issue.name}>
						{outcome.name}
					</ConditionalTable.Column>
				))}
				<ConditionalTable.Column>Sum</ConditionalTable.Column>
			</ConditionalTable.Head>
			<ConditionalTable.Body>
				{rows.map(row => {
					return (
						<ProbabilityRow
							key={row.rowKey}
							issue={issue}
							childOutcomes={childOutcomes}
							probabilities={row.values as DiscreteProbability[]}
							restrictedCells={restrictedCells}
							sparseRow={sparseRows.find(
								sparse =>
									buildRowKey(
										sparse.parent_option_ids,
										sparse.parent_outcome_ids,
									) === row.rowKey,
							)}
						/>
					);
				})}
			</ConditionalTable.Body>
		</ConditionalTable>
	);
};

const ProbabilityRow = ({
	issue,
	childOutcomes,
	probabilities,
	restrictedCells,
	sparseRow,
}: {
	issue: Issue;
	childOutcomes: Outcome[];
	probabilities: DiscreteProbability[];
	restrictedCells: string[];
	sparseRow?: DiscreteProbabilityRow;
}) => {
	const { mutate: updateProbability } = useUpdateDiscreteProbabilities();
	const initialValues = useMemo(
		() => Object.fromEntries(probabilities.map(probability => [probability.outcome_id, probability.probability])),
		[probabilities],
	);
	const [edits, setEdits] = useState<Record<string, number | null>>({});
	const displayedValues = { ...initialValues, ...edits };
	const sum = Object.values(displayedValues).reduce<number>(
		(total, value) => total + (value ?? 0),
		0,
	);
	const allRestricted = probabilities.every(probability => restrictedCells.includes(probability.id));
	const isValid = allRestricted || isRowSumValid(sum);

	const save = () => {
		const values = { ...(sparseRow?.values ?? {}) };
		for (const [outcomeId, value] of Object.entries(edits)) {
			if (value === null) delete values[outcomeId];
			else values[outcomeId] = value;
		}
		if (!Object.keys(values).length) return;

		updateProbability(
			{
				id: sparseRow?.id ?? crypto.randomUUID(),
				uncertainty_id: issue.uncertainty.id,
				project_id: issue.project_id,
				parent_option_ids: probabilities[0]?.parent_option_ids ?? [],
				parent_outcome_ids: probabilities[0]?.parent_outcome_ids ?? [],
				values,
			},
			{ onSuccess: () => setEdits({}) },
		);
	};

	return (
		<ConditionalTable.Row>
			{childOutcomes.map(outcome => {
				const probability = probabilities.find(value => value.outcome_id === outcome.id);
				if (!probability) return null;
				return (
					<ConditionalTable.NumberCell
						key={outcome.id}
						id={probability.id}
						value={displayedValues[outcome.id] ?? 0}
						min={0}
						max={1}
						onCommit={value => setEdits(current => ({ ...current, [outcome.id]: value }))}
					/>
				);
			})}
			<ConditionalTable.ValueCell className={isValid ? 'text-text-tertiary' : 'text-red-600'}>
				{Object.keys(edits).length && isValid && !allRestricted ? (
					<Button variant='ghost' onClick={save}>
						Save
					</Button>
				) : isValid ? (
					'∑=1'
				) : (
					'∑≠1'
				)}
			</ConditionalTable.ValueCell>
		</ConditionalTable.Row>
	);
};

type ProbabilityTableProps = {
	issue: Issue;
	selected: boolean | undefined;
	onClose: (value: boolean) => void;
};
