import type { ReactElement } from 'react';

import type { IconType } from './types';

function PedigreeFemaleProbandAffectedIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} {...props}>
      <path d="M12 2C17.5228 2 22 6.47719 22 12C22 17.5228 17.5228 22 12 22C11.397 22 10.807 21.9431 10.2334 21.8408L13.1895 10.8145L2.15918 13.7695C2.05657 13.195 2 12.604 2 12C2.00005 6.47719 6.47718 2 12 2Z" />
      <path d="M1.43779 16.0332L10.3606 13.6423L7.96976 22.5652L5.44472 20.0401L1.48492 23.9999L0 22.515L3.9598 18.5552L1.43779 16.0332Z" />
    </svg>
  );
}

export default PedigreeFemaleProbandAffectedIcon;
