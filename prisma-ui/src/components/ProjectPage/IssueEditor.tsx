import { ReactNode } from 'react';
import { Navigate, useMatch, useSearchParams } from 'react-router';
import { useSelectedProjectIssues } from '../../hooks/useSelectedProjectIssues';
import { EditIssueSheet } from '../common/EditIssueSheet/EditIssueSheet';
import { OpenIssueEditorContext } from './useOpenIssueEditor';

export const IssueEditor = ({ children }: { children: ReactNode }) => {
	const [params, setParams] = useSearchParams();
	const issueId = params.get('editIssue');

	const openIssueEditor = (id: string) => {
		if (id === issueId) return;
		const next = new URLSearchParams(params);
		next.set('editIssue', id);
		setParams(next, { preventScrollReset: true });
	};

	return (
		<OpenIssueEditorContext value={openIssueEditor}>
			{children}
			{issueId !== null && <ActiveIssueEditor issueId={issueId} />}
		</OpenIssueEditorContext>
	);
};

const ActiveIssueEditor = ({ issueId }: { issueId: string }) => {
	const [params, setParams] = useSearchParams();
	const view = useMatch('/project/:projectId/:view/*')?.params.view;
	const issues = useSelectedProjectIssues();
	const issue = issues.find(issue => issue.id === issueId);
	const closedParams = new URLSearchParams(params);
	closedParams.delete('editIssue');

	if (!issue || (view === 'influence-diagram' && issue.boundary === 'out')) {
		return <Navigate replace to={{ search: closedParams.toString() }} />;
	}

	return (
		<EditIssueSheet
			open
			issue={issue}
			dialog={view === 'issues' || view === 'strategies'}
			onClose={() => setParams(closedParams, { preventScrollReset: true })}
		/>
	);
};
