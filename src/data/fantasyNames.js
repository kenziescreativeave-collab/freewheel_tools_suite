// Original phonetic tables per race.
// Syllable shapes: V (nucleus), VC, CV, CVC, CVV (long nucleus). Patterns are arrays of shapes, one per syllable.
// Surnames: joiner ' ' capitalises the suffix ("Gor Gro"); joiner '' lowercases it ("Ironbeard").

export const FANTASY_RACES = {
  Elf: {
    onsets: ['l', 'th', 's', 'n', 'm', 'v', 'c', 'f', 'r', 'gl', 'lh', 'sh', 'dr', 'ly'],
    nuclei: ['a', 'ae', 'e', 'i', 'ia', 'ie', 'o', 'ei', 'ay', 'y', 'ea'],
    longNuclei: ['aa', 'ae', 'ie', 'ei', 'ia', 'ai'],
    codas: ['l', 'n', 'r', 's', 'th', 'nd', 'll', 'el', 'ran', 'wen', 'ril', 'dor'],
    patterns: [['CV', 'CVC'], ['CVV', 'CV'], ['CVC', 'CVV'], ['CV', 'CV', 'CVC'], ['CVC'], ['CV', 'CVV'], ['CVC', 'CVC']],
    surnames: {
      roots: ['Sil', 'Aer', 'Lor', 'Thal', 'Ala', 'Cel', 'Mir', 'Ith', 'Vael', 'Eli', 'Nim', 'Tar'],
      suffixes: ['iel', 'wen', 'dor', 'ril', 'anar', 'ael'],
      joiner: '',
    },
  },

  Orc: {
    onsets: ['gr', 'th', 'z', 'br', 'kr', 'd', 'g', 'm', 'h', 'k', 'bl', 'thr', 'sk', 'dr', 'v'],
    nuclei: ['a', 'o', 'u', 'ag', 'og', 'ar', 'ug', 'uk'],
    longNuclei: ['oo', 'uu', 'ao', 'au'],
    codas: ['k', 'g', 'sh', 'rk', 'm', 'rg', 'gh', 'd', 'x', 'z', 'th', 'ck', 'nk', 'rz'],
    patterns: [['CV', 'CVC'], ['CVC', 'CVC'], ['CV', 'CVV'], ['CVC'], ['CV', 'CV', 'CVC'], ['CVV', 'CVC']],
    surnames: {
      roots: ['Gor', 'Bul', 'Dro', 'Mog', 'Ruk', 'Skar', 'Vro', 'Urk', 'Grol', 'Mug'],
      suffixes: ['gro', 'thrak', 'mak', 'zug', 'rak', 'bane', 'maw', 'ugh', 'dakk'],
      joiner: ' ',
    },
  },

  Dwarf: {
    onsets: ['b', 'd', 'br', 'dr', 'f', 'g', 'gr', 'h', 'k', 'm', 'n', 'r', 'th', 'thr', 'st', 't', 'v', 'z'],
    nuclei: ['a', 'o', 'u', 'i', 'ar', 'or', 'un', 'ur'],
    longNuclei: ['oa', 'ou', 'ai', 'ao'],
    codas: ['n', 'm', 'r', 'k', 'rn', 'ld', 'g', 'dr', 'nd', 'rk', 'gn', 'ng', 'rd', 'rm'],
    patterns: [['CVC', 'CV'], ['CV', 'CVC'], ['CVC'], ['CVC', 'CVC'], ['CV', 'CVV'], ['CVC', 'CV', 'CVC']],
    surnames: {
      roots: ['Iron', 'Stone', 'Gold', 'Deep', 'Anvil', 'Grim', 'Copper', 'Flint', 'Ember', 'Brass', 'Coal'],
      suffixes: ['beard', 'fist', 'hammer', 'forge', 'delver', 'shield', 'brow', 'axe', 'helm', 'stone'],
      joiner: '',
    },
  },

  Tiefling: {
    onsets: ['v', 'z', 'x', 'n', 'm', 's', 'r', 'k', 'th', 'ph', 'sh', 'c', 'ny', 'zh', 'dr'],
    nuclei: ['a', 'e', 'i', 'o', 'u', 'ae', 'ei', 'ia', 'ai', 'y'],
    longNuclei: ['ea', 'ia', 'ou', 'ei', 'ae'],
    codas: ['s', 'x', 'th', 'r', 'n', 'l', 'm', 'ss', 'ra', 'rel', 'zar', 'ph'],
    patterns: [['CV', 'CVC'], ['CVV', 'CV'], ['CVC', 'CVC'], ['CV', 'CV', 'CVC'], ['CVC'], ['VC', 'CVV']],
    surnames: {
      roots: ['Vex', 'Mor', 'Zar', 'Ash', 'Ny', 'Cael', 'Lil', 'Mal', 'Ser', 'Vir'],
      suffixes: ['ren', 'thar', 'moor', 'vek', 'ith', 'dane', 'sair', 'vire'],
      joiner: '',
    },
  },

  Dragon: {
    onsets: ['v', 'x', 'z', 'r', 'k', 'th', 'ky', 'sh', 'vr', 's', 'kh', 'dr'],
    nuclei: ['a', 'o', 'i', 'u', 'y', 'ar', 'or', 'ax', 'ir'],
    longNuclei: ['aa', 'ai', 'oa', 'ei', 'ou'],
    codas: ['x', 'th', 'rax', 'kar', 'ss', 'ar', 'ath', 'ven', 'zor', 'nax', 'rr', 'thar', 'k'],
    patterns: [['CV', 'CVC'], ['CVC', 'CVC'], ['CVV', 'CVC'], ['CV', 'CV', 'CVC'], ['CVC'], ['CV', 'CVV']],
    surnames: {
      roots: ['Vyr', 'Ashk', 'Dra', 'Ith', 'Sol', 'Kha', 'Thar', 'Zyn', 'Ker', 'Mor'],
      suffixes: ['vakor', 'rath', 'azura', 'mir', 'szar', 'kesh', 'nox', 'drax'],
      joiner: ' ',
    },
  },

  Human: {
    onsets: ['b', 'c', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'w', 'br', 'cl', 'dr', 'fr', 'gr', 'pr', 'st', 'tr', 'th', 'ch'],
    nuclei: ['a', 'e', 'i', 'o', 'u', 'ai', 'ea', 'ie', 'ou'],
    longNuclei: ['ai', 'ea', 'ie', 'oa', 'ou', 'ee'],
    codas: ['n', 'l', 'r', 's', 't', 'd', 'm', 'nd', 'rt', 'rk', 'ld', 'ch', 'ck', 'lf', 'ry', 'nt', 'ng'],
    patterns: [['CV', 'CVC'], ['CVC', 'CV'], ['CVC'], ['CV', 'CVV'], ['CVC', 'CVC'], ['CV', 'CVC', 'CV']],
    surnames: {
      roots: ['Ash', 'Bram', 'Cole', 'Dun', 'Fal', 'Gray', 'Hale', 'Marsh', 'Ward', 'Thorne', 'Brook', 'Wil'],
      suffixes: ['field', 'well', 'wood', 'smith', 'ford', 'by', 'man', 'shire', 'hart', 'wick'],
      joiner: '',
    },
  },
};

export const FANTASY_RACE_NAMES = Object.keys(FANTASY_RACES);
