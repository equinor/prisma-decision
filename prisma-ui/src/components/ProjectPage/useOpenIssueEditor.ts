import { createContext, use } from 'react';

export const OpenIssueEditorContext = createContext<(issueId: string) => void>(() => {
	throw new Error('Opening an Issue requires an IssueEditor');
});

export const useOpenIssueEditor = () => use(OpenIssueEditorContext);
