/**
 * User Entity
 */
class User {
  constructor({ id, phone, name, email, clerk_id, role, language = 'en', created_at }) {
    this.id = id;
    this.phone = phone;
    this.name = name;
    this.email = email;
    this.clerk_id = clerk_id;
    this.role = role; // 'patient' | 'staff' | 'admin'
    this.language = language;
    this.created_at = created_at;
  }

  isAdmin() {
    return this.role === 'admin';
  }

  isStaff() {
    return this.role === 'staff' || this.role === 'admin';
  }
}

module.exports = User;
