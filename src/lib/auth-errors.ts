export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

/** Say what went wrong in words the student can act on. */
export function explainAuthError(error: { status: number; code?: string | undefined }): string {
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password do not match an account.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with that email already exists. Sign in instead.";
    case "INVALID_EMAIL":
    case "VALIDATION_ERROR":
      return "Enter a full email address, such as name@example.com.";
    case "PASSWORD_TOO_SHORT":
      return `Use at least ${MIN_PASSWORD} characters for the password.`;
    case "PASSWORD_TOO_LONG":
      return `Use at most ${MAX_PASSWORD} characters for the password.`;
    case "INVALID_TOKEN":
      return "This link has expired or has already been used. Ask for a new one.";
    case "ACCOUNT_SUSPENDED":
      return "This account is suspended. Contact your course administrator.";
    case "INVALID_PASSWORD":
      return "The current password is not right.";
    case "RESET_PASSWORD_DISABLED":
      return "This server cannot send email yet, so passwords cannot be reset.";
  }
  if (error.status === 429) return "Too many tries. Wait a minute, then try again.";
  if (error.status === 503) return "Accounts are not available right now. You can keep learning without one.";
  return "The server could not be reached. Check your connection and try again.";
}
