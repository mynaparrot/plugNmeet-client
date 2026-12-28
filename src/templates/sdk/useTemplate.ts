import { createContext, useContext } from 'react';

export const TemplateIdContext = createContext('default');

export const useTemplate = (): string => useContext(TemplateIdContext);
