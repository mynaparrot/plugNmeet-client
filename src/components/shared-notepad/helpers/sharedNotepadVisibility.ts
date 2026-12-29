export interface ISharedNotepadFeatureState {
  isAllow?: boolean;
  isActive?: boolean;
  visible?: boolean;
}

export const isSharedNotepadFeatureActive = (features?: ISharedNotepadFeatureState): boolean =>
  !!features?.isAllow && !!features?.isActive;

export const canControlSharedNotepad = ({
  isAiWorkspaceControlled,
  isPresenter,
  isRecorder,
}: {
  isAiWorkspaceControlled: boolean;
  isPresenter?: boolean;
  isRecorder?: boolean;
}): boolean => !isAiWorkspaceControlled && !!isPresenter && !isRecorder;

/**
 * Room visibility wins unless it is the echo of our own in-flight request.
 * Returns `active: null` when the local open state must not change.
 */
export const reconcileSharedNotepadVisibility = ({
  isNotepadEnabled,
  isNotepadVisibleByPresenter,
  pendingValue,
}: {
  isNotepadEnabled: boolean;
  isNotepadVisibleByPresenter: boolean;
  pendingValue: boolean | null;
}): { active: boolean | null } => {
  if (!isNotepadEnabled) {
    return { active: null };
  }
  if (pendingValue !== null && pendingValue === isNotepadVisibleByPresenter) {
    return { active: null };
  }
  return { active: isNotepadVisibleByPresenter };
};

export const shouldSendSharedNotepadVisibilityRequest = ({
  isNotepadActive,
  canControl,
  isActiveSharedNotePad,
  isVisibleByPresenter,
}: {
  isNotepadActive: boolean;
  canControl: boolean;
  isActiveSharedNotePad: boolean;
  isVisibleByPresenter: boolean;
}): boolean => isNotepadActive && canControl && isActiveSharedNotePad !== isVisibleByPresenter;
