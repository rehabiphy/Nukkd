import { createContext, useContext } from 'react';

// The signed-in account from the auth backend, plus sign-out.
export const SessionContext = createContext({ account: {}, setAccount: () => {}, logout: () => {} });

export const useSession = () => useContext(SessionContext);
