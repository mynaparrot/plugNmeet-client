import React, { ReactNode, useMemo } from 'react';

import { useAppSelector } from '../../store';
import { useStageDocking } from './docking/stageDocking';
import { isHorizontalWebcamDock } from './docking/dockPositions';
import { useIsDesktopLayout } from './hooks/useIsDesktopLayout';

export interface ILayoutWrapperProps {
  isActiveScreenShare: boolean;
  showVideoElms: boolean;
  showVerticalVideoView: boolean;
  children: ReactNode;
  pinCamUserId?: string;
}

const LayoutWrapper = ({
  isActiveScreenShare,
  showVideoElms,
  showVerticalVideoView,
  children,
  pinCamUserId,
}: ILayoutWrapperProps) => {
  const isEnabledExtendedVerticalCamView = useAppSelector(
    (state) => state.bottomIconsActivity.isEnabledExtendedVerticalCamView,
  );
  const isDesktop = useIsDesktopLayout();
  const { webcamStripEnabled, webcamStripDock } = useStageDocking();
  const webcamDock = webcamStripEnabled && isDesktop ? webcamStripDock : null;
  const isHorizontalDock = webcamDock ? isHorizontalWebcamDock(webcamDock) : false;
  const showExtendedView = isEnabledExtendedVerticalCamView && !isHorizontalDock;

  const cssClasses = useMemo(() => {
    const classes = new Set<string>(['relative']);

    if (isActiveScreenShare) {
      classes
        .add('middle-fullscreen-wrapper')
        .add('share-screen-wrapper')
        .add('is-share-screen-running');

      if (showVideoElms) {
        if (showVerticalVideoView) {
          classes.add('verticalsWebcamsActivated');
        }
        if (showExtendedView) {
          classes.add('extendedVerticalCamView');
        }
        if (pinCamUserId) {
          classes.add('pinWebcamActivated');
        }
      }
    } else {
      if (showVideoElms && !showVerticalVideoView && !pinCamUserId) {
        classes.add('h-full');
      } else if (showVideoElms) {
        classes.add('middle-fullscreen-wrapper').add('h-full').add('flex');

        if (showVerticalVideoView) {
          classes.add('verticalsWebcamsActivated');
        }
        if (showExtendedView) {
          classes.add('extendedVerticalCamView');
        }
        if (pinCamUserId) {
          // when we've pin cam then need to manually activate verticalsWebcams layout
          // showVerticalVideoView will be false as no whiteboard or screen sharing or similar is active
          classes.add('pinWebcamActivated').add('verticalsWebcamsActivated');
        }
      } else {
        classes.add('middle-fullscreen-wrapper').add('h-full').add('flex').add('w-full');
      }
    }
    return Array.from(classes).join(' ').trim();
  }, [isActiveScreenShare, showVideoElms, showVerticalVideoView, showExtendedView, pinCamUserId]);

  return (
    <div className={cssClasses} data-webcam-dock={webcamDock ?? undefined}>
      {children}
    </div>
  );
};

export default LayoutWrapper;
