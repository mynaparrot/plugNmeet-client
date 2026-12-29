import { useNotepadController } from '../../components/shared-notepad/useNotepadController';
import { useWhiteboardController } from '../../components/whiteboard/helpers/hooks/useWhiteboardController';
import { useRoomEntryEffects } from '../hooks/useRoomEntryEffects';
import { useStageCoordinator } from './useStageCoordinator';

export const RoomEntryEffects = () => {
  useRoomEntryEffects();
  return null;
};

const CoreControllers = () => {
  useNotepadController();
  useWhiteboardController();
  useStageCoordinator();
  return null;
};

export default CoreControllers;
