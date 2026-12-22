// Accounts on the website run on a Supabase project. Both values below are
// public by design (they ship to every visitor's browser); what each account
// may read and write is decided by the access rules in supabase/migrations/20261210000000_accounts.sql.
//
// Leave them empty to switch accounts off: the app then works from this
// browser's own storage only, exactly as it did before accounts existed.
export const SUPABASE_URL = "https://zdsbrtotoalrmalstiej.supabase.co";
export const SUPABASE_KEY = "sb_publishable_x7iedw07ZiGhmUkTDLY8QA_L9QiefNA";

// Supabase's built-in mailer only delivers to the project owner's own address.
// Set this to true once the project sends mail through its own SMTP service;
// the "Forgot your password?" link then appears on the login form.
export const PASSWORD_EMAILS = false;

// The AI coach (aicoach.js, supabase/functions/coach) answers only the accounts
// listed in the function's COACH_ALLOW secret. While that list is short, keep
// this false: people who are not logged in then see nothing of it. Set it to
// true once COACH_ALLOW is "*", and they get a "Log in to ask the coach" note.
export const AI_COACH_PUBLIC = false;
