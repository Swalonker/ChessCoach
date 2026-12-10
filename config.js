// Accounts on the website run on a Supabase project. Both values below are
// public by design (they ship to every visitor's browser); what each account
// may read and write is decided by the access rules in supabase/setup.sql.
//
// Leave them empty to switch accounts off: the app then works from this
// browser's own storage only, exactly as it did before accounts existed.
export const SUPABASE_URL = "https://zdsbrtotoalrmalstiej.supabase.co";
export const SUPABASE_KEY = "sb_publishable_x7iedw07ZiGhmUkTDLY8QA_L9QiefNA";

// Supabase's built-in mailer only delivers to the project owner's own address.
// Set this to true once the project sends mail through its own SMTP service;
// the "Forgot your password?" link then appears on the login form.
export const PASSWORD_EMAILS = false;
