import { createContext, use } from 'react';
import { SheetView } from '../../../common/EditIssueSheet/useIssueSheetTable';

type OpenShapeSheet = (issueId: string, view?: SheetView) => void;

/** Opens the diagram's shared Issue sheet in Shape view, on Details unless a view is given; null outside it */
export const ShapeSheetContext = createContext<OpenShapeSheet | null>(null);

export const useOpenShapeSheet = () => use(ShapeSheetContext);
