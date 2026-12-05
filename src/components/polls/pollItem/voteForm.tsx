import React, { ReactElement, SubmitEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { create } from '@bufbuild/protobuf';
import { DataMsgBodyType, SubmitPollResponseReqSchema } from 'plugnmeet-protocol-js';

import { store, useAppDispatch } from '../../../store';
import {
  useAddResponseMutation,
  useGetUserSelectedOptionQuery,
} from '../../../store/services/pollsApi';
import { getNatsConn } from '../../../helpers/nats';
import { PollDataWithOption } from '../utils';
import { addUserNotification } from '../../../store/slices/roomSettingsSlice';
import { LoadingIcon } from '../../../assets/Icons/Loading';
import { CheckMarkIconSVG } from '../../../assets/Icons/CheckMarkIconSVG';

interface PollFormProps {
  pollDataWithOption: PollDataWithOption;
  isRunning: boolean;
}

const MAX_TEXT_ANSWER_LENGTH = 500;

const PollForm = ({ pollDataWithOption, isRunning }: PollFormProps) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [selectedOptions, setSelectedOptions] = useState<Set<number>>(new Set());
  const [textAnswer, setTextAnswer] = useState<string>('');
  const [submittedText, setSubmittedText] = useState<string>('');
  const conn = getNatsConn();
  const currentUser = useMemo(() => store.getState().session.currentUser, []);

  // header owns the visible countdown; the form only gates expired submissions
  const expiresAt = pollDataWithOption.expiresAt ?? 0;
  const [locallyClosed, setLocallyClosed] = useState<boolean>(false);
  useEffect(() => {
    if (!isRunning || expiresAt <= 0) {
      setLocallyClosed(false);
      return;
    }
    // one-shot check near expiry; the server's POLL_CLOSED confirms
    const msLeft = expiresAt * 1000 - Date.now();
    if (msLeft <= 0) {
      setLocallyClosed(true);
      return;
    }
    const timeout = setTimeout(() => setLocallyClosed(true), msLeft);
    return () => clearTimeout(timeout);
  }, [isRunning, expiresAt]);

  const [voted, setVoted] = useState<boolean>(false);
  const { data: userVoteData } = useGetUserSelectedOptionQuery({
    pollId: pollDataWithOption.pollId,
    userId: currentUser?.userId || '',
  });
  useEffect(() => {
    if (!userVoteData || !userVoteData.status) {
      return;
    }
    // has_voted is the authoritative flag; it also covers anonymous polls
    if (userVoteData.hasVoted) {
      setVoted(true);
    }
    // previous selections can only be shown for non-anonymous polls
    if (!pollDataWithOption.isAnonymous && userVoteData.voted && userVoteData.voted.length > 0) {
      setSelectedOptions(new Set(userVoteData.voted.map(Number)));
    }
    // text answers can only be echoed back for non-anonymous polls
    if (!pollDataWithOption.isAnonymous && userVoteData.votedText) {
      setSubmittedText(userVoteData.votedText);
    }
  }, [userVoteData, pollDataWithOption.isAnonymous]);

  const [addResponse, { isLoading, data: addReqResponse }] = useAddResponseMutation();

  const onSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (pollDataWithOption.isTextAnswer) {
      const trimmed = textAnswer.trim();
      if (trimmed === '' || isLoading) {
        return;
      }
      // keep the answer around to show it back as feedback once the vote is in;
      // anonymous polls must not echo it back (matches the reload behaviour)
      if (!pollDataWithOption.isAnonymous) {
        setSubmittedText(trimmed);
      }
      addResponse(
        create(SubmitPollResponseReqSchema, {
          pollId: pollDataWithOption.pollId,
          userId: currentUser?.userId ?? '',
          name: currentUser?.name ?? '',
          selectedOptions: [],
          textAnswer: trimmed,
        }),
      );
      return;
    }

    if (selectedOptions.size === 0 || isLoading) {
      return;
    }
    addResponse(
      create(SubmitPollResponseReqSchema, {
        pollId: pollDataWithOption.pollId,
        userId: currentUser?.userId ?? '',
        name: currentUser?.name ?? '',
        // repeated selected_options: single choice wraps its one pick
        selectedOptions: Array.from(selectedOptions, String),
      }),
    );
  };

  useEffect(() => {
    if (addReqResponse) {
      const message = addReqResponse.status
        ? t('polls.notifications.response-added')
        : t(addReqResponse.msg);
      const typeOption = addReqResponse.status ? 'info' : 'error';

      dispatch(
        addUserNotification({
          message,
          typeOption,
        }),
      );

      // hide the form immediately instead of waiting for the cache invalidation round-trip
      if (addReqResponse.status) {
        setVoted(true);
      }

      // notify to everyone; payload is the poll id (caches are invalidated on receipt)
      if (addReqResponse.status && conn) {
        void conn.sendDataMessage(DataMsgBodyType.NEW_POLL_RESPONSE, pollDataWithOption.pollId);
      }
    }
    // We only want this to run when the response comes back.
    // eslint-disable-next-line react-hooks/exhaustive-deps, react/exhaustive-effect-dependencies
  }, [addReqResponse]);

  const onClickSelectOption = useCallback(
    (val: number) => {
      if (voted || !isRunning || locallyClosed) {
        return;
      }
      setSelectedOptions((prev) => {
        const next = new Set(prev);
        if (pollDataWithOption.isMultiple) {
          // multi-select: toggle the option in place
          if (next.has(val)) {
            next.delete(val);
          } else {
            next.add(val);
          }
        } else {
          // single choice: keep only the latest option
          next.clear();
          next.add(val);
        }
        return next;
      });
    },
    [isRunning, voted, locallyClosed, pollDataWithOption.isMultiple],
  );

  const canViewPercentage = () => {
    if (!isRunning) {
      return true;
    }
    return !!currentUser?.metadata?.isAdmin;
  };

  const pollOption = useMemo(() => {
    const elms: Array<ReactElement> = [];
    for (const key in pollDataWithOption.options) {
      const o = pollDataWithOption.options[key];
      // correct answers are revealed only once a closed quiz poll shows results
      const showCorrect = pollDataWithOption.isQuiz && !isRunning && o.isCorrect;
      // Determine bar color based on percentage
      let barColor = 'rgba(0, 161, 242, 0.1)'; // default light blue
      if (o.responsesPercentage >= 50) {
        barColor = 'rgba(0, 161, 242, 0.2)'; // green for high percentages
      }
      elms.push(
        // Keyboard users interact with the nested radio input/label below, which
        // already emits the click this wrapper listens for.
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
        <div
          key={`option-${pollDataWithOption.pollId}-${o.id}`}
          className={`relative flex items-center gap-2 border ${showCorrect ? 'border-Green-700 dark:border-Green-700' : 'border-Gray-300 dark:border-Gray-600'} min-h-[38px] w-full max-w-full bg-white dark:bg-dark-secondary shadow-button-shadow dark:shadow-none rounded-xl px-2 py-1 overflow-hidden my-2 cursor-pointer min-w-0`}
          onClick={() => onClickSelectOption(o.id)}
        >
          <input
            type={pollDataWithOption.isMultiple ? 'checkbox' : 'radio'}
            id={`option-${pollDataWithOption.pollId}-${o.id}`}
            checked={selectedOptions.has(o.id)}
            readOnly
            className="polls-checkbox relative z-10 shrink-0 appearance-none w-[18px] h-[18px] border border-Gray-300 shadow-button-shadow rounded-[6px] checked:bg-Blue2-500 checked:border-Blue2-600"
          />
          <label
            className="text-sm text-Gray-900 dark:text-white min-w-0 flex-1 overflow-hidden break-all cursor-pointer relative z-10"
            htmlFor={`option-${pollDataWithOption.pollId}-${o.id}`}
          >
            {o.text}
            {showCorrect && (
              <span className="ms-2 inline-flex items-center align-middle">
                <CheckMarkIconSVG />
              </span>
            )}
          </label>
          {canViewPercentage() && (
            <>
              <div
                className="shape absolute top-0 start-0 h-full bg-Blue/20"
                style={{
                  width: `${o.responsesPercentage}%`,
                  backgroundColor: barColor,
                }}
              ></div>
              <div className="per relative z-10 ms-3 pe-2 shrink-0 text-xs text-Gray-700 dark:text-white">
                {o.responsesPercentage + '%'}
              </div>
            </>
          )}
        </div>,
      );
    }
    return elms;
    // oxlint-disable-next-line react-hooks/exhaustive-deps, react/memo-dependencies
  }, [onClickSelectOption, pollDataWithOption, selectedOptions, isRunning]);

  // admins read answers in the Details modal; the sidebar lists them once the poll closes
  const textAnswerResults = useMemo(() => {
    const elms: Array<ReactElement> = [];
    if (isRunning) {
      return elms;
    }
    for (const key in pollDataWithOption.options) {
      const o = pollDataWithOption.options[key];
      elms.push(
        <div
          key={`text-answer-${pollDataWithOption.pollId}-${o.id}`}
          className="flex items-start justify-between gap-2 bg-Gray-50 dark:bg-dark-secondary border border-Gray-200 dark:border-Gray-700 rounded-xl px-3 py-2 text-sm min-w-0"
        >
          <span
            dir="auto"
            className="text-Gray-900 dark:text-white min-w-0 flex-1 whitespace-pre-wrap break-words"
          >
            {o.text}
          </span>
          {o.votes > 1 && (
            <span className="shrink-0 rounded-full bg-white dark:bg-dark-primary border border-Gray-200 dark:border-Gray-700 px-2 py-0.5 text-xs font-semibold text-Gray-700 dark:text-white">
              ×{o.votes}
            </span>
          )}
        </div>,
      );
    }
    return elms;
  }, [pollDataWithOption, isRunning]);

  return (
    <form className="group" onSubmit={onSubmit} name={`voteForm-${pollDataWithOption.pollId}`}>
      {pollDataWithOption.isAnonymous && (
        // voter trust: make anonymity visible where the vote happens
        <div className="flex justify-end">
          <span className="border border-Gray-200 dark:border-Gray-700 bg-Gray-50 dark:bg-dark-secondary2 shadow-button-shadow dark:shadow-none rounded-full h-[22px] px-1.5 text-xs text-Gray-700 dark:text-dark-text font-medium flex items-center">
            {t('polls.anonymous')}
          </span>
        </div>
      )}
      {pollDataWithOption.isTextAnswer ? (
        <>
          {isRunning && !voted && !locallyClosed && (
            <>
              <textarea
                dir="auto"
                rows={2}
                maxLength={MAX_TEXT_ANSWER_LENGTH}
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.currentTarget.value)}
                placeholder={t('polls.text-answer-placeholder')}
                autoComplete="off"
                className="rounded-xl border border-Gray-300 dark:border-Gray-600 bg-white dark:bg-dark-secondary shadow-input w-full px-3 py-2 text-sm text-Gray-950 dark:text-white outline-hidden focus:border-Blue my-2"
              />
              <div className="text-xs text-Gray-500 dark:text-dark-text text-end">
                {textAnswer.length}/{MAX_TEXT_ANSWER_LENGTH}
              </div>
              {textAnswer.trim().length > 0 && (
                <div className="button-section flex items-center justify-end mt-3">
                  <button
                    className="primary-button h-8 px-5 cursor-pointer flex items-center justify-center rounded-[10px] text-sm 3xl:text-base font-medium 3xl:font-semibold text-white bg-Blue dark:bg-dark-secondary2 border border-DarkBlue dark:border-dark-secondary2 transition-all duration-300 hover:bg-DarkBlue shadow-button-shadow dark:shadow-none disabled:opacity-50 disabled:cursor-not-allowed"
                    type="submit"
                    disabled={isLoading}
                  >
                    {t('polls.submit')}
                  </button>
                </div>
              )}
            </>
          )}
          {voted && (
            <div className="my-2 rounded-xl border border-Green-700/40 bg-Green-50/50 dark:bg-dark-secondary px-3 py-2 text-sm text-Gray-900 dark:text-white">
              {submittedText ? (
                <>
                  {t('polls.your-answer')}:{' '}
                  <span className="font-medium whitespace-pre-wrap break-words">
                    {submittedText}
                  </span>
                </>
              ) : (
                t('polls.you-voted')
              )}
            </div>
          )}
          {textAnswerResults.length > 0 && (
            <div className="max-h-60 overflow-y-auto scrollBar scrollBar2 pe-1 grid gap-1.5 mt-2">
              {textAnswerResults}
            </div>
          )}
        </>
      ) : (
        <>
          {pollOption}
          {!isRunning || voted || selectedOptions.size === 0 ? null : (
            <div className="button-section flex items-center justify-end mt-3">
              <button
                className="primary-button h-8 px-5 cursor-pointer flex items-center justify-center rounded-[10px] text-sm 3xl:text-base font-medium 3xl:font-semibold text-white bg-Blue dark:bg-dark-secondary2 border border-DarkBlue dark:border-dark-secondary2 transition-all duration-300 hover:bg-DarkBlue shadow-button-shadow dark:shadow-none disabled:opacity-50 disabled:cursor-not-allowed"
                type="submit"
                disabled={locallyClosed}
              >
                {t('polls.submit')}
              </button>
            </div>
          )}
        </>
      )}
      {isLoading && (
        <div className="absolute text-center top-1/2 -translate-y-1/2 z-999 start-0 end-0 m-auto">
          <LoadingIcon
            className={'inline w-10 h-10 me-3 text-Gray-200 dark:text-Gray-800 animate-spin'}
            fillColor={'#004D90'}
          />
        </div>
      )}
    </form>
  );
};

export default PollForm;
