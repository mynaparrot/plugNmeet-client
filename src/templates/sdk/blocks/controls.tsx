import type { ReactNode } from 'react';

import { useAppSelector } from '../../../store';
import { useBlockState } from '../useBlockState';
import MicrophoneIcon from '../../../components/footer/icons/microphone';
import WebcamIconComponent from '../../../components/footer/icons/webcam';
import ScreenshareIcon from '../../../components/footer/icons/screenshare';
import WhiteboardIconComponent from '../../../components/footer/icons/whiteboard';
import ReactionsIconComponent from '../../../components/footer/icons/reactions';
import SharedNotePadIcon from '../../../components/footer/icons/sharedNotePad';
import PollsIconComponent from '../../../components/footer/icons/polls';
import BreakoutRoomsIcon from '../../../components/footer/icons/breakoutRooms';
import Translation from '../../../components/footer/icons/translation';
import RecordingIconComponent from '../../../components/footer/icons/recording';
import InsightsAiTextChatIcon from '../../../components/footer/icons/insightAiTextChat';
import ParticipantIcon from '../../../components/footer/icons/participant';
import ChatIconComponent from '../../../components/footer/icons/chat';
import MenusIcon from '../../../components/footer/icons/menus';
import EndMeetingButton from '../../../components/footer/icons/endMeeting';

export interface MediaControlProps {
  /** Opt-in menu direction for top-header controls; default opens upward like the footer. */
  menuPlacement?: 'top' | 'bottom';
}

export interface ScreenShareControlProps {
  /** Keep the direct control visible below md for header layouts. */
  showOnCompact?: boolean;
}

export interface ReactionsControlProps {
  /** Opt-in popover direction for top-header controls; default opens upward like the footer. */
  placement?: 'top' | 'bottom';
}

export interface RecordingControlProps {
  /** Opt-in record circle glyph for header placements; default keeps the REC wordmark. */
  recordSymbol?: boolean;
}

export const MicIcon = ({ menuPlacement }: MediaControlProps) => {
  const block = useBlockState('microphone');
  return block.allowed ? <MicrophoneIcon menuPlacement={menuPlacement} /> : null;
};

export const WebcamIcon = ({ menuPlacement }: MediaControlProps) => {
  const block = useBlockState('webcam');
  return block.allowed ? <WebcamIconComponent menuPlacement={menuPlacement} /> : null;
};

export const ScreenShareIcon = ({ showOnCompact }: ScreenShareControlProps) => {
  const block = useBlockState('screenShareControl');
  return block.allowed ? <ScreenshareIcon showOnCompact={showOnCompact} /> : null;
};

export const WhiteboardIcon = () => {
  const block = useBlockState('whiteboardControl');
  return block.allowed ? <WhiteboardIconComponent /> : null;
};

export const ReactionsIcon = ({ placement }: ReactionsControlProps) => {
  const block = useBlockState('reactions');
  return block.allowed ? <ReactionsIconComponent placement={placement} /> : null;
};

export const NotepadIcon = () => {
  const block = useBlockState('notepadControl');
  return block.allowed ? <SharedNotePadIcon /> : null;
};

export const PollsIcon = () => {
  const block = useBlockState('pollsControl');
  return block.allowed ? <PollsIconComponent /> : null;
};

export const BreakoutIcon = () => {
  const block = useBlockState('breakoutControl');
  return block.allowed ? <BreakoutRoomsIcon /> : null;
};

export const TranslationIcon = () => {
  const block = useBlockState('translation');
  return block.allowed ? <Translation /> : null;
};

export const RecordingIcon = ({ recordSymbol }: RecordingControlProps) => {
  const block = useBlockState('recording');
  return block.allowed ? <RecordingIconComponent recordSymbol={recordSymbol} /> : null;
};

export const InsightsAiChatIcon = () => {
  const block = useBlockState('insightsAiChatControl');
  return block.allowed ? <InsightsAiTextChatIcon /> : null;
};

export const ParticipantsIcon = () => {
  const block = useBlockState('participantsToggle');
  return block.allowed ? <ParticipantIcon /> : null;
};

export const ChatIcon = () => {
  const block = useBlockState('chatToggle');
  return block.allowed ? <ChatIconComponent /> : null;
};

export const MoreMenuIcon = ({ extraItems }: { extraItems?: ReactNode }) => {
  const block = useBlockState('moreMenu');
  const isAdmin = useAppSelector((state) => !!state.session.currentUser?.metadata?.isAdmin);
  return block.allowed ? <MenusIcon isAdmin={isAdmin} extraItems={extraItems} /> : null;
};

export const LeaveButton = () => {
  const block = useBlockState('leave');
  return block.allowed ? <EndMeetingButton /> : null;
};
