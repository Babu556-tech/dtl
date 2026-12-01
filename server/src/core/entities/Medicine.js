/**
 * Medicine Entity
 */
class Medicine {
  constructor({ id, brand_name, generic_name, composition, strength, form, generic_group_id }) {
    this.id = id;
    this.brand_name = brand_name;
    this.generic_name = generic_name;
    this.composition = composition;
    this.strength = strength;
    this.form = form;
    this.generic_group_id = generic_group_id;
  }
}

module.exports = Medicine;
