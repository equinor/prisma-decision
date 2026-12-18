import { Button, Icon } from '@equinor/eds-core-react';
import { Switch } from '@equinor/eds-core-react/next';
import { close, send } from '@equinor/eds-icons';
import { format } from 'date-fns';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useGetOpeningQuestion } from '../hooks/api/useGetOpeningQuestion';
import { getConversationId, useEndConversationOnLeave } from '../hooks/api/useEndConversation';
import {
	ChatIntakeResponse,
	getChatErrorMessage,
	useSendChatMessage,
} from '../hooks/api/useSendChatMessage';
import { useCreateProject } from '../hooks/api/useCreateProject';
import { useUpdateProject } from '../hooks/api/useUpdateProject';
import { useGetProjects } from '../hooks/api/useGetProjects';
import { useGetObjectives } from '../hooks/api/useGetObjectives';
import { useGetIssues } from '../hooks/api/useGetIssues';
import { useGetStrategies } from '../hooks/api/useGetStrategies';
import { useGetStakeholderMatrixes } from '../hooks/api/useGetStakeholderMatrixes';
import { useDeleteChatItem, useSaveChatItem } from '../hooks/api/useSaveChatItem';
import { ChatItemReview } from './ChatItemReview';
import { FormattedMessage } from './common/FormattedMessage';
import { SuggestionCards, type ProjectItem, type SuggestionItem } from './common/SuggestionCards';
import { ShortcutChoices } from './common/ProjectInformation/QuickStart';
import {
	getChatItemToSave,
	type ChatInterviewResponse,
	type ChatReview,
	type ChatItemToSave,
} from '../utils/chatInterview';
import { getDefaultProjectValues, getProjectFromIntake } from '../utils/projectDefaults';
import { chatSectionPaths, getChatPageContext } from '../utils/chatPageContext';
import { suggestShortcuts } from '../utils/chatShortcut';
import { Project, projectSchema, type StakeholderMatrixEntry } from '../validators';

const DEFAULT_PANEL_WIDTH = 384;
const MIN_PANEL_WIDTH = 320;
const MIN_CONTENT_WIDTH = 360;
const RESIZE_STEP = 40;

type AddedReview = ChatInterviewResponse['added'][number];
type SavedItem = Exclude<ChatItemToSave, { kind: 'influence_diagram' }>;
// A new item from the chat: saved right away, and `saved` is what is in Prisma now.
type ChatCard = {
	key: string;
	projectId: string;
	review: AddedReview;
	saved: SavedItem | null;
	undone: boolean;
};

// The project is saved right away; Undo puts back the saved project from before.
type ProjectCard = { item: ProjectItem; previous: ProjectItem | null; undone: boolean };

type ChatMessage = {
	id: number;
	role: 'user' | 'assistant';
	text: string;
	cards?: ChatCard[];
	projectCard?: ProjectCard;
};

const toProjectItem = (project: Project): ProjectItem => ({
	project_name: project.name,
	opportunity_statement: project.opportunity_statement ?? '',
	end_date: format(new Date(project.end_date), 'yyyy-MM-dd'),
	public_project: project.public,
});

type ChatPanelProps = {
	open: boolean;
	onClose: () => void;
};

const doneLabels = {
	stakeholders: 'Done with stakeholders - move to Objectives',
	objectives: 'Done with objectives - move to Issues',
	issues: 'Done with issues - move to Strategies',
	strategies: 'Done with strategies',
	influence_diagram: 'Done with strategies',
};

const nextStepQuestion =
	'Is there anything else you would like to change in the project information, or would you like to move to the stakeholder matrix?';

export const ChatPanel = ({ open, onClose }: ChatPanelProps) => {
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const { projectId: pageProjectId, currentSection } = getChatPageContext(pathname);
	const queryClient = useQueryClient();
	const {
		projects,
		isLoading: projectsLoading,
		isError: projectsFailed,
		refetch: retryProjects,
	} = useGetProjects();
	const {
		objectives,
		isLoading: objectivesLoading,
		isError: objectivesFailed,
		refetch: retryObjectives,
	} = useGetObjectives();
	const {
		issues,
		isLoading: issuesLoading,
		isError: issuesFailed,
		refetch: retryIssues,
	} = useGetIssues();
	const {
		strategies,
		isLoading: strategiesLoading,
		isError: strategiesFailed,
		refetch: retryStrategies,
	} = useGetStrategies();
	const {
		data: stakeholders,
		isLoading: stakeholdersLoading,
		isError: stakeholdersFailed,
		refetch: retryStakeholders,
	} = useGetStakeholderMatrixes();
	const {
		mutate: saveItem,
		isPending: isSavingItem,
		error: itemSaveError,
		reset: resetItemSave,
	} = useSaveChatItem();
	const { mutateAsync: saveCard } = useSaveChatItem();
	const { mutateAsync: deleteCard } = useDeleteChatItem();
	const [cardsBusy, setCardsBusy] = useState(false);
	const [cardError, setCardError] = useState<string | null>(null);
	const cardsBusyRef = useRef(false);
	const {
		data: openingQuestion,
		isFetching: isLoadingOpeningQuestion,
		isError: openingQuestionFailed,
		refetch: retryOpeningQuestion,
	} = useGetOpeningQuestion('chat', open);
	const {
		mutate: submitMessage,
		isPending: isSending,
		isError: sendingFailed,
		error: sendingError,
	} = useSendChatMessage();
	const {
		mutate: createProject,
		isPending: isCreating,
		isError: creationFailed,
		reset: resetCreation,
	} = useCreateProject();
	const {
		mutate: updateProject,
		mutateAsync: updateProjectAsync,
		isPending: isUpdating,
		isError: updateFailed,
		reset: resetUpdate,
	} = useUpdateProject();
	const [projectDefaults] = useState(getDefaultProjectValues);
	const [intake, setIntake] = useState<Extract<
		ChatIntakeResponse,
		{ status: 'ready' | 'collecting' }
	> | null>(null);
	const [inNextStep, setInNextStep] = useState(false);
	const [interview, setInterview] = useState<ChatInterviewResponse | null>(null);
	const [itemToSave, setItemToSave] = useState<ChatItemToSave | null>(null);
	const [itemSaved, setItemSaved] = useState(false);
	const [projectToCreate, setProjectToCreate] = useState<Project | null>(null);
	const [createdProject, setCreatedProject] = useState<Project | null>(null);
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [input, setInput] = useState('');
	const [transcribe, setTranscribe] = useState(true);
	const nextId = useRef(0);
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const bottomRef = useRef<HTMLDivElement>(null);
	const panelRef = useRef<HTMLElement>(null);
	const [panelWidth, setPanelWidth] = useState(DEFAULT_PANEL_WIDTH);
	const [resizing, setResizing] = useState(false);
	const busyRef = useRef(false);
	const isBusy = isSending || isCreating || isUpdating || isSavingItem || cardsBusy;
	const contextFailed =
		stakeholdersFailed || objectivesFailed || issuesFailed || strategiesFailed;
	const contextReady =
		!stakeholdersLoading &&
		!objectivesLoading &&
		!issuesLoading &&
		!strategiesLoading &&
		!contextFailed;
	const retryContext = () => {
		void retryStakeholders();
		void retryObjectives();
		void retryIssues();
		void retryStrategies();
	};
	// Reads the cache so items saved earlier in the same click are included.
	const projectItems = <T extends { project_id: string }>(
		key: string,
		fallback: T[],
		projectId?: string,
	) =>
		(queryClient.getQueryData<T[]>([key]) ?? fallback).filter(
			item => item.project_id === projectId,
		);
	const savedProject =
		projects.find(project =>
			pageProjectId
				? project.id.toLowerCase() === pageProjectId.toLowerCase()
				: project.id === createdProject?.id,
		) ?? (pageProjectId ? null : createdProject);
	const activeInterview =
		interview?.state.project_id.toLowerCase() === savedProject?.id.toLowerCase()
			? interview
			: null;
	// The interview keeps the intake's ID, so this is one conversation from the first message.
	useEndConversationOnLeave(
		open ? (getConversationId(activeInterview?.state) ?? intake?.conversation_id) : undefined,
	);
	const unsavedCards = messages.flatMap(message =>
		(message.cards ?? [])
			.filter(card => !card.undone && !card.saved)
			.map(card => ({ messageId: message.id, card })),
	);
	const chatDisabled =
		isBusy ||
		unsavedCards.length > 0 ||
		(!!activeInterview && itemSaved) ||
		activeInterview?.stage === 'complete' ||
		(!!pageProjectId && (!savedProject || projectsFailed)) ||
		((inNextStep || !!pageProjectId || !!activeInterview) && !contextReady);
	const initialQuestion =
		currentSection && pageProjectId
			? savedProject
				? `I can help you with ${currentSection === 'influence_diagram' ? 'the influence diagram, probabilities and utility tables' : currentSection} in "${savedProject.name}". What would you like to add, change or get help with?`
				: undefined
			: openingQuestion;
	const conversation: ChatMessage[] = initialQuestion
		? [{ id: -1, role: 'assistant', text: initialQuestion }, ...messages]
		: messages;
	const issueReferences = new Map(
		projectItems('issues', issues, savedProject?.id).map(issue => [issue.name, issue]),
	);

	const suggestShortcut = currentSection && suggestShortcuts[currentSection];
	const shortcuts = [
		...(suggestShortcut ? [suggestShortcut] : []),
		...(activeInterview &&
		activeInterview.stage !== 'complete' &&
		(!currentSection || currentSection === activeInterview.stage)
			? activeInterview.shortcuts
			: []),
	];
	const showShortcuts =
		shortcuts.length > 0 && !!initialQuestion && !chatDisabled && !activeInterview?.pending;

	useEffect(() => {
		if (open && initialQuestion && !chatDisabled) inputRef.current?.focus();
	}, [open, initialQuestion, chatDisabled]);

	useEffect(() => {
		bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [messages, openingQuestion, projectToCreate, createdProject, interview, itemSaved]);

	const chatItemToSave = (review: ChatReview, projectId: string) =>
		getChatItemToSave(
			review,
			projectId,
			projectItems('objectives', objectives, projectId),
			projectItems('issues', issues, projectId),
			projectItems('strategies', strategies, projectId),
			projectItems<StakeholderMatrixEntry>('stakeholderMatrixes', stakeholders, projectId),
		);

	const acceptInterview = (response: ChatInterviewResponse) => {
		setItemToSave(
			response.pending ? chatItemToSave(response.pending, response.state.project_id) : null,
		);
		setInterview(response);
		setItemSaved(false);
		setInNextStep(false);
		setProjectToCreate(null);
		if (
			response.stage !== 'complete' &&
			response.state.mode !== 'free' &&
			(!currentSection || !activeInterview || currentSection === activeInterview.stage)
		)
			navigate(`/project/${response.state.project_id}/${chatSectionPaths[response.stage]}`);
	};

	const addReply = (text: string, cards?: ChatCard[], projectCard?: ProjectCard) => {
		const id = nextId.current++;
		setMessages(prev => [...prev, { id, role: 'assistant', text, cards, projectCard }]);
		return id;
	};

	const updateCard = (messageId: number, key: string, change: Partial<ChatCard>) =>
		setMessages(prev =>
			prev.map(message =>
				message.id === messageId
					? {
							...message,
							cards: message.cards?.map(card =>
								card.key === key ? { ...card, ...change } : card,
							),
						}
					: message,
			),
		);

	// Saves, undo and edits on the cards run one at a time and block the chat.
	const runCards = async (task: () => Promise<void>, failure: string) => {
		cardsBusyRef.current = true;
		setCardsBusy(true);
		setCardError(null);
		try {
			await task();
		} catch (error) {
			setCardError(`${failure} ${error instanceof Error ? error.message : ''}`);
		} finally {
			cardsBusyRef.current = false;
			setCardsBusy(false);
		}
	};

	const saveNewCards = (cards: { messageId: number; card: ChatCard }[]) =>
		runCards(async () => {
			for (const { messageId, card } of cards) {
				const saved = chatItemToSave(card.review, card.projectId) as SavedItem;
				await saveCard(saved);
				updateCard(messageId, card.key, { saved });
			}
		}, 'Could not save the new items. Retry, or undo them to continue.');

	const addInterviewReply = (response: ChatInterviewResponse) => {
		const cards = response.added.map(review => ({
			key: review.path,
			projectId: response.state.project_id,
			review,
			saved: null,
			undone: false,
		}));
		const messageId = addReply(response.reply, cards);
		if (cards.length) void saveNewCards(cards.map(card => ({ messageId, card })));
	};

	const projectCardHandlers = (message: ChatMessage) => {
		const card = message.projectCard;
		const save = (item: ProjectItem, change: Partial<ProjectCard>, failure: string) => {
			if (!card || !savedProject || busyRef.current || cardsBusyRef.current) return;
			void runCards(async () => {
				const project = await updateProjectAsync(
					projectSchema.parse(getProjectFromIntake(savedProject, item)),
				);
				setCreatedProject(project);
				setMessages(prev =>
					prev.map(other =>
						other.id === message.id && other.projectCard
							? { ...other, projectCard: { ...other.projectCard, ...change } }
							: other,
					),
				);
			}, failure);
		};
		return {
			onChange: (_key: string, item: SuggestionItem['item']) =>
				save(
					item as ProjectItem,
					{ item: item as ProjectItem },
					'Could not save the change.',
				),
			onUndo: () =>
				card?.previous && save(card.previous, { undone: true }, 'Could not undo.'),
			onRedo: () => card && save(card.item, { undone: false }, 'Could not redo.'),
		};
	};

	const cardHandlers = (message: ChatMessage) => {
		const cards = message.cards ?? [];
		const act = (task: () => Promise<void>, failure: string) => {
			if (busyRef.current || cardsBusyRef.current) return;
			void runCards(task, failure);
		};
		const pick = (keys: string[]) => cards.filter(card => keys.includes(card.key));
		return {
			onUndo: (keys: string[]) =>
				act(async () => {
					for (const card of pick(keys).filter(card => !card.undone)) {
						if (card.saved) await deleteCard(card.saved);
						updateCard(message.id, card.key, { undone: true, saved: null });
					}
				}, 'Could not undo.'),
			onRedo: (keys: string[]) =>
				act(async () => {
					for (const card of pick(keys).filter(card => card.undone)) {
						const saved = chatItemToSave(card.review, card.projectId) as SavedItem;
						await saveCard(saved);
						updateCard(message.id, card.key, { undone: false, saved });
					}
				}, 'Could not add it back.'),
			onChange: (key: string, item: SuggestionItem['item']) => {
				const [card] = pick([key]);
				if (!card.saved) return;
				// The current name finds the saved item, so it keeps its ID and place.
				const review = {
					...card.review,
					item,
					original_name: card.review.item.name,
				} as AddedReview;
				act(async () => {
					const saved = chatItemToSave(review, card.projectId) as SavedItem;
					await saveCard(saved);
					updateCard(message.id, key, {
						review: { ...card.review, item } as AddedReview,
						saved,
					});
				}, 'Could not save the change.');
			},
		};
	};

	const sendMessage = (message = input) => {
		const text = message.trim();
		if (!text || busyRef.current || !initialQuestion || chatDisabled) return;

		busyRef.current = true;
		resetCreation();
		resetUpdate();
		resetItemSave();
		const userMessageId = nextId.current++;
		setMessages(prev => [...prev, { id: userMessageId, role: 'user', text }]);
		setInput('');
		submitMessage(
			{
				message: text,
				transcribe,
				project_information:
					savedProject && (inNextStep || !!pageProjectId)
						? {
								project_name: savedProject.name,
								opportunity_statement: savedProject.opportunity_statement ?? null,
								end_date: format(new Date(savedProject.end_date), 'yyyy-MM-dd'),
								public_project: savedProject.public,
							}
						: intake?.project_information,
				question: messages.at(-1)?.text ?? initialQuestion,
				next_step: inNextStep && !currentSection,
				saved_project: !!savedProject,
				parked_notes: intake?.parked_notes,
				conversation_log: intake?.conversation_log,
				conversation_id: intake?.conversation_id,
				project_id: savedProject?.id,
				current_section: savedProject ? currentSection : undefined,
				existing_stakeholders: {
					stakeholders: projectItems<StakeholderMatrixEntry>(
						'stakeholderMatrixes',
						stakeholders,
						savedProject?.id,
					),
				},
				existing_objectives: {
					objectives: projectItems('objectives', objectives, savedProject?.id),
				},
				existing_issues: { issues: projectItems('issues', issues, savedProject?.id) },
				existing_strategies: {
					strategies: projectItems('strategies', strategies, savedProject?.id),
				},
				interview: activeInterview
					? {
							state: activeInterview.state,
							action: 'answer',
							message: text,
							current_section: currentSection,
						}
					: undefined,
			},
			{
				onSuccess: response => {
					if (response.status === 'interview') {
						acceptInterview(response);
						addInterviewReply(response);
						return;
					}
					if (response.status !== 'ready') {
						if (response.status === 'collecting') {
							setIntake(response);
							setInNextStep(false);
						}
						addReply(response.reply);
						return;
					}
					setIntake(response);
					setInNextStep(false);
					const project = projectSchema.parse(
						getProjectFromIntake(
							{
								...projectDefaults,
								...savedProject,
								end_date: projectDefaults.end_date,
								public: projectDefaults.public,
							},
							response.project_information,
						),
					);
					addReply(response.reply, undefined, {
						item: toProjectItem(project),
						previous: savedProject ? toProjectItem(savedProject) : null,
						undone: false,
					});
					saveProject(project);
				},
				onError: () => {
					setMessages(prev => prev.filter(message => message.id !== userMessageId));
					setInput(text);
				},
				onSettled: () => {
					busyRef.current = false;
				},
			},
		);
	};

	const approveItem = () => {
		if (!activeInterview?.pending || !itemToSave || busyRef.current || input.trim()) return;
		busyRef.current = true;
		const advance = () =>
			submitMessage(
				{
					message: 'Item saved',
					transcribe,
					question: messages.at(-1)?.text ?? '',
					interview: {
						state: activeInterview.state,
						action: 'confirm',
						path: itemToSave.path,
						current_section: currentSection,
					},
				},
				{
					onSuccess: response => {
						if (response.status !== 'interview') return addReply(response.reply);
						acceptInterview(response);
						addInterviewReply(response);
					},
					onSettled: () => {
						busyRef.current = false;
					},
				},
			);
		if (itemSaved) {
			advance();
		} else {
			saveItem(itemToSave, {
				onSuccess: () => {
					setItemSaved(true);
					advance();
				},
				onError: () => {
					busyRef.current = false;
				},
			});
		}
	};

	// Kept in projectToCreate until saved, so a failed save can be retried.
	const saveProject = (project: Project) => {
		setProjectToCreate(project);
		const save = savedProject ? updateProject : createProject;
		save(project, {
			onSuccess: saved => {
				setCreatedProject(saved);
				setProjectToCreate(null);
				setInNextStep(true);
				addReply(nextStepQuestion);
			},
		});
	};

	const resizePanel = (width: number) => {
		const layoutWidth = panelRef.current?.parentElement?.clientWidth ?? window.innerWidth;
		setPanelWidth(Math.max(MIN_PANEL_WIDTH, Math.min(width, layoutWidth - MIN_CONTENT_WIDTH)));
	};
	const dragPanelEdge = (event: PointerEvent<HTMLDivElement>) => {
		if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
		resizePanel((panelRef.current?.getBoundingClientRect().right ?? 0) - event.clientX);
	};
	const movePanelEdge = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'ArrowLeft') resizePanel(panelWidth + RESIZE_STEP);
		if (event.key === 'ArrowRight') resizePanel(panelWidth - RESIZE_STEP);
	};

	return (
		<aside
			ref={panelRef}
			aria-label='AI assistant'
			inert={!open}
			style={{ width: open ? panelWidth : 0 }}
			className={`bg-background-default border-background-medium relative overflow-hidden ${
				resizing ? '' : 'transition-[width] duration-300 ease-in-out'
			} ${open ? 'border-l' : ''}`}
		>
			<div
				role='separator'
				aria-orientation='vertical'
				aria-label='Resize chat'
				aria-valuenow={panelWidth}
				tabIndex={0}
				onPointerDown={event => {
					event.currentTarget.setPointerCapture(event.pointerId);
					setResizing(true);
				}}
				onPointerMove={dragPanelEdge}
				onPointerUp={() => setResizing(false)}
				onPointerCancel={() => setResizing(false)}
				onKeyDown={movePanelEdge}
				className='absolute inset-y-0 left-0 z-10 w-1 cursor-col-resize touch-none hover:bg-(--eds-border-non-interactive-neutral-emphasis) focus-visible:bg-(--eds-border-non-interactive-accent-emphasis)'
			/>
			<div className='flex h-full flex-col' style={{ width: panelWidth }}>
				<div className='border-background-medium flex items-center justify-between border-b px-4 py-2'>
					<h2 className='text-base font-medium'>AI assistant</h2>
					<div className='flex items-center gap-1'>
						<Switch
							label='Transcription'
							className='w-max!'
							checked={transcribe}
							onChange={() => setTranscribe(on => !on)}
							title='Record this chat so it can be reviewed later'
						/>
						<Button variant='ghost_icon' onClick={onClose} aria-label='Close chat'>
							<Icon data={close} />
						</Button>
					</div>
				</div>
				<div className='flex flex-1 flex-col gap-3 overflow-y-auto p-4'>
					{pageProjectId && (projectsLoading || !contextReady) && (
						<p role='status' className='text-sm'>
							Loading the saved project information for chat...
						</p>
					)}
					{pageProjectId &&
						(projectsFailed ||
							(!projectsLoading && !savedProject) ||
							contextFailed) && (
							<div role='alert' className='flex flex-col items-start gap-2 text-sm'>
								<p>
									Could not load this project&apos;s chat context. Please retry.
								</p>
								<Button
									onClick={() => {
										void retryProjects();
										retryContext();
									}}
								>
									Retry loading project
								</Button>
							</div>
						)}
					{!currentSection && isLoadingOpeningQuestion && (
						<p role='status' className='text-sm opacity-60'>
							Loading the opening question...
						</p>
					)}
					{!currentSection && openingQuestionFailed && (
						<div className='flex flex-col items-start gap-2'>
							<p role='alert' className='text-sm'>
								Could not load the opening question. Make sure the local Python API
								is running on port 8000, then try again.
							</p>
							<Button
								onClick={() => void retryOpeningQuestion()}
								disabled={isLoadingOpeningQuestion}
							>
								Try again
							</Button>
						</div>
					)}
					{conversation.map(message =>
						message.role === 'user' ? (
							<div
								key={message.id}
								className='bg-background-medium max-w-[85%] self-end rounded-lg px-3 py-2 text-sm whitespace-pre-wrap'
							>
								{message.text}
							</div>
						) : (
							<div
								key={message.id}
								className={`flex flex-col gap-3 self-start text-sm ${message.cards?.length ? 'w-full' : 'max-w-[85%]'}`}
							>
								<FormattedMessage text={message.text} issues={issueReferences} />
								{message.projectCard && (
									<SuggestionCards
										cards={[
											{
												kind: 'project',
												key: 'project',
												item: message.projectCard.item,
												undone: message.projectCard.undone,
												undoable: !!message.projectCard.previous,
											},
										]}
										disabled={isBusy || !savedProject}
										{...projectCardHandlers(message)}
									/>
								)}
								{!!message.cards?.length && (
									<SuggestionCards
										cards={message.cards.map(card => ({
											...card.review,
											key: card.key,
											undone: card.undone,
										}))}
										disabled={isBusy}
										{...cardHandlers(message)}
									/>
								)}
							</div>
						),
					)}
					{isSending && (
						<p role='status' className='text-sm opacity-60'>
							AI is processing your message...
						</p>
					)}
					{cardError && (
						<div role='alert' className='flex flex-col items-start gap-2 text-sm'>
							<p>{cardError}</p>
							{unsavedCards.length > 0 && (
								<Button
									onClick={() => void saveNewCards(unsavedCards)}
									disabled={isBusy}
								>
									Retry saving
								</Button>
							)}
						</div>
					)}
					{sendingFailed && (
						<p role='alert' className='text-sm'>
							{getChatErrorMessage(sendingError)}{' '}
							{itemSaved
								? 'Your item is saved. Click Continue to retry the next question.'
								: 'Your text has been restored.'}
						</p>
					)}
					{activeInterview?.pending && (
						<ChatItemReview
							review={activeInterview.pending}
							saved={itemSaved}
							busy={isBusy}
							hasUnsentInput={!!input.trim()}
							onSave={approveItem}
							error={itemSaveError}
						/>
					)}
					{activeInterview &&
						activeInterview.stage !== 'complete' &&
						activeInterview.can_finish &&
						(!currentSection || currentSection === activeInterview.stage) && (
							<div className='flex flex-wrap gap-2'>
								<Button
									onClick={() => sendMessage(`No more ${activeInterview.stage}`)}
									disabled={isBusy || !!input.trim()}
								>
									{doneLabels[activeInterview.stage]}
								</Button>
								{activeInterview.stage === 'issues' && (
									<Button
										variant='outlined'
										onClick={() =>
											navigate(
												`/project/${activeInterview.state.project_id}/influence-diagram`,
											)
										}
										disabled={isBusy || !!input.trim()}
									>
										Skip strategies - go to Influence Diagram
									</Button>
								)}
							</div>
						)}
					{projectToCreate && (creationFailed || updateFailed) && (
						<div role='alert' className='flex flex-col items-start gap-2 text-sm'>
							<p>
								Could not save the project. Check the Prisma backend connection,
								then try again.
							</p>
							<Button onClick={() => saveProject(projectToCreate)} disabled={isBusy}>
								Retry saving
							</Button>
						</div>
					)}
					{createdProject && (
						<div className='flex flex-col items-start gap-2 text-sm'>
							<p role='status'>Project &quot;{createdProject.name}&quot; is saved.</p>
							{inNextStep && (
								<>
									{contextFailed && (
										<div role='alert'>
											<p>
												Could not load the existing stakeholders,
												objectives, issues and strategies.
											</p>
											<Button onClick={retryContext}>
												Retry loading items
											</Button>
										</div>
									)}
									<Button
										onClick={() =>
											sendMessage('Move to the stakeholder matrix')
										}
										disabled={isBusy || !!input.trim() || !contextReady}
									>
										Move to Stakeholder Matrix
									</Button>
									{input.trim() && (
										<p>
											Send or clear your message before moving to the
											stakeholder matrix.
										</p>
									)}
								</>
							)}
						</div>
					)}
					<div ref={bottomRef} />
				</div>
				<div>
					{showShortcuts && (
						<div className='px-3 pt-3'>
							<ShortcutChoices
								shortcuts={shortcuts}
								disabled={!!input.trim()}
								onSend={sendMessage}
							/>
						</div>
					)}
					<form
						className={`border-background-medium flex items-end gap-2 p-3 ${showShortcuts ? '' : 'border-t'}`}
						onSubmit={e => {
							e.preventDefault();
							sendMessage();
						}}
					>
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
							rows={2}
							disabled={!initialQuestion || chatDisabled}
							placeholder={
								activeInterview?.stage === 'complete'
									? 'Stakeholders, objectives, issues and strategies are complete'
									: currentSection || activeInterview
										? 'What would you like to add or change here?'
										: inNextStep
											? 'Describe a change or say move to the stakeholder matrix...'
											: 'Describe your project...'
							}
							aria-label='Chat message'
							className='border-background-medium bg-background-default min-w-0 flex-1 resize-none rounded border p-2 text-sm'
						/>
						<Button
							type='submit'
							variant='ghost_icon'
							disabled={!input.trim() || chatDisabled || !initialQuestion}
							aria-label='Send message'
						>
							<Icon data={send} />
						</Button>
					</form>
				</div>
			</div>
		</aside>
	);
};
