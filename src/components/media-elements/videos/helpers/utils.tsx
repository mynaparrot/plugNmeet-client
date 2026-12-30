import React, { ReactElement } from 'react';
import { chunk } from 'es-toolkit';
import { VideoParticipantProps } from '../videoParticipant';

/*
 * For Tablet devices in Landscape mode (Default Grid View & Vertical View).
 *
 * Layout reference (Default Grid View, non-vertical):
 *
 * Cams | No Sidebar    | With Sidebar
 * -----------------------------------------
 * 1    | 1 row         | 1 row
 * 2    | 1 row of 2    | 1 row of 2
 * 3    | 2+1           | 2+1
 * 4    | 2+2           | 2+2
 * 5    | 3+2           | 2+2+1
 * 6    | 3+3           | 2+2+2
 * 7    | 3+3+1         | - (exceeds 6 per-page limit)
 * 8    | 3+3+2         | -
 * 9    | 3+3+3         | -
 *
 * Vertical Mode: always a single vertical column (right strip).
 *
 * Rows are filled top-to-bottom; chunk() distributes evenly with the
 * last chunk receiving any remainder, matching the existing convention.
 */
export const getElmsForTablet = (
  participants: ReactElement[],
  isVerticalView: boolean,
  isSidebarOpen: boolean,
) => {
  const n = participants.length;
  if (n === 0) {
    return [];
  }

  let chunkParts: ReactElement[][] = [];

  if (isVerticalView) {
    // Vertical Mode: always a single vertical column.
    chunkParts = [participants];
  } else {
    // Default Mode (Grid View)
    if (isSidebarOpen) {
      // With sidebar, max 6 participants.
      if (n <= 4) {
        // 1-4 participants: 2 rows
        chunkParts = chunk(participants, Math.ceil(n / 2));
      } else {
        // 5-6 participants: 3 rows
        chunkParts = chunk(participants, Math.ceil(n / 3));
      }
    } else {
      // No sidebar, up to 9 participants.
      if (n <= 2) {
        chunkParts = [participants];
      } else if (n <= 6) {
        chunkParts = chunk(participants, Math.ceil(n / 2));
      } else {
        // 7-9
        chunkParts = chunk(participants, Math.ceil(n / 3));
      }
    }
  }

  // Create elements from chunks
  const elms: Array<ReactElement> = [];
  for (let i = 0; i < chunkParts.length; i++) {
    const el = chunkParts[i];
    if (el.length) {
      elms.push(
        <div
          key={`camera-row-${i}`}
          className={`camera-row-${i} total-items-${n} inner-items-${el.length}`}
        >
          {el}
        </div>,
      );
    }
  }

  return elms;
};

/*
 * For Tablet devices in Portrait mode (Default Grid View & Vertical View).
 *
 * Tablet portrait has significantly more horizontal space than mobile
 * (~768px vs ~390px CSS px), allowing a 3-column grid and up to 9 webcams
 * instead of mobile's 2-column / 6-max ceiling.
 *
 * Layout reference (Default Grid View, non-vertical):
 *
 * Cams | No Sidebar (~768px)    | With Sidebar (~468px)
 * ---------------------------------------------------------
 * 1    | 1 row                  | 1 row
 * 2    | 1 row of 2             | 1 row of 2
 * 3    | 2+1                    | 2+1
 * 4    | 2+2                    | 2+2
 * 5    | 3+2                    | 2+2+1
 * 6    | 3+3                    | 2+2+2
 * 7    | 3+3+1                  | - (exceeds 6 per-page limit)
 * 8    | 3+3+2                  | -
 * 9    | 3+3+3                  | -
 *
 * Rows are filled top-to-bottom; chunk() distributes evenly with the
 * last chunk receiving any remainder, matching the existing convention
 * used across all layout helpers.
 *
 * With 2 webcams the local self-view floats (`.its-me`) over the full-area
 * remote; releasing the float stacks them into rows instead of side by side.
 */
export const getElmsForTabletPortrait = (
  participants: ReactElement[],
  isSidebarOpen: boolean,
  isVerticalView: boolean,
  floatSelfView: boolean,
) => {
  const n = participants.length;
  if (n === 0) {
    return [];
  }

  let chunkParts: ReactElement[][] = [];

  if (isVerticalView) {
    // Vertical Mode: single column for the bottom bar.
    // CSS (vertical-bottom-layout) re-flows tiles into a horizontal flex row.
    chunkParts = [participants];
  } else if (isSidebarOpen) {
    // With sidebar: max 6 participants, max 2 columns.
    // Available width ~468px → 2 columns at ~220px each is comfortable.
    if (n <= 2) {
      // 1-2 participants: one row while floating, otherwise stacked.
      chunkParts = floatSelfView ? [participants] : chunk(participants, 1);
    } else if (n <= 4) {
      // 3-4 participants: 2 rows
      chunkParts = chunk(participants, Math.ceil(n / 2));
    } else {
      // 5-6 participants: 3 rows
      chunkParts = chunk(participants, Math.ceil(n / 3));
    }
  } else {
    // No sidebar: up to 9 participants, up to 3 columns.
    // Available width ~768px → 3 columns at ~240px each is comfortable.
    if (n <= 2) {
      // 1-2 participants: one row while floating, otherwise stacked.
      chunkParts = floatSelfView ? [participants] : chunk(participants, 1);
    } else if (n <= 6) {
      // 3-6 participants: 2 rows, max 3 columns
      chunkParts = chunk(participants, Math.ceil(n / 2));
    } else {
      // 7-9 participants: 3 rows, max 3 columns
      chunkParts = chunk(participants, Math.ceil(n / 3));
    }
  }

  // Create elements from chunks
  const elms: Array<ReactElement> = [];
  for (let i = 0; i < chunkParts.length; i++) {
    const el = chunkParts[i];
    if (el.length) {
      elms.push(
        <div
          key={`camera-row-${i}`}
          className={`camera-row-${i} total-items-${n} inner-items-${el.length}`}
        >
          {el}
        </div>,
      );
    }
  }

  return elms;
};

/*
 * For Mobile devices, for both normal & vertical view.
 */
/*
 * Mobile layout reference (Default Grid View, non-vertical):
 *
 * Cams | Sidebar    | Portrait   | Landscape
 * ---------------------------------------------
 * 1    | 1 row      | 1 row      | 1 row
 * 2    | 1 row of 2 | 1 row of 2 | 1 row of 2
 * 3    | 2+1        | 2+1        | 2+1
 * 4    | 2x2        | 2+2        | 2+2
 * 5    | -          | 2+2+1      | 2+2+1
 * 6    | -          | 2+2+2      | 2+2+2
 *
 * With 2 webcams the local self-view floats (`.its-me`) over the full-area
 * remote; releasing the float stacks them into rows instead of side by side.
 */
export const getElmsForMobile = (
  participants: ReactElement[],
  isPortrait: boolean,
  isVerticalView: boolean,
  isSidebarOpen: boolean,
  floatSelfView: boolean,
) => {
  const n = participants.length;
  if (n === 0) {
    return [];
  }

  let chunkParts: ReactElement[][] = [];

  if (isVerticalView) {
    // Vertical Mode: single column for bottom bar (portrait) or right strip (landscape).
    chunkParts = [participants];
  } else {
    // Default Mode (Grid View)
    if (isSidebarOpen) {
      // With sidebar, max 4 participants.
      if (n <= 2) {
        // 1-2 participants: one row while floating, otherwise stacked.
        chunkParts = floatSelfView ? [participants] : chunk(participants, 1);
      } else {
        // 4 participants: 2x2 grid
        chunkParts = chunk(participants, 2);
      }
    } else {
      // No sidebar, up to 6 participants.
      if (isPortrait) {
        // Portrait
        if (n <= 2) {
          // 1-2 participants: one row while floating, otherwise stacked.
          chunkParts = floatSelfView ? [participants] : chunk(participants, 1);
        } else {
          // 4-6 Participants: 3-row by 2-column grid
          chunkParts = chunk(participants, 2);
        }
      } else {
        // Landscape
        if (n <= 2) {
          chunkParts = [participants];
        } else {
          // 3+ Participants: max 2 per row
          chunkParts = chunk(participants, 2);
        }
      }
    }
  }

  // Create elements from chunks
  const elms: Array<ReactElement> = [];
  for (let i = 0; i < chunkParts.length; i++) {
    const el = chunkParts[i];
    if (el.length) {
      elms.push(
        <div
          key={`camera-row-${i}`}
          className={`camera-row-${i} total-items-${n} inner-items-${el.length}`}
        >
          {el}
        </div>,
      );
    }
  }

  return elms;
};

/*
 * For PC (Default Grid View & Vertical View).
 *
 * Dynamically calculates a balanced grid layout with rows filled
 * top-to-bottom: remainder items are distributed to the top rows first
 * (e.g., 13 webcams → 5+4+4, not 4+4+5).
 *
 * Layout reference (Default Grid View, non-vertical):
 *
 * Cams  | Rows | Distribution
 * ---------------------------
 * 1-2   | 1    | single row
 * 3-6   | 2    | top-fill (e.g., 5: 3+2, 4: 2+2, 3: 2+1)
 * 7-15  | 3    | top-fill (e.g., 13: 5+4+4, 7: 3+2+2)
 * 16-24 | 4    | top-fill (e.g., 24: 6+6+6+6, 17: 5+4+4+4)
 *
 * Vertical Mode: always a single vertical column (left/right strip).
 */
export const getElmsForPc = (participants: ReactElement[], isVertical: boolean) => {
  const n = participants.length;
  if (n === 0) {
    return [];
  }

  let chunkParts: ReactElement[][] = [];

  if (isVertical) {
    chunkParts = [participants];
  } else {
    // Determine the number of rows.
    let numRows: number;
    if (n <= 2) numRows = 1;
    else if (n <= 6) numRows = 2;
    else if (n <= 15) numRows = 3;
    else numRows = 4;

    // Calculate items per row and the remainder.
    const itemsPerRow = Math.floor(n / numRows);
    const remainder = n % numRows;

    let currentIndex = 0;

    for (let i = 0; i < numRows; i++) {
      // Distribute the remainder among the first rows.
      const rowSize = itemsPerRow + (i < remainder ? 1 : 0);
      const end = currentIndex + rowSize;
      chunkParts.push(participants.slice(currentIndex, end));
      currentIndex = end;
    }
  }

  const elms: Array<ReactElement> = [];
  // each of the chunks will be a row
  for (let i = 0; i < chunkParts.length; i++) {
    const el = chunkParts[i];
    elms.push(
      <div
        key={`camera-row-${i}`}
        className={`camera-row-${i} total-items-${n} inner-items-${el.length}`}
      >
        {el}
      </div>,
    );
  }
  return elms;
};

/*
 * For PC Extended Vertical View (wider right strip, 416px).
 *
 * Always arranges webcams in rows of 2 in a vertical column.
 *
 * Layout reference:
 *
 * Cams | Rows
 * -----------
 * 1-2  | 1 row of 2
 * 3-4  | 2 rows of 2
 * 5-6  | 3 rows of 2
 * ...  | ceil(n/2) rows, 2 per row
 *
 * Used when the user toggles the extended vertical cam view
 * (isEnabledExtendedVerticalCamView = true).
 */
export const getElmsForPCExtendedVerticalView = (participantsToRender: ReactElement[]) => {
  const chunkParts = chunk(participantsToRender, 2);
  const elms: Array<ReactElement> = [];
  // each of the chunks will be a row
  for (let i = 0; i < chunkParts.length; i++) {
    const el = chunkParts[i];
    elms.push(
      <div
        key={`camera-row-${i}`}
        className={`camera-row-wrap camera-row-${i} order-2 total-items-${participantsToRender.length} inner-items-${el.length} grid grid-cols-2 gap-3 h-full`}
      >
        {el}
      </div>,
    );
  }
  return elms;
};

const getParticipantKey = (
  participantElement: ReactElement<VideoParticipantProps>,
  suffix: string,
) => {
  const participant = participantElement.props.participant;

  return `${
    participant.identity ?? participantElement.key ?? participant.name ?? 'participant'
  }-${suffix}`;
};

export const formatNextPreButton = (remaining: ReactElement<VideoParticipantProps>[]) => {
  const MAX_NAMES_TO_SHOW = 2;
  const MAX_NAME_CHARS = 6;

  // Readable short label: first name; names over 6 chars collapse to 3 letters.
  const shortName = (name?: string) => {
    const firstWord = (name ?? '').trim().split(/\s+/)[0] ?? '';
    if (!firstWord) return '?';
    return firstWord.length > MAX_NAME_CHARS ? firstWord.slice(0, 3) : firstWord;
  };

  const participantsToShow = remaining.slice(0, MAX_NAMES_TO_SHOW);
  const remainingCount = remaining.length - participantsToShow.length;

  const nameChipElms = participantsToShow.map((p) => (
    <span
      key={getParticipantKey(p, 'short')}
      className="inline-flex items-center justify-center order-1 px-2 h-8 md:h-10 rounded-full border-2 border-Gray-900 bg-video-name overflow-hidden text-sm md:text-base"
    >
      {shortName(p.props.participant.name)}
    </span>
  ));

  const fullNameElms = participantsToShow.map((p, index) => (
    <span key={getParticipantKey(p, 'full')} className="inline-block order-1 pe-1 capitalize">
      {p.props.participant.name}
      {index < participantsToShow.length - 1 ? ', ' : ''}
    </span>
  ));

  if (remainingCount > 0) {
    nameChipElms.push(
      <span
        key="more-users-short"
        className="inline-flex items-center justify-center order-2 px-2 h-8 md:h-10 rounded-full border-2 border-Gray-900 bg-Blue2-700 overflow-hidden text-sm md:text-base"
      >
        +{remainingCount}
      </span>,
    );
    fullNameElms.push(
      <span key="more-users-full" className="inline-block order-2">
        and {remainingCount} others
      </span>,
    );
  }

  return (
    <>
      <div className="middle-area flex flex-wrap justify-center items-center gap-1 text-xs md:text-base font-medium">
        {nameChipElms}
      </div>
      <div className="bottom-area flex flex-wrap text-sm font-medium absolute bottom-4 start-4">
        {fullNameElms}
      </div>
    </>
  );
};

// Horizontal (top/bottom docked) webcam strip: the strip height is fixed, so each 16:9 tile is a fixed ~172px wide in Chrome
//  and a slot spans ~181px with the row gap. Budgeting 190px per slot keeps a full page inside the strip.
export const HORIZONTAL_PAGE_SLOT_WIDTH = 190;
// 3 is both the floor and the unmeasured default: the middle pages hold `perPage - 2` participants,
// so a smaller capacity could stall pagination.
export const HORIZONTAL_PER_PAGE_MIN = 3;
export const HORIZONTAL_PER_PAGE_MAX = 8;

export const getHorizontalPerPage = (innerWidth: number) =>
  Math.min(
    Math.max(Math.floor(innerWidth / HORIZONTAL_PAGE_SLOT_WIDTH), HORIZONTAL_PER_PAGE_MIN),
    HORIZONTAL_PER_PAGE_MAX,
  );

// Vertical (side docked, non-extended) desktop strip: measured in Chrome, a 16:9 tile is ~110px
// tall at the 194px inner width, the pagination control is 112px and the column gap is 8px.
// Budgeting the tallest slot plus one gap per slot keeps a full page inside the strip.
export const VERTICAL_PAGE_SLOT_HEIGHT = 120;
// 3 is both the floor and the unmeasured fallback, for the same reason as the horizontal strip:
// middle pages hold `perPage - 2` participants, so a smaller capacity could stall pagination.
export const VERTICAL_PER_PAGE_MIN = 3;

export const getVerticalPerPage = (innerHeight: number, maxPerPage: number) =>
  Math.min(
    Math.max(Math.floor(innerHeight / VERTICAL_PAGE_SLOT_HEIGHT), VERTICAL_PER_PAGE_MIN),
    maxPerPage,
  );

export const getTotalWebcamPages = (
  totalItems: number,
  perPage: number,
  isRecorder?: boolean,
  pinStripSlots = 0,
) => {
  // The pin consumes pinStripSlots on page 1 only.
  if (totalItems <= perPage - pinStripSlots) return 1;
  if (isRecorder) return 1;

  // Page 1: "Next" button slot plus the pin cam slots.
  const firstPageParticipantCapacity = perPage - 1 - pinStripSlots;

  const remainingAfterFirstPage = totalItems - firstPageParticipantCapacity;
  if (remainingAfterFirstPage <= 0) return 1;

  // Middle pages reserve 2 button slots; the last page has no "Next" button.
  const middlePageParticipantCapacity = perPage - 2;
  const lastPageParticipantCapacity = perPage - 1;

  if (remainingAfterFirstPage <= lastPageParticipantCapacity) {
    return 2;
  }

  return (
    2 +
    Math.ceil(
      (remainingAfterFirstPage - lastPageParticipantCapacity) / middlePageParticipantCapacity,
    )
  );
};
