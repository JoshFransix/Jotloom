/** Lets only one tab at a time do a task that all of them share. */
export async function oneTabAtATime<T>(
  name: string,
  task: () => Promise<T>,
): Promise<T> {
  const locks = globalThis.navigator?.locks;
  return locks ? await locks.request(name, task) : task();
}
