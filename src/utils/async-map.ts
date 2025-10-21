/**
 * Asynchronously maps an array of items using a provided async transform function.
 * Maintains type safety and preserves the order of results.
 * 
 * @param items Array of input items
 * @param transform Async function to transform each item
 * @returns Promise resolving to array of transformed items
 */
export async function asyncMap<T, U>(
  items: T[],
  transform: (item: T) => Promise<U>
): Promise<U[]> {
  const promises = items.map((item) => transform(item));
  return Promise.all(promises);
}
