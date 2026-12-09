import { useMenuStore } from '@ariakit/react';
import { Button, Icon } from '@equinor/eds-core-react/next';
import { chevron_down, chevron_right, close } from '@equinor/eds-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBulkUpdateDiscreteProbabilities } from '../../../../hooks/api/useUpdateDiscreteProbabilities';
import { cn } from '../../../../utils/cn';
import { isDevelopment } from '../../../../utils/getEnvironment';
import { getRestrictedOutcomeIds } from '../../../../utils/getProbabilityRestrictions';
import { DiscreteProbability, Issue } from '../../../../validators';
import { CardContainer } from '../../../common/Cards/CardContainer';
import { ParentTypeIndicator } from '../../../common/ParentTypeIndicator';
import { showErrorToast } from '../../../ShowToast';
import { DefinitionEditor, DefinitionRequest } from './DefinitionEditor';
import {
	applyRestrictions,
	buildModel,
	calculateConfiguration,
	getIncompleteRows,
	startNoisyMax,
} from './noisyMax';
import { NoisyMaxParameters } from './NoisyMaxParameters';
import { DefinitionMenuChoice, MIXED, SharedValue, sumColumnStyle } from './probabilityFormat';
import { DefinitionButton, ProbabilityInput, SumCell } from './ProbabilityTableCells';
import {
	Definition,
	definitionLabel,
	definitionLabels,
	definitionsEqual,
	fixProbabilitySum,
	formatDefinition,
	fromScale,
	getDefinitionProbabilities,
	isRowValid,
	migrateDefinition,
	NonManualDefinition,
	ProbabilityCell,
	resolveScaleOrder,
	roundRow,
	rowSum,
	SumFix,
	toScale,
} from './probabilityTableMath';
import { buildDisplayRows, TreeConfiguration } from './probabilityTableTree';
import { TableMenu, TableMenuItem } from './TableMenu';
import { TableSettings } from './TableSettings';
import { ConfirmBanner, TableModel, TableToolbar } from './TableToolbar';
import { useLiveRebalance } from './useLiveRebalance';
import { useProbablityTable } from './useProbablityTable';
import { NoisyMaxSettings, useProbabilityTableSettings } from './useProbabilityTableSettings';
import { getParentLabel, getParentStateId } from './utils';

type Configuration = TreeConfiguration & {
	records: (DiscreteProbability | undefined)[];
	cells: ProbabilityCell[];
	definition: Definition;
};
type Update = { configuration: Configuration; values: number[]; definition?: Definition };
type DefinitionState = DefinitionRequest & {
	targets: Configuration[];
	/** Opened from the "Set all rows to" toolbar */
	fillAll?: boolean;
};
type SharedCell = { value: SharedValue; disabled: boolean; locked: boolean; readOnly: boolean };
type CellMenu = {
	x: number;
	y: number;
	targets: Configuration[];
	index: number;
};
type Pending = {
	kind: 'fill';
	definition: NonManualDefinition;
	filled: number;
};

const MANUAL: Definition = { type: 'Manual' };
const divider = 'border-t border-(--eds-border-non-interactive-neutral-muted)';
// Collapsed table borders don't travel with sticky cells, so the header line is an inset shadow
const stickyHeader =
	'sticky top-0 z-10 bg-background-default shadow-[inset_0_-1px_0_var(--eds-border-non-interactive-neutral-muted)]';

const measureHeader = (header: HTMLTableSectionElement | null) => {
	const scroller = header?.closest<HTMLElement>('.overflow-auto');
	if (!header || !scroller) return;
	// Parent columns stick to the left when the table scrolls sideways: each one at its own offset.
	// Sum column widths instead of reading offsetLeft, which measures from a positioned ancestor
	// (such as CardContainer's padding) when sticky cells are active.
	const observer = new ResizeObserver(() => {
		scroller.style.setProperty('--pt-header', `${header.offsetHeight}px`);
		let left = 0;
		header.querySelectorAll<HTMLElement>('[data-parent-column]').forEach((cell, index) => {
			scroller.style.setProperty(`--pt-col-${index}`, `${left}px`);
			left += cell.offsetWidth;
		});
	});
	observer.observe(header);
	return () => observer.disconnect();
};
const stickyColumn = (column: number) => ({ left: `var(--pt-col-${column}, 0px)` });

const getRandomProbabilities = (count: number): number[] => {
	const cutPoints = Array.from({ length: Math.max(0, count - 1) }, () =>
		Math.floor(Math.random() * 101),
	).sort((first, second) => first - second);
	const boundaries = [0, ...cutPoints, 100];
	return boundaries.slice(1).map((boundary, index) => (boundary - boundaries[index]) / 100);
};

const getSharedCell = (targets: Configuration[], index: number): SharedCell => {
	const enabled = targets.filter(target => !target.cells[index].disabled);
	if (!enabled.length) return { value: 0, disabled: true, locked: false, readOnly: false };
	const first = enabled[0].cells[index].value;
	return {
		value: enabled.every(target => target.cells[index].value === first) ? first : MIXED,
		disabled: false,
		locked: enabled.every(target => target.cells[index].locked),
		readOnly: enabled.every(target => target.definition.type !== 'Manual'),
	};
};

const describeDefinitions = (targets: Configuration[], outcomeCount: number) => {
	const first = targets[0].definition;
	return targets.every(target => definitionsEqual(target.definition, first))
		? {
				label: definitionLabel(first),
				detail: formatDefinition(first, outcomeCount),
				shared: first,
			}
		: {
				label: 'Mixed',
				detail: 'The rows in this group have different definitions',
				shared: undefined,
			};
};

const hasValues = (configuration: Configuration) =>
	configuration.cells.some(cell => !cell.disabled && cell.value !== 0);

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const ProbabilityTable = ({
	issue,
	selected,
	onClose,
	ref,
	embedded,
}: ProbabilityTableProps) => {
	const {
		childOutcomes: createdOutcomes,
		parents,
		rows,
		lookups,
		restrictedEntries,
	} = useProbablityTable(issue);
	const { mutate: updateProbabilities, isPending } = useBulkUpdateDiscreteProbabilities();
	const [settings, updateSettings] = useProbabilityTableSettings(issue.id);
	// Columns follow the state order from Table settings (low → high), so the scale order below is
	// always the column order. Values are keyed by outcome id and move with their column.
	const childOutcomes = useMemo(
		() =>
			toScale(
				createdOutcomes,
				resolveScaleOrder(
					createdOutcomes.map(outcome => outcome.id),
					settings.outcomeOrder,
				),
			),
		[createdOutcomes.map(outcome => outcome.id).join(), settings.outcomeOrder],
	);
	const [cellMenu, setCellMenu] = useState<CellMenu | null>(null);
	const [definitionRequest, setDefinitionRequest] = useState<DefinitionState | null>(null);
	const [pending, setPending] = useState<Pending | null>(null);
	const live = useLiveRebalance(settings.keepRowsAtOne);
	const noisy = settings.noisyMax?.enabled ? settings.noisyMax : undefined;
	const outcomeIds = useMemo(() => childOutcomes.map(outcome => outcome.id), [childOutcomes]);
	const order = useMemo(
		() => resolveScaleOrder(outcomeIds, settings.outcomeOrder),
		[outcomeIds, settings.outcomeOrder],
	);
	const scaleOrderIds = order.map(index => outcomeIds[index]);
	const decimals = settings.decimals;
	const cellMenuStore = useMenuStore({
		open: !!cellMenu,
		setOpen: open => !open && setCellMenu(null),
		placement: 'bottom-start',
	});

	const configurations = useMemo<Configuration[]>(() => {
		const outcomeIds = childOutcomes.map(outcome => outcome.id);
		return rows.map(row => {
			const first = row.values[0];
			const restricted = getRestrictedOutcomeIds(first, outcomeIds, restrictedEntries);
			const locked = new Set(settings.locks[row.rowKey] ?? []);
			const records = childOutcomes.map(outcome =>
				row.values.find(value => value.outcome_id === outcome.id),
			);
			return {
				key: row.rowKey,
				path: parents.map(parent => getParentStateId(first, parent)),
				labels: parents.map(parent => getParentLabel(first, parent, lookups)),
				records,
				cells: childOutcomes.map((outcome, index) => ({
					value: records[index]?.probability ?? 0,
					locked: locked.has(outcome.id),
					disabled: restricted.has(outcome.id) || !records[index],
				})),
				definition: migrateDefinition(
					settings.definitions[row.rowKey] ?? MANUAL,
					childOutcomes.length,
				),
			};
		});
	}, [childOutcomes, rows, parents, lookups, restrictedEntries, settings]);

	const collapsed = useMemo(() => new Set(settings.collapsed), [settings.collapsed]);
	const displayRows = useMemo(
		() => buildDisplayRows(configurations, parents.length, collapsed),
		[configurations, parents.length, collapsed],
	);
	const scrollerRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const scroller = scrollerRef.current;
		if (!scroller) return;
		let frame = 0;
		// Labels sit centred in their group and stick under the header once scrolled past;
		// while a group's centre is still below the view, the label moves to the group's top.
		const update = () => {
			frame = 0;
			const view = scroller.getBoundingClientRect();
			// The diagram scales the table, but transforms are in unscaled pixels
			const scale = view.height / scroller.offsetHeight || 1;
			const animate = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
			scroller.querySelectorAll<HTMLElement>('[data-group-label]').forEach(label => {
				const cell = label.getBoundingClientRect();
				const pin = (cell.top + cell.bottom) / 2 > view.bottom ? 'top' : 'center';
				const previous = label.dataset.pin;
				if (previous === pin) return;
				const text = label.firstElementChild as HTMLElement | null;
				const before = text?.getBoundingClientRect().top;
				label.dataset.pin = pin;
				if (!previous || !text || before === undefined || !animate) return;
				const offset = (before - text.getBoundingClientRect().top) / scale;
				if (Math.abs(offset) < 1) return;
				text.animate(
					[{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }],
					{ duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
				);
			});
		};
		const schedule = () => {
			if (!frame) frame = requestAnimationFrame(update);
		};
		update();
		scroller.addEventListener('scroll', schedule, { passive: true });
		const observer = new ResizeObserver(schedule);
		observer.observe(scroller);
		return () => {
			cancelAnimationFrame(frame);
			scroller.removeEventListener('scroll', schedule);
			observer.disconnect();
		};
	}, [displayRows, settings.noisyMax?.enabled, settings.noisyMax?.view]);

	/** Every write goes through here; values are rounded to the table's decimal places */
	const save = (
		updates: Update[],
		locks?: (key: string) => string[] | undefined,
		precision = decimals,
	) => {
		const records = updates.flatMap(({ configuration, values }) => {
			const rounded = roundRow(
				values,
				configuration.cells.map(cell => cell.disabled),
				precision,
				configuration.cells.map(cell => cell.locked),
			);
			return configuration.records.flatMap((record, index) =>
				record && record.probability !== rounded[index]
					? [{ ...record, probability: rounded[index] }]
					: [],
			);
		});
		if (records.length) updateProbabilities(records);
		updateSettings(previous => {
			const definitions = { ...previous.definitions };
			const nextLocks = { ...previous.locks };
			updates.forEach(({ configuration, definition }) => {
				if (!definition) return;
				if (definition.type === 'Manual') delete definitions[configuration.key];
				else definitions[configuration.key] = definition;
				const locked = locks?.(configuration.key);
				if (locked) nextLocks[configuration.key] = locked;
			});
			return { ...previous, definitions, locks: nextLocks };
		});
	};

	/** Locked cells are never changed. noRebalance: set just this cell (Clear cell). */
	const setCell = (
		rowKey: string,
		targets: Configuration[],
		index: number,
		value: number,
		noRebalance = false,
	) =>
		save(
			targets
				.filter(target => !target.cells[index].disabled && !target.cells[index].locked)
				.map(configuration => ({
					configuration,
					values: noRebalance
						? configuration.cells.map((cell, cellIndex) =>
								cellIndex === index ? value : cell.value,
							)
						: live.commit(rowKey, configuration.cells, index, value),
					definition: MANUAL,
				})),
		);

	const setManual = (targets: Configuration[]) =>
		save(
			targets
				.filter(target => target.definition.type !== 'Manual')
				.map(configuration => ({
					configuration,
					values: configuration.cells.map(cell => cell.value),
					definition: MANUAL,
				})),
		);

	const clearRows = (targets: Configuration[]) =>
		save(
			targets.map(configuration => ({
				configuration,
				values: configuration.cells.map(cell => (cell.locked ? cell.value : 0)),
				definition: MANUAL,
			})),
		);

	const applyFix = (targets: Configuration[], fix: SumFix) => {
		const results = targets
			.filter(target => !isRowValid(target.cells))
			.map(configuration => ({
				configuration,
				result: fixProbabilitySum(configuration.cells, fix),
			}));
		const fixed = results.filter(({ result }) => !result.error);
		const failed = results.filter(({ result }) => result.error);
		save(
			fixed.map(({ configuration, result }) => ({
				configuration,
				values: result.cells.map(cell => cell.value),
				definition: MANUAL,
			})),
		);
		if (failed.length)
			showErrorToast(
				fixed.length
					? `Fixed ${fixed.length}; ${failed.length} could not be fixed. ${failed[0].result.error}`
					: (failed[0].result.error ?? 'Could not fix the sum.'),
			);
	};

	const applyDefinition = (targets: Configuration[], definition: NonManualDefinition) => {
		// Targets can come from an earlier render (an open editor); use the current rows
		const targetKeys = new Set(targets.map(target => target.key));
		const results = configurations
			.filter(configuration => targetKeys.has(configuration.key))
			.map(configuration => ({
				configuration,
				result: getDefinitionProbabilities(
					definition,
					configuration.cells.map(cell => cell.disabled),
					order,
				),
			}));
		const failed = results.find(({ result }) => 'error' in result);
		if (failed && 'error' in failed.result) {
			showErrorToast(failed.result.error);
			return;
		}
		save(
			results.map(({ configuration, result }) => ({
				configuration,
				values: 'values' in result ? result.values : [],
				definition,
			})),
			() => [],
		);
		setDefinitionRequest(null);
	};

	const fillAll = (definition: NonManualDefinition, onlyEmpty: boolean) =>
		applyDefinition(
			onlyEmpty
				? configurations.filter(configuration => !hasValues(configuration))
				: configurations,
			definition,
		);

	const onDefinitionApply = (
		targets: Configuration[],
		definition: NonManualDefinition,
		isFillAll = false,
	) => {
		if (!isFillAll) return applyDefinition(targets, definition);
		// Filling every row never silently replaces values someone typed
		const filled = configurations.filter(hasValues).length;
		if (!filled) return fillAll(definition, false);
		setDefinitionRequest(null);
		setPending({ kind: 'fill', definition, filled });
	};

	const noisyParents = useMemo(
		() => parents.map(parent => ({ issueId: parent.issueId, states: parent.states })),
		[parents],
	);

	/** Stores the parameters and, once every parameter row is complete, recalculates every row */
	const recalculateNoisyMax = (next: NoisyMaxSettings) => {
		updateSettings(previous => ({ ...previous, noisyMax: next }));
		if (!next.enabled) return;
		const model = buildModel(next, noisyParents, outcomeIds, order);
		if (getIncompleteRows(model).length) return;
		save(
			configurations.map(configuration => ({
				configuration,
				values: applyRestrictions(
					fromScale(calculateConfiguration(model, configuration.path), order),
					configuration.cells.map(cell => cell.disabled),
				),
				definition: MANUAL,
			})),
		);
	};

	/**
	 * Table settings. A new state order recalculates every row with a distribution, or every row
	 * when Noisy-MAX is on, on the new scale. The whole table is rounded to the new precision.
	 */
	const applyTableSettings = (next: { decimals: number; outcomeOrder: string[] }) => {
		const nextOrder = resolveScaleOrder(outcomeIds, next.outcomeOrder);
		const orderChanged = nextOrder.join() !== order.join();
		const model =
			orderChanged && noisy
				? buildModel(noisy, noisyParents, outcomeIds, nextOrder)
				: undefined;
		const modelReady = !!model && !getIncompleteRows(model).length;
		const failed: string[] = [];
		const updates = configurations.map(configuration => {
			const disabled = configuration.cells.map(cell => cell.disabled);
			const current = configuration.cells.map(cell => cell.value);
			if (model && modelReady)
				return {
					configuration,
					values: applyRestrictions(
						fromScale(calculateConfiguration(model, configuration.path), nextOrder),
						disabled,
					),
				};
			const { definition } = configuration;
			if (!orderChanged || definition.type === 'Manual')
				return { configuration, values: current };
			const result = getDefinitionProbabilities(definition, disabled, nextOrder);
			if ('error' in result) failed.push(result.error);
			return { configuration, values: 'values' in result ? result.values : current };
		});
		save(updates, undefined, next.decimals);
		updateSettings(previous => ({
			...previous,
			decimals: next.decimals,
			outcomeOrder: outcomeIds.length ? nextOrder.map(index => outcomeIds[index]) : [],
		}));
		if (failed.length)
			showErrorToast(`${plural(failed.length, 'row')} kept their values. ${failed[0]}`);
	};

	const startNoisy = () => {
		setPending(null);
		// Noisy-MAX owns every row now; row definitions would go stale on a scale order change.
		// The table as it was is kept, so No model can bring it back until the model is edited.
		updateSettings(previous => ({
			...previous,
			definitions: {},
			beforeModel: {
				values: Object.fromEntries(
					configurations.map(configuration => [
						configuration.key,
						Object.fromEntries(
							childOutcomes.map((outcome, index) => [
								outcome.id,
								configuration.cells[index].value,
							]),
						),
					]),
				),
				definitions: previous.definitions,
			},
		}));
		recalculateNoisyMax(
			startNoisyMax(
				settings.noisyMax,
				noisyParents,
				configurations.map(configuration => ({
					path: configuration.path,
					values: configuration.cells.map(cell => cell.value),
				})),
				outcomeIds,
				order,
			),
		);
	};

	/** A model edit makes the calculated values the user's own: No model keeps them from now on */
	const editNoisyMax = (next: NoisyMaxSettings) => {
		updateSettings(previous => ({ ...previous, beforeModel: undefined }));
		recalculateNoisyMax(next);
	};

	const setModel = (model: TableModel) => {
		if (model === 'none') {
			setPending(null);
			const before = settings.beforeModel;
			if (noisy && before)
				save(
					configurations.map(configuration => ({
						configuration,
						values: configuration.cells.map(
							(cell, index) =>
								before.values[configuration.key]?.[childOutcomes[index].id] ??
								cell.value,
						),
						definition: before.definitions[configuration.key] ?? MANUAL,
					})),
				);
			updateSettings(previous => ({
				...previous,
				beforeModel: undefined,
				noisyMax: previous.noisyMax && { ...previous.noisyMax, enabled: false },
			}));
			return;
		}
		if (!noisy) startNoisy();
	};

	const setLocked = (targets: Configuration[], index: number, locked: boolean) => {
		const outcomeId = childOutcomes[index].id;
		updateSettings(previous => {
			const locks = { ...previous.locks };
			targets.forEach(target => {
				if (target.cells[index].disabled) return;
				const current = new Set(locks[target.key] ?? []);
				if (locked) current.add(outcomeId);
				else current.delete(outcomeId);
				locks[target.key] = [...current];
			});
			return { ...previous, locks };
		});
	};

	const toggleGroup = (groupKey: string) =>
		updateSettings(previous => ({
			...previous,
			collapsed: previous.collapsed.includes(groupKey)
				? previous.collapsed.filter(key => key !== groupKey)
				: [...previous.collapsed, groupKey],
		}));

	const resetAll = () => {
		save(
			configurations.map(configuration => ({
				configuration,
				values: configuration.cells.map(() => 0),
				definition: MANUAL,
			})),
		);
		updateSettings(previous => ({ ...previous, definitions: {}, locks: {} }));
	};

	const randomize = () =>
		save(
			configurations.map(configuration => {
				const enabled = configuration.cells.flatMap((cell, index) =>
					cell.disabled ? [] : [index],
				);
				const random = getRandomProbabilities(enabled.length);
				return {
					configuration,
					values: configuration.cells.map((_, index) =>
						enabled.includes(index) ? random[enabled.indexOf(index)] : 0,
					),
					definition: MANUAL,
				};
			}),
		);

	const selectDefinition = (
		targets: Configuration[],
		type: DefinitionMenuChoice,
		anchor: HTMLElement | null,
		fillAll = false,
	) => {
		if (type === 'Manual') {
			setManual(targets);
			return;
		}
		// Uniform is equal probability across the available states: nothing to set up
		if (type === 'Uniform') {
			setPending(null);
			const definition: NonManualDefinition = {
				type: 'Uniform',
				min: 0.5,
				max: childOutcomes.length + 0.5,
			};
			onDefinitionApply(targets, definition, fillAll);
			return;
		}
		if (!anchor) return;
		setPending(null);
		const current = describeDefinitions(targets, childOutcomes.length).shared;
		setDefinitionRequest({
			// The Shape picker also offers Triangular: reopen it on that shape
			type: type === 'BellCurve' && current?.type === 'Triangular' ? 'Triangular' : type,
			initial: current,
			anchor,
			outcomes: childOutcomes.map((outcome, index) => ({
				id: outcome.id,
				name: outcome.name,
				disabled: targets.every(target => target.cells[index].disabled),
			})),
			scaleOrder: scaleOrderIds,
			configurationCount: targets.length,
			targets,
			fillAll,
		});
	};

	if (!childOutcomes.length) {
		return (
			<div
				ref={ref}
				className='border-background-medium bg-background-default text-text-tertiary w-87.5 rounded-sm border border-dashed px-3 py-2 text-xs'
			>
				Add at least one outcome to this uncertainty to configure probabilities.
			</div>
		);
	}

	const menuTarget = cellMenu && getSharedCell(cellMenu.targets, cellMenu.index);
	const noisyIncomplete =
		!!noisy && getIncompleteRows(buildModel(noisy, noisyParents, outcomeIds, order)).length > 0;

	return (
		<CardContainer
			ref={ref}
			issueType={issue.type}
			selected={!!selected}
			className={cn(
				'w-auto cursor-default rounded-sm border-2 px-4 pt-3 pb-4',
				embedded && 'h-full min-h-0 border-0 p-0 shadow-none!',
			)}
		>
			<div
				className={cn(
					'nodrag nopan nowheel flex min-h-0 flex-col gap-3',
					embedded && 'h-full',
				)}
				onPointerDown={event => event.stopPropagation()}
				onClick={event => event.stopPropagation()}
			>
				{/* In the side sheet, the sheet's own header names the issue and closes it */}
				{!embedded && (
					<div className='flex items-center justify-between gap-6'>
						<h6 className='text-base leading-6 font-medium'>{`${issue.name} Probability Table`}</h6>
						<div className='flex items-center gap-1'>
							{isDevelopment() && !noisy && (
								<Button
									variant='ghost'
									disabled={!rows.length || isPending}
									onClick={randomize}
								>
									Randomize
								</Button>
							)}
							<Button
								variant='ghost'
								icon
								aria-label='Close probability table'
								onClick={() => onClose?.(false)}
							>
								<Icon data={close} />
							</Button>
						</div>
					</div>
				)}
				<TableToolbar
					model={noisy ? 'noisyMax' : 'none'}
					modelView={noisy?.view ?? 'parameters'}
					showModel={parents.length > 0}
					disabled={!rows.length || isPending}
					keepRowsAtOne={settings.keepRowsAtOne}
					probabilityColours={settings.probabilityColours}
					onModelChange={setModel}
					onModelViewChange={view =>
						updateSettings(previous => ({
							...previous,
							noisyMax: previous.noisyMax && { ...previous.noisyMax, view },
						}))
					}
					onKeepRowsAtOneChange={keepRowsAtOne =>
						updateSettings(previous => ({ ...previous, keepRowsAtOne }))
					}
					onProbabilityColoursChange={probabilityColours =>
						updateSettings(previous => ({ ...previous, probabilityColours }))
					}
					onSetAll={(type, anchor) =>
						selectDefinition(configurations, type, anchor, true)
					}
					onResetAll={resetAll}
					settings={
						<TableSettings
							decimals={decimals}
							outcomes={childOutcomes}
							disabled={isPending}
							onApply={applyTableSettings}
						/>
					}
				/>
				{pending?.kind === 'fill' && (
					<ConfirmBanner
						message={`${plural(pending.filled, 'row')} already ${pending.filled === 1 ? 'has' : 'have'} values. Apply ${definitionLabels[pending.definition.type]} to every row, or only to empty rows?`}
						primary={{
							label: 'Only empty rows',
							onClick: () => {
								fillAll(pending.definition, true);
								setPending(null);
							},
						}}
						secondary={{
							label: 'Overwrite all',
							onClick: () => {
								fillAll(pending.definition, false);
								setPending(null);
							},
						}}
						onCancel={() => setPending(null)}
					/>
				)}
				{noisy?.view === 'parameters' && (
					<NoisyMaxParameters
						issueName={issue.name}
						outcomes={childOutcomes}
						order={order}
						parents={parents}
						settings={noisy}
						keepRowsAtOne={settings.keepRowsAtOne}
						coloured={settings.probabilityColours}
						decimals={decimals}
						onChange={next => editNoisyMax(next)}
						onExitModel={() => setModel('none')}
					/>
				)}
				{noisy?.view === 'full' && noisyIncomplete && (
					<p className='text-xs text-(--eds-text-secondary)'>
						Not calculated yet: every parameter row needs values that sum to 1. The rows
						below keep their earlier values until then.
					</p>
				)}
				{/* Scrolls on its own so the column header and group labels can stay sticky */}
				{noisy?.view !== 'parameters' && (
					<div
						ref={scrollerRef}
						className={cn('min-h-0 overflow-auto', embedded ? 'flex-1' : 'max-h-160')}
					>
						<table className='w-max border-collapse text-left text-sm'>
							<thead ref={measureHeader}>
								<tr>
									{parents.map((parent, column) => (
										<th
											key={parent.issueId}
											data-parent-column
											style={stickyColumn(column)}
											className={cn(
												stickyHeader,
												'z-20 px-2 py-1 align-bottom font-normal',
											)}
										>
											<div className='flex items-center gap-1.5 whitespace-nowrap'>
												<ParentTypeIndicator kind={parent.kind} />
												<div>
													<div className='text-[10px] leading-[15px] text-(--eds-text-secondary)'>
														{parent.kind === 'decision'
															? 'Decision'
															: 'Uncertainty'}
													</div>
													<div className='leading-5 font-bold'>
														{parent.issueName}
													</div>
												</div>
											</div>
										</th>
									))}
									{childOutcomes.map(outcome => (
										<th
											key={outcome.id}
											className={cn(
												stickyHeader,
												'max-w-24 truncate px-2 py-1 align-bottom leading-5 font-bold',
											)}
											title={outcome.name}
										>
											{outcome.name}
										</th>
									))}
									<th
										className={cn(
											stickyHeader,
											'px-2 py-1 pl-3 align-bottom leading-5 font-bold',
										)}
										style={sumColumnStyle(decimals)}
									>
										Sum
									</th>
									{!noisy && (
										<th
											className={cn(
												stickyHeader,
												'px-2 py-1 align-bottom leading-5 font-bold',
											)}
										>
											Definition
										</th>
									)}
								</tr>
							</thead>
							<tbody className='border-b border-(--eds-border-non-interactive-neutral-muted)'>
								{displayRows.map((row, rowIndex) => {
									const targets = row.configurations;
									const single = targets.length === 1;
									const definitions = describeDefinitions(
										targets,
										childOutcomes.length,
									);
									// Keep rows at 1: show the row as it will be saved while a cell is typed in
									const previews = targets.map(target =>
										live.preview(row.key, target.cells),
									);
									const shownTargets = targets.map((target, i) => ({
										...target,
										cells: target.cells.map((cell, j) => ({
											...cell,
											value: previews[i].values[j],
										})),
									}));
									const sumTargets = targets.map((target, i) => ({
										...target,
										cells: previews[i].sumCells,
									}));
									const pad = cn(
										'px-1 py-1',
										rowIndex === 0 && 'pt-2',
										rowIndex === displayRows.length - 1 && 'pb-2',
										row.divider && `${divider} pt-2`,
										displayRows[rowIndex + 1]?.divider && 'pb-2',
									);
									return (
										<tr key={row.key}>
											{row.parentCells.map(cell => (
												<td
													key={cell.column}
													rowSpan={cell.rowSpan}
													style={stickyColumn(cell.column)}
													className={cn(
														'group bg-background-default sticky z-[5] h-px px-1 py-1 align-middle whitespace-nowrap',
														rowIndex === 0 && 'pt-2',
														row.divider && `${divider} pt-2`,
														displayRows[rowIndex + cell.rowSpan]
															?.divider !== false && 'pb-2',
													)}
												>
													{cell.groupKey ? (
														<button
															type='button'
															aria-expanded={!cell.collapsed}
															aria-label={`${cell.collapsed ? 'Expand' : 'Collapse'} ${cell.label}`}
															data-group-label
															className='flex h-full min-h-9 w-full min-w-26 cursor-pointer flex-col justify-center rounded-sm px-2 text-left hover:bg-(--eds-background-interactive-neutral-muted-hover) focus-visible:outline-2 focus-visible:outline-(--eds-color-border-focus) active:bg-(--eds-background-interactive-neutral-muted-pressed) data-[pin=top]:justify-start'
															onClick={() =>
																toggleGroup(cell.groupKey!)
															}
														>
															{/* Sticks below the header until the group's own cell scrolls out */}
															<span className='sticky top-(--pt-header) flex h-9 w-full items-center justify-between gap-3'>
																{cell.label}
																<Icon
																	data={
																		cell.collapsed
																			? chevron_right
																			: chevron_down
																	}
																	size='sm'
																	className={cn(
																		'shrink-0 text-(--eds-icon-interactive-accent-default)',
																		!cell.collapsed &&
																			'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100',
																	)}
																/>
															</span>
														</button>
													) : (
														<div className='flex h-9 min-w-26 items-center px-2'>
															{cell.label}
														</div>
													)}
												</td>
											))}
											{row.summaryColSpan > 0 && (
												<td colSpan={row.summaryColSpan} className={pad}>
													<div className='flex h-9 items-center px-2 whitespace-nowrap text-(--eds-text-secondary)'>
														{plural(targets.length, 'row')}
													</div>
												</td>
											)}
											{childOutcomes.map((outcome, index) => {
												const shared = getSharedCell(shownTargets, index);
												const readOnly = !!noisy || shared.readOnly;
												return (
													<td key={outcome.id} className={pad}>
														<ProbabilityInput
															value={shared.value}
															label={`${outcome.name}${single ? '' : `, ${plural(targets.length, 'row')}`}`}
															disabled={shared.disabled}
															readOnly={readOnly}
															locked={!noisy && shared.locked}
															machineFilled={readOnly}
															coloured={settings.probabilityColours}
															decimals={decimals}
															scrubHint={
																single
																	? undefined
																	: `Sets ${plural(targets.length, 'row')}`
															}
															adjusted={previews.some(preview =>
																preview.adjusted.has(index),
															)}
															readOnlyReason={
																noisy
																	? 'Calculated by Noisy-MAX. Change the parameters to change this row.'
																	: shared.readOnly
																		? `Calculated by ${definitions.label}. Double-click to edit as manual values.`
																		: shared.locked
																			? 'Locked. Right-click to unlock.'
																			: undefined
															}
															onDraftChange={value =>
																live.draft(row.key, index, value)
															}
															onCommit={value =>
																setCell(
																	row.key,
																	targets,
																	index,
																	value,
																)
															}
															onDoubleClick={
																noisy
																	? undefined
																	: () => setManual(targets)
															}
															onContextMenu={event => {
																// Right-click is only for locking and clearing typed cells
																if (shared.disabled || readOnly)
																	return;
																event.preventDefault();
																setCellMenu({
																	x: event.clientX,
																	y: event.clientY,
																	targets,
																	index,
																});
															}}
														/>
													</td>
												);
											})}
											<td
												className={cn(pad, 'text-left')}
												style={sumColumnStyle(decimals)}
											>
												<SumCell
													decimals={decimals}
													sum={rowSum(sumTargets[0].cells)}
													invalidCount={
														sumTargets.filter(
															target => !isRowValid(target.cells),
														).length
													}
													configurationCount={targets.length}
													outcomes={childOutcomes.map(
														(outcome, index) => ({
															name: outcome.name,
															available: targets.some(
																target =>
																	!target.cells[index].locked &&
																	!target.cells[index].disabled,
															),
														}),
													)}
													onFix={fix => applyFix(targets, fix)}
												/>
											</td>
											{!noisy && (
												<td className={pad}>
													<DefinitionButton
														label={definitions.label}
														detail={definitions.detail}
														emphasised={
															!!definitions.shared &&
															definitions.shared.type !== 'Manual'
														}
														rowCount={targets.length}
														onSelect={(type, anchor) =>
															selectDefinition(targets, type, anchor)
														}
														onClear={() => clearRows(targets)}
													/>
												</td>
											)}
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</div>
			{cellMenu && menuTarget && (
				<TableMenu
					store={cellMenuStore}
					getAnchorRect={() => ({ x: cellMenu.x, y: cellMenu.y })}
				>
					<TableMenuItem
						onClick={() =>
							setLocked(cellMenu.targets, cellMenu.index, !menuTarget.locked)
						}
					>
						{menuTarget.locked ? 'Unlock cell' : 'Lock cell'}
					</TableMenuItem>
					<TableMenuItem
						disabled={menuTarget.locked}
						onClick={() => setCell('', cellMenu.targets, cellMenu.index, 0, true)}
					>
						Clear cell
					</TableMenuItem>
				</TableMenu>
			)}
			{definitionRequest && (
				<DefinitionEditor
					key={`${definitionRequest.type}-${definitionRequest.targets.map(t => t.key).join()}`}
					request={definitionRequest}
					onApply={definition =>
						onDefinitionApply(
							definitionRequest.targets,
							definition,
							definitionRequest.fillAll,
						)
					}
					onClose={() => setDefinitionRequest(null)}
				/>
			)}
		</CardContainer>
	);
};

type ProbabilityTableProps = {
	ref?: React.Ref<HTMLDivElement>;
	issue: Issue;
	selected: boolean | undefined;
	onClose: (value: boolean) => void;
	/** Inside another surface such as the side sheet: no card border, shadow or padding */
	embedded?: boolean;
};
