import type { ReactElement } from 'react';

import type { IconType } from './types';

// The arrow sits outside the 24 units, so the diamond stays centered like the other symbols
function PedigreePregnancyProbandAffectedIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} overflow="visible" {...props}>
      <path
        transform="translate(-6 0)"
        d="M7.96973 24.0654L5.44434 21.54L1.48535 25.5L0 24.0146L3.95996 20.0557L1.4375 17.5332L10.3604 15.1426L7.96973 24.0654ZM30.001 12L18.001 24L11.7363 17.7354L13.1895 12.3145L7.76758 13.7666L6.00098 12L18.001 0L30.001 12ZM15.3994 16.9697H17.1348V13.3018H18.5488C19.2296 13.3016 19.8321 13.1756 20.3545 12.9238C20.8768 12.6625 21.2841 12.2985 21.5732 11.832C21.8623 11.3655 22.0068 10.8141 22.0068 10.1797C22.0068 9.53602 21.8623 8.98017 21.5732 8.51367C21.2841 8.04728 20.8767 7.68316 20.3545 7.42188C19.8322 7.1608 19.2296 7.0304 18.5488 7.03027H15.3994V16.9697ZM18.3672 8.62598C18.9917 8.62615 19.4545 8.75654 19.7529 9.01758C20.0605 9.27885 20.2148 9.66682 20.2148 10.1797C20.2148 10.6741 20.0606 11.0575 19.7529 11.3281C19.4545 11.5893 18.9919 11.7196 18.3672 11.7197H17.1348V8.62598H18.3672Z"
      />
    </svg>
  );
}

export default PedigreePregnancyProbandAffectedIcon;
