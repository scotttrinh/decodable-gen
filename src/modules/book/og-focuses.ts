export type OrtonGillinghamFocus = {
  id: string
  label: string
  group: string
  phonics: string[]
}

export const ortonGillinghamFocuses: OrtonGillinghamFocus[] = [
  { id: "short-a", label: "Short a", group: "Short vowels", phonics: ["short a"] },
  { id: "short-e", label: "Short e", group: "Short vowels", phonics: ["short e"] },
  { id: "short-i", label: "Short i", group: "Short vowels", phonics: ["short i"] },
  { id: "short-o", label: "Short o", group: "Short vowels", phonics: ["short o"] },
  { id: "short-u", label: "Short u", group: "Short vowels", phonics: ["short u"] },

  { id: "consonant-digraphs", label: "Consonant digraphs (sh, ch, th, wh)", group: "Digraphs", phonics: ["sh", "ch", "th", "wh"] },
  { id: "ck-ng", label: "ck and ng endings", group: "Digraphs", phonics: ["ck", "ng"] },

  { id: "l-blends", label: "L-blends (bl, cl, fl, gl, pl, sl)", group: "Initial blends", phonics: ["bl", "cl", "fl", "gl", "pl", "sl"] },
  { id: "r-blends", label: "R-blends (br, cr, dr, fr, gr, pr, tr)", group: "Initial blends", phonics: ["br", "cr", "dr", "fr", "gr", "pr", "tr"] },
  { id: "s-blends", label: "S-blends (sc, sk, sm, sn, sp, st, sw)", group: "Initial blends", phonics: ["sc", "sk", "sm", "sn", "sp", "st", "sw"] },
  { id: "three-letter-blends", label: "Three-letter blends (scr, spl, spr, str, thr)", group: "Initial blends", phonics: ["scr", "spl", "spr", "str", "thr"] },

  { id: "final-blends", label: "Final blends (ft, lk, lp, lt, mp, nd, nk, nt, sk, sp, st)", group: "Final blends", phonics: ["ft", "lk", "lp", "lt", "mp", "nd", "nk", "nt", "sk", "sp", "st"] },

  { id: "magic-e-a", label: "Magic e: a_e", group: "Magic e (VCe)", phonics: ["a_e"] },
  { id: "magic-e-i", label: "Magic e: i_e", group: "Magic e (VCe)", phonics: ["i_e"] },
  { id: "magic-e-o", label: "Magic e: o_e", group: "Magic e (VCe)", phonics: ["o_e"] },
  { id: "magic-e-u", label: "Magic e: u_e", group: "Magic e (VCe)", phonics: ["u_e"] },
  { id: "magic-e-e", label: "Magic e: e_e", group: "Magic e (VCe)", phonics: ["e_e"] },

  { id: "vowel-teams-long-a", label: "Long a teams (ai, ay)", group: "Vowel teams", phonics: ["ai", "ay"] },
  { id: "vowel-teams-long-e", label: "Long e teams (ee, ea)", group: "Vowel teams", phonics: ["ee", "ea"] },
  { id: "vowel-teams-long-o", label: "Long o teams (oa, ow)", group: "Vowel teams", phonics: ["oa", "ow"] },
  { id: "vowel-teams-long-i", label: "Long i teams (ie, igh)", group: "Vowel teams", phonics: ["ie", "igh"] },
  { id: "vowel-teams-oo", label: "oo (book / moon)", group: "Vowel teams", phonics: ["oo"] },
  { id: "vowel-teams-ou-ow", label: "Diphthongs ou / ow", group: "Vowel teams", phonics: ["ou", "ow"] },
  { id: "vowel-teams-oi-oy", label: "Diphthongs oi / oy", group: "Vowel teams", phonics: ["oi", "oy"] },
  { id: "vowel-teams-au-aw", label: "au / aw", group: "Vowel teams", phonics: ["au", "aw"] },
  { id: "vowel-teams-ew", label: "ew", group: "Vowel teams", phonics: ["ew"] },

  { id: "r-controlled-ar", label: "R-controlled: ar", group: "R-controlled", phonics: ["ar"] },
  { id: "r-controlled-or", label: "R-controlled: or", group: "R-controlled", phonics: ["or"] },
  { id: "r-controlled-er-ir-ur", label: "R-controlled: er / ir / ur", group: "R-controlled", phonics: ["er", "ir", "ur"] },

  { id: "soft-c-g", label: "Soft c and soft g", group: "Soft consonants", phonics: ["soft c", "soft g"] },

  { id: "inflectional-endings", label: "Inflectional endings (-s, -es, -ed, -ing)", group: "Endings", phonics: ["-s", "-es", "-ed", "-ing"] },

  { id: "closed-syllables", label: "Closed syllables", group: "Syllable patterns", phonics: ["closed syllables"] },
  { id: "open-syllables", label: "Open syllables", group: "Syllable patterns", phonics: ["open syllables"] },
  { id: "two-syllable-compounds", label: "Compound words", group: "Syllable patterns", phonics: ["compound words"] },
]

export function resolveOgFocusPhonics(ids: string[]): string[] {
  const lookup = new Map(ortonGillinghamFocuses.map((entry) => [entry.id, entry]))
  const phonics: string[] = []
  for (const id of ids) {
    const entry = lookup.get(id)
    if (entry) phonics.push(...entry.phonics)
  }
  return phonics
}
