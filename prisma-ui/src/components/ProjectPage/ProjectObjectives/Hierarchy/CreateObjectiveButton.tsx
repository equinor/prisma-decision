import { Button, Icon } from '@equinor/eds-core-react/next';
import { add } from '@equinor/eds-icons';
import { useState } from 'react';
import { ObjectiveFormDialog } from './ObjectiveFormDialog';

export const CreateObjectiveButton = () => {
	const [isOpen, setIsOpen] = useState(false);
	return (
		<>
			<Button variant='secondary' onClick={() => setIsOpen(true)}>
				<Icon data={add} />
				Create Objective
			</Button>
			{isOpen && <ObjectiveFormDialog onClose={() => setIsOpen(false)} />}
		</>
	);
};
