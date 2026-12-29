import React from 'react';
import type { ReactNode } from 'react';

interface JoinModalProps {
  title: string;
  panel: ReactNode;
  children: ReactNode;
}

const JoinModal = ({ title, panel, children }: JoinModalProps) => {
  return (
    <div
      id="startupJoinModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="startup-modal-title"
      className={`absolute w-full join-the-audio-popup bg-Gray-100 dark:bg-dark-primary min-h-full flex items-center justify-center p-5 scrollBar`}
    >
      <div className="inner m-auto bg-Gray-50 dark:bg-dark-primary border border-Gray-300 dark:border-Gray-700 overflow-hidden rounded-2xl w-full max-w-4xl 3xl:max-w-5xl">
        <div
          id="startup-modal-title"
          className="head bg-white dark:bg-dark-secondary  h-[50px] 3xl:h-[60px] px-3 sm:px-5 flex justify-center sm:justify-start text-center sm:text-start items-center text-Gray-950 dark:text-white text-sm sm:text-base 3xl:text-lg font-medium border-b border-Gray-200 dark:border-Gray-700"
        >
          {title}
        </div>
        <div className="wrapper bg-Gray-50 dark:bg-dark-secondary  pt-4 sm:pt-8 3xl:pt-11 pb-4 sm:pb-10 3xl:pb-14 px-4 sm:px-8 3xl:px-12 flex flex-wrap">
          <div className="left relative z-20 bg-Gray-25 dark:bg-Gray-800 shadow-box1 border border-Gray-200 dark:border-Gray-700 p-2 w-full md:w-1/2 rounded-2xl mb-5 sm:mb-0">
            {panel}
          </div>
          <div className="right w-full md:w-1/2 md:ps-8 3xl:ps-16 sm:py-8 flex items-center">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default JoinModal;
