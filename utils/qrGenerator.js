import QRCode from "qrcode";

// The QR encodes only the opaque token, never the booking details directly -
// the attendant's scanner sends this token to the backend, which does every
// check server-side (Phase 5: exists / paid / used / expired / correct vehicle).
export const generateQRDataUrl = async (qrToken) => {
  return QRCode.toDataURL(qrToken, { errorCorrectionLevel: "H", width: 300 });
};
