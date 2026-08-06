/**
 * How the application names itself to a user.
 *
 * ONE place, because branding text that is copy-pasted into screens drifts: the
 * login page carried a footer naming a different product than the browser tab
 * did, and nobody noticed until it was read out loud.
 *
 * This is the PRODUCT's name, not the école's. The école is whatever the tenant
 * is called (`School.name`, shown once authenticated) — the login screen runs
 * before any école is known, so it can only speak for the application.
 */
export const APP_NAME = 'Jean Cocteau International School';
