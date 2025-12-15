/**
 * Safe accessor for Environment Variables.
 * Handles Vite (import.meta.env) and Node (process.env) contexts.
 */
export const getEnv = (key: string): string => {
  // 1. Try Vite's import.meta.env
  if (typeof import.meta !== 'undefined' && (import.meta as any).env && (import.meta as any).env[key]) {
    return (import.meta as any).env[key];
  }
  
  // 2. Try process.env (if shimmed by build tool)
  try {
    // @ts-ignore
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      // @ts-ignore
      return process.env[key];
    }
  } catch (e) {
    // Ignore ReferenceErrors
  }

  return "";
};