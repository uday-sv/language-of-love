import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGUAGES,
  LANGUAGE_COUNT,
  TOTAL_SENTENCES,
  expandSentences,
  CLOSEUP_PHRASES,
} from './languageData';

test('contains exactly 117 unique languages', () => {
  assert.equal(LANGUAGES.length, 117);
  assert.equal(LANGUAGE_COUNT, 117);

  const uniqueLangNames = new Set(LANGUAGES.map((l) => l.lang));
  assert.equal(uniqueLangNames.size, 117);

  for (const entry of LANGUAGES) {
    assert.ok(entry.lang.trim().length > 0, 'lang must be non-empty');
    assert.ok(entry.text.trim().length > 0, `text for ${entry.lang} must be non-empty`);
  }
});

test('starts with the exact required languages and native texts', () => {
  const expectedPrefix: Array<[string, string]> = [
    ['English', 'I Love You'],
    ['Hindi', 'मैं तुमसे प्यार करता हूँ'],
    ['Bengali', 'আমি তোমাকে ভালোবাসি'],
    ['French', "Je t'aime"],
    ['Spanish', 'Te amo'],
    ['Portuguese', 'Eu te amo'],
    ['Italian', 'Ti amo'],
    ['German', 'Ich liebe dich'],
    ['Japanese', '愛してる'],
    ['Korean', '사랑해'],
    ['Chinese (Simplified)', '我爱你'],
  ];

  expectedPrefix.forEach(([lang, text], idx) => {
    assert.equal(LANGUAGES[idx].lang, lang);
    assert.equal(LANGUAGES[idx].text, text);
  });

  const byLang = new Map(LANGUAGES.map((l) => [l.lang, l.text]));
  assert.equal(byLang.get('Turkish'), 'Seni seviyorum');
  assert.equal(byLang.get('Greek'), "Σ' αγαπώ");
  assert.equal(byLang.get('Vietnamese'), 'Anh yêu em');
  assert.equal(byLang.get('Filipino'), 'Mahal kita');
  assert.equal(byLang.get('Malay'), 'Saya cintakan awak');
  assert.equal(byLang.get('Swahili'), 'Nakupenda');
  assert.equal(byLang.get('Zulu'), 'Ngiyakuthanda');
  assert.equal(byLang.get('Danish'), 'Jeg elsker dig');
  assert.equal(byLang.get('Samoan'), 'Ou te alofa ia te oe');
  assert.equal(byLang.get('Tongan'), "'Oku ou 'ofa atu");
  assert.equal(byLang.get('Fijian'), 'Au domoni iko');
  assert.equal(byLang.get('Haitian Creole'), 'Mwen renmen ou');
  assert.equal(byLang.get('Quechua'), 'Munakuyki');
  assert.equal(byLang.get('Guarani'), 'Rohayhu');
  assert.equal(byLang.get('Sundanese'), 'Abdi bogoh ka anjeun');
  assert.equal(byLang.get('Cebuano'), 'Gihigugma tika');
  assert.equal(byLang.get('Corsican'), 'Ti tengu caru');
  assert.equal(byLang.get('Igbo'), "A hụrụ m gị n'anya");
  assert.equal(byLang.get('Somali'), 'Waan ku jeclahay');
  assert.equal(byLang.get('Xhosa'), 'Ndiyakuthanda');
  assert.equal(byLang.get('Yoruba'), 'Mo nifẹ rẹ');
  assert.equal(byLang.get('Hausa'), 'Ina son ka');
  assert.equal(byLang.get('Maori'), 'Kei te aroha au ki a koe');
  assert.equal(byLang.get('Scottish Gaelic'), 'Tha gaol agam ort');
  assert.equal(byLang.get('Esperanto'), 'Mi amas vin');
  assert.ok(byLang.has('Basque'));
  assert.ok(byLang.has('Welsh'));
  assert.ok(byLang.has('Irish'));
  assert.ok(byLang.has('Icelandic'));
  assert.ok(byLang.has('Kazakh'));
  assert.ok(byLang.has('Mongolian'));
});

test('expands into exactly 22,186 sentences with 73 languages having 190 copies and 44 having 189', () => {
  const sentences = expandSentences();
  assert.equal(TOTAL_SENTENCES, 22186);
  assert.equal(sentences.length, 22186);

  const counts = new Array(117).fill(0);
  for (const s of sentences) {
    counts[s.langIndex]++;
  }

  const count190 = counts.filter((c) => c === 190).length;
  const count189 = counts.filter((c) => c === 189).length;
  assert.equal(count190, 73);
  assert.equal(count189, 44);

  // Confirm copies have light textual variations
  const englishCopies = sentences.filter((s) => s.langIndex === 0).slice(0, 6);
  const distinctTexts = new Set(englishCopies.map((s) => s.text));
  assert.ok(distinctTexts.size >= 4);
  assert.ok(CLOSEUP_PHRASES.length >= 16);
});
