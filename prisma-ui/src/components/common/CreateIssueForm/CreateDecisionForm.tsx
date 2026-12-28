import { IssueForm } from '../IssueForm/IssueForm';

export const CreateDecisionForm = () => (
	<>
		<h3 className='text-lg font-semibold'>Decision Details</h3>
		<IssueForm.DecisionType />
		<IssueForm.Options />
	</>
);
