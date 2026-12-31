import React, { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  GetRoomUploadedFilesReqSchema,
  GetRoomUploadedFilesResSchema,
  RoomUploadedFileType,
} from 'plugnmeet-protocol-js';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';

import useResumableFilesUpload from '../../../../helpers/hooks/useResumableFilesUpload';
import { store, useAppSelector } from '../../../../store';
import { getConfigValue } from '../../../../helpers/utils';
import sendAPIRequest from '../../../../helpers/api/plugNmeetAPI';
import { getPnmApiError } from '../../../../helpers/api/apiError';
import { backgroundImageUrls, loadBackgroundImageUrls } from './backgroundHelper';
import { BackgroundConfig } from '../../../../helpers/libs/TwilioTrackProcessor';
import { BanIconSVG } from '../../../../assets/Icons/BanIconSVG';
import { BlurIconSVG } from '../../../../assets/Icons/BlurIconSVG';

interface IBackgroundItemsProps {
  onSelect: (bg: BackgroundConfig) => void;
}

const BackgroundItems = ({ onSelect }: IBackgroundItemsProps) => {
  const allowedFileTypes = ['jpg', 'jpeg', 'png'];
  const selectedBg = useAppSelector((state) => state.roomSettings.virtualBackground);

  const [bgImgs, setBgImgs] = useState<Array<string>>(backgroundImageUrls);
  const [files, setFiles] = useState<Array<File>>();
  const customFileRef = useRef<HTMLInputElement>(null);

  const { isUploading, result } = useResumableFilesUpload({
    allowedFileTypes,
    maxFileSize: '30',
    files,
    fileType: RoomUploadedFileType.VIRTUAL_BACKGROUND,
  });

  useEffect(() => {
    let cancelled = false;
    loadBackgroundImageUrls().then((urls) => {
      if (!cancelled) {
        setBgImgs(urls);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // fetch previously-stored virtual backgrounds
  useEffect(() => {
    let cancelled = false;
    const fetchStored = async () => {
      try {
        const body = create(GetRoomUploadedFilesReqSchema, {
          roomId: store.getState().session.currentRoom.roomId,
          fileType: RoomUploadedFileType.VIRTUAL_BACKGROUND,
        });
        const r = await sendAPIRequest(
          'getRoomFilesByType',
          toBinary(GetRoomUploadedFilesReqSchema, body),
          false,
          'application/protobuf',
          'arraybuffer',
        );
        if (cancelled) return;
        if (getPnmApiError(r)) return;

        const res = fromBinary(GetRoomUploadedFilesResSchema, new Uint8Array(r));
        if (!res.status || !res.files) return;

        const serverUrl = getConfigValue<string>(
          'serverUrl',
          'http://localhost:8080',
          'PLUG_N_MEET_SERVER_URL',
        );
        const storedUrls = res.files.map((f) => serverUrl + '/download/uploadedFile/' + f.filePath);
        setBgImgs((prev) => Array.from(new Set([...prev, ...storedUrls])));
      } catch (e) {
        console.warn('Failed to fetch stored virtual backgrounds', e);
      }
    };
    void fetchStored();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (result && result.filePath) {
      const path =
        getConfigValue<string>('serverUrl', 'http://localhost:8080', 'PLUG_N_MEET_SERVER_URL') +
        '/download/uploadedFile/' +
        result.filePath;

      const newBgImgs = [...bgImgs];
      newBgImgs.push(path);
      setBgImgs([...newBgImgs]);

      const el = customFileRef.current;
      if (el) {
        el.value = '';
      }
    }
    //eslint-disable-next-line
  }, [result, customFileRef]);

  const handleOnClick = (type, url) => {
    const bg = {
      type,
      url,
    };
    onSelect(bg);
  };

  const customBgImage = (e: ChangeEvent<HTMLInputElement>) => {
    if (isUploading) {
      return;
    }
    const files = e.target.files;
    if (!files) {
      return;
    }
    setFiles([...files]);
  };

  return (
    <div className="grid grid-cols-4 gap-1 overflow-y-auto scrollBar md:grid-cols-8 landscape:grid-cols-8 md:max-h-[175px] landscape:max-h-[175px]">
      <button
        type="button"
        className={`wrap overflow-hidden rounded-2xl aspect-[4/3] focus-ring ${selectedBg.type === 'none' ? 'border-4 border-focus-ring' : 'border-4 border-transparent'}`}
        onClick={() => handleOnClick('none', '')}
        aria-label="No background"
      >
        <div
          className={`cursor-pointer w-full h-full flex items-center justify-center bg-Gray-50 dark:bg-transparent overflow-hidden ${selectedBg.type === 'none' ? 'border border-Blue dark:border-none shadow-virtual-item dark:shadow-none rounded-xl' : 'rounded-2xl dark:border dark:border-Gray-700'}`}
        >
          <BanIconSVG classes="h-4 w-auto dark:text-white" />
        </div>
      </button>
      <button
        type="button"
        className={`wrap overflow-hidden rounded-2xl aspect-[4/3] focus-ring ${selectedBg.type === 'blur' ? 'border-4 border-focus-ring' : 'border-4 border-transparent'}`}
        onClick={() => handleOnClick('blur', '')}
        aria-label="Blur background"
      >
        <div
          className={`cursor-pointer w-full h-full flex items-center justify-center bg-Gray-50 dark:bg-transparent overflow-hidden ${selectedBg.type === 'blur' ? 'border border-Blue dark:border-none shadow-virtual-item dark:shadow-none rounded-xl' : 'rounded-2xl dark:border dark:border-Gray-700'}`}
        >
          <BlurIconSVG classes="h-4 w-auto dark:text-white" />
        </div>
      </button>
      {bgImgs.map((imageUrl, i) => {
        return (
          <button
            type="button"
            className={`wrap overflow-hidden rounded-2xl aspect-[4/3] transition-all duration-200 focus-ring ${selectedBg.url === imageUrl ? 'border-4 border-focus-ring' : 'border-4 border-transparent'}`}
            onClick={() => handleOnClick('image', imageUrl)}
            key={imageUrl}
          >
            <div
              className={`cursor-pointer w-full h-full flex items-center justify-center bg-Gray-50 overflow-hidden ${selectedBg.url === imageUrl ? 'border border-Blue shadow-virtual-item rounded-xl' : 'rounded-2xl'}`}
            >
              <img src={imageUrl} alt={`bg-${i + 1}`} className={`object-cover w-full h-full`} />
            </div>
          </button>
        );
      })}
      <div className="upload-btn-wrap relative aspect-[4/3] border-4 border-transparent">
        <button
          className="cursor-pointer h-full w-full border border-dashed border-Blue rounded-2xl flex items-center justify-center bg-Gray-50 dark:bg-transparent overflow-hidden"
          aria-label="Upload background"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M8 1V15M1 8H15"
              stroke="#0088CC"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <input
          className="absolute start-0 top-0 opacity-0 w-full h-full cursor-pointer"
          ref={customFileRef}
          type="file"
          onChange={customBgImage}
          accept={allowedFileTypes.map((file) => '.' + file).join(',')}
        />
      </div>
    </div>
  );
};

export default BackgroundItems;
