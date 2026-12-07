/** Developer-facing logging. Messages are English and never shown to users. */
const PREFIX = '[Pixlance]';

export const logger = {
  debug: (...args: unknown[]): void => {
    if (__DEV__) console.debug(PREFIX, ...args);
  },
  info: (...args: unknown[]): void => console.info(PREFIX, ...args),
  warn: (...args: unknown[]): void => console.warn(PREFIX, ...args),
  error: (...args: unknown[]): void => console.error(PREFIX, ...args),
};
