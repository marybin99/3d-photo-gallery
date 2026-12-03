export const ANONYMOUS_AUTHOR = '익명의 시민';
export const AUTHOR_LIMIT = 30;
export const WISH_LIMIT = 200;

export function validateWishText(nickname: unknown, message: unknown) {
  const author = nickname == null ? '' : nickname;
  if (typeof author !== 'string' || typeof message !== 'string')
    throw new Error('작성자와 소원 내용을 확인해 주세요.');
  const name = author.trim();
  const text = message.replace(/\r\n?/g, '\n').trim();
  if (Array.from(name).length > AUTHOR_LIMIT || /[\u0000-\u001f\u007f]/.test(name))
    throw new Error('작성자는 줄바꿈 없이 30자 이내로 입력해 주세요.');
  if (!text || Array.from(text).length > WISH_LIMIT || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))
    throw new Error('소원은 1~200자로 입력해 주세요.');
  return { nickname: name || ANONYMOUS_AUTHOR, message: text };
}
