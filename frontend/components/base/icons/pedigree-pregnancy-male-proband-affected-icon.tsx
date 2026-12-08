import type { ReactElement } from 'react';

import type { IconType } from './types';

// The arrow sits outside the 24 units, so the square stays centered like the other symbols
function PedigreePregnancyMaleProbandAffectedIcon({
  size = 16,
  fill = 'currentColor',
  ...props
}: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} overflow="visible" {...props}>
      <path
        transform="translate(-6 2)"
        d="M7.96973 22.0654L5.44434 19.54L1.48535 23.5L0 22.0146L3.95996 18.0557L1.4375 15.5332L10.3604 13.1426L7.96973 22.0654ZM28.001 20H10.5938L13.1895 10.3145L8 11.7041V0H28.001V20ZM14.6973 14.9697H16.4336V11.3018H17.8477C18.5284 11.3016 19.131 11.1757 19.6533 10.9238C20.1755 10.6625 20.5819 10.2984 20.8711 9.83203C21.1602 9.36546 21.3057 8.81416 21.3057 8.17969C21.3056 7.53602 21.1602 6.98017 20.8711 6.51367C20.5819 6.04739 20.1755 5.68312 19.6533 5.42188C19.131 5.16072 18.5284 5.03045 17.8477 5.03027H14.6973V14.9697ZM17.665 6.62598C18.2895 6.62611 18.7523 6.75666 19.0508 7.01758C19.3583 7.27885 19.5136 7.66682 19.5137 8.17969C19.5137 8.67406 19.3584 9.05749 19.0508 9.32812C18.7523 9.58913 18.2896 9.71959 17.665 9.71973H16.4336V6.62598H17.665Z"
      />
    </svg>
  );
}

export default PedigreePregnancyMaleProbandAffectedIcon;
