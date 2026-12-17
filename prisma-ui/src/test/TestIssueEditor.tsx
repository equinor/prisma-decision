import { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { IssueEditor } from '../components/ProjectPage/IssueEditor';
import { useSelectedProject } from '../components/ProjectPage/ProjectContext';

export const TestIssueEditor = ({
	children,
	path = 'issues',
}: {
	children: ReactNode;
	path?: string;
}) => {
	const project = useSelectedProject();
	return (
		<MemoryRouter initialEntries={[`/project/${project.id}/${path}`]}>
			<IssueEditor>{children}</IssueEditor>
		</MemoryRouter>
	);
};
