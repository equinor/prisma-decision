import { Button, CircularProgress, Dialog, Icon } from '@equinor/eds-core-react';
import { Checkbox, Chip, Switch } from '@equinor/eds-core-react/next';
import { close, send } from '@equinor/eds-icons';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useCreateQuickStartProject } from '../../../hooks/api/useCreateQuickStartProject';
import {
	getConversationId,
	useEndConversationOnLeave,
} from '../../../hooks/api/useEndConversation';
import { useGetOpeningQuestion } from '../../../hooks/api/useGetOpeningQuestion';
import { useSendQuickStartMessage } from '../../../hooks/api/useQuickStart';
import { getChatErrorMessage } from '../../../hooks/api/useSendChatMessage';
import { getDefaultProjectValues } from '../../../utils/projectDefaults';
import {
	getQuickStartRecords,
	type QuickStartRecords,
	type QuickStartResponse,
	type QuickStartReview,
} from '../../../utils/quickStart';
import { AiIcon } from '../AiIcon';
import { FormattedMessage } from '../FormattedMessage';
import {
	SuggestionCards,
	type IssueLike,
	type SuggestionCard,
	type SuggestionItem,
} from '../SuggestionCards';
import { ChatItemReview } from '../../ChatItemReview';
import { QuickStartPanel } from './QuickStartPanel';

// A card keeps the item's last known value, so an undone item can be added back.
// The project information card also keeps the value before the AI changed it.
type Card = {
	key: string;
	path: string;
	value: Record<string, unknown>;
	previous?: Record<string, unknown>;
	undone: boolean;
};
type CardValue = Pick<Card, 'path' | 'value'>;
type Message = {
	id: number;
	role: 'user' | 'assistant';
	text: string;
	intro?: string | null;
	cards?: Card[];
};

const PROJECT_PATH = 'project_information';
const cardKinds = {
	[PROJECT_PATH]: 'project',
	stakeholders: 'stakeholder',
	objectives: 'objective',
	issues: 'issue',
	strategies: 'strategy',
} as const;

const DEFAULT_CHAT_WIDTH = 640;
const MIN_PANE_WIDTH = 360;
const RESIZE_STEP = 40;

const reviewHint =
	'If something is wrong, describe the corrections in the chat and I will fix it. Nothing is created until you click Create project at the end.';

export const QuickStart = () => {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button variant='outlined' onClick={() => setOpen(true)}>
				<AiIcon />
				Quick start with AI
			</Button>
			{open && <QuickStartWindow onClose={() => setOpen(false)} />}
		</>
	);
};

const QuickStartWindow = ({ onClose }: { onClose: () => void }) => {
	const {
		data: openingQuestion,
		isFetching: isLoadingQuestion,
		isError: questionFailed,
		refetch: retryQuestion,
	} = useGetOpeningQuestion('quick-start', true);
	const {
		mutate: submit,
		isPending: isSending,
		isError: sendingFailed,
		error: sendingError,
	} = useSendQuickStartMessage();
	const {
		mutate: changeItems,
		isPending: isChanging,
		isError: changeFailed,
		error: changeError,
	} = useSendQuickStartMessage();
	const {
		mutate: createProject,
		isPending: isCreating,
		error: creationError,
	} = useCreateQuickStartProject();
	const [projectDefaults] = useState(getDefaultProjectValues);
	const [response, setResponse] = useState<QuickStartResponse | null>(null);
	const [records, setRecords] = useState<QuickStartRecords | null>(null);
	const [resultInvalid, setResultInvalid] = useState(false);
	const [messages, setMessages] = useState<Message[]>([]);
	const [input, setInput] = useState('');
	const [transcribe, setTranscribe] = useState(true);
	const nextId = useRef(0);
	const busyRef = useRef(false);
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const bottomRef = useRef<HTMLDivElement>(null);
	const layoutRef = useRef<HTMLDivElement>(null);
	const [chatWidth, setChatWidth] = useState(DEFAULT_CHAT_WIDTH);
	const isBusy = isSending || isCreating || isChanging;
	const chatDisabled = isBusy || !openingQuestion;
	const hasUnsentInput = !!input.trim();
	const showShortcuts = !response?.pending && !isSending && !!response?.shortcuts.length;
	const conversationId = getConversationId(response?.state);
	// Unfinished issues are included too; their card shows what is known so far.
	const issues = new Map(
		response?.items
			.filter(item => item.path.startsWith('issues.'))
			.map(item => [String(item.value.name), item.value as unknown as IssueLike]),
	);
	useEndConversationOnLeave(conversationId);
	const conversation: Message[] = openingQuestion
		? [{ id: -1, role: 'assistant', text: openingQuestion }, ...messages]
		: messages;

	useEffect(() => {
		if (!chatDisabled) inputRef.current?.focus();
	}, [chatDisabled]);

	useEffect(() => {
		bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [messages, response, isSending]);

	const addMessage = (
		role: Message['role'],
		text: string,
		cards?: Card[],
		intro?: string | null,
	) => {
		const id = nextId.current++;
		setMessages(prev => [...prev, { id, role, text, intro, cards }]);
		return id;
	};

	const show = (next: QuickStartResponse) => {
		setResponse(next);
		setResultInvalid(false);
		setRecords(null);
		if (next.complete) {
			try {
				setRecords(getQuickStartRecords(next, projectDefaults));
			} catch {
				setResultInvalid(true);
			}
		}
	};

	const accept = (next: QuickStartResponse) => {
		const previousProject = response?.state.confirmed[PROJECT_PATH];
		show(next);
		addMessage(
			'assistant',
			next.reply,
			next.added.map(path => ({
				key: path,
				path,
				value: next.items.find(item => item.path === path)?.value ?? {},
				previous:
					path === PROJECT_PATH && previousProject
						? (JSON.parse(previousProject) as Record<string, unknown>)
						: undefined,
				undone: false,
			})),
			next.intro,
		);
	};

	const liveValue = (card: Card) =>
		response?.items.find(item => item.path === card.path)?.value ?? card.value;

	const toSuggestionCard = (card: Card): SuggestionCard => {
		const section = card.path.split('.')[0] as keyof typeof cardKinds;
		// Values come from the AI's item models, which match the card's item shapes.
		const item = {
			kind: cardKinds[section],
			item: card.undone ? card.value : liveValue(card),
		} as SuggestionItem;
		return {
			...item,
			key: card.key,
			undone: card.undone,
			undoable: card.path !== PROJECT_PATH || !!card.previous,
		};
	};

	// Undo and edits on the cards change the state without a new message.
	const changeCards = (
		messageId: number,
		request: { action: 'undo' | 'update'; paths?: string[]; items?: CardValue[] },
		update: (card: Card, next: QuickStartResponse) => Card,
		keys: string[],
	) => {
		if (!response || busyRef.current) return;
		busyRef.current = true;
		changeItems(
			{
				state: response.state,
				transcribe,
				...request,
			},
			{
				onSuccess: next => {
					show({ ...next, shortcuts: response.shortcuts });
					setMessages(prev =>
						prev.map(message =>
							message.id === messageId
								? {
										...message,
										cards: message.cards?.map(card =>
											keys.includes(card.key) ? update(card, next) : card,
										),
									}
								: message,
						),
					);
				},
				onSettled: () => {
					busyRef.current = false;
				},
			},
		);
	};

	const cardHandlers = (message: Message) => {
		const cards = message.cards ?? [];
		const pick = (keys: string[]) => cards.filter(card => keys.includes(card.key));
		return {
			onUndo: (keys: string[]) =>
				changeCards(
					message.id,
					{
						action: 'undo',
						paths: pick(keys)
							.filter(card => card.path !== PROJECT_PATH)
							.map(card => card.path),
						// Undo puts back the project information from before the AI's change.
						items: pick(keys).flatMap(card =>
							card.previous ? [{ path: card.path, value: card.previous }] : [],
						),
					},
					card => ({ ...card, value: liveValue(card), undone: true }),
					keys,
				),
			onRedo: (keys: string[]) =>
				changeCards(
					message.id,
					{
						action: 'update',
						items: pick(keys).map(({ path, value }) => ({ path, value })),
					},
					card => ({ ...card, undone: false }),
					keys,
				),
			onChange: (key: string, value: Record<string, unknown>) => {
				const [card] = pick([key]);
				const section = card.path.split('.')[0];
				changeCards(
					message.id,
					{ action: 'update', items: [{ path: card.path, value }] },
					(card, next) => ({
						...card,
						value,
						// A new name gives the item a new path.
						path:
							next.items.find(
								item =>
									item.path.startsWith(`${section}.`) &&
									item.value.name === value.name,
							)?.path ?? card.path,
					}),
					[key],
				);
			},
		};
	};

	const sendMessage = (message = input) => {
		const text = message.trim();
		if (!text || busyRef.current || chatDisabled) return;
		busyRef.current = true;
		const id = addMessage('user', text);
		setInput('');
		submit(
			{ state: response?.state ?? null, action: 'answer', message: text, transcribe },
			{
				onSuccess: accept,
				onError: () => {
					setMessages(prev => prev.filter(item => item.id !== id));
					setInput(text);
				},
				onSettled: () => {
					busyRef.current = false;
				},
			},
		);
	};

	const approve = () => {
		if (!response?.pending || busyRef.current || hasUnsentInput) return;
		busyRef.current = true;
		submit(
			{ state: response.state, action: 'confirm', path: response.pending.path, transcribe },
			{
				onSuccess: next => {
					addMessage('user', 'Looks right');
					accept(next);
				},
				onSettled: () => {
					busyRef.current = false;
				},
			},
		);
	};

	const requestClose = () => {
		if (isCreating) return;
		if (
			messages.length &&
			!window.confirm(
				'Close Quick start? Nothing has been created yet, and your answers will be lost.',
			)
		)
			return;
		onClose();
	};

	const hasPanel = !!response;

	const resizeChat = (width: number) => {
		const layoutWidth = layoutRef.current?.clientWidth ?? window.innerWidth;
		setChatWidth(Math.max(MIN_PANE_WIDTH, Math.min(width, layoutWidth - MIN_PANE_WIDTH)));
	};
	const dragChatEdge = (event: PointerEvent<HTMLDivElement>) => {
		if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
		resizeChat(event.clientX - (layoutRef.current?.getBoundingClientRect().left ?? 0));
	};
	const moveChatEdge = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'ArrowLeft') resizeChat(chatWidth - RESIZE_STEP);
		if (event.key === 'ArrowRight') resizeChat(chatWidth + RESIZE_STEP);
	};

	return (
		<Dialog
			open
			isDismissable
			onClose={requestClose}
			className='fixed inset-0 flex! h-dvh w-dvw! max-w-none! translate-none flex-col gap-0! overflow-hidden rounded-none! bg-(--eds-background-canvas)! font-normal!'
		>
			<header className='flex items-center justify-between gap-4 border-b border-(color:--eds-border-non-interactive-neutral-muted) px-6 py-3'>
				<div className='flex items-center gap-2'>
					<AiIcon />
					<div>
						<h2 id='eds-dialog-title' className='text-lg font-semibold'>
							Quick start
						</h2>
						<p className='text-sm text-(color:--eds-text-secondary)'>
							Describe your project and the assistant builds it with you.
						</p>
					</div>
				</div>
				<div className='flex items-center gap-2'>
					<Switch
						label='Transcription'
						className='w-max!'
						checked={transcribe}
						onChange={() => setTranscribe(on => !on)}
						title='Record this chat so it can be reviewed later'
					/>
					<Button
						variant='ghost_icon'
						onClick={requestClose}
						aria-label='Close Quick start'
						disabled={isCreating}
					>
						<Icon data={close} />
					</Button>
				</div>
			</header>

			<div ref={layoutRef} className='flex min-h-0 flex-1'>
				<div
					className={`flex min-h-0 flex-col ${hasPanel ? 'shrink-0' : 'flex-1'}`}
					style={hasPanel ? { width: chatWidth } : undefined}
				>
					<div className='flex-1 overflow-y-auto px-6 py-6'>
						<div className='mx-auto flex w-full max-w-3xl flex-col gap-4'>
							{isLoadingQuestion && (
								<p role='status' className='text-sm opacity-60'>
									Loading...
								</p>
							)}
							{questionFailed && (
								<div className='flex flex-col items-start gap-2'>
									<p role='alert' className='text-sm'>
										Could not reach the AI. Make sure the local Python API is
										running on port 8000, then try again.
									</p>
									<Button
										onClick={() => void retryQuestion()}
										disabled={isLoadingQuestion}
									>
										Try again
									</Button>
								</div>
							)}
							{conversation.map(message =>
								message.role === 'user' ? (
									<div
										key={message.id}
										className='bg-background-medium max-w-[80%] self-end rounded-2xl px-4 py-2 whitespace-pre-wrap'
									>
										{message.text}
									</div>
								) : (
									<div
										key={message.id}
										className='flex max-w-[90%] gap-3 self-start'
									>
										<span className='mt-0.5 shrink-0' aria-hidden>
											<AiIcon />
										</span>
										<div className='flex min-w-0 flex-col gap-3'>
											{message.intro && (
												<FormattedMessage
													text={message.intro}
													issues={issues}
												/>
											)}
											{!!message.cards?.length && (
												<SuggestionCards
													cards={message.cards.map(toSuggestionCard)}
													disabled={isBusy}
													{...cardHandlers(message)}
												/>
											)}
											<FormattedMessage text={message.text} issues={issues} />
										</div>
									</div>
								),
							)}
							{isSending && (
								<p
									role='status'
									className='flex items-center gap-2 text-sm opacity-60'
								>
									<CircularProgress size={16} /> The assistant is thinking...
								</p>
							)}
							{sendingFailed && (
								<p role='alert' className='text-sm'>
									{getChatErrorMessage(sendingError)} Your previous answers are
									kept.
								</p>
							)}
							{changeFailed && (
								<p role='alert' className='text-sm'>
									Could not change the card. {getChatErrorMessage(changeError)}
								</p>
							)}
							{response?.pending && !isSending && (
								<PendingReview
									review={response.pending}
									busy={isBusy}
									hasUnsentInput={hasUnsentInput}
									onApprove={approve}
								/>
							)}
							{resultInvalid && (
								<p role='alert' className='text-sm'>
									The collected information is incomplete, so the project cannot
									be created. Close Quick start and try again.
								</p>
							)}
							<div ref={bottomRef} />
						</div>
					</div>

					<div>
						{showShortcuts && (
							<div className='px-6 pt-3'>
								<div className='mx-auto w-full max-w-3xl'>
									<ShortcutChoices
										shortcuts={response.shortcuts}
										disabled={isBusy || hasUnsentInput}
										onSend={sendMessage}
									/>
								</div>
							</div>
						)}
						<form
							className={`px-6 py-4 ${showShortcuts ? '' : 'border-t border-(color:--eds-border-non-interactive-neutral-muted)'}`}
							onSubmit={e => {
								e.preventDefault();
								sendMessage();
							}}
						>
							<div className='mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-(color:--eds-border-non-interactive-neutral-muted) bg-(--eds-background-input) px-4 py-2'>
								<textarea
									ref={inputRef}
									value={input}
									onChange={e => setInput(e.target.value)}
									onKeyDown={e => {
										if (e.key === 'Enter' && !e.shiftKey) {
											e.preventDefault();
											sendMessage();
										}
									}}
									rows={3}
									disabled={chatDisabled}
									placeholder={
										response?.pending
											? 'Describe a correction, or click Looks right...'
											: response?.complete
												? 'Ask a question or request a change...'
												: 'Describe your project, stakeholders, objectives, issues...'
									}
									aria-label='Quick start message'
									className='min-w-0 flex-1 resize-none bg-transparent p-1 outline-none'
								/>
								<Button
									type='submit'
									variant='ghost_icon'
									disabled={!hasUnsentInput || chatDisabled}
									aria-label='Send message'
								>
									<Icon data={send} />
								</Button>
							</div>
						</form>
					</div>
				</div>
				{hasPanel && (
					<>
						<div
							role='separator'
							aria-orientation='vertical'
							aria-label='Resize chat'
							aria-valuenow={chatWidth}
							tabIndex={0}
							onPointerDown={event =>
								event.currentTarget.setPointerCapture(event.pointerId)
							}
							onPointerMove={dragChatEdge}
							onKeyDown={moveChatEdge}
							className='w-1 shrink-0 cursor-col-resize touch-none bg-(--eds-border-non-interactive-neutral-muted) hover:bg-(--eds-border-non-interactive-neutral-emphasis) focus-visible:bg-(--eds-border-non-interactive-accent-emphasis)'
						/>
						<QuickStartPanel
							response={response}
							canCreate={!!records}
							isCreating={isCreating}
							creationError={creationError}
							onCreate={() =>
								records && createProject({ ...records, conversationId })
							}
						/>
					</>
				)}
			</div>
		</Dialog>
	);
};

// One "Also propose" row for all shortcuts; each button adds only the ticked extras it offers.
export const ShortcutChoices = ({
	shortcuts,
	disabled,
	onSend,
}: {
	shortcuts: QuickStartResponse['shortcuts'];
	disabled: boolean;
	onSend: (message: string) => void;
}) => {
	const [chosen, setChosen] = useState<string[]>([]);
	const toggle = (label: string) =>
		setChosen(prev =>
			prev.includes(label) ? prev.filter(item => item !== label) : [...prev, label],
		);
	const extras = shortcuts
		.flatMap(shortcut => shortcut.extras)
		.filter((extra, index, all) => all.findIndex(e => e.label === extra.label) === index);
	return (
		<div className='flex flex-col items-start gap-1'>
			{extras.length > 0 && (
				<div role='group' aria-label='Also propose' className='flex flex-wrap gap-x-4'>
					<span className='self-center text-sm'>Also propose:</span>
					{extras.map(extra => (
						<Checkbox
							key={extra.label}
							label={extra.label}
							checked={chosen.includes(extra.label)}
							onChange={() => toggle(extra.label)}
							disabled={disabled}
						/>
					))}
				</div>
			)}
			<div className='flex flex-wrap gap-2'>
				{shortcuts.map(shortcut => (
					<Chip
						key={shortcut.label}
						variant={shortcut.extras.length ? 'default' : 'outlined'}
						onClick={() =>
							onSend(
								[
									shortcut.message,
									...shortcut.extras
										.filter(extra => chosen.includes(extra.label))
										.map(extra => extra.message),
								].join(' '),
							)
						}
						disabled={disabled}
					>
						{shortcut.label}
					</Chip>
				))}
			</div>
		</div>
	);
};

const PendingReview = ({
	review,
	busy,
	hasUnsentInput,
	onApprove,
}: {
	review: QuickStartReview;
	busy: boolean;
	hasUnsentInput: boolean;
	onApprove: () => void;
}) => {
	if (review.kind !== 'tables')
		return (
			<ChatItemReview
				review={review}
				busy={busy}
				hasUnsentInput={hasUnsentInput}
				onSave={onApprove}
				approveLabel='Looks right'
				hint={reviewHint}
				diagramShownElsewhere
			/>
		);
	return (
		<section
			aria-label='Review proposed tables'
			className='border-background-medium flex flex-col gap-3 rounded border p-3 text-sm'
		>
			<h3 className='font-medium'>Review the proposed tables</h3>
			{review.item.probabilities.map(table => (
				<div key={`p-${table.name}`} className='flex flex-col gap-1'>
					<h4 className='font-medium'>Probabilities for {table.name}</h4>
					<ProbabilityTable rows={table.rows} />
				</div>
			))}
			{review.item.utilities.map(table => (
				<div key={`u-${table.name}`} className='flex flex-col gap-1'>
					<h4 className='font-medium'>Utility values for {table.name}</h4>
					<UtilityTable rows={table.rows} />
				</div>
			))}
			{review.note && <p className='whitespace-pre-wrap'>{review.note}</p>}
			<p>{reviewHint}</p>
			{hasUnsentInput && <p>Send or clear your message first.</p>}
			<Button className='self-start' onClick={onApprove} disabled={busy || hasUnsentInput}>
				{busy ? 'Please wait...' : 'Looks right'}
			</Button>
		</section>
	);
};

const when = (row: { parent_states: { issue_name: string; state_name: string }[] }) =>
	row.parent_states.map(s => `${s.issue_name} = ${s.state_name}`).join(', ');

const UtilityTable = ({
	rows,
}: {
	rows: Extract<QuickStartReview, { kind: 'tables' }>['item']['utilities'][number]['rows'];
}) => (
	<table className='text-left'>
		<thead>
			<tr>
				<th>When</th>
				<th>Utility value</th>
			</tr>
		</thead>
		<tbody>
			{rows.map(row => (
				<tr key={when(row)}>
					<td>{when(row) || 'Always'}</td>
					<td>{row.utility_value}</td>
				</tr>
			))}
		</tbody>
	</table>
);

const ProbabilityTable = ({
	rows,
}: {
	rows: Extract<QuickStartReview, { kind: 'tables' }>['item']['probabilities'][number]['rows'];
}) => {
	const outcomes = [...new Set(rows.map(row => row.outcome_name))];
	const combinations = [...new Set(rows.map(when))];
	return (
		<table className='text-left'>
			<thead>
				<tr>
					<th>When</th>
					{outcomes.map(outcome => (
						<th key={outcome}>{outcome}</th>
					))}
				</tr>
			</thead>
			<tbody>
				{combinations.map(combination => (
					<tr key={combination}>
						<td>{combination || 'Always'}</td>
						{outcomes.map(outcome => {
							const row = rows.find(
								r => when(r) === combination && r.outcome_name === outcome,
							);
							return (
								<td key={outcome}>
									{row && `${Math.round(row.probability * 100)}%`}
								</td>
							);
						})}
					</tr>
				))}
			</tbody>
		</table>
	);
};
