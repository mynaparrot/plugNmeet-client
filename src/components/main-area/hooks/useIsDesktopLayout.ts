import { useAppSelector } from '../../../store';
import { MAIN_AREA_DIMENSIONS } from '../../../helpers/dimensions';
import { UserDeviceType } from '../../../store/slices/interfaces/session';

export const useIsDesktopLayout = () => {
  const deviceType = useAppSelector((state) => state.session.userDeviceType);
  const screenWidth = useAppSelector((state) => state.bottomIconsActivity.screenWidth);

  const isDesktopAgent =
    deviceType !== UserDeviceType.MOBILE && deviceType !== UserDeviceType.TABLET;

  return isDesktopAgent && screenWidth >= MAIN_AREA_DIMENSIONS.breakpoints.pc;
};
