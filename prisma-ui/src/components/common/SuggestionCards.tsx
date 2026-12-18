import { Button, Icon, Switch } from '@equinor/eds-core-react/next';
import {
	check,
	chevron_down,
	chevron_left,
	chevron_right,
	chevron_up,
	undo,
} from '@equinor/eds-icons';
import { useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { cn } from '../../utils/cn';
import type {
	issueInformationSchema,
	objectiveInformationSchema,
	stakeholderInformationSchema,
	strategyInformationSchema,
} from '../../utils/chatInterview';
import {
	objectiveTypes,
	type BoundaryType,
	type DecisionType,
	type IssueType,
} from '../../validators';
import {
	getRegionKey,
	stakeholderRegions,
} from '../ProjectPage/StakeholderMatrix/stakeholderRegions';
import { BoundaryLabel } from './Cards/BoundaryLabel';
import { CardLabel, CardLabelMenu } from './Cards/CardLabelMenu';
import { DecisionTypeLabel } from './Cards/DecisionTypeLabel';
import { IssueTypeLabel } from './Cards/IssueTypeLabel';
import { KeyLabel } from './Cards/KeyLabel';
import { InlineTextField } from './InlineTextField';

export type IssueItem = z.infer<typeof issueInformationSchema>;

export type ProjectItem = {
	project_name: string;
	opportunity_statement: string;
	end_date: string | null;
	public_project: boolean;
};

export type SuggestionItem =
	| { kind: 'project'; item: ProjectItem }
	| { kind: 'stakeholder'; item: z.infer<typeof stakeholderInformationSchema> }
	| { kind: 'objective'; item: z.infer<typeof objectiveInformationSchema> }
	| { kind: 'issue'; item: IssueItem }
	| { kind: 'strategy'; item: z.infer<typeof strategyInformationSchema> };

// Undo of project information reverts the AI's change; there is none the first time.
export type SuggestionCard = SuggestionItem & { key: string; undone: boolean; undoable?: boolean };

type SuggestionCardsProps = {
	cards: SuggestionCard[];
	disabled: boolean;
	onChange: (key: string, item: SuggestionItem['item']) => void;
	onUndo: (keys: string[]) => void;
	onRedo: (keys: string[]) => void;
};

const plurals = {
	project: 'projects',
	stakeholder: 'stakeholders',
	objective: 'objectives',
	issue: 'issues',
	strategy: 'strategies',
};

const sections: SuggestionItem['kind'][] = [
	'project',
	'stakeholder',
	'objective',
	'issue',
	'strategy',
];

const nameOf = (card: SuggestionItem) =>
	card.kind === 'project' ? card.item.project_name : card.item.name;

// The cards of new items in a reply: saved already, and each can be edited or undone.
// Each kind of item gets its own section, in the order of the project setup.
export const SuggestionCards = ({ cards, ...props }: SuggestionCardsProps) =>
	sections.map(kind => {
		const section = cards.filter(card => card.kind === kind);
		return section.length > 0 && <CardSection key={kind} cards={section} {...props} />;
	});

const CardSection = ({ cards, disabled, onChange, onUndo, onRedo }: SuggestionCardsProps) => {
	const [index, setIndex] = useState(0);
	const listRef = useRef<HTMLDivElement>(null);
	const kind = cards.every(card => card.kind === cards[0].kind) ? cards[0].kind : undefined;
	const undone = cards.filter(card => card.undone).length;
	const count = (n: number) =>
		`${n} ${n === 1 ? (kind ?? 'item') : kind ? plurals[kind] : 'items'}`;
	const title =
		kind === 'project'
			? 'Project information'
			: `Added ${count(cards.length)}${undone > 0 ? `, ${undone} undone` : ''}`;
	const many = cards.length > 1;
	const undoButton = (keys: string[], label = 'Undo') => (
		<Button
			variant='ghost'
			size='small'
			tone='neutral'
			disabled={disabled}
			onClick={() => onUndo(keys)}
		>
			<Icon data={undo} size='sm' />
			{label}
		</Button>
	);

	if (undone === cards.length)
		return (
			<div className='flex items-center gap-2 rounded bg-(--eds-color-bg-neutral-fill-muted-default) py-1 pr-1 pl-3 text-sm text-(--eds-color-text-neutral-subtle)'>
				<Icon data={undo} size='sm' />
				<p className='flex-1'>
					{kind === 'project'
						? 'Undone. The project information is back to what it was.'
						: `Undone. ${count(cards.length)} removed.`}
				</p>
				<Button
					variant='ghost'
					size='small'
					tone='neutral'
					disabled={disabled}
					onClick={() => onRedo(cards.map(card => card.key))}
				>
					Redo
				</Button>
			</div>
		);

	const show = (next: number) => {
		setIndex(next);
		const list = listRef.current;
		const card = list?.children[next] as HTMLElement | undefined;
		if (list && card)
			list.scrollTo?.({ left: card.offsetLeft - list.offsetLeft, behavior: 'smooth' });
	};
	// Keeps the counter right when the user scrolls sideways.
	const onScroll = () => {
		const list = listRef.current;
		if (!list) return;
		const offsets = [...list.children].map(
			child => (child as HTMLElement).offsetLeft - list.offsetLeft,
		);
		const nearest = offsets.reduce(
			(best, offset, i) =>
				Math.abs(offset - list.scrollLeft) < Math.abs(offsets[best] - list.scrollLeft)
					? i
					: best,
			0,
		);
		setIndex(nearest);
	};

	return (
		<section
			aria-label={title}
			className='flex flex-col gap-2 rounded border border-(--eds-color-border-neutral-medium) p-3'
		>
			<div className='flex items-center gap-2'>
				<Icon data={check} size='md' className='text-text-success!' />
				<p className='flex-1 text-sm font-medium'>{title}</p>
				{many && (
					<div className='flex items-center gap-1.5'>
						<Button
							variant='ghost'
							size='small'
							tone='neutral'
							icon
							aria-label='Previous'
							disabled={index === 0}
							onClick={() => show(index - 1)}
						>
							<Icon data={chevron_left} size='sm' />
						</Button>
						<p className='text-xs text-(--eds-color-text-neutral-subtle)'>
							{index + 1} of {cards.length}
						</p>
						<Button
							variant='ghost'
							size='small'
							tone='neutral'
							icon
							aria-label='Next'
							disabled={index === cards.length - 1}
							onClick={() => show(index + 1)}
						>
							<Icon data={chevron_right} size='sm' />
						</Button>
					</div>
				)}
			</div>
			<div
				ref={listRef}
				onScroll={onScroll}
				className='flex snap-x snap-mandatory [scrollbar-width:none] gap-2 overflow-x-auto'
			>
				{cards.map(card => (
					<div
						key={card.key}
						className={cn(
							'flex shrink-0 snap-start flex-col gap-1.5',
							many ? 'w-[calc(100%-2rem)]' : 'w-full',
						)}
					>
						{card.undone ? (
							<div
								className={cn(
									'flex items-center gap-2 rounded border border-dashed border-(--eds-color-border-neutral-medium) py-1 pr-1 pl-3 text-sm text-(--eds-color-text-neutral-subtle)',
									many && 'min-h-32 items-start pt-2',
								)}
							>
								<Icon data={undo} size='sm' />
								<p className='flex-1'>{nameOf(card)} removed.</p>
								<Button
									variant='ghost'
									size='small'
									tone='neutral'
									disabled={disabled}
									onClick={() => onRedo([card.key])}
								>
									Redo
								</Button>
							</div>
						) : (
							<ItemCard
								card={card}
								disabled={disabled}
								onChange={item => onChange(card.key, item)}
							/>
						)}
						{many && !card.undone && card.undoable !== false && (
							<div className='flex justify-end'>{undoButton([card.key])}</div>
						)}
					</div>
				))}
			</div>
			{many ? (
				<>
					<div className='flex justify-center gap-1.5'>
						{cards.map((card, i) => (
							<button
								key={card.key}
								type='button'
								aria-label={`Show ${i + 1} of ${cards.length}`}
								aria-current={i === index}
								onClick={() => show(i)}
								className={cn(
									'size-1.5 rounded-full',
									i === index
										? 'bg-primary-resting'
										: 'bg-(--eds-color-border-neutral-medium)',
								)}
							/>
						))}
					</div>
					<div>
						{undoButton(
							cards.filter(card => !card.undone).map(card => card.key),
							'Undo all',
						)}
					</div>
				</>
			) : (
				cards[0].undoable !== false && <div>{undoButton([cards[0].key])}</div>
			)}
		</section>
	);
};

type StateLike = { name: string; utility?: number | null };

// A complete issue, or an unfinished one that still misses some details.
export type IssueLike = {
	name: string;
	type?: IssueType | null;
	boundary?: BoundaryType | null;
	description?: string | null;
	decision?: { type: DecisionType; options: StateLike[] } | null;
	uncertainty?: { is_key: boolean; outcomes: StateLike[] } | null;
	decision_type?: DecisionType | null;
	options?: StateLike[];
	is_key?: boolean | null;
	outcomes?: StateLike[];
};

// Read-only, with the states shown, for an issue named in the chat text.
// Only the details known so far are shown.
export const IssueCardView = ({ issue }: { issue: IssueLike }) => {
	const decisionType = issue.decision?.type ?? issue.decision_type;
	const isKey = issue.uncertainty?.is_key ?? issue.is_key;
	const states =
		issue.type === 'Decision'
			? (issue.decision?.options ?? issue.options ?? [])
			: issue.type === 'Uncertainty'
				? (issue.uncertainty?.outcomes ?? issue.outcomes ?? [])
				: [];
	return (
		<CardBody
			chips={
				<>
					{issue.type && <IssueTypeLabel type={issue.type} />}
					{issue.boundary && <BoundaryLabel boundary={issue.boundary} />}
					{issue.type === 'Decision' && decisionType && (
						<DecisionTypeLabel type={decisionType} />
					)}
					{issue.type === 'Uncertainty' && typeof isKey === 'boolean' && (
						<KeyLabel isKey={isKey} />
					)}
				</>
			}
			title={issue.name}
			secondary={issue.description}
			details={states.map(state => `${state.name}: utility ${state.utility ?? 0}`)}
			detailLabel='States'
			initiallyExpanded
		/>
	);
};

const ItemCard = ({
	card,
	disabled,
	onChange,
}: {
	card: SuggestionCard;
	disabled: boolean;
	onChange: (item: SuggestionItem['item']) => void;
}) => {
	const editable = !disabled;
	const text = (
		field: string,
		label: string,
		value: string,
		options: { required?: boolean; multiline?: boolean } = {},
	) => (
		<CardTextField
			value={value}
			label={label}
			editable={editable}
			{...options}
			onSave={next => onChange({ ...card.item, [field]: next })}
		/>
	);

	let chips = null;
	let details: string[] = [];
	let secondary = null;
	if (card.kind === 'issue') {
		const issue = card.item;
		const { decision, uncertainty } = issue;
		const states = issue.decision?.options ?? issue.uncertainty?.outcomes ?? [];
		const changeType = (type: IssueType) =>
			onChange({
				...issue,
				type,
				// The states follow the issue, as on the board.
				decision:
					issue.decision ??
					(type === 'Decision' ? { type: 'Policy', options: states } : null),
				uncertainty:
					issue.uncertainty ??
					(type === 'Uncertainty' ? { is_key: false, outcomes: states } : null),
			});
		chips = (
			<>
				<IssueTypeLabel type={issue.type} onChange={editable ? changeType : undefined} />
				<BoundaryLabel
					boundary={issue.boundary}
					onChange={editable ? boundary => onChange({ ...issue, boundary }) : undefined}
				/>
				{issue.type === 'Decision' && decision && (
					<DecisionTypeLabel
						type={decision.type}
						onChange={
							editable
								? type => onChange({ ...issue, decision: { ...decision, type } })
								: undefined
						}
					/>
				)}
				{issue.type === 'Uncertainty' && uncertainty && (
					<KeyLabel
						isKey={uncertainty.is_key}
						onChange={
							editable
								? is_key =>
										onChange({
											...issue,
											uncertainty: { ...uncertainty, is_key },
										})
								: undefined
						}
					/>
				)}
			</>
		);
		secondary = text('description', 'Description', issue.description, { multiline: true });
		if (issue.type === 'Decision' || issue.type === 'Uncertainty')
			details = states.map(state => `${state.name}: utility ${state.utility}`);
	} else if (card.kind === 'project') {
		const project = card.item;
		chips = (
			<>
				<label className='flex items-center gap-2 text-sm'>
					End date
					<input
						type='date'
						value={project.end_date ?? ''}
						disabled={!editable}
						onChange={event =>
							onChange({ ...project, end_date: event.target.value || null })
						}
						className='rounded border border-(--eds-color-border-neutral-medium) px-1'
					/>
				</label>
				<Switch
					label='Make project public'
					checked={project.public_project}
					disabled={!editable}
					onChange={() =>
						onChange({ ...project, public_project: !project.public_project })
					}
				/>
			</>
		);
		secondary = text(
			'opportunity_statement',
			'Opportunity statement',
			project.opportunity_statement,
			{ required: true, multiline: true },
		);
	} else if (card.kind === 'objective') {
		const objective = card.item;
		chips = (
			<CardLabelMenu
				title='OBJECTIVE TYPE'
				label={`Objective type: ${objective.type}`}
				value={objective.type}
				options={objectiveTypes}
				onChange={editable ? type => onChange({ ...objective, type }) : undefined}
			>
				{objective.type}
			</CardLabelMenu>
		);
		secondary = text('description', 'Description', objective.description, {
			required: true,
			multiline: true,
		});
	} else if (card.kind === 'stakeholder') {
		const stakeholder = card.item;
		chips = (
			<CardLabel>
				{
					stakeholderRegions[
						getRegionKey(
							stakeholder.affecting_the_decision,
							stakeholder.affected_by_the_decision,
						)
					].label
				}
			</CardLabel>
		);
		secondary = text('role', 'Role', stakeholder.role, { required: true, multiline: true });
	} else {
		const strategy = card.item;
		secondary = text('rationale', 'Rationale', strategy.rationale ?? '', { multiline: true });
		details = strategy.options.map(option => `${option.decision_name}: ${option.option_name}`);
	}
	return (
		<CardBody
			chips={chips}
			title={text(card.kind === 'project' ? 'project_name' : 'name', 'Name', nameOf(card), {
				required: true,
			})}
			secondary={secondary}
			details={details}
			detailLabel={card.kind === 'strategy' ? 'Options' : 'States'}
		/>
	);
};

const CardBody = ({
	chips,
	title,
	secondary,
	details,
	detailLabel,
	initiallyExpanded = false,
}: {
	chips: ReactNode;
	title: ReactNode;
	secondary: ReactNode;
	details: string[];
	detailLabel: string;
	initiallyExpanded?: boolean;
}) => {
	const [expanded, setExpanded] = useState(initiallyExpanded);
	return (
		<div className='flex flex-col gap-2 rounded border border-(--eds-color-border-neutral-medium) pb-2'>
			{chips && <div className='flex flex-wrap gap-1.5 px-4 pt-3'>{chips}</div>}
			<div className={cn('flex flex-col px-4', !chips && 'pt-3')}>
				<div className='text-base leading-6 font-medium'>{title}</div>
				<div className='text-sm leading-5 text-(--eds-color-text-neutral-subtle)'>
					{secondary}
				</div>
			</div>
			{details.length > 0 && (
				<div className='flex flex-col items-end gap-1 px-4'>
					<button
						type='button'
						aria-expanded={expanded}
						onClick={() => setExpanded(open => !open)}
						className='flex items-center gap-2 text-sm text-(--eds-color-text-neutral-subtle)'
					>
						{details.length} {detailLabel}
						<Icon
							data={expanded ? chevron_up : chevron_down}
							size='sm'
							className='text-primary-resting'
						/>
					</button>
					{expanded && (
						<ul className='flex w-full flex-col gap-1 text-sm'>
							{details.map(detail => (
								<li
									key={detail}
									className='bg-background-light rounded-sm px-2 py-1'
								>
									{detail}
								</li>
							))}
						</ul>
					)}
				</div>
			)}
		</div>
	);
};

const CardTextField = ({
	value,
	label,
	editable,
	required = false,
	multiline = false,
	onSave,
}: {
	value: string;
	label: string;
	editable: boolean;
	required?: boolean;
	multiline?: boolean;
	onSave: (value: string) => void;
}) => {
	const { register, reset, getValues, trigger, formState } = useForm({
		values: { text: value },
	});
	// Long text ends in "…" so the cards keep a similar size; editing shows all of it.
	const clamp = multiline ? 'line-clamp-3' : 'truncate';
	if (!editable)
		return (
			<p className={cn('wrap-break-word', clamp)} title={value}>
				{value}
			</p>
		);
	return (
		<InlineTextField
			value={value || `Add ${label.toLowerCase()}`}
			label={label}
			className={clamp}
			inputProps={register('text', {
				validate: text => !required || !!text.trim() || `${label} is required`,
			})}
			error={formState.errors.text?.message}
			multiline={multiline}
			showHint
			variant='card'
			onEdit={() => reset({ text: value })}
			onSave={async () => {
				if (!(await trigger('text'))) return false;
				const text = getValues('text').trim();
				if (text !== value) onSave(text);
				return true;
			}}
		/>
	);
};
