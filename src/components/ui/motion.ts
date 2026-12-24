/** Shared springs. Bounce is reserved for release after a drag. */
export const SPRING = { type: "spring", bounce: 0, visualDuration: 0.28 } as const;
/** Reduced motion replaces movement with this. */
export const FADE = { duration: 0.15 } as const;
