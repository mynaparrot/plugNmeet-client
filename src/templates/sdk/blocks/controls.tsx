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

export const MicIcon = () => {
  const block = useBlockState('microphone');
  return block.allowed ? <MicrophoneIcon /> : null;
};

export const WebcamIcon = () => {
  const block = useBlockState('webcam');
  return block.allowed ? <WebcamIconComponent /> : null;
};

export const ScreenShareIcon = () => {
  const block = useBlockState('screenShareControl');
  return block.allowed ? <ScreenshareIcon /> : null;
};

export const WhiteboardIcon = () => {
  const block = useBlockState('whiteboardControl');
  return block.allowed ? <WhiteboardIconComponent /> : null;
};

export const ReactionsIcon = () => {
  const block = useBlockState('reactions');
  return block.allowed ? <ReactionsIconComponent /> : null;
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

export const RecordingIcon = () => {
  const block = useBlockState('recording');
  return block.allowed ? <RecordingIconComponent /> : null;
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
