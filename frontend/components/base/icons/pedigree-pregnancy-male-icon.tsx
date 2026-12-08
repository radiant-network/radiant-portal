import type { ReactElement } from 'react';

import type { IconType } from './types';

function PedigreePregnancyMaleIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} {...props}>
      <path
        transform="translate(2 2)"
        d="M20 20H0V0H20V20ZM2 18H18V2H2V18ZM9.84668 5.03027C10.5279 5.03032 11.1298 5.16059 11.6523 5.42188C12.1749 5.68315 12.5808 6.04716 12.8701 6.51367C13.1594 6.98026 13.3046 7.53582 13.3047 8.17969C13.3047 8.81435 13.1595 9.36536 12.8701 9.83203C12.5808 10.2986 12.1749 10.6625 11.6523 10.9238C11.1298 11.1758 10.5279 11.3017 9.84668 11.3018H8.43262V14.9697H6.69629V5.03027H9.84668ZM8.43262 9.71973H9.66406C10.2892 9.71973 10.7511 9.58926 11.0498 9.32812C11.3578 9.05746 11.5127 8.67435 11.5127 8.17969C11.5126 7.66651 11.3577 7.27886 11.0498 7.01758C10.7511 6.75653 10.2891 6.62598 9.66406 6.62598H8.43262V9.71973Z"
      />
    </svg>
  );
}

export default PedigreePregnancyMaleIcon;
