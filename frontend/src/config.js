// Edit these to change pricing / contact without touching the pages.
export const WHATSAPP_NUMBER = "5561999752008"; // +55 (61) 99975-2008
export const WHATSAPP_DISPLAY = "+55 (61) 99975-2008";
export const PRO_PRICE = "R$ 19,90";            // ← set your real price here
export const PRO_PERIOD = "/month";
export const FREE_LIMIT = 5;

export function whatsappLink(message) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
