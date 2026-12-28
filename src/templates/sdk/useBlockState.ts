import { shallowEqual } from 'react-redux';

import { useAppSelector } from '../../store';
import { selectBlockState, type BlockId, type BlockState } from '../../engine/blockState';

export type { BlockId, BlockState };

export const useBlockState = (id: BlockId): BlockState =>
  useAppSelector((state) => selectBlockState(state, id), shallowEqual);
