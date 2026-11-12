// The bitmap font (images/sdv-font.png) has 1 sprite for each printable ASCII
// character, from the space to the tilde, in code order.
const spaceCode = 32;
const tildeCode = 126;
const questionMarkCode = 63;

const isFontCode = (code: number) => code >= spaceCode && code <= tildeCode;

export function isFontCharacter(character: string) {
  const code = character.codePointAt(0);

  return code !== undefined && isFontCode(code);
}

// A character that the font does not have draws as "?".
export function getFontIndex(character: string) {
  const code = character.codePointAt(0) ?? questionMarkCode;

  return (isFontCode(code) ? code : questionMarkCode) - spaceCode;
}

export const keepFontCharacters = (text: string) =>
  Array.from(text).filter(isFontCharacter).join("");
