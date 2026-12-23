const OPEN_CHAT = 'open-chat';

export const openChat = () => window.dispatchEvent(new Event(OPEN_CHAT));

export const onOpenChat = (open: () => void) => {
  window.addEventListener(OPEN_CHAT, open);
  return () => window.removeEventListener(OPEN_CHAT, open);
};
