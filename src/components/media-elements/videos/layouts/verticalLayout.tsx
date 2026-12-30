import React, { ReactElement, useCallback } from 'react';

import { useAppDispatch } from '../../../../store';
import { updateIsEnabledExtendedVerticalCamView } from '../../../../store/slices/bottomIconsActivitySlice';
import { ArrowRight } from '../../../../assets/Icons/ArrowRight';
import { VideoParticipantProps } from '../videoParticipant';
import { useDeviceInfo } from '../helpers/useDeviceInfo';
import { APP_LAYOUT_CLASSES } from '../../../../helpers/dimensions';
import WebcamPip from '../../../pip/webcamPip';
import DockGrip from '../../../main-area/docking/dockGrip';
import { useStageDocking } from '../../../main-area/docking/stageDocking';
import { isHorizontalWebcamDock } from '../../../main-area/docking/dockPositions';

interface IVerticalLayoutProps {
  pipParticipants: ReactElement<VideoParticipantProps>[];
  participantsToRender: React.ReactElement<unknown, string | React.JSXElementConstructor<any>>[];
  pinParticipant?: ReactElement;
  totalNumWebcams: number;
  currentPage: number;
  isSidebarOpen: boolean;
  isEnabledExtendedVerticalCamView: boolean;
  isDesktop: boolean;
}

const VerticalLayout = ({
  pipParticipants,
  participantsToRender,
  pinParticipant,
  totalNumWebcams,
  currentPage,
  isSidebarOpen,
  isEnabledExtendedVerticalCamView,
  isDesktop,
}: IVerticalLayoutProps) => {
  const dispatch = useAppDispatch();
  const { isMobile, isTablet, isPortrait } = useDeviceInfo();
  const { webcamStripEnabled, webcamStripDock, updateWebcamStripDock } = useStageDocking();

  // Pin on top of the strip, page 1 only (currentPage starts at 0, hence <= 1).
  const showPinInStrip = !!pinParticipant && currentPage <= 1;

  const toggleExtendedVerticalCamView = useCallback(() => {
    dispatch(updateIsEnabledExtendedVerticalCamView(!isEnabledExtendedVerticalCamView));
  }, [dispatch, isEnabledExtendedVerticalCamView]);

  // Only push to bottom in portrait; landscape has more horizontal space → right-side.
  const shouldBeAtBottom = (isMobile || isTablet) && isPortrait;
  const desktopDock = webcamStripEnabled && isDesktop ? webcamStripDock : null;
  const isHorizontalDock = desktopDock ? isHorizontalWebcamDock(desktopDock) : false;
  const isPhysicalSideDock = !!desktopDock && !isHorizontalDock;
  const isPhysicalLeft = desktopDock === 'left';
  const isHorizontalFlow = shouldBeAtBottom || isHorizontalDock;
  const strip = APP_LAYOUT_CLASSES.verticalWebcams;

  let layoutClasses: string;
  if (shouldBeAtBottom) {
    layoutClasses = `vertical-bottom-layout bottom-0 start-0 end-0 ${strip.bottomBarHeight} border-t w-full flex flex-row justify-center items-center px-2 py-1.5 not-extended`;
  } else if (isHorizontalDock) {
    layoutClasses = `vertical-bottom-layout ${
      desktopDock === 'top' ? 'top-0 border-b' : 'bottom-0 border-t'
    } start-0 end-0 ${strip.bottomBarHeight} w-full flex flex-row justify-center items-center px-2 py-1.5 not-extended`;
  } else {
    const sideClasses = isPhysicalSideDock
      ? isPhysicalLeft
        ? 'left-0 border-r'
        : 'right-0 border-l'
      : 'end-0 border-s';
    layoutClasses = `p-2 top-0 ${sideClasses} h-full flex flex-col justify-center ${
      isEnabledExtendedVerticalCamView
        ? `${strip.stripWidthExtended} extended-view-wrap`
        : `${isMobile || isTablet ? strip.stripWidthCompact : `${strip.stripWidth} w-[212px]`} not-extended`
    }`;
  }

  const wrapperClasses = `vertical-webcams-wrapper pnm-webcams pnm-webcams-vertical group absolute z-20 transition-all duration-300 bg-Gray-25 dark:bg-dark-primary border-Gray-200 dark:border-Gray-800 ${layoutClasses}`;

  const innerClasses = `inner row-count-${participantsToRender.length} total-cam-${totalNumWebcams} group-total-cam-${totalNumWebcams} page-${currentPage} h-full w-full flex gap-3 z-20 ${
    isHorizontalFlow ? 'flex-row justify-center items-center' : 'flex-col'
  } ${showPinInStrip ? 'has-pin-cam' : ''}`;

  const extendButtonPosition = isPhysicalSideDock
    ? isPhysicalLeft
      ? 'right-0 group-hover:-right-4'
      : 'left-0 group-hover:-left-4'
    : 'start-0 group-hover:-start-4';
  const extendButtonRadius = isPhysicalSideDock
    ? isPhysicalLeft
      ? 'rounded-r-full'
      : 'rounded-l-full'
    : 'rounded-s-full';
  const extendArrowClasses = isPhysicalSideDock
    ? (isPhysicalLeft ? isEnabledExtendedVerticalCamView : !isEnabledExtendedVerticalCamView)
      ? 'rotate-180'
      : ''
    : `rtl:-scale-x-100 ${isEnabledExtendedVerticalCamView ? '' : 'rotate-180'}`;

  return (
    <div className={wrapperClasses} data-webcam-dock={desktopDock ?? undefined}>
      <WebcamPip pipParticipants={pipParticipants} />

      {webcamStripEnabled && desktopDock ? (
        <DockGrip
          kind="webcamStrip"
          dock={desktopDock}
          onDock={updateWebcamStripDock}
          label="Move webcam strip"
          className="absolute top-1 start-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2 z-50 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
        />
      ) : null}

      <div className={innerClasses}>
        {showPinInStrip && isEnabledExtendedVerticalCamView && (
          <div className="pinCam-item video-camera-item camera-row-wrap order-2!">
            {pinParticipant}
          </div>
        )}

        {participantsToRender}
      </div>

      {isDesktop && !isSidebarOpen && !isHorizontalDock && (
        <button
          type="button"
          onClick={toggleExtendedVerticalCamView}
          className={`extend-button cursor-pointer absolute top-1/2 -translate-y-1/2 ${extendButtonPosition} w-4 h-6 ${extendButtonRadius} bg-Gray-950/50 dark:bg-Gray-50 text-white dark:text-Gray-900 shadow-md hidden xl:flex items-center justify-center transition-all duration-300 opacity-0 group-hover:opacity-100`}
        >
          <span className={extendArrowClasses}>
            <ArrowRight />
          </span>
        </button>
      )}
    </div>
  );
};

export default VerticalLayout;
