import { createContext } from 'react';

// Context objects live apart from their providers so provider files export only components
// (keeps React Fast Refresh working).
export const AuthContext = createContext(null);
export const ToastContext = createContext(null);
export const SocketContext = createContext({ connected: false });
