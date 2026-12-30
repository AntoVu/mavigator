/** react-native-worklets for the website, where there is one thread: calling back to it is just calling. */
export const scheduleOnRN = <A extends unknown[]>(fn: (...args: A) => void, ...args: A) => fn(...args);
