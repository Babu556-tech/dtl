import { apiClient } from './api';

export const clerkAuthService = {
  // Sync Clerk user with backend database
  async syncUserWithBackend(clerkUser, requestedRole = null, facilityId = null) {
    if (!clerkUser) return null;

    const email = clerkUser.primaryEmailAddress?.emailAddress || '';
    const phone = clerkUser.primaryPhoneNumber?.phoneNumber || '';
    const name = clerkUser.fullName || clerkUser.firstName || email.split('@')[0] || 'User';
    const clerkId = clerkUser.id;
    const metadataRole = clerkUser.publicMetadata?.role;
    const role = requestedRole || metadataRole || 'patient';

    try {
      const res = await apiClient.request('/auth/clerk/sync', {
        method: 'POST',
        body: JSON.stringify({
          clerkId,
          email,
          phone,
          name,
          role,
          facilityId: facilityId || clerkUser.publicMetadata?.facility_id || null
        })
      });

      if (res.token) {
        apiClient.setToken(res.token);
      }
      if (res.user) {
        apiClient.setUser(res.user);
      }
      return res.user;
    } catch (err) {
      console.error('Error syncing Clerk user with backend:', err);
      // Fallback: create client-side user object
      const fallbackUser = {
        id: clerkId,
        clerk_id: clerkId,
        name,
        email,
        phone,
        role,
        facility_id: facilityId || null
      };
      apiClient.setUser(fallbackUser);
      return fallbackUser;
    }
  }
};
