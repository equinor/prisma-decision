// The page path of each section the chat can work on.
export const chatSectionPaths = {
	stakeholders: 'stakeholder-matrix',
	objectives: 'objectives',
	issues: 'issues',
	strategies: 'strategies',
	influence_diagram: 'influence-diagram',
} as const;

export type ChatSection = keyof typeof chatSectionPaths;

export const getChatPageContext = (pathname: string) => {
	const [, root, projectId, section] = pathname.replace(/\/+/g, '/').split('/');
	const currentSection = (Object.keys(chatSectionPaths) as ChatSection[]).find(
		key => chatSectionPaths[key] === section,
	);
	return {
		projectId: root === 'project' ? projectId : undefined,
		currentSection: root === 'project' ? currentSection : undefined,
	};
};
