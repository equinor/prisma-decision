import { Button, Icon, Table } from '@equinor/eds-core-react';
import { tag_relations, view_column, view_list } from '@equinor/eds-icons';
import { useLocalStorage } from '@uidotdev/usehooks';
import { useSelectedProjectObjectives } from '../../../hooks/useSelectedProjectObjectives';
import { LoadingSpinner } from '../../common/LoadingSpinner';
import { useSelectedProject } from '../ProjectContext';
import { CreateObjective } from './CreateObjective';
import { CreateObjectiveButton } from './Hierarchy/CreateObjectiveButton';
import { ObjectiveHierarchy } from './Hierarchy/ObjectiveHierarchy';
import { ObjectiveRow } from './ObjectiveRow';

const views = [
	{ value: 'list', label: 'List view', icon: view_list },
	{ value: 'diagram', label: 'Columns view', icon: view_column },
	{ value: 'tree', label: 'Tree view', icon: tag_relations },
] as const;

export const ProjectObjectives = () => {
	const selectedProject = useSelectedProject();
	const { selectedObjectives, isLoading } = useSelectedProjectObjectives();
	const [storedView, setView] = useLocalStorage('objectivesView', 'list');
	const view = storedView === 'hierarchy' ? 'diagram' : storedView;
	const selectedIndex = Math.max(
		0,
		views.findIndex(option => option.value === view),
	);
	const selectedView = views[selectedIndex].value;

	if (isLoading) return <LoadingSpinner />;
	return (
		<div className='flex flex-col gap-4'>
			<div className='grid w-full grid-cols-[1fr_auto] items-center justify-between gap-2'>
				<h1 className='truncate text-3xl font-bold'>{selectedProject.name}</h1>
				<div className='flex items-center gap-4'>
					{selectedView !== 'list' && <CreateObjectiveButton />}
					<Button.Toggle
						aria-label='Objectives view'
						selectedIndexes={[selectedIndex]}
						className='h-12 items-center'
					>
						{views.map(({ value, label, icon }) => (
							<Button
								key={value}
								aria-label={label}
								className='w-12 px-0!'
								onClick={() => setView(value)}
							>
								<Icon data={icon} size={24} />
							</Button>
						))}
					</Button.Toggle>
				</div>
			</div>
			<div
				className='bg-background-default shadow-tile flex w-full flex-col
            	items-start gap-4 rounded-sm p-4'
			>
				{selectedView === 'list' && (
					<div className='grid w-full items-center gap-4 text-start xl:grid-cols-[auto_1fr]'>
						<div className='flex gap-2'>
							<h2 className='text-2xl font-semibold'>Objectives</h2>
							<span className='bg-background-light flex w-8 items-center justify-center rounded-full'>
								{selectedObjectives?.length ?? 0}
							</span>
						</div>
						<CreateObjective key={selectedProject.id} />
					</div>
				)}
				{selectedView !== 'list' && <ObjectiveHierarchy view={selectedView} />}
				{selectedView === 'list' && selectedObjectives.length > 0 && (
					<div className='outline-background-medium w-full overflow-x-auto overflow-y-hidden rounded-sm outline-1'>
						<Table className='w-full' aria-label='Objectives'>
							<Table.Head>
								<Table.Row>
									<Table.Cell className='w-21 pl-1!'></Table.Cell>
									<Table.Cell className='min-w-40'>Name</Table.Cell>
									<Table.Cell className='min-w-96'>Description</Table.Cell>
									<Table.Cell className='w-30'>Type</Table.Cell>
									<Table.Cell className='w-34 whitespace-nowrap'>
										Date Created
									</Table.Cell>
									<Table.Cell className='w-34 whitespace-nowrap'>
										Date Updated
									</Table.Cell>
								</Table.Row>
							</Table.Head>
							<Table.Body>
								{selectedObjectives.map((objective, index) => (
									<ObjectiveRow
										key={objective.id + index}
										objective={objective}
									/>
								))}
							</Table.Body>
						</Table>
					</div>
				)}
			</div>
		</div>
	);
};
