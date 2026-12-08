import type { ReactElement } from 'react';

import type { IconType } from './types';

// The arrow sits outside the 24 units, so the square stays centered like the other symbols
function PedigreePregnancyMaleProbandIcon({ size = 16, fill = 'currentColor', ...props }: IconType): ReactElement {
  return (
    <svg height={size} width={size} viewBox="0 0 24 24" fill={fill} overflow="visible" {...props}>
      <path
        transform="translate(-6 2)"
        d="M7.96973 22.0654L5.44434 19.54L1.48535 23.5L0 22.0146L3.95996 18.0557L1.4375 15.5332L10.3604 13.1426L7.96973 22.0654ZM28.001 20H10.5938L11.1299 18H26.001V2H10.001V11.168L8 11.7041V0H28.001V20ZM17.8477 5.03027C18.5284 5.03045 19.131 5.16072 19.6533 5.42188C20.1755 5.68312 20.5819 6.04739 20.8711 6.51367C21.1602 6.98017 21.3056 7.53602 21.3057 8.17969C21.3057 8.81416 21.1602 9.36546 20.8711 9.83203C20.5819 10.2984 20.1755 10.6625 19.6533 10.9238C19.131 11.1757 18.5284 11.3016 17.8477 11.3018H16.4336V14.9697H14.6973V5.03027H17.8477ZM16.4336 9.71973H17.665C18.2896 9.71959 18.7523 9.58913 19.0508 9.32812C19.3584 9.05749 19.5137 8.67406 19.5137 8.17969C19.5136 7.66682 19.3583 7.27885 19.0508 7.01758C18.7523 6.75666 18.2895 6.62611 17.665 6.62598H16.4336V9.71973Z"
      />
    </svg>
  );
}

export default PedigreePregnancyMaleProbandIcon;
