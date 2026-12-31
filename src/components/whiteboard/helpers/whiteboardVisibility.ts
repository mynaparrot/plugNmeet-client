export const canControlWhiteboard = ({
  isAiWorkspaceControlled,
  isAdmin,
  isPresenter,
  isRecorder,
}: {
  isAiWorkspaceControlled: boolean;
  isAdmin?: boolean;
  isPresenter?: boolean;
  isRecorder?: boolean;
}): boolean => !isAiWorkspaceControlled && !!isAdmin && !!isPresenter && !isRecorder;

/**
 * Room visibility wins unless it is the echo of our own in-flight request.
 * Returns `active: null` when the local open state must not change.
 */
export const reconcileWhiteboardVisibility = ({
  allowedWhiteboard,
  isVisible,
  pendingValue,
}: {
  allowedWhiteboard?: boolean;
  isVisible?: boolean;
  pendingValue: boolean | null;
}): { active: boolean | null } => {
  if (!allowedWhiteboard) {
    return { active: null };
  }
  if (pendingValue !== null && isVisible === pendingValue) {
    return { active: null };
  }
  return { active: !!isVisible };
};

/** Only a controller may change room visibility; everyone else stays local. */
export const shouldSendWhiteboardVisibilityRequest = ({
  allowedWhiteboard,
  canControl,
  isActive,
  isVisible,
}: {
  allowedWhiteboard?: boolean;
  canControl: boolean;
  isActive: boolean;
  isVisible?: boolean;
}): boolean => !!allowedWhiteboard && canControl && isActive !== isVisible;
