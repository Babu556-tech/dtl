/**
 * Canonical composition, strength, dosage form & unit price equivalence helpers.
 * Guarantees fixed-dose combinations match EVERY active ingredient, strength and dosage form.
 */

const SALT_NOISE_WORDS = /\b(hydrochloride|hcl|trihydrate|besylate|besilate|sodium|potassium|ip|bp|usp)\b/gi;

function normalizeForm(form) {
  return String(form || 'tablet').toLowerCase().trim();
}

function normalizeStrength(strength) {
  return String(strength || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/\//g, '+');
}

function extractInlineStrength(text) {
  const matches = String(text || '').match(/\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)/gi);
  if (!matches) return '';
  return matches.map(m => m.toLowerCase().replace(/\s+/g, '')).sort().join('+');
}

/**
 * Splits a composition string (e.g. "Amoxicillin 500mg + Clavulanic Acid 125mg")
 * into a sorted canonical list of normalized ingredients + normalized strength.
 */
function canonicalMedicineSignature(medicine) {
  const rawComp = String(medicine?.composition || medicine?.generic_name || '').trim();
  const rawStrength = String(medicine?.strength || '').trim();
  const form = normalizeForm(medicine?.form);

  const parts = rawComp
    .split(/\s*(?:\+|,|&|\/(?!ml\b))\s*/i)
    .map(p => p.trim())
    .filter(Boolean);

  const ingredientParts = [];
  const inlineStrengths = [];

  for (const part of parts) {
    const partStrengths = part.match(/\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)/gi);
    if (partStrengths) {
      partStrengths.forEach(s => inlineStrengths.push(s.toLowerCase().replace(/\s+/g, '')));
    }
    const cleanName = part
      .replace(/\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)(?:\s*\/\s*\d*\s*(?:mg|ml))?/gi, '')
      .replace(SALT_NOISE_WORDS, '')
      .replace(/[()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (cleanName) ingredientParts.push(cleanName);
  }

  ingredientParts.sort();
  const dedupedIngredients = [...new Set(ingredientParts)];

  const normalizedStrength = normalizeStrength(rawStrength) || inlineStrengths.sort().join('+');

  return {
    ingredients: dedupedIngredients,
    ingredientsKey: dedupedIngredients.join(' + '),
    strengthKey: normalizedStrength,
    formKey: form
  };
}

function isExactGenericEquivalent(medA, medB) {
  if (!medA || !medB) return false;
  const sigA = canonicalMedicineSignature(medA);
  const sigB = canonicalMedicineSignature(medB);
  if (sigA.ingredients.length === 0 || sigA.ingredients.length !== sigB.ingredients.length) {
    return false;
  }
  return (
    sigA.ingredientsKey === sigB.ingredientsKey &&
    sigA.strengthKey === sigB.strengthKey &&
    sigA.formKey === sigB.formKey
  );
}

function computePricePerUnit(packPrice, packSizeStr = '10 units') {
  if (packPrice === null || packPrice === undefined || !Number.isFinite(Number(packPrice))) {
    return null;
  }
  const numPrice = Number(packPrice);
  const match = String(packSizeStr || '').match(/(\d+(?:\.\d+)?)/);
  const units = match ? Number(match[1]) : 1;
  if (!Number.isFinite(units) || units <= 0) return numPrice;
  return Number((numPrice / units).toFixed(2));
}

module.exports = {
  normalizeForm,
  normalizeStrength,
  canonicalMedicineSignature,
  isExactGenericEquivalent,
  computePricePerUnit
};

