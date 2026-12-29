import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { dictionary } from '../../../../i18n';
import { encodeQr, qrPath, QR_MARGIN } from '../../../../lib/qrCode';

// Web ReceiptPreviewOnScreen shows QRCode.toDataURL(verification_url) as a 100 x 100 image;
// mobile draws the same symbol with react-native-svg.
export default function VfdQrCode({ value, size = 100 }: { value: string; size?: number }) {
  const matrix = useMemo(() => encodeQr(value), [value]);
  const extent = matrix.size + QR_MARGIN * 2;

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${extent} ${extent}`}
      accessibilityLabel={dictionary.posExtra.counter.receipt.qrCode}
    >
      <Rect width={extent} height={extent} fill="#FFFFFF" />
      <Path d={qrPath(matrix)} fill="#000000" />
    </Svg>
  );
}
