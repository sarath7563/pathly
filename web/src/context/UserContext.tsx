import { createContext, useContext } from 'react';

export type AppUser = {
  _id: string;
  name: string;
  email: string;
  picture: string;
  preferences: Record<string, any>;
  createdAt: string;
};

export const UserContext = createContext<AppUser | null>(null);
export const useAppUser = () => useContext(UserContext);
