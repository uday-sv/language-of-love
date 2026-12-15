export interface LanguageEntry {
  lang: string;
  text: string;
}

export interface SentenceInstance {
  id: number;
  langIndex: number;
  copyIndex: number;
  variantIndex: number; // 0 = clean, 1 = light expressive variant
  text: string;
}

export const LANGUAGE_COUNT = 117;
export const BASE_COPIES_PER_LANGUAGE = 189;
export const EXTRA_COPY_LANGUAGES = 73;
export const TOTAL_SENTENCES =
  LANGUAGE_COUNT * BASE_COPIES_PER_LANGUAGE + EXTRA_COPY_LANGUAGES; // 22,186

export const LANGUAGES: readonly LanguageEntry[] = [
  // Core 47 in exact requested order
  { lang: 'English', text: 'I Love You' },
  { lang: 'Hindi', text: 'मैं तुमसे प्यार करता हूँ' },
  { lang: 'Bengali', text: 'আমি তোমাকে ভালোবাসি' },
  { lang: 'French', text: "Je t'aime" },
  { lang: 'Spanish', text: 'Te amo' },
  { lang: 'Portuguese', text: 'Eu te amo' },
  { lang: 'Italian', text: 'Ti amo' },
  { lang: 'German', text: 'Ich liebe dich' },
  { lang: 'Japanese', text: '愛してる' },
  { lang: 'Korean', text: '사랑해' },
  { lang: 'Chinese (Simplified)', text: '我爱你' },
  { lang: 'Arabic', text: 'أحبك' },
  { lang: 'Russian', text: 'Я тебя люблю' },
  { lang: 'Turkish', text: 'Seni seviyorum' },
  { lang: 'Thai', text: 'ฉันรักคุณ' },
  { lang: 'Greek', text: "Σ' αγαπώ" },
  { lang: 'Hebrew', text: 'אני אוהב אותך' },
  { lang: 'Urdu', text: 'میں تم سے پیار کرتا ہوں' },
  { lang: 'Persian', text: 'دوستت دارم' },
  { lang: 'Sinhala', text: 'මම ඔයාට ආදරෙයි' },
  { lang: 'Khmer', text: 'ខ្ញុំស្រឡាញ់អ្នក' },
  { lang: 'Amharic', text: 'እወድሻለሁ' },
  { lang: 'Georgian', text: 'მიყვარხარ' },
  { lang: 'Armenian', text: 'Ես քեզ սիրում եմ' },
  { lang: 'Vietnamese', text: 'Anh yêu em' },
  { lang: 'Filipino', text: 'Mahal kita' },
  { lang: 'Malay', text: 'Saya cintakan awak' },
  { lang: 'Swahili', text: 'Nakupenda' },
  { lang: 'Zulu', text: 'Ngiyakuthanda' },
  { lang: 'Danish', text: 'Jeg elsker dig' },
  { lang: 'Samoan', text: 'Ou te alofa ia te oe' },
  { lang: 'Tongan', text: "'Oku ou 'ofa atu" },
  { lang: 'Fijian', text: 'Au domoni iko' },
  { lang: 'Haitian Creole', text: 'Mwen renmen ou' },
  { lang: 'Quechua', text: 'Munakuyki' },
  { lang: 'Guarani', text: 'Rohayhu' },
  { lang: 'Sundanese', text: 'Abdi bogoh ka anjeun' },
  { lang: 'Cebuano', text: 'Gihigugma tika' },
  { lang: 'Corsican', text: 'Ti tengu caru' },
  { lang: 'Igbo', text: "A hụrụ m gị n'anya" },
  { lang: 'Somali', text: 'Waan ku jeclahay' },
  { lang: 'Xhosa', text: 'Ndiyakuthanda' },
  { lang: 'Yoruba', text: 'Mo nifẹ rẹ' },
  { lang: 'Hausa', text: 'Ina son ka' },
  { lang: 'Maori', text: 'Kei te aroha au ki a koe' },
  { lang: 'Scottish Gaelic', text: 'Tha gaol agam ort' },
  { lang: 'Esperanto', text: 'Mi amas vin' },

  // Regional European & Central Asian languages
  { lang: 'Basque', text: 'Maite zaitut' },
  { lang: 'Welsh', text: "Rwy'n dy garu di" },
  { lang: 'Irish', text: 'Tá grá agam duit' },
  { lang: 'Icelandic', text: 'Ég elska þig' },
  { lang: 'Maltese', text: 'Inħobbok' },
  { lang: 'Luxembourgish', text: 'Ech hunn dech gär' },
  { lang: 'Faroese', text: 'Eg elski teg' },
  { lang: 'Breton', text: 'Da garout a ran' },
  { lang: 'Occitan', text: "T'aimi" },
  { lang: 'West Frisian', text: 'Ik hâld fan dy' },
  { lang: 'Tatar', text: 'Мин сине яратам' },
  { lang: 'Tajik', text: 'Ман туро дӯст медорам' },
  { lang: 'Kyrgyz', text: 'Мен сени сүйөм' },
  { lang: 'Uzbek', text: 'Men seni sevaman' },
  { lang: 'Turkmen', text: 'Men seni söýýärin' },
  { lang: 'Kurdish', text: 'Ez ji te hez dikim' },
  { lang: 'Mongolian', text: 'Би чамд хайртай' },
  { lang: 'Kazakh', text: 'Мен сені жақсы көремін' },

  // Wider Europe
  { lang: 'Dutch', text: 'Ik hou van jou' },
  { lang: 'Swedish', text: 'Jag älskar dig' },
  { lang: 'Norwegian', text: 'Jeg elsker deg' },
  { lang: 'Finnish', text: 'Minä rakastan sinua' },
  { lang: 'Polish', text: 'Kocham cię' },
  { lang: 'Czech', text: 'Miluji tě' },
  { lang: 'Slovak', text: 'Ľúbim ťa' },
  { lang: 'Hungarian', text: 'Szeretlek' },
  { lang: 'Romanian', text: 'Te iubesc' },
  { lang: 'Bulgarian', text: 'Обичам те' },
  { lang: 'Serbian', text: 'Волим те' },
  { lang: 'Croatian', text: 'Volim te' },
  { lang: 'Bosnian', text: 'Ja te volim' },
  { lang: 'Slovenian', text: 'Ljubim te' },
  { lang: 'Ukrainian', text: 'Я тебе кохаю' },
  { lang: 'Belarusian', text: 'Я цябе кахаю' },
  { lang: 'Lithuanian', text: 'Aš tave myliu' },
  { lang: 'Latvian', text: 'Es tevi mīlu' },
  { lang: 'Estonian', text: 'Ma armastan sind' },
  { lang: 'Albanian', text: 'Të dua' },
  { lang: 'Macedonian', text: 'Те сакам' },
  { lang: 'Catalan', text: "T'estimo" },
  { lang: 'Galician', text: 'Quérote' },
  { lang: 'Latin', text: 'Ego te amo' },
  { lang: 'Yiddish', text: 'איך האָב דיך ליב' },

  // South, Southeast, East & Western Asia
  { lang: 'Chinese (Traditional)', text: '我愛你' },
  { lang: 'Tamil', text: 'நான் உன்னை காதலிக்கிறேன்' },
  { lang: 'Telugu', text: 'నేను నిన్ను ప్రేమిస్తున్నాను' },
  { lang: 'Marathi', text: 'मी तुझ्यावर प्रेम करतो' },
  { lang: 'Gujarati', text: 'હું તને પ્રેમ કરું છું' },
  { lang: 'Punjabi', text: 'ਮੈਂ ਤੁਹਾਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ' },
  { lang: 'Kannada', text: 'ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ' },
  { lang: 'Malayalam', text: 'ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു' },
  { lang: 'Nepali', text: 'म तिमीलाई माया गर्छु' },
  { lang: 'Burmese', text: 'ချစ်တယ်' },
  { lang: 'Lao', text: 'ຂ້ອຍຮັກເຈົ້າ' },
  { lang: 'Indonesian', text: 'Aku cinta kamu' },
  { lang: 'Javanese', text: 'Aku tresna marang sliramu' },
  { lang: 'Azerbaijani', text: 'Mən səni sevirəm' },
  { lang: 'Pashto', text: 'زه تا سره مینه لرم' },

  // Africa, Pacific & Americas
  { lang: 'Afrikaans', text: 'Ek is lief vir jou' },
  { lang: 'Shona', text: 'Ndinokuda' },
  { lang: 'Chichewa', text: 'Ndimakukonda' },
  { lang: 'Kinyarwanda', text: 'Ndagukunda' },
  { lang: 'Luganda', text: 'Nkwagala' },
  { lang: 'Malagasy', text: 'Tiako ianao' },
  { lang: 'Oromo', text: 'Sin jaalladha' },
  { lang: 'Tigrinya', text: 'የፍቅረኪ እየ' },
  { lang: 'Wolof', text: 'Dama la nob' },
  { lang: 'Hawaiian', text: 'Aloha wau iā ʻoe' },
  { lang: 'Tahitian', text: 'Ua here vau ia oe' },
  { lang: 'Nahuatl', text: 'Nimitznequi' },
] as const;

const VARIATION_SUFFIXES = ['', '!', ' ~', ' ♥', '  ', ' ·'] as const;

/**
 * Generates a lightly varied copy of a language phrase so repeated copies
 * are not pixel-identical.
 */
export function formatVariantText(baseText: string, copyIndex: number): string {
  const mod = copyIndex % 6;
  if (mod === 0) return baseText;
  if (mod === 4) return ` ${baseText} `;
  return `${baseText}${VARIATION_SUFFIXES[mod]}`;
}

/**
 * Returns the visual variant phrase rendered in the texture atlas for a given
 * language (variant 0 = clean native phrase, variant 1 = subtle expressive variant).
 */
export function getAtlasVariantText(langIndex: number, variantIndex: number): string {
  const entry = LANGUAGES[langIndex];
  if (variantIndex === 0) return entry.text;
  const decor = langIndex % 3;
  if (decor === 0) return `${entry.text} ♥`;
  if (decor === 1) return `${entry.text}!`;
  return `${entry.text} ~`;
}

/**
 * Expands the 117 languages into exactly 22,186 sentence records:
 * 117 * 189 = 22,113 plus 1 extra copy for the first 73 languages = 22,186.
 */
export function expandSentences(
  languages: readonly LanguageEntry[] = LANGUAGES,
): SentenceInstance[] {
  const result: SentenceInstance[] = [];
  let id = 0;

  for (let langIndex = 0; langIndex < languages.length; langIndex++) {
    const copies =
      langIndex < EXTRA_COPY_LANGUAGES
        ? BASE_COPIES_PER_LANGUAGE + 1
        : BASE_COPIES_PER_LANGUAGE;
    const baseText = languages[langIndex].text;

    for (let copyIndex = 0; copyIndex < copies; copyIndex++) {
      // Roughly 35% of copies use the expressive atlas variant
      const variantIndex = copyIndex % 3 === 1 ? 1 : 0;
      result.push({
        id: id++,
        langIndex,
        copyIndex,
        variantIndex,
        text: formatVariantText(baseText, copyIndex),
      });
    }
  }

  return result;
}

/**
 * Curated iconic phrases featured in the 10–16 s close-up Cormorant Garamond
 * fly-through spiral inside the bloom.
 */
export const CLOSEUP_PHRASES: readonly LanguageEntry[] = [
  LANGUAGES[0], // English: I Love You
  LANGUAGES[7], // German: Ich liebe dich
  LANGUAGES[3], // French: Je t'aime
  LANGUAGES[4], // Spanish: Te amo
  LANGUAGES[6], // Italian: Ti amo
  LANGUAGES[5], // Portuguese: Eu te amo
  LANGUAGES[8], // Japanese: 愛してる
  LANGUAGES[9], // Korean: 사랑해
  LANGUAGES[10], // Chinese: 我爱你
  LANGUAGES[1], // Hindi: मैं तुमसे प्यार करता हूँ
  LANGUAGES[2], // Bengali: আমি তোমাকে ভালোবাসি
  LANGUAGES[11], // Arabic: أحبك
  LANGUAGES[12], // Russian: Я тебя люблю
  LANGUAGES[15], // Greek: Σ' αγαπώ
  LANGUAGES[13], // Turkish: Seni seviyorum
  LANGUAGES[16], // Hebrew: אני אוהב אותך
  LANGUAGES[24], // Vietnamese: Anh yêu em
  LANGUAGES[27], // Swahili: Nakupenda
  LANGUAGES[29], // Danish: Jeg elsker dig
  LANGUAGES[45], // Scottish Gaelic: Tha gaol agam ort
  LANGUAGES[47], // Basque: Maite zaitut
  LANGUAGES[49], // Irish: Tá grá agam duit
  LANGUAGES[50], // Icelandic: Ég elska þig
  LANGUAGES[22], // Georgian: მიყვარხარ
];
