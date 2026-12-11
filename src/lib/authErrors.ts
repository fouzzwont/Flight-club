export function getPlainAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';

  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';

  switch (code) {
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'That email or password does not match our records. Please check and try again, or use "Forgot password?".';
    case 'auth/user-not-found':
      return 'We could not find an account with that email address. Please check the spelling or create a new account.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email address. Try signing in with your password, or use "Continue with Google" if you created it with Google.';
    case 'auth/account-exists-with-different-credential':
      return 'This email already has an account using a different sign-in method. Please sign in with the method you used first (email and password, or Google).';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was canceled before finishing. You can tap the button again whenever you are ready.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Please allow pop-up windows for this site and try again.';
    case 'auth/network-request-failed':
      return 'No internet connection right now. Please check your connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many tries in a short time. Please wait a few minutes and try again.';
    case 'auth/weak-password':
      return 'Please choose a stronger password that is at least 8 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address, such as name@example.com.';
    case 'auth/requires-recent-login':
      return 'For your safety, please sign out and sign back in, then try deleting your account again.';
    case 'auth/user-disabled':
      return 'This account is not active right now. Please create a new account or try as a guest.';
    case 'auth/operation-not-allowed':
      return 'Email and password sign-in is not turned on yet for this app. Please use "Continue with Google" or "Try as a guest" for now.';
    default:
      if (message.toLowerCase().includes('offline')) {
        return 'No internet connection right now. Please check your connection and try again.';
      }
      return 'We could not sign you in right now. Please check your details and try again.';
  }
}
