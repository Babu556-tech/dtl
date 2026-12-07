const { Medicine } = require('../db/mongo');
const { canonicalMedicineSignature } = require('../domain/compositionMatcher');

/**
 * Symptom-only lexicon: queries matching symptom phrases DO NOT auto-recommend medicines.
 * They route to the "Ask your pharmacist" category screen and log unmet intent in SearchEvent.
 */
const SYMPTOM_LEXICON = [
  { term: 'fever', category: 'Fever & Body Pain', guidance: 'Ask your pharmacist for an appropriate antipyretic (tablet or pediatric syrup) based on patient age and dosage.' },
  { term: 'fever tablet', category: 'Fever & Body Pain', guidance: 'Ask your pharmacist for an appropriate antipyretic based on age, medical history, and allergies.' },
  { term: 'headache', category: 'Headache & Pain Relief', guidance: 'Ask your pharmacist to recommend pain relief and check warning signs such as persistent migraine or high blood pressure.' },
  { term: 'body pain', category: 'Pain & Inflammation', guidance: 'Ask your pharmacist before taking NSAIDs or combination analgesics, especially with gastric ulcers or kidney conditions.' },
  { term: 'cold', category: 'Cold, Cough & Allergy', guidance: 'Ask your pharmacist to distinguish viral cold symptoms from bacterial infections or allergies.' },
  { term: 'cough', category: 'Cold, Cough & Allergy', guidance: 'Ask your pharmacist for dry vs wet cough guidance and avoid unprescribed antibiotics.' },
  { term: 'acidity', category: 'Acidity & Digestive Care', guidance: 'Ask your pharmacist about timing antacids or PPIs safely relative to other daily medicines.' },
  { term: 'gastric', category: 'Acidity & Digestive Care', guidance: 'Ask your pharmacist before combining antacids with blood thinners or antibiotics.' },
  { term: 'allergy', category: 'Allergy & Skin Relief', guidance: 'Ask your pharmacist about non-drowsy antihistamines or seek urgent care if breathing difficulty occurs.' },
  { term: 'infection', category: 'Infections (Prescription Required)', guidance: 'Antibiotics require a registered prescriber prescription. Ask your pharmacist or visit a PHC doctor.' },
  { term: 'sugar', category: 'Blood Sugar / Diabetes Care', guidance: 'Diabetes medicines must match your prescribed strength and schedule. Ask your pharmacist or doctor.' },
  { term: 'bp', category: 'Blood Pressure Care', guidance: 'Blood pressure medicines require exact prescribed dosage. Never change strength without a prescriber.' },
  { term: 'asthma', category: 'Breathing & Inhaler Care', guidance: 'Inhaler technique and reliever vs preventer strengths matter. Confirm with your pharmacist or doctor.' },
  { term: 'ಜ್ವರ', category: 'Fever & Body Pain (ಜ್ವರ)', guidance: 'ರೋಗಲಕ್ಷಣಗಳಿಗೆ ಸರಿಯಾದ ಪ್ರಮಾಣಕ್ಕಾಗಿ ನಿಮ್ಮ ಔಷಧಿಗಾರರನ್ನು (Pharmacist) ಕೇಳಿ.' },
  { term: 'ಜ್ವರದ ಮಾತ್ರೆ', category: 'Fever & Body Pain (ಜ್ವರ)', guidance: 'ವಯಸ್ಸು ಮತ್ತು ಪ್ರಮಾಣವನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಲು ನಿಮ್ಮ ಔಷಧಿಗಾರರನ್ನು ಕೇಳಿ.' },
  { term: 'ತಲೆನೋವು', category: 'Headache & Pain Relief (ತಲೆನೋವು)', guidance: 'ತಲೆನೋವಿಗೆ ಸುರಕ್ಷಿತ ಔಷಧಕ್ಕಾಗಿ ನಿಮ್ಮ ಔಷಧಿಗಾರರನ್ನು ಕೇಳಿ.' },
  { term: 'बुखार', category: 'Fever & Body Pain (बुखार)', guidance: 'सही खुराक और आयु के अनुसार दवा के लिए अपने फार्मासिस्ट से पूछें।' },
  { term: 'बुखार की दवा', category: 'Fever & Body Pain (बुखार)', guidance: 'लक्षणों के लिए बिना सलाह के कॉम्बिनेशन दवा न लें—अपने फार्मासिस्ट से पूछें।' },
  { term: 'सिरदर्द', category: 'Headache & Pain Relief (सिरदर्द)', guidance: 'सुरक्षित दर्द निवारक विकल्प के लिए अपने फार्मासिस्ट से पूछें।' }
];

const SYMPTOM_TERM_SET = new Set(SYMPTOM_LEXICON.map(s => s.term.toLowerCase()));

function normalizeText(str) {
  return String(str || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s.+]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactAlphaNum(str) {
  return normalizeText(str).replace(/[\s.+]/g, '');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[a.length][b.length];
}

class SearchIndexService {
  constructor() {
    this.entries = [];
    this.loaded = false;
  }

  async buildIndex() {
    const meds = await Medicine.find({}).lean();
    this.entries = meds.map(m => {
      const brandNorm = normalizeText(m.brand_name);
      const brandCompact = compactAlphaNum(m.brand_name);
      const genericNorm = normalizeText(m.generic_name);
      const genericCompact = compactAlphaNum(m.generic_name);
      const compNorm = normalizeText(m.composition);
      const compCompact = compactAlphaNum(m.composition);
      const strengthNorm = normalizeText(m.strength);
      const formNorm = normalizeText(m.form);
      // Filter out pure symptom aliases so symptom queries NEVER map to products
      const productAliases = (m.aliases || [])
        .map(a => ({ raw: a.alias, norm: normalizeText(a.alias), compact: compactAlphaNum(a.alias), language: a.language || 'en' }))
        .filter(a => a.norm && !SYMPTOM_TERM_SET.has(a.norm));

      const tokens = [...new Set(
        [brandNorm, genericNorm, compNorm, ...productAliases.map(a => a.norm)]
          .join(' ')
          .split(/\s+/)
          .filter(t => t.length >= 3)
      )];

      return {
        med: m,
        brandNorm,
        brandCompact,
        genericNorm,
        genericCompact,
        compNorm,
        compCompact,
        strengthNorm,
        formNorm,
        productAliases,
        tokens,
        signature: canonicalMedicineSignature(m)
      };
    });
    this.loaded = true;
    return this.entries.length;
  }

  async ensureLoaded() {
    if (!this.loaded) {
      await this.buildIndex();
    }
  }

  detectSymptomQuery(rawQuery) {
    const norm = normalizeText(rawQuery);
    if (!norm) return null;
    for (const s of SYMPTOM_LEXICON) {
      if (norm === s.term.toLowerCase() || (norm.length >= 4 && norm === `${s.term.toLowerCase()} medicine`)) {
        return {
          matched_term: s.term,
          category: s.category,
          guidance: s.guidance,
          heading: 'Ask your pharmacist',
          raw_query: rawQuery.trim()
        };
      }
    }
    return null;
  }

  /**
   * Deterministic ordered search pipeline:
   * exact_brand -> exact_generic -> composition / alias -> prefix / strength_form -> typo tolerance.
   * Never fabricates matches or auto-picks a single strength when multiple exist.
   */
  async searchCatalog(rawQuery, { strength = null, form = null, refresh = false } = {}) {
    if (refresh || !this.loaded) {
      await this.buildIndex();
    }

    const norm = normalizeText(rawQuery);
    const compact = compactAlphaNum(rawQuery);
    if (!norm) {
      return {
        symptomCategory: null,
        matches: [],
        spellingSuggestions: [],
        relatedMatches: [],
        compositionMatches: []
      };
    }

    const symptom = this.detectSymptomQuery(rawQuery);
    if (symptom) {
      return {
        symptomCategory: symptom,
        matches: [],
        spellingSuggestions: [],
        relatedMatches: [],
        compositionMatches: []
      };
    }

    let matches = this._evaluateEntries(norm, compact);

    // Refresh once if cache missed newly inserted catalog items (e.g. during integration tests)
    if (matches.length === 0) {
      await this.buildIndex();
      matches = this._evaluateEntries(norm, compact);
    }

    if (strength) {
      const targetStr = compactAlphaNum(strength);
      matches = matches.filter(m => compactAlphaNum(m.med.strength) === targetStr);
    }
    if (form) {
      const targetForm = normalizeText(form);
      matches = matches.filter(m => normalizeText(m.med.form) === targetForm);
    }

    // Also provide spelling & related suggestions when matches are sparse/empty
    const spellingSuggestions = [];
    if (matches.length === 0 && compact.length >= 4) {
      const seenLabels = new Set();
      for (const e of this.entries) {
        for (const tok of e.tokens) {
          const dist = levenshtein(compact, compactAlphaNum(tok));
          if (dist > 0 && dist <= 2 && !seenLabels.has(e.med.brand_name)) {
            seenLabels.add(e.med.brand_name);
            spellingSuggestions.push({
              medicine_id: e.med.id,
              label: e.med.brand_name,
              generic_name: e.med.generic_name,
              strength: e.med.strength,
              form: e.med.form,
              distance: dist
            });
          }
        }
      }
      spellingSuggestions.sort((a, b) => a.distance - b.distance);
    }

    return {
      symptomCategory: null,
      matches,
      spellingSuggestions: spellingSuggestions.slice(0, 5),
      relatedMatches: [],
      compositionMatches: []
    };
  }

  _evaluateEntries(norm, compact) {
    const tokens = norm.split(/\s+/).filter(Boolean);
    const matches = [];

    for (const e of this.entries) {
      let matchReason = null;
      let matchRank = 99;
      let matchedLabel = null;

      // 1. Exact Brand (e.g. "dolo 650" or "dolo650")
      if (e.brandNorm === norm || e.brandCompact === compact) {
        matchReason = 'exact_brand';
        matchRank = 1;
        matchedLabel = e.med.brand_name;
      }
      // 2. Exact Generic
      else if (e.genericNorm === norm || e.genericCompact === compact) {
        matchReason = 'exact_generic';
        matchRank = 2;
        matchedLabel = e.med.generic_name;
      }
      // 3. Exact Composition / Alias
      else if (e.compNorm === norm || e.compCompact === compact || e.compNorm.includes(norm)) {
        matchReason = 'composition';
        matchRank = 3;
        matchedLabel = e.med.composition;
      } else {
        const exactAlias = e.productAliases.find(a => a.norm === norm || a.compact === compact);
        if (exactAlias) {
          matchReason = 'alias';
          matchRank = 3;
          matchedLabel = exactAlias.raw;
        }
      }

      // 4. Prefix / multi-token + strength/form match (e.g. "paraceta", "dolo", "dolo650", "azithromycin 500")
      if (!matchReason) {
        const tokenMatched = tokens.every(t => {
          const tc = compactAlphaNum(t);
          return (
            e.brandNorm.includes(t) ||
            e.brandCompact.includes(tc) ||
            e.genericNorm.includes(t) ||
            e.genericCompact.includes(tc) ||
            e.compNorm.includes(t) ||
            e.strengthNorm === t ||
            e.formNorm === t ||
            e.productAliases.some(a => a.norm.includes(t) || a.compact.includes(tc))
          );
        });

        if (tokenMatched) {
          const hasBrandOrGenericPrefix =
            e.brandNorm.startsWith(norm) ||
            e.brandCompact.startsWith(compact) ||
            e.genericNorm.startsWith(norm) ||
            e.genericCompact.startsWith(compact);
          matchReason = hasBrandOrGenericPrefix
            ? (e.genericNorm.startsWith(norm) ? 'exact_generic' : 'exact_brand')
            : (tokens.some(t => e.strengthNorm === t || e.formNorm === t) ? 'strength_form' : 'composition');
          matchRank = hasBrandOrGenericPrefix ? 4 : 5;
          matchedLabel = e.med.brand_name;
        }
      }

      // 5. Typo tolerance (Levenshtein <= 2 on query/compact against brand/generic/alias tokens)
      if (!matchReason && compact.length >= 4) {
        let bestDist = 99;
        for (const candidate of [e.brandCompact, e.genericCompact, ...e.tokens]) {
          if (Math.abs(candidate.length - compact.length) <= 2) {
            const d = levenshtein(compact, candidate);
            if (d <= 2 && d < bestDist) bestDist = d;
          }
        }
        if (bestDist <= 2) {
          matchReason = 'suggested_spelling';
          matchRank = 6 + bestDist;
          matchedLabel = e.med.brand_name;
        }
      }

      if (matchReason) {
        matches.push({
          med: e.med,
          match_reason: matchReason,
          matched_label: matchedLabel,
          match_rank: matchRank,
          signature: e.signature
        });
      }
    }

    matches.sort((a, b) => a.match_rank - b.match_rank || a.med.brand_name.localeCompare(b.med.brand_name));
    return matches;
  }

  getAllCategories() {
    const map = new Map();
    for (const s of SYMPTOM_LEXICON) {
      if (!map.has(s.category)) {
        map.set(s.category, { category: s.category, guidance: s.guidance });
      }
    }
    return [...map.values()];
  }
}

const searchIndexService = new SearchIndexService();

module.exports = {
  searchIndexService,
  SYMPTOM_LEXICON,
  normalizeText,
  compactAlphaNum,
  levenshtein
};
