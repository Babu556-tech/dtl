/**
 * SuggestMedicinesUseCase - Autocomplete suggestions for medicine and vernacular aliases
 */
class SuggestMedicinesUseCase {
  constructor({ medicineRepository }) {
    this.medicineRepository = medicineRepository;
  }

  async execute({ query }) {
    const q = (query || '').trim();
    if (!q || q.length < 1) {
      return { suggestions: [] };
    }
    const suggestions = this.medicineRepository.getSuggestions(q, 6);
    return { suggestions };
  }
}

module.exports = SuggestMedicinesUseCase;
