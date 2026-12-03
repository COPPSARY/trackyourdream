/**
 * Google Calendar and Tasks need "sensitive" Google permissions, which show an unverified-app warning until Google
 * has reviewed the app. While this is false, sign-in asks only for name, email and picture.
 * Before turning it on: get the scopes verified, and put the calendar sections back into the privacy policy.
 */
export const GOOGLE_CALENDAR: boolean = false;
