import { useMemo } from 'react';
import { useAppSelector } from '../../../store';

export interface IUseVideoLayoutParams {
  hasScreenShareSubscribers: boolean;
  isActiveWhiteboard: boolean;
  isActiveExternalMediaPlayer: boolean;
  isActiveDisplayExternalLink: boolean;
  isActiveCentralNotepad?: boolean;
  hasVideoSubscribers: boolean;
}

export const useVideoLayout = ({
  hasScreenShareSubscribers,
  isActiveWhiteboard,
  isActiveExternalMediaPlayer,
  isActiveDisplayExternalLink,
  isActiveCentralNotepad,
  hasVideoSubscribers,
}: IUseVideoLayoutParams) => {
  const pinCamUserId = useAppSelector((state) => state.roomSettings.pinCamUserId);

  const showVerticalVideoView = useMemo(
    () =>
      hasScreenShareSubscribers ||
      isActiveWhiteboard ||
      isActiveExternalMediaPlayer ||
      isActiveDisplayExternalLink ||
      !!isActiveCentralNotepad,
    [
      hasScreenShareSubscribers,
      isActiveWhiteboard,
      isActiveExternalMediaPlayer,
      isActiveDisplayExternalLink,
      isActiveCentralNotepad,
    ],
  );

  const showVideoElms = useMemo(() => hasVideoSubscribers, [hasVideoSubscribers]);

  return { showVerticalVideoView, showVideoElms, pinCamUserId };
};
