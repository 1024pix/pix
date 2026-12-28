import { useState } from 'react';

import * as api from '../api.js';
import { Login } from './Login.jsx';
import { Supervising } from './Supervising.jsx';

export function App() {
  const [sessionId, setSessionId] = useState(api.getSupervisedSessionId);
  const [leaveMessage, setLeaveMessage] = useState('');

  function leave(message = '') {
    api.clearAuth();
    setLeaveMessage(message);
    setSessionId(null);
  }

  if (sessionId === null) {
    return <Login initialError={leaveMessage} onLogin={() => setSessionId(api.getSupervisedSessionId())} />;
  }
  return <Supervising sessionId={sessionId} onLeave={leave} />;
}
