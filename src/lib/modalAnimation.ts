// Shared animation constants for modal dialogs, so every modal in the app
// opens and closes the same way.

export const MODAL_ANIMATION = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
};

export const MODAL_ANIMATION_MOBILE = {
  initial: { opacity: 0, scale: 1 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 1 },
};

export const MODAL_TRANSITION = {
  duration: 0.2,
  ease: 'easeOut' as const,
};

export const MODAL_OVERLAY_TRANSITION = {
  duration: 0.2,
};
