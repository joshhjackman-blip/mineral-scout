/** Join-link path for a team-admin invite. */
export function teamAdminInviteRedirect(email: string, isExistingUser: boolean): string {
  const base = `/auth?welcome=admin&email=${encodeURIComponent(email)}`
  // Existing accounts (Brad) land in the app and see the skip-trace popup.
  // New workspace owners must finish /onboard with a payment method.
  return isExistingUser ? base : `${base}&next=/onboard`
}
