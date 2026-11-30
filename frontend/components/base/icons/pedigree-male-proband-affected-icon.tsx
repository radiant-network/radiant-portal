import type { ReactElement } from 'react';

import type { IconType } from './types';

function PedigreeMaleProbandAffectedIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} {...props}>
      <path d="M21 21H10.46L13.1895 10.8145L3 13.5439V3H21V21Z" />
      <path d="M1.43779 16.0332L10.3606 13.6423L7.96976 22.5652L5.44472 20.0401L1.48492 23.9999L0 22.515L3.9598 18.5552L1.43779 16.0332Z" />
    </svg>
  );
}

export default PedigreeMaleProbandAffectedIcon;
