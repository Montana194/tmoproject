import { getBaseURL } from '../api/client';

const GOOGLE_ERRORS = {
  not_configured: 'Google Sign-In is not configured on the server yet. Please use email and password below.',
  cancelled: 'Google Sign-In was cancelled.',
  invalid_state: 'Google Sign-In session expired. Please try again.',
  token_failed: 'Could not verify your Google account. Please try again.',
  profile_failed: 'Could not read your Google email profile. Please try again.',
  role_not_allowed: 'This Google account cannot sign in here.',
};

export function getGoogleErrorMessage(searchString) {
  const code = new URLSearchParams(searchString).get('google_error');
  return code ? (GOOGLE_ERRORS[code] || 'Google Sign-In failed. Please try again.') : '';
}

export default function GoogleContinueButton({ from = 'register' }) {
  const href = `${getBaseURL()}/api/auth/google/redirect?from=${encodeURIComponent(from)}`;

  return (
    <a
      href={href}
      className="button secondary full"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        textDecoration: 'none',
        marginTop: '12px',
        marginBottom: '12px',
        fontWeight: 600,
      }}
    >
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      Continue with Google
    </a>
  );
}
