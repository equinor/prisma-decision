import { Node } from '@xyflow/react';
import { InfluenceNode, WhiteboardNode } from './validators';

export type ReactFlowInfluenceNode = Node<InfluenceNode & { stateUtilityParentId?: string }>;
export type ReactFlowWhiteboardNode = Node<WhiteboardNode>;
