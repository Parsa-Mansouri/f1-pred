/** Where an unsent pick is kept. Plain module so server pages can build the key too. */
export const draftKey = (playerId: string, weekendId: number, category: string) => `draft:${playerId}:${weekendId}:${category}`;
