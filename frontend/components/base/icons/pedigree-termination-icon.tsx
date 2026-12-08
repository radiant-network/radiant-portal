import type { ReactElement } from 'react';

import type { IconType } from './types';

function PedigreeTerminationIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} {...props}>
      <path
        transform="translate(0 2)"
        d="M20.4258 1.14941L16.7686 6.3584L24 16H10.001L6.63672 20.793L5 19.6436L7.55762 16H0L12 0L15.5059 4.6748L18.7891 0L20.4258 1.14941ZM11.4053 14H20L15.5605 8.0791L11.4053 14ZM4 14H8.96191L14.2988 6.39551L12 3.33008L4 14Z"
      />
    </svg>
  );
}

export default PedigreeTerminationIcon;
