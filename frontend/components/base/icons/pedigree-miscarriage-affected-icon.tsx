import type { ReactElement } from 'react';

import type { IconType } from './types';

function PedigreeMiscarriageAffectedIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} {...props}>
      <path transform="translate(0 4)" d="M12 0L24 16H0L12 0Z" />
    </svg>
  );
}

export default PedigreeMiscarriageAffectedIcon;
