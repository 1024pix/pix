import { config } from '../../../../../config/config.js';

const INVIGILATOR_PASSWORD_LENGTH = 6;
const INVIGILATOR_PASSWORD_CHARS = '23456789abcdefghjkmpqrstuvwxyABCDEFGHJKMPQRSTUVWXY!*?'.split('');

function sample(characters: string[]): string {
  return characters[Math.floor(Math.random() * characters.length)];
}

function randomLetter(): string {
  return sample(config.availableCharacterForCode.letters.split(''));
}

function randomNumberCharacter(): string {
  return sample(config.availableCharacterForCode.numbers.split(''));
}

export function generateSessionCode(): string {
  return (
    randomLetter() +
    randomLetter() +
    randomLetter() +
    randomLetter() +
    randomNumberCharacter() +
    randomNumberCharacter()
  );
}

export function generateInvigilatorPassword(): string {
  const chars = Array.from(INVIGILATOR_PASSWORD_CHARS);
  for (let i = INVIGILATOR_PASSWORD_LENGTH; i >= 0; i--) {
    const j = Math.floor(Math.random() * (chars.length - 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.slice(0, INVIGILATOR_PASSWORD_LENGTH).join('');
}
