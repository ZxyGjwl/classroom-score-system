// 随机算法工具

// Fisher-Yates 洗牌算法
export function fisherYatesShuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 随机抽取
export function randomPick<T>(
  items: T[],
  count: number = 1,
  exclude: T[] = []
): T[] {
  const pool = items.filter(item => !exclude.includes(item));
  if (pool.length === 0) return [];
  if (count >= pool.length) return fisherYatesShuffle(pool);
  
  const shuffled = fisherYatesShuffle(pool);
  return shuffled.slice(0, count);
}

// 随机选择一个元素
export function randomPickOne<T>(items: T[], exclude: T[] = []): T | null {
  const result = randomPick(items, 1, exclude);
  return result.length > 0 ? result[0] : null;
}

