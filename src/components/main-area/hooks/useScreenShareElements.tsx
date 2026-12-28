import { useMemo } from 'react';

import ScreenShareElements from '../../media-elements/screenshare';

export const useScreenShareElements = (hasScreenShareSubscribers: boolean, withWebcams = false) => {
  return useMemo(() => {
    if (hasScreenShareSubscribers) {
      return <ScreenShareElements withWebcams={withWebcams} />;
    }
    return null;
  }, [hasScreenShareSubscribers, withWebcams]);
};
