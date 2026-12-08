const BAD_WORDS = [
  'bitch',
  'fuck',
  'shit',
  'asshole',
  'bastard',
  'dick',
  'pussy',
  'whore',
  'slut',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'kill yourself',
  'kys',
];

const BAD_WORD_PATTERNS = BAD_WORDS.map(
  (w) => new RegExp(`\\b${w.replace(/\s+/g, '\\s+')}\\b`, 'i')
);

/**
 * Returns true if the text contains any blocked word.
 */
export function containsBlockedWord(text: string): boolean {
  if (!text) return false;
  return BAD_WORD_PATTERNS.some((re) => re.test(text));
}
