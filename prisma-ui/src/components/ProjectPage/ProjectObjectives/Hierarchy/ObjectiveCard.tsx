import { Icon } from '@equinor/eds-core-react';
import { Button } from '@equinor/eds-core-react/next';
import { add, chevron_down, chevron_up, close, link } from '@equinor/eds-icons';
import { Handle, Node, NodeProps, Position, useConnection } from '@xyflow/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { useSelectedProjectObjectiveEdges } from '../../../../hooks/useSelectedProjectObjectiveEdges';
import { useSelectedProjectObjectives } from '../../../../hooks/useSelectedProjectObjectives';
import { cn } from '../../../../utils/cn';
import {
	canLink,
	getEdgesOf,
	getLinkedObjectives,
	LinkDirection,
	linkDirectionLabel,
	linkTargetType,
	objectiveTypeLabel,
} from '../../../../utils/objectiveHierarchy';
import { Objective } from '../../../../validators';
import { DeleteObjectiveDialog } from '../DeleteObjectiveDialog';
import {
	editingObjectiveIdAtom,
	hoveredObjectiveIdAtom,
	linkMenuAtom,
	openCardAtom,
	toggleCardAtom,
} from './hierarchyAtoms';
import { ObjectiveTypeIcon } from './ObjectiveTypeIcon';
import { useObjectiveLinking } from './useObjectiveLinking';

export type ObjectiveCardData = {
	objective: Objective;
	variant: 'diagram' | 'tree';
	width: number;
	previewType?: Objective['type'];
};
export type ObjectiveCardNode = Node<ObjectiveCardData, Objective['type']>;

export const objectiveCardTitle = 'objective-card-title';

const directions: LinkDirection[] = ['contributesTo', 'supportedBy'];

const handlePositions = {
	diagram: { contributesTo: Position.Left, supportedBy: Position.Right },
	tree: { contributesTo: Position.Top, supportedBy: Position.Bottom },
};

const linkButtonLabel = (objective: Objective, direction: LinkDirection) =>
	`Link ${objectiveTypeLabel(linkTargetType(objective.type, direction)!).toLowerCase()} objective`;

export const ObjectiveCard = ({
	data: { objective, variant, width, previewType },
}: NodeProps<ObjectiveCardNode>) => {
	const { selectedObjectives } = useSelectedProjectObjectives();
	const { selectedObjectiveEdges } = useSelectedProjectObjectiveEdges();
	const openCard = useAtomValue(openCardAtom);
	const toggleCard = useSetAtom(toggleCardAtom);
	const setHoveredObjectiveId = useSetAtom(hoveredObjectiveIdAtom);
	const setLinkMenu = useSetAtom(linkMenuAtom);
	const connection = useConnection();

	const isOpen = variant === 'diagram' && openCard?.id === objective.id;
	const showContent = isOpen && openCard.showContent;
	const showLinks = isOpen && openCard.showLinks;
	const linkCount = getEdgesOf(selectedObjectiveEdges, objective.id).length;
	const connectingFrom = connection.inProgress
		? selectedObjectives.find(item => item.id === connection.fromNode.id)
		: undefined;
	const isLinkTarget =
		!!connectingFrom && canLink(selectedObjectiveEdges, connectingFrom, objective);
	const isFaded = !!connectingFrom && connectingFrom.id !== objective.id && !isLinkTarget;

	return (
		<div
			role='group'
			aria-label={objective.name}
			style={{ width }}
			className={cn(
				'group shadow-raised relative rounded-sm text-sm font-medium text-(--eds-color-text-strong) outline-2 transition-[opacity,outline-color] [&_button_svg]:mx-0! [&_button_svg]:size-4!',
				isLinkTarget
					? 'bg-(--eds-color-bg-accent-canvas) outline-(--eds-color-border-accent-medium) outline-dashed'
					: 'bg-(--eds-color-bg-floating) outline-transparent',
				(isOpen || connectingFrom?.id === objective.id) &&
					!isLinkTarget &&
					'outline-(--eds-color-border-accent-strong)',
				!isOpen && !connectingFrom && 'hover:outline-primary-resting/40',
				isFaded && 'opacity-40',
			)}
			onMouseEnter={() => setHoveredObjectiveId(objective.id)}
			onMouseLeave={() => setHoveredObjectiveId(null)}
		>
			<div
				className={cn(
					'flex h-10 items-center gap-2 pl-2',
					variant === 'diagram' ? `${objectiveCardTitle} cursor-pointer pr-2` : 'pr-3',
				)}
			>
				<ObjectiveTypeIcon type={previewType ?? objective.type} />
				<span className='min-w-0 flex-1 truncate' title={objective.name}>
					{objective.name}
				</span>
				{variant === 'diagram' && (
					<>
						<Button
							variant='ghost'
							size='small'
							aria-label={`${linkCount} links`}
							aria-expanded={showLinks}
							className={cn(
								'nodrag gap-2! px-2!',
								showLinks && 'bg-(--eds-color-bg-accent-fill-muted-default)!',
							)}
							onClick={() => toggleCard(objective.id, 'showLinks')}
						>
							<Icon
								data={link}
								size={16}
								className='text-(--eds-color-text-neutral-subtle)!'
							/>
							{linkCount}
						</Button>
						<Button
							icon
							variant='ghost'
							size='small'
							className='nodrag'
							aria-label='Objective details'
							aria-expanded={showContent}
							onClick={() => toggleCard(objective.id, 'showContent')}
						>
							<Icon data={showContent ? chevron_up : chevron_down} size={16} />
						</Button>
					</>
				)}
			</div>
			{isOpen && (
				<ObjectiveCardDetails
					objective={objective}
					showContent={showContent}
					showLinks={showLinks}
				/>
			)}
			{directions
				.filter(direction => linkTargetType(objective.type, direction))
				.map(direction => (
					<Handle
						key={direction}
						id={direction}
						type={direction === 'supportedBy' ? 'source' : 'target'}
						position={handlePositions[variant][direction]}
						style={variant === 'diagram' ? { top: 20 } : undefined}
						role='button'
						aria-label={`${linkDirectionLabel(direction)}: ${linkButtonLabel(objective, direction)}`}
						className={cn(
							'bg-background-default! border-primary-resting! text-primary-resting flex! size-5! items-center justify-center rounded-full! border! opacity-0 transition-opacity group-hover:opacity-100',
							(connectingFrom?.id === objective.id || isLinkTarget) && 'opacity-100',
						)}
						onClick={event =>
							setLinkMenu({
								objectiveId: objective.id,
								direction,
								anchor: event.currentTarget,
							})
						}
					>
						<Icon data={add} size={16} className='pointer-events-none' />
					</Handle>
				))}
		</div>
	);
};

const ObjectiveCardDetails = ({
	objective,
	showContent,
	showLinks,
}: {
	objective: Objective;
	showContent: boolean;
	showLinks: boolean;
}) => {
	const { selectedObjectives } = useSelectedProjectObjectives();
	const { unlink, edges } = useObjectiveLinking();
	const setLinkMenu = useSetAtom(linkMenuAtom);
	const setEditingObjectiveId = useSetAtom(editingObjectiveIdAtom);

	return (
		<div className='nodrag flex cursor-default flex-col gap-4 p-4'>
			{showContent && (
				<p className='leading-4 whitespace-pre-wrap'>{objective.description}</p>
			)}
			{showLinks && (
				<div className='flex flex-col gap-4 rounded-sm bg-(--eds-color-bg-neutral-canvas) p-2'>
					{directions
						.filter(direction => linkTargetType(objective.type, direction))
						.map(direction => (
							<section
								key={direction}
								aria-label={linkDirectionLabel(direction)}
								className='flex flex-col gap-1.5'
							>
								<h4 className='text-xs font-medium tracking-[0.04em] text-(--eds-color-text-subtle) uppercase'>
									{linkDirectionLabel(direction)}
								</h4>
								{getLinkedObjectives(
									objective,
									direction,
									selectedObjectives,
									edges,
								).map(linked => (
									<div key={linked.edge.id} className='flex items-center gap-1'>
										<div className='flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-(--eds-color-border-neutral-subtle) bg-(--eds-color-bg-floating) py-2 pr-3 pl-2'>
											<ObjectiveTypeIcon type={linked.objective.type} />
											<span className='truncate'>
												{linked.objective.name}
											</span>
										</div>
										<Button
											icon
											size='small'
											variant='ghost'
											aria-label={`Unlink ${linked.objective.name}`}
											onClick={() => unlink([linked.edge.id])}
										>
											<Icon data={close} size={16} />
										</Button>
									</div>
								))}
								<Button
									variant='ghost'
									size='small'
									className='gap-2! self-start px-2!'
									onClick={event =>
										setLinkMenu({
											objectiveId: objective.id,
											direction,
											anchor: event.currentTarget,
										})
									}
								>
									<Icon
										data={link}
										size={16}
										className='text-(--eds-color-text-neutral-subtle)!'
									/>
									{linkButtonLabel(objective, direction)}
								</Button>
							</section>
						))}
				</div>
			)}
			{showContent && (
				<div className='flex items-center justify-between'>
					<DeleteObjectiveDialog objective={objective} label='Delete' />
					<Button
						variant='secondary'
						className='px-3!'
						onClick={() => setEditingObjectiveId(objective.id)}
					>
						Edit
					</Button>
				</div>
			)}
		</div>
	);
};
