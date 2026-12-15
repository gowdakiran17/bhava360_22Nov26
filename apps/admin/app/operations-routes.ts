export const operationScreens = ['native', 'remedies', 'notifications', 'payments', 'requests', 'staff'] as const;
export type OperationScreen = typeof operationScreens[number];
