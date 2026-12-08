import type { ReactElement } from 'react';

import type { IconType } from './types';

function PedigreePregnancyMaleAffectedIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} {...props}>
      <path
        transform="translate(2 2)"
        d="M20 20H0V0H20V20ZM6.69629 5.03027V14.9697H8.43262V11.3018H9.84668C10.5279 11.3017 11.1298 11.1758 11.6523 10.9238C12.1749 10.6625 12.5808 10.2986 12.8701 9.83203C13.1595 9.36536 13.3047 8.81435 13.3047 8.17969C13.3046 7.53582 13.1594 6.98026 12.8701 6.51367C12.5808 6.04716 12.1749 5.68315 11.6523 5.42188C11.1298 5.16059 10.5279 5.03032 9.84668 5.03027H6.69629ZM9.66406 6.62598C10.2891 6.62598 10.7511 6.75653 11.0498 7.01758C11.3577 7.27886 11.5126 7.66651 11.5127 8.17969C11.5127 8.67435 11.3578 9.05746 11.0498 9.32812C10.7511 9.58926 10.2892 9.71973 9.66406 9.71973H8.43262V6.62598H9.66406Z"
      />
    </svg>
  );
}

export default PedigreePregnancyMaleAffectedIcon;
