import { Dialog } from '@ariakit/react';
import { Button, Icon } from '@equinor/eds-core-react/next';
import { trending_up } from '@equinor/eds-icons';
import { useId, useState } from 'react';
import { FormProvider, useWatch } from 'react-hook-form';
import { useInfluenceDiagramEvidence } from '../../../hooks/useInfluenceDiagramEvidence';
import { useIssueForm } from '../../../hooks/useIssueForm';
import { cn } from '../../../utils/cn';
import { Issue } from '../../../validators';
import { DeleteIssueDialog } from '../DeleteIssueDialog';
import { SensitivityAnalysisDialog } from '../SensitivityAnalysis/SensitivityAnalysisDialog';
import { DecisionForm } from './DecisionForm';
import { FactForm } from './FactForm';
import { IssueSheetHeader } from './IssueSheetHeader';
import { IssueSheetTable, SheetViewToggle } from './IssueSheetTables';
import { SheetView, useIssueTableState, useSideNavEdge } from './useIssueSheetTable';
import { UnassignedForm } from './UnassignedForm';
import { UncertaintyForm } from './UncertaintyForm';
import { UtilityForm } from './UtilityForm';

const issueForms = {
	Decision: DecisionForm,
	Uncertainty: UncertaintyForm,
	Fact: FactForm,
	Unassigned: UnassignedForm,
	Utility: UtilityForm,
};

export const EditIssueSheet = ({
	issue,
	onClose,
	open = false,
	dialog = true,
	requestedView,
}: EditIssueSheetProps) =>
	open ? (
		<IssueSheet
			key={issue.id}
			issue={issue}
			dialog={dialog}
			requestedView={requestedView}
			onClose={() => onClose(false)}
		/>
	) : null;

const IssueSheet = ({
	issue,
	onClose,
	dialog,
	requestedView,
}: {
	issue: Issue;
	onClose: () => void;
	dialog: boolean;
	requestedView?: { view: SheetView };
}) => {
	const formId = useId();
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [sensitivityOpen, setSensitivityOpen] = useState(false);
	const childDialogOpen = deleteOpen || sensitivityOpen;
	const [view, setView] = useState<SheetView>(requestedView?.view ?? 'details');
	const [handledRequest, setHandledRequest] = useState(requestedView);
	const [animateViewSwitch, setAnimateViewSwitch] = useState(false);
	const [tableWidth, setTableWidth] = useState(0);
	const sideNavEdge = useSideNavEdge();
	const { disabled: tableDisabled } = useIssueTableState(issue);
	const { evidence, clearEvidence } = useInfluenceDiagramEvidence();
	const form = useIssueForm({
		issue,
		onSuccess: () => {
			const updated = form.getValues();
			form.reset(updated);
			clearRemovedEvidence(updated);
		},
	});
	const {
		control,
		onSubmit,
		isPending,
		formState: { isDirty },
	} = form;
	const type = useWatch({ control, name: 'type' });
	const typeLabel = type.toLowerCase();
	const TypeForm = issueForms[type];
	const showTable = view === 'table' && !tableDisabled;
	const switchView = (nextView: SheetView) => {
		if (nextView === view) return;
		setView(nextView);
		setTableWidth(0);
		setAnimateViewSwitch(true);
	};
	if (requestedView !== handledRequest) {
		setHandledRequest(requestedView);
		if (requestedView) switchView(requestedView.view);
	}
	const viewSwitchClass = animateViewSwitch && 'motion-safe:animate-sheet-view-switch';
	// Explicit lengths (not `auto`) so the width change can transition; 32px = p-4 on both sides.
	// A wide table grows the sheet up to the side navigation.
	const detailsWidth = 'min(500px, 100vw)';
	const width = showTable
		? `min(max(${tableWidth + 32}px, ${detailsWidth}), calc(100vw - ${sideNavEdge}px))`
		: detailsWidth;

	const clearRemovedEvidence = (updated: Issue) => {
		const states =
			updated.type === 'Decision'
				? updated.decision.options
				: updated.type === 'Uncertainty'
					? updated.uncertainty.outcomes
					: [];
		const previousStates =
			issue.type === 'Decision' ? issue.decision.options : issue.uncertainty.outcomes;
		if (
			updated.type !== issue.type ||
			previousStates.some(
				state => evidence.includes(state.id) && !states.some(next => next.id === state.id),
			)
		)
			clearEvidence(updated.id);
	};

	return (
		<Dialog
			open
			onClose={onClose}
			modal={dialog}
			portal
			backdrop={dialog ? <div className='bg-black/40' /> : false}
			preventBodyScroll={dialog}
			hideOnInteractOutside={dialog && !childDialogOpen}
			hideOnEscape={!childDialogOpen}
			aria-label='Edit Issue'
			data-no-dnd
			style={{ width }}
			className='nodrag nopan nowheel bg-background-default text-text-default pointer-events-auto fixed inset-y-0 right-0 z-50 flex h-dvh max-w-full flex-col shadow-xl outline-none motion-safe:[transition:width_500ms_cubic-bezier(0.16,1,0.3,1)]!'
		>
			<FormProvider {...form}>
				<div className='flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-4'>
					<IssueSheetHeader issue={issue} disabled={isPending} />
					<div className='flex flex-wrap items-center justify-between gap-2'>
						<SheetViewToggle
							issue={issue}
							view={showTable ? 'table' : 'details'}
							onChange={switchView}
						/>
						{issue.type === 'Uncertainty' && (
							<Button
								variant='ghost'
								tone='neutral'
								className='ml-auto'
								onClick={() => setSensitivityOpen(true)}
							>
								<Icon data={trending_up} size='sm' />
								Sensitivity chart
							</Button>
						)}
					</div>
					{/* Kept mounted while viewing tables to preserve unsaved edits */}
					<form
						id={formId}
						className={cn(viewSwitchClass, { hidden: showTable })}
						onSubmit={event => {
							if (!isDirty || isPending) {
								event.preventDefault();
								return;
							}
							onSubmit(event);
						}}
					>
						<fieldset disabled={isPending} className='flex min-w-0 flex-col gap-4'>
							<TypeForm issue={issue} />
						</fieldset>
					</form>
					{showTable && (
						<IssueSheetTable
							issue={issue}
							onClose={() => switchView('details')}
							onWidthChange={setTableWidth}
							className={cn(viewSwitchClass)}
						/>
					)}
				</div>
				<footer className='border-background-medium flex min-h-17.25 shrink-0 flex-wrap items-center justify-end gap-2 border-t p-4'>
					<Button
						variant='ghost'
						tone='danger'
						className='mr-auto'
						disabled={isPending}
						onClick={() => setDeleteOpen(true)}
					>
						Delete {typeLabel}
					</Button>
					<Button variant='ghost' tone='neutral' onClick={onClose}>
						{isDirty ? 'Discard changes' : 'Close'}
					</Button>
					<Button
						type='submit'
						form={formId}
						disabled={!isDirty || isPending}
						aria-busy={isPending}
					>
						Update {typeLabel}
					</Button>
				</footer>
			</FormProvider>
			{deleteOpen && (
				<DeleteIssueDialog issue={issue} open onClose={() => setDeleteOpen(false)} />
			)}
			{sensitivityOpen && (
				<SensitivityAnalysisDialog
					issue={issue}
					onClose={() => setSensitivityOpen(false)}
				/>
			)}
		</Dialog>
	);
};

type EditIssueSheetProps = {
	issue: Issue;
	open?: boolean;
	dialog?: boolean;
	/** Opens on this view; pass a new object to switch an already open sheet */
	requestedView?: { view: SheetView };
	onClose: (value: boolean) => void;
};
