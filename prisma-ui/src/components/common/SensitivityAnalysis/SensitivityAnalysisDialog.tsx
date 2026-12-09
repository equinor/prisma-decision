import {
	Dialog,
	DialogDismiss,
	DialogHeading,
	MenuButton,
	MenuItemCheckbox,
	MenuProvider,
} from '@ariakit/react';
import { Button, Icon, MenuItem } from '@equinor/eds-core-react/next';
import { arrow_drop_down, check, checkbox, checkbox_outline, close } from '@equinor/eds-icons';
import { useMemo, useState } from 'react';
import {
	CartesianGrid,
	Legend,
	Line,
	LineChart,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts';
import { useGetExpectedValue } from '../../../hooks/api/useGetExpectedValue';
import { useGetProbabilityTables } from '../../../hooks/api/useGetProbabilityTables';
import { useHasInfluenceDiagramError } from '../../../hooks/useHasInfluenceDiagramError';
import { useSelectedProjectInfluenceNodes } from '../../../hooks/useSelectedProjectInfluenceNodes';
import { useSelectedProjectIssues } from '../../../hooks/useSelectedProjectIssues';
import { Issue, SolutionEvidenceResponse } from '../../../validators';
import {
	TableMenu,
	TableMenuItem,
} from '../../ProjectPage/InfluenceDiagram/ProbabilityTable/TableMenu';
import { useSelectedProject } from '../../ProjectPage/ProjectContext';
import { getBaseProbabilities, sensitivityLine } from './sensitivityMath';

const lineColour = (index: number) => `var(--eds-dataviz-cat-${(index % 10) + 1}-3)`;
const formatPercent = (value: number) => `${Math.round(value * 100)}%`;
const formatEv = (value: number) =>
	value.toLocaleString(undefined, { maximumFractionDigits: Math.abs(value) < 10 ? 2 : 0 });

const ToolbarMenuButton = ({ label, value }: { label: string; value: string }) => (
	<MenuButton
		render={<Button variant='secondary' tone='neutral' />}
		aria-label={`${label}: ${value}`}
		className='max-w-64'
	>
		<span className='text-(--eds-text-secondary)'>{label}:</span>
		<span className='truncate'>{value}</span>
		<Icon data={arrow_drop_down} size='sm' />
	</MenuButton>
);

/**
 * One-way sensitivity on an uncertainty: how the expected value of each option of a decision
 * changes as the probability of one outcome goes from 0 to 100%.
 */
export const SensitivityAnalysisDialog = ({
	issue,
	onClose,
}: {
	issue: Issue;
	onClose: () => void;
}) => {
	const project = useSelectedProject();
	const issues = useSelectedProjectIssues();
	const { nodes } = useSelectedProjectInfluenceNodes();
	const { data: probabilityTables } = useGetProbabilityTables();
	const { hasError: diagramInvalid } = useHasInfluenceDiagramError();

	const decisions = useMemo(() => {
		const inDiagram = new Set(nodes.map(node => node.data.issue_id));
		return issues.filter(
			item =>
				item.type === 'Decision' &&
				inDiagram.has(item.id) &&
				item.decision.options.length > 0,
		);
	}, [issues, nodes]);
	const outcomes = issue.uncertainty.outcomes;

	const [decisionId, setDecisionId] = useState(decisions[0]?.id);
	const decision = decisions.find(item => item.id === decisionId) ?? decisions[0];
	const options = useMemo(() => decision?.decision.options ?? [], [decision]);
	const [hiddenOptionIds, setHiddenOptionIds] = useState<string[]>([]);
	const [outcomeId, setOutcomeId] = useState(outcomes[0]?.id);
	const outcome = outcomes.find(item => item.id === outcomeId) ?? outcomes[0];

	const evidence = useMemo<SolutionEvidenceResponse[]>(
		() =>
			options.flatMap(option =>
				outcomes.map(item => ({
					evidence_id: option.id,
					state_ids: [option.id, item.id],
					expected_utility: 0,
				})),
			),
		[options, outcomes],
	);
	const { data, isFetching, isError, isPlaceholderData } = useGetExpectedValue(
		evidence,
		project.id,
	);
	const results = !isPlaceholderData && data?.length === evidence.length ? data : undefined;

	const { base, averaged } = useMemo(
		() =>
			getBaseProbabilities(
				outcomes.map(item => item.id),
				probabilityTables
					.filter(table => table.issue_id === issue.id)
					.flatMap(table => table.discrete_probabilities),
			),
		[outcomes, probabilityTables, issue.id],
	);

	const { chartData, impossible } = useMemo(() => {
		if (!results || !outcome) return { chartData: [], impossible: [] as string[] };
		const rows: Record<string, number>[] = [];
		const impossible: string[] = [];
		options.forEach((option, optionIndex) => {
			const evByOutcome: Record<string, number> = {};
			outcomes.forEach((item, outcomeIndex) => {
				const ev = results[optionIndex * outcomes.length + outcomeIndex]?.expected_utility;
				if (typeof ev === 'number') evByOutcome[item.id] = ev;
			});
			if (Object.keys(evByOutcome).length < outcomes.length) {
				impossible.push(option.name);
				return;
			}
			sensitivityLine({
				outcomeIds: outcomes.map(item => item.id),
				selectedOutcomeId: outcome.id,
				base,
				evByOutcome,
			}).forEach((point, index) => {
				rows[index] = { ...rows[index], p: point.p, [option.id]: point.ev };
			});
		});
		return { chartData: rows, impossible };
	}, [results, outcome, options, outcomes, base]);

	const visibleOptions = options.filter(option => !hiddenOptionIds.includes(option.id));
	const toggleOption = (id: string) =>
		setHiddenOptionIds(prev =>
			prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id],
		);

	let message: string | undefined;
	if (outcomes.length < 2) message = 'Add at least two outcomes to this uncertainty.';
	else if (!decision) message = 'Add a decision with options to the influence diagram.';
	else if (diagramInvalid) message = 'Fix the errors in the influence diagram to calculate.';
	else if (isError) message = 'Could not calculate the expected values.';
	else if (!results || isFetching) message = 'Calculating…';
	else if (!visibleOptions.length) message = 'Select at least one option.';

	return (
		<Dialog
			open
			onClose={onClose}
			portal
			backdrop={<div className='bg-black/40' />}
			aria-label={`${issue.name} sensitivity analysis`}
			data-no-dnd
			className='nodrag nopan nowheel bg-background-default text-text-default fixed top-1/2 left-1/2 z-60 flex max-h-[calc(100dvh-2rem)] w-[min(880px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-md shadow-xl outline-none'
		>
			<header className='flex items-start justify-between gap-4 px-6 pt-5'>
				<DialogHeading className='min-w-0 text-xl leading-8 font-normal wrap-break-word'>
					{issue.name} sensitivity analysis
				</DialogHeading>
				<DialogDismiss render={<Button variant='ghost' icon aria-label='Close' />}>
					<Icon data={close} />
				</DialogDismiss>
			</header>
			<div className='flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-6 py-4'>
				<div
					role='toolbar'
					aria-label='Sensitivity analysis settings'
					className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'
				>
					<div className='flex flex-wrap items-center gap-2'>
						<MenuProvider placement='bottom-start'>
							<ToolbarMenuButton label='Decision' value={decision?.name ?? '–'} />
							<TableMenu>
								{decisions.map(item => (
									<TableMenuItem
										key={item.id}
										onClick={() => {
											setDecisionId(item.id);
											setHiddenOptionIds([]);
										}}
									>
										{item.name}
										{item.id === decision?.id && (
											<Icon data={check} size='sm' />
										)}
									</TableMenuItem>
								))}
							</TableMenu>
						</MenuProvider>
						<MenuProvider placement='bottom-start'>
							<ToolbarMenuButton
								label='Options'
								value={
									visibleOptions.length === options.length
										? 'All'
										: `${visibleOptions.length} of ${options.length}`
								}
							/>
							<TableMenu>
								{options.map((option, index) => {
									const shown = !hiddenOptionIds.includes(option.id);
									return (
										<MenuItemCheckbox
											key={option.id}
											name='options'
											value={option.id}
											checked={shown}
											onChange={() => toggleOption(option.id)}
											hideOnClick={false}
											render={<MenuItem />}
											className='flex items-center gap-3 whitespace-nowrap'
										>
											<Icon
												data={shown ? checkbox : checkbox_outline}
												size='sm'
											/>
											<span
												aria-hidden
												className='h-0.5 w-4 rounded-full'
												style={{ background: lineColour(index) }}
											/>
											{option.name}
										</MenuItemCheckbox>
									);
								})}
							</TableMenu>
						</MenuProvider>
					</div>
					<MenuProvider placement='bottom-end'>
						<ToolbarMenuButton label='Probability of' value={outcome?.name ?? '–'} />
						<TableMenu>
							{outcomes.map(item => (
								<TableMenuItem key={item.id} onClick={() => setOutcomeId(item.id)}>
									{item.name}
									<span className='ml-auto text-(--eds-text-secondary)'>
										{formatPercent(base[item.id] ?? 0)}
									</span>
									{item.id === outcome?.id && <Icon data={check} size='sm' />}
								</TableMenuItem>
							))}
						</TableMenu>
					</MenuProvider>
				</div>
				<div className='relative h-80'>
					{message ? (
						<p className='text-text-tertiary absolute inset-0 grid place-items-center text-sm'>
							{message}
						</p>
					) : (
						<ResponsiveContainer
							width='100%'
							height='100%'
							className='[&_.recharts-cartesian-axis-tick-value]:fill-text-default [&_.recharts-default-legend]:text-text-default [&_.recharts-cartesian-axis-tick-value]:text-xs [&_.recharts-label]:fill-(--eds-text-secondary) [&_.recharts-surface]:outline-0!'
						>
							<LineChart
								data={chartData}
								margin={{ left: 16, right: 16, top: 16, bottom: 16 }}
							>
								<CartesianGrid className='stroke-gray-500/30' vertical={false} />
								<XAxis
									type='number'
									dataKey='p'
									domain={[0, 1]}
									ticks={[0, 0.25, 0.5, 0.75, 1]}
									tickFormatter={formatPercent}
									tickLine={false}
									label={{
										value: `Probability of ${outcome?.name}`,
										position: 'bottom',
										offset: 0,
									}}
								/>
								<YAxis
									tickFormatter={formatEv}
									tickLine={false}
									axisLine={false}
									width={64}
									label={{
										value: 'Expected value',
										angle: -90,
										position: 'insideLeft',
										style: { textAnchor: 'middle' },
									}}
								/>
								<Tooltip
									formatter={value => formatEv(Number(value))}
									labelFormatter={value =>
										`${outcome?.name}: ${formatPercent(Number(value))}`
									}
								/>
								<Legend verticalAlign='top' height={32} />
								{outcome && (
									<ReferenceLine
										x={base[outcome.id]}
										stroke='var(--eds-text-secondary)'
										strokeDasharray='4 4'
										label={{
											value: `Current ${formatPercent(base[outcome.id])}`,
											position: 'top',
											fontSize: 12,
										}}
									/>
								)}
								{options.map((option, index) =>
									hiddenOptionIds.includes(option.id) ? null : (
										<Line
											key={option.id}
											type='linear'
											dataKey={option.id}
											name={option.name}
											stroke={lineColour(index)}
											strokeWidth={2}
											dot={false}
											isAnimationActive={false}
										/>
									),
								)}
							</LineChart>
						</ResponsiveContainer>
					)}
				</div>
				<p className='text-text-tertiary text-xs'>
					Each line is an option of {decision?.name ?? 'the decision'}. The other outcomes
					keep their relative probabilities. Where lines cross, the best option changes.
					{averaged &&
						' This uncertainty has parents, so the current probability is the average of its table rows.'}
					{impossible.length > 0 &&
						` Not possible to calculate: ${impossible.join(', ')}.`}
				</p>
			</div>
			<footer className='border-background-medium flex justify-end border-t px-6 py-4'>
				<Button variant='ghost' tone='neutral' onClick={onClose}>
					Close
				</Button>
			</footer>
		</Dialog>
	);
};
