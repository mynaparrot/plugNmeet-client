import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BreakoutRoom,
  BreakoutRoomSchema,
  CreateBreakoutRoomsReq,
  CreateBreakoutRoomsReqSchema,
} from 'plugnmeet-protocol-js';
import { create } from '@bufbuild/protobuf';

import RoomNumberSelector from './roomNumberSelector';
import DndRoomBox from './dndRoomBox';
import { store, useAppDispatch, useAppSelector } from '../../../store';
import { RoomType, UserType } from './types';
import { BreakoutRoomMessage } from '..';
import {
  participantsSelector,
  selectBasicParticipants,
} from '../../../store/slices/participantSlice';
import useStorePreviousInt from '../../../helpers/hooks/useStorePreviousInt';
import { updateBreakoutRoomDroppedUser } from '../../../store/slices/breakoutRoomSlice';
import { buildWhiteboardShare, useWhiteboardShareState } from './useWhiteboardShareState';
import { mergeUsersWithPreassigned, usePreassignedRooms } from './usePreassignedRooms';
import WhiteboardShareSection from './whiteboardShareSection';
import NotepadShareSection from './notepadShareSection';
import PollsShareSection from './pollsShareSection';

interface IFromElemsProps {
  createBreakoutRooms: (req: CreateBreakoutRoomsReq) => void;
  isLoading: boolean;
  setMessage: (message: BreakoutRoomMessage | null) => void;
}

const FromElems = ({ createBreakoutRooms, isLoading, setMessage }: IFromElemsProps) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const participants = useAppSelector(selectBasicParticipants);
  const droppedUser = useAppSelector((state) => state.breakoutRoom.droppedUser);

  const isWhiteboardEnabled = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures?.isAllow,
  );
  const isNotepadEnabled = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures?.isAllow,
  );
  const isPollsEnabled = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.pollsFeatures?.isAllow,
  );

  // 1-on-1 AI rooms are only offered when the parent room hosts the AI agent.
  const aiAgentFeatures = useMemo(
    () =>
      store.getState().session.currentRoom.metadata?.roomFeatures?.insightsFeatures
        ?.aiAgentFeatures,
    [],
  );

  // Whiteboard share state (selectors + default-checked + resync + builder).
  const {
    currentWhiteboardOfficeFileId,
    whiteboardTotalPages,
    whiteboardCurrentPage,
    hasWhiteboardFile,
    allWhiteboardPages,
    shareWhiteboard,
    setShareWhiteboard,
    selectedWhiteboardPages,
    setSelectedWhiteboardPages,
    toggleWhiteboardPage,
    whiteboardPagesSelected,
    contentShareDisabled,
  } = useWhiteboardShareState();

  const [shareNotepad, setShareNotepad] = useState<boolean>(false);
  const [sharePolls, setSharePolls] = useState<boolean>(false);
  const [sharePollIds, setSharePollIds] = useState<string[]>([]);

  // Pre-assignments (sent by the createRoom API) are captured once when the
  // form opens and turned into the initial values below.
  const {
    preassignedUsers,
    initialTotalRooms,
    initialCustomTitles,
    initialUsers,
    initialAllowReturnToMainRoom,
    initialAllowSelfSelect,
  } = usePreassignedRooms(participants);

  const [totalRooms, setTotalRooms] = useState<number>(initialTotalRooms);
  const preTotalRooms = useStorePreviousInt(totalRooms);
  const [roomDuration, setRoomDuration] = useState<number>(15);
  const [welcomeMsg, setWelcomeMsg] = useState<string>(
    () => store.getState().session.currentRoom.metadata?.welcomeMessage ?? '',
  );
  const [allowReturnToMainRoom, setAllowReturnToMainRoom] = useState<boolean>(
    initialAllowReturnToMainRoom,
  );
  const [allowSelfSelect, setAllowSelfSelect] = useState<boolean>(initialAllowSelfSelect);
  const [enableAiAgent, setEnableAiAgent] = useState<boolean>(false);
  const [globalAiContext, setGlobalAiContext] = useState<string>('');
  const [roomAiContexts, setRoomAiContexts] = useState<Record<number, string>>({});
  const [customTitles, setCustomTitles] = useState<Record<number, string>>(initialCustomTitles);
  const [users, setUsers] = useState<Array<UserType>>(initialUsers);

  const isAiAgentAllowed = !!aiAgentFeatures?.isAllow;
  // Manually created 1-on-1 AI rooms are regular breakout rooms: the number of
  // rooms is governed by breakoutRoomFeatures.allowedNumberRooms, not by the
  // auto-session limits (those only apply to per-user session modes).

  // we'll clean during unmount
  useEffect(() => {
    return () => {
      dispatch(
        updateBreakoutRoomDroppedUser({
          id: '',
          roomId: 0,
        }),
      );
    };
  }, [dispatch]);

  useEffect(() => {
    // Sync users state with participants from the store
    setUsers(mergeUsersWithPreassigned(participants, users, preassignedUsers));
    // eslint-disable-next-line react-hooks/exhaustive-deps, react/exhaustive-effect-dependencies
  }, [participants]);

  // if room number decreases then we'll reset otherwise user will be missing
  useEffect(() => {
    if (totalRooms >= preTotalRooms) {
      return;
    }
    // Move users from deleted rooms back to the main room
    setUsers((prevUsers) =>
      prevUsers.map((user) => (user.roomId > totalRooms ? { ...user, roomId: 0 } : user)),
    );
  }, [totalRooms, preTotalRooms]);

  // The learner's handoff summary from the join token's user metadata.
  const getUserPreviousContext = useCallback(
    (userId: string): string =>
      participantsSelector
        .selectById(store.getState(), userId)
        ?.metadata?.previousSessionContext?.trim() ?? '',
    [],
  );

  // Prefills each 1-on-1 room's context with its assigned learner's handoff summary.
  // `assignedRoomId` is refreshed even if the teacher edited the box.
  const syncRoomAiContexts = useCallback(
    (nextUsers: Array<UserType>, assignedRoomId = 0) => {
      setRoomAiContexts((prev) => {
        let changed = false;
        const next = { ...prev };
        nextUsers.forEach((u) => {
          if (u.roomId <= 0) return;
          const hasContext = !!next[u.roomId]?.trim();
          if (hasContext && u.roomId !== assignedRoomId) return;
          const context = getUserPreviousContext(u.id);
          if (next[u.roomId] === context) return;
          changed = true;
          if (context) {
            next[u.roomId] = context;
          } else {
            delete next[u.roomId];
          }
        });
        return changed ? next : prev;
      });
    },
    [getUserPreviousContext],
  );

  const toggleEnableAiAgent = (checked: boolean) => {
    setEnableAiAgent(checked);
    if (checked) {
      // 1-on-1 rooms need an explicit user per room
      setAllowSelfSelect(false);
      // Keep at most one user per room: extra users go back to the main room.
      const seenRooms = new Set<number>();
      const nextUsers = users.map((u) => {
        if (u.roomId > 0) {
          if (seenRooms.has(u.roomId)) {
            return { ...u, roomId: 0 };
          }
          seenRooms.add(u.roomId);
        }
        return u;
      });
      setUsers(nextUsers);
      syncRoomAiContexts(nextUsers);
    }
  };

  const onChangeRoomAiContext = useCallback((roomId: number, value: string) => {
    setRoomAiContexts((prev) => ({ ...prev, [roomId]: value }));
  }, []);

  const roomList = useMemo(() => {
    const generatedRooms: Array<RoomType> = [
      {
        id: 0,
        name: t('breakout-room.main-room'),
      },
    ];
    for (let i = 0; i < totalRooms; i++) {
      generatedRooms.push({
        id: i + 1,
        name: t('breakout-room.new-room', { num: i + 1 }),
      });
    }
    return generatedRooms;
  }, [totalRooms, t]);

  useEffect(() => {
    if (droppedUser.id === '') {
      return;
    }
    // Defensive guard: AI rooms are 1-on-1, so never allow a second user in.
    if (
      enableAiAgent &&
      droppedUser.roomId > 0 &&
      users.some((u) => u.roomId === droppedUser.roomId && u.id !== droppedUser.id)
    ) {
      return;
    }
    const newUsers = users.map((user) =>
      user.id === droppedUser.id ? { ...user, roomId: droppedUser.roomId } : user,
    );

    setUsers(newUsers);
    if (enableAiAgent && droppedUser.roomId > 0) {
      syncRoomAiContexts(newUsers, droppedUser.roomId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps, react/exhaustive-effect-dependencies
  }, [droppedUser]); // users/enableAiAgent are intentionally omitted

  const randomSelection = () => {
    if (!users.length || !roomList.length) {
      return;
    }
    const tmp = [...users];
    const tmpRooms = roomList.filter((r) => r.id !== 0);

    if (enableAiAgent) {
      // 1-on-1 AI rooms: at most one user per room, leftovers stay in the main room.
      for (let i = tmpRooms.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tmpRooms[i], tmpRooms[j]] = [tmpRooms[j], tmpRooms[i]];
      }
      tmp.forEach((u, idx) => {
        u.roomId = idx < tmpRooms.length ? tmpRooms[idx].id : 0;
      });
      setUsers(tmp);
      syncRoomAiContexts(tmp);
      return;
    }

    for (let i = 0; i < tmp.length; i++) {
      const r = Math.floor(Math.random() * tmpRooms.length);
      tmp[i].roomId = tmpRooms[r].id;
    }

    setUsers(tmp);
  };

  const handleStartBreakoutRooms = useCallback(() => {
    if (enableAiAgent) {
      const usersPerRoom = new Map<number, number>();
      users.forEach((u) => {
        if (u.roomId > 0) {
          usersPerRoom.set(u.roomId, (usersPerRoom.get(u.roomId) ?? 0) + 1);
        }
      });
      if ([...usersPerRoom.values()].some((count) => count > 1)) {
        setMessage({ text: t('breakout-room.ai-agent-one-user'), type: 'error' });
        return;
      }
    }

    const tmp: Array<BreakoutRoom> = [];
    roomList.forEach((r) => {
      if (r.id !== 0) {
        const u = users.filter((u) => u.roomId === r.id);
        if (u.length || allowSelfSelect) {
          const roomAiContext = enableAiAgent ? roomAiContexts[r.id]?.trim() : '';
          const room = create(BreakoutRoomSchema, {
            id: `${r.id}`,
            title: customTitles[r.id]?.trim() || r.name,
            users: u,
            duration: String(roomDuration),
            started: false,
            created: String(Date.now()),
            ...(roomAiContext ? { aiAgentContext: roomAiContext } : {}),
          });
          tmp.push(room);
        }
      }
    });

    if (!tmp.length) {
      setMessage({ text: t('breakout-room.need-one-user'), type: 'error' });
      return;
    }

    const whiteboardShare = buildWhiteboardShare({
      enabled: whiteboardPagesSelected,
      fileId: currentWhiteboardOfficeFileId,
      pages: selectedWhiteboardPages,
      currentPage: whiteboardCurrentPage,
    });

    const req = create(CreateBreakoutRoomsReqSchema, {
      duration: String(roomDuration),
      welcomeMsg: welcomeMsg,
      rooms: tmp,
      shareNotepad: shareNotepad && !contentShareDisabled,
      allowReturnToMainRoom: allowReturnToMainRoom,
      allowSelfSelect: allowSelfSelect,
      enableAiAgent: enableAiAgent,
      ...(enableAiAgent && globalAiContext.trim()
        ? { aiAgentContext: globalAiContext.trim() }
        : {}),
      ...(whiteboardShare ? { whiteboardShare } : {}),
      ...(sharePolls && sharePollIds.length > 0 ? { pollShare: { pollIds: sharePollIds } } : {}),
    });
    createBreakoutRooms(req);
  }, [
    roomList,
    users,
    roomDuration,
    welcomeMsg,
    createBreakoutRooms,
    setMessage,
    t,
    shareNotepad,
    sharePolls,
    sharePollIds,
    allowReturnToMainRoom,
    allowSelfSelect,
    enableAiAgent,
    globalAiContext,
    roomAiContexts,
    customTitles,
    contentShareDisabled,
    whiteboardPagesSelected,
    selectedWhiteboardPages,
    currentWhiteboardOfficeFileId,
    whiteboardCurrentPage,
  ]);

  return (
    <div className="break-out-room-main-area">
      <div className="row flex flex-wrap justify-start items-end">
        <RoomNumberSelector totalRooms={totalRooms} setTotalRooms={setTotalRooms} />
        <div className="room-durations w-full sm:w-56 mb-4">
          <label
            className="block text-sm font-medium text-Gray-800 dark:text-white mb-2"
            htmlFor="breakout-room-duration"
          >
            {t('breakout-room.duration')}
          </label>
          <input
            className="h-10 rounded-[15px] text-Gray-800 dark:text-white border border-Gray-300 dark:border-Gray-800 bg-white dark:bg-transparent shadow-input w-full px-3 outline-hidden focus:border-Blue focus:shadow-input-focus"
            id="breakout-room-duration"
            type="number"
            value={roomDuration}
            onChange={(e) => setRoomDuration(Number(e.currentTarget.value))}
          />
        </div>
      </div>
      <div className="row flex flex-wrap justify-between items-end">
        <div className="room-welcome-messages w-full sm:max-w-122 mb-4 sm:me-10">
          <label
            className="block text-sm font-medium text-Gray-800 dark:text-white mb-1"
            htmlFor="breakout-room-welcome"
          >
            {t('breakout-room.welcome-msg')}
          </label>
          <textarea
            dir="auto"
            className="h-20 rounded-[15px] text-Gray-800 dark:text-white border border-Gray-300 dark:border-Gray-800 bg-white dark:bg-transparent shadow-input w-full px-3 py-2 outline-hidden focus:border-Blue focus:shadow-input-focus"
            id="breakout-room-welcome"
            onChange={(e) => setWelcomeMsg(e.currentTarget.value)}
            value={welcomeMsg}
          ></textarea>
        </div>
        <div className="random-room-select mb-4">
          <button
            className="primary-button h-9 w-auto ms-auto px-5 cursor-pointer text-sm font-medium bg-Blue hover:bg-white border border-Blue2-600 rounded-[15px] text-white hover:text-Gray-950 transition-all duration-300 shadow-button-shadow"
            onClick={randomSelection}
          >
            {t('breakout-room.random-selection')}
          </button>
        </div>
      </div>
      <div className="item flex items-start mt-4 mb-4">
        <div className="input">
          <input
            id="allow-return-to-main-room"
            name="allow-return-to-main-room"
            type="checkbox"
            className="border cursor-pointer border-Gray-300 bg-white shadow-input w-5 h-5 outline-hidden focus:border-Blue focus:shadow-input-focus focus-ring mt-1 dark:bg-dark-secondary dark:border-dark-text"
            checked={allowReturnToMainRoom}
            onChange={(e) => setAllowReturnToMainRoom(e.currentTarget.checked)}
          />
        </div>
        <div className="text-base w-full ps-2 sm:ps-4">
          <label
            htmlFor="allow-return-to-main-room"
            className="text-sm 3xl:text-base font-medium text-Gray-950 dark:text-dark-text cursor-pointer"
          >
            {t('breakout-room.allow-return-to-main-room')}
            <p className="text-xs md:text-sm opacity-70 dark:opacity-80 dark:text-white">
              {t('breakout-room.allow-return-to-main-room-desc')}
            </p>
          </label>
        </div>
      </div>

      {isAiAgentAllowed && (
        <div className="item flex items-start mt-4 mb-4">
          <div className="input">
            <input
              id="enable-ai-agent"
              name="enable-ai-agent"
              type="checkbox"
              className="border cursor-pointer border-Gray-300 bg-white shadow-input w-5 h-5 outline-hidden focus:border-Blue focus:shadow-input-focus focus-ring mt-1 dark:bg-dark-secondary dark:border-dark-text"
              checked={enableAiAgent}
              onChange={(e) => toggleEnableAiAgent(e.currentTarget.checked)}
            />
          </div>
          <div className="text-base w-full ps-2 sm:ps-4">
            <label
              htmlFor="enable-ai-agent"
              className="text-sm 3xl:text-base font-medium text-Gray-950 dark:text-dark-text cursor-pointer"
            >
              {t('breakout-room.enable-ai-agent')}
              <p className="text-xs md:text-sm opacity-70 dark:opacity-80">
                {t('breakout-room.enable-ai-agent-desc')}
              </p>
            </label>
          </div>
        </div>
      )}

      {isAiAgentAllowed && enableAiAgent && (
        <div className="ai-agent-global-context w-full sm:max-w-122 mb-4">
          <label
            className="block text-sm font-medium text-Gray-800 dark:text-white mb-1"
            htmlFor="breakout-room-ai-context"
          >
            {t('breakout-room.global-ai-context')}
          </label>
          <textarea
            dir="auto"
            id="breakout-room-ai-context"
            maxLength={2000}
            className="h-20 rounded-[15px] text-Gray-800 dark:text-white border border-Gray-300 dark:border-Gray-800 bg-white dark:bg-transparent shadow-input w-full px-3 py-2 outline-hidden focus:border-Blue focus:shadow-input-focus"
            placeholder={t('breakout-room.global-ai-context-placeholder')}
            onChange={(e) => setGlobalAiContext(e.currentTarget.value)}
            value={globalAiContext}
          ></textarea>
          <p className="text-xs md:text-sm opacity-70 dark:opacity-80 mt-1">
            {t('breakout-room.global-ai-context-desc')}
          </p>
        </div>
      )}

      <div className="item flex items-start mt-4 mb-4">
        <div className="input">
          <input
            id="allow-self-select"
            name="allow-self-select"
            type="checkbox"
            className="border cursor-pointer border-Gray-300 bg-white shadow-input w-5 h-5 outline-hidden focus:border-Blue focus:shadow-input-focus focus-ring mt-1 dark:bg-dark-secondary dark:border-dark-text disabled:opacity-50 disabled:cursor-not-allowed"
            checked={allowSelfSelect}
            disabled={enableAiAgent}
            onChange={(e) => setAllowSelfSelect(e.currentTarget.checked)}
          />
        </div>
        <div className="text-base w-full ps-2 sm:ps-4">
          <label
            htmlFor="allow-self-select"
            className={`text-sm 3xl:text-base font-medium text-Gray-950 dark:text-dark-text ${
              enableAiAgent ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
            }`}
          >
            {t('breakout-room.allow-self-select')}
            <p className="text-xs md:text-sm opacity-70 dark:opacity-80 dark:text-white">
              {enableAiAgent
                ? t('breakout-room.ai-agent-self-select-disabled')
                : t('breakout-room.allow-self-select-desc')}
            </p>
          </label>
        </div>
      </div>

      <DndRoomBox
        roomList={roomList}
        users={users}
        customTitles={customTitles}
        setCustomTitles={setCustomTitles}
        enableAiAgent={enableAiAgent}
        roomAiContexts={roomAiContexts}
        onChangeRoomAiContext={onChangeRoomAiContext}
      />

      {isWhiteboardEnabled && (
        <WhiteboardShareSection
          hasWhiteboardFile={hasWhiteboardFile}
          shareWhiteboard={shareWhiteboard}
          setShareWhiteboard={setShareWhiteboard}
          selectedWhiteboardPages={selectedWhiteboardPages}
          setSelectedWhiteboardPages={setSelectedWhiteboardPages}
          toggleWhiteboardPage={toggleWhiteboardPage}
          allWhiteboardPages={allWhiteboardPages}
          whiteboardTotalPages={whiteboardTotalPages}
          disabled={contentShareDisabled}
        />
      )}

      {isNotepadEnabled && (
        <NotepadShareSection
          shareNotepad={shareNotepad}
          setShareNotepad={setShareNotepad}
          disabled={contentShareDisabled}
        />
      )}

      {isPollsEnabled && (
        <PollsShareSection
          sharePolls={sharePolls}
          setSharePolls={setSharePolls}
          sharePollIds={sharePollIds}
          setSharePollIds={setSharePollIds}
        />
      )}

      <div className="flex justify-end mt-4">
        <button
          className="primary-button h-9 w-auto px-5 cursor-pointer text-sm font-medium bg-Blue hover:bg-white border border-Blue2-600 rounded-[15px] text-white hover:text-Gray-950 transition-all duration-300 shadow-button-shadow"
          onClick={handleStartBreakoutRooms}
          disabled={isLoading || (whiteboardPagesSelected && selectedWhiteboardPages.length === 0)}
        >
          {t('breakout-room.start')}
        </button>
      </div>
    </div>
  );
};

export default FromElems;
