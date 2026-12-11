import { describe, expect, it } from 'vitest';
import { getPlainAuthErrorMessage } from '../authErrors';

describe('getPlainAuthErrorMessage', () => {
  it('translates common Firebase Auth codes into plain language without raw error codes', () => {
    const cases: Array<[string, string]> = [
      ['auth/wrong-password', 'does not match'],
      ['auth/invalid-credential', 'does not match'],
      ['auth/user-not-found', 'could not find an account'],
      ['auth/email-already-in-use', 'already exists'],
      ['auth/account-exists-with-different-credential', 'different sign-in method'],
      ['auth/popup-closed-by-user', 'canceled before finishing'],
      ['auth/popup-blocked', 'blocked the sign-in window'],
      ['auth/network-request-failed', 'No internet connection'],
      ['auth/too-many-requests', 'Too many tries'],
      ['auth/weak-password', 'at least 8 characters'],
      ['auth/invalid-email', 'valid email address'],
      ['auth/requires-recent-login', 'sign out and sign back in'],
      ['auth/operation-not-allowed', 'not turned on yet'],
    ];

    for (const [code, expectedSnippet] of cases) {
      const msg = getPlainAuthErrorMessage({ code });
      expect(msg.toLowerCase()).toContain(expectedSnippet.toLowerCase());
      expect(msg).not.toContain('auth/');
    }
  });

  it('handles unknown errors gracefully in plain language', () => {
    const msg = getPlainAuthErrorMessage(new Error('Something unexpected'));
    expect(msg).not.toContain('auth/');
    expect(msg.length).toBeGreaterThan(10);
  });
});
