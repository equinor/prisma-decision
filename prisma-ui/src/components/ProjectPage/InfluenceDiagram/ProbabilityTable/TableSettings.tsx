import { Popover, PopoverDisclosure, PopoverHeading, usePopoverStore } from '@ariakit/react';
import { Button, Icon, TextField, Tooltip } from '@equinor/eds-core-react/next';
import { tune } from '@equinor/eds-icons';
import { useState } from 'react';
import { useGetProbabilityTables } from '../../../../hooks/api/useGetProbabilityTables';
import { useBulkUpdateDiscreteProbabilities } from '../../../../hooks/api/useUpdateDiscreteProbabilities';
import { useSelectedProjectEdges } from '../../../../hooks/useSelectedProjectEdges';
import { useSelectedProjectIssues } from '../../../../hooks/useSelectedProjectIssues';
import { useSelectedProjectRestrictionTables } from '../../../../hooks/useSelectedProjectRestrictionTables';
import {
	getRestrictedEntriesForTargetNode,
	getRestrictedOutcomeIds,
} from '../../../../utils/getProbabilityRestrictions';
import { DiscreteProbability } from '../../../../validators';
import { showSuccessToast } from '../../../ShowToast';
import { OutcomeOrderList } from './OutcomeOrderList';
import { roundRow } from './probabilityTableMath';
import {
	readProbabilityTableSettings,
	updateProbabilityTableSettings,
} from './useProbabilityTableSettings';
import { buildRowKey } from './utils';

export const MAX_DECIMALS = 4;

const parseDecimals = (raw: string) => {
	const value = Number(raw);
	return raw.trim() && Number.isInteger(value) && value >= 0 && value <= MAX_DECIMALS
		? value
		: undefined;
};

/** Rounds every probability table in the project and stores the precision on each of them */
const useApplyPrecisionToProject = () => {
	const issues = useSelectedProjectIssues();
	const { edges } = useSelectedProjectEdges();
	const { restrictionTables } = useSelectedProjectRestrictionTables();
	const { data: tables, isPending: tablesPending } = useGetProbabilityTables();
	const { mutate, isPending: updatePending } = useBulkUpdateDiscreteProbabilities();
	const apply = (decimals: number) => {
		const uncertaintyIds = new Set(
			issues.filter(issue => issue.type === 'Uncertainty').map(issue => issue.id),
		);
		const tablesInProject = tables.filter(table => uncertaintyIds.has(table.issue_id));
		const changed: DiscreteProbability[] = [];
		tablesInProject.forEach(table => {
			const issue = issues.find(candidate => candidate.id === table.issue_id);
			const restrictedEntries = issue
				? getRestrictedEntriesForTargetNode(issue.node.id, edges, restrictionTables)
				: [];
			const { locks } = readProbabilityTableSettings(table.issue_id);
			const rows = new Map<string, DiscreteProbability[]>();
			table.discrete_probabilities.forEach(record => {
				const key = buildRowKey(record.parent_option_ids, record.parent_outcome_ids);
				rows.set(key, [...(rows.get(key) ?? []), record]);
			});
			rows.forEach((records, key) => {
				const locked = new Set(locks[key] ?? []);
				const restricted = getRestrictedOutcomeIds(
					records[0],
					records.map(record => record.outcome_id),
					restrictedEntries,
				);
				const rounded = roundRow(
					records.map(record => record.probability),
					records.map(record => restricted.has(record.outcome_id)),
					decimals,
					records.map(record => locked.has(record.outcome_id)),
				);
				records.forEach((record, index) => {
					if (rounded[index] !== record.probability)
						changed.push({ ...record, probability: rounded[index] });
				});
			});
		});
		const complete = () => {
			uncertaintyIds.forEach(id =>
				updateProbabilityTableSettings(id, previous => ({ ...previous, decimals })),
			);
			showSuccessToast(
				`Applied ${decimals} decimal places to ${tablesInProject.length} ${
					tablesInProject.length === 1 ? 'table' : 'tables'
				}`,
			);
		};
		if (changed.length) mutate(changed, { onSuccess: complete });
		else complete();
	};
	return { apply, disabled: tablesPending || updatePending };
};

/**
 * Table-wide settings: the precision values are saved with, and the state order (low → high),
 * which is also the column order and the scale used by distributions and Noisy-MAX.
 */
export const TableSettings = ({
	decimals,
	outcomes,
	disabled,
	onApply,
}: {
	decimals: number;
	/** In the current order, low → high */
	outcomes: { id: string; name: string }[];
	disabled?: boolean;
	onApply: (next: { decimals: number; outcomeOrder: string[] }) => void;
}) => {
	const [draftDecimals, setDraftDecimals] = useState(String(decimals));
	const [draftOrder, setDraftOrder] = useState<string[] | null>(null);
	const [popoverOpen, setPopoverOpen] = useState(false);
	const popover = usePopoverStore({
		open: popoverOpen,
		placement: 'bottom-end',
		setOpen: nextOpen => {
			setPopoverOpen(nextOpen);
			if (!nextOpen) return;
			// Each opening starts from the saved settings
			setDraftDecimals(String(decimals));
			setDraftOrder(null);
		},
	});
	const applyToProject = useApplyPrecisionToProject();
	const parsed = parseDecimals(draftDecimals);
	const orderIds = draftOrder ?? outcomes.map(outcome => outcome.id);
	const ordered = orderIds.flatMap(id => outcomes.filter(outcome => outcome.id === id));

	return (
		<>
			<Tooltip title='Table settings'>
				<PopoverDisclosure
					store={popover}
					disabled={disabled}
					render={<Button variant='ghost' icon aria-label='Table settings' />}
				>
					<Icon data={tune} />
				</PopoverDisclosure>
			</Tooltip>
			<Popover
				store={popover}
				portal
				gutter={4}
				fitViewport
				overlap
				overflowPadding={8}
				className='nodrag nopan nowheel z-[1100] flex max-h-[min(90vh,var(--popover-available-height))] w-80 flex-col gap-4 overflow-y-auto rounded-sm border border-(--eds-color-border-subtle) bg-(--eds-color-bg-floating) p-4 shadow-md outline-none'
				onClick={event => event.stopPropagation()}
				onPointerDown={event => event.stopPropagation()}
				onKeyDown={event => event.stopPropagation()}
			>
				<PopoverHeading className='text-base font-medium'>Table settings</PopoverHeading>
				<form
					className='flex flex-col gap-4'
					onSubmit={event => {
						event.preventDefault();
						if (parsed === undefined) return;
						onApply({ decimals: parsed, outcomeOrder: orderIds });
						popover.hide();
					}}
				>
					<div className='flex flex-col gap-1'>
						<TextField
							label='Decimal places'
							inputMode='numeric'
							value={draftDecimals}
							invalid={parsed === undefined}
							helperMessage={
								parsed === undefined
									? `A whole number from 0 to ${MAX_DECIMALS}`
									: 'Rounds saved values. Probabilities are adjusted to keep each valid row at 1.'
							}
							onChange={event => setDraftDecimals(event.target.value)}
						/>
						<Button
							type='button'
							variant='ghost'
							size='small'
							className='self-start'
							disabled={parsed === undefined || applyToProject.disabled}
							onClick={() => {
								if (parsed === undefined) return;
								applyToProject.apply(parsed);
								popover.hide();
							}}
						>
							Apply precision to all tables in this project
						</Button>
					</div>
					<div className='flex flex-col gap-2'>
						<span className='text-sm font-medium'>State order</span>
						<p className='text-xs text-(--eds-text-secondary)'>
							Low to high. This is also the column order and the order used by
							distributions and Noisy-MAX.
						</p>
						<OutcomeOrderList outcomes={ordered} onChange={setDraftOrder} />
					</div>
					<div className='flex justify-end gap-2'>
						<Button type='button' variant='ghost' size='small' onClick={popover.hide}>
							Cancel
						</Button>
						<Button
							type='submit'
							size='small'
							disabled={parsed === undefined || applyToProject.disabled}
						>
							Apply
						</Button>
					</div>
				</form>
			</Popover>
		</>
	);
};
