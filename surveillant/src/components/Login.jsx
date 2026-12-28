import { useState } from 'react';

import * as api from '../api.js';

const LOGIN_ERRORS = {
  CERTIFICATION_CENTER_IS_ARCHIVED: 'Le centre de certification est désactivé.',
  SESSION_FINALIZED: "La session a été finalisée. L'accès à son espace surveillant n'est plus possible.",
  SESSION_NOT_JOINABLE: "La session n'est pas encore accessible.",
};

export function Login({ initialError, onLogin }) {
  const [error, setError] = useState(initialError);

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    try {
      await api.login(values);
      onLogin();
    } catch (error) {
      api.clearAuth();
      setError(
        LOGIN_ERRORS[error.code] ??
          (error.status < 500
            ? 'Les informations saisies sont incorrectes.'
            : 'Une erreur a eu lieu. Merci de réessayer.'),
      );
    }
  }

  return (
    <main className="login">
      <h1>Espace surveillant</h1>
      <form onSubmit={submit}>
        <fieldset>
          <legend>Mon compte Pix</legend>
          <label>
            Adresse e-mail ou identifiant <input name="username" autoComplete="username" required />
          </label>
          <label>
            Mot de passe <input name="password" type="password" autoComplete="current-password" required />
          </label>
        </fieldset>
        <fieldset>
          <legend>Session à surveiller</legend>
          <label>
            Numéro de la session <input name="sessionId" inputMode="numeric" pattern="[0-9]+" required />
          </label>
          <label>
            Mot de passe de la session{' '}
            <input name="invigilatorPassword" autoComplete="off" placeholder="C-XXXXXX" required />
          </label>
        </fieldset>
        <p className="error" role="alert">
          {error}
        </p>
        <button>Surveiller la session</button>
      </form>
    </main>
  );
}
