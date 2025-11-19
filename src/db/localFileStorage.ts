// 本地文件存储服务
// 用于将数据保存到本地文件系统，而不是IndexedDB

interface ElectronAPI {
  writeFile: (fileName: string, data: any) => Promise<{ success: boolean; error?: string }>;
  readFile: (fileName: string) => Promise<{ success: boolean; data?: any; error?: string }>;
  fileExists: (fileName: string) => Promise<{ success: boolean; exists: boolean }>;
  deleteFile: (fileName: string) => Promise<{ success: boolean; error?: string }>;
  listFiles: () => Promise<{ success: boolean; files?: string[]; error?: string }>;
  getAppPath: () => Promise<{ success: boolean; userData: string; dataDir: string }>;
  isElectron: boolean;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

// 数据文件名
const DATA_FILES = {
  students: 'students.json',
  scoreRecords: 'score-records.json',
  groups: 'groups.json',
  attendances: 'attendances.json',
  callRecords: 'call-records.json',
  classes: 'classes.json',
};

class LocalFileStorage {
  private cache: Map<string, any[]> = new Map();
  private saveTimeout: Map<string, number> = new Map();
  private readonly SAVE_DELAY = 1000; // 1秒防抖

  // 检查是否在Electron环境中
  isElectron(): boolean {
    return typeof window !== 'undefined' && window.electronAPI?.isElectron === true;
  }

  // 初始化：加载所有数据到缓存
  async initialize(): Promise<void> {
    if (!this.isElectron()) return;

    // 清理缓存中的旧标准表名数据（除了 classes）
    for (const tableName of ['students', 'scoreRecords', 'groups', 'attendances', 'callRecords']) {
      if (this.cache.has(tableName)) {
        this.cache.delete(tableName);
      }
    }

    // 只加载 classes 表（班级列表是全局的，需要立即加载）
    // 其他表（students, scoreRecords等）会在首次使用时按需加载
    await this.loadTable('classes');
  }

  // 获取文件名（支持动态表名）
  private getFileName(tableName: string): string {
    // 如果是标准表名，使用预定义的文件名
    if (tableName in DATA_FILES) {
      return DATA_FILES[tableName as keyof typeof DATA_FILES];
    }
    // 否则使用表名本身作为文件名（支持班级隔离的动态表名）
    return `${tableName}.json`;
  }

  // 加载表数据
  private async loadTable(tableName: string): Promise<void> {
    if (!this.isElectron()) return;

    const fileName = this.getFileName(tableName);
    try {
      const result = await window.electronAPI!.readFile(fileName);
      this.cache.set(tableName, result.success && result.data ? result.data : []);
    } catch (error) {
      this.cache.set(tableName, []);
    }
  }

  // 保存表数据（带防抖）
  private async saveTable(tableName: string): Promise<void> {
    if (!this.isElectron()) return;

    // 清除之前的定时器
    if (this.saveTimeout.has(tableName)) {
      window.clearTimeout(this.saveTimeout.get(tableName)!);
    }

    // 设置新的定时器（防抖）
    const timeout = window.setTimeout(async () => {
      const fileName = this.getFileName(tableName);
      const data = this.cache.get(tableName) || [];
      
      try {
        await window.electronAPI!.writeFile(fileName, data);
      } catch (error) {
        // 静默失败，避免打断用户操作
      }
      
      this.saveTimeout.delete(tableName);
    }, this.SAVE_DELAY);

    this.saveTimeout.set(tableName, timeout);
  }

  // 获取所有记录
  async getAll(tableName: string): Promise<any[]> {
    if (!this.isElectron()) return [];
    
    if (!this.cache.has(tableName)) {
      await this.loadTable(tableName);
    }
    return [...(this.cache.get(tableName) || [])];
  }

  // 根据ID获取记录
  async get(tableName: string, id: string): Promise<any | undefined> {
    const items = await this.getAll(tableName);
    return items.find(item => item.id === id);
  }

  // 添加记录
  async add(tableName: string, item: any): Promise<void> {
    const items = await this.getAll(tableName);
    
    // 检查是否已存在相同ID的记录
    if (item.id) {
      const existingIndex = items.findIndex(i => i.id === item.id);
      if (existingIndex !== -1) {
        items[existingIndex] = { ...items[existingIndex], ...item };
        this.cache.set(tableName, items);
        await this.saveTable(tableName);
        return;
      }
    }
    
    items.push(item);
    this.cache.set(tableName, items);
    await this.saveTable(tableName);
  }

  // 批量添加记录
  async bulkAdd(tableName: string, items: any[]): Promise<void> {
    const existingItems = await this.getAll(tableName);
    
    // 去重：只添加不存在的记录
    const existingIds = new Set(existingItems.map(item => item.id).filter(Boolean));
    const newItems = items.filter(item => !item.id || !existingIds.has(item.id));
    
    if (newItems.length > 0) {
      existingItems.push(...newItems);
      this.cache.set(tableName, existingItems);
      await this.saveTable(tableName);
    }
  }

  // 更新记录
  async update(tableName: string, id: string, updates: Partial<any>): Promise<void> {
    const items = await this.getAll(tableName);
    const index = items.findIndex(item => item.id === id);
    if (index !== -1) {
      items[index] = { ...items[index], ...updates };
      this.cache.set(tableName, items);
      await this.saveTable(tableName);
    }
  }

  // 删除记录
  async delete(tableName: string, id: string): Promise<void> {
    const items = await this.getAll(tableName);
    const filtered = items.filter(item => item.id !== id);
    this.cache.set(tableName, filtered);
    await this.saveTable(tableName);
  }

  // 批量删除记录
  async bulkDelete(tableName: string, ids: string[]): Promise<void> {
    const items = await this.getAll(tableName);
    const filtered = items.filter(item => !ids.includes(item.id));
    this.cache.set(tableName, filtered);
    await this.saveTable(tableName);
  }

  // 清空表
  async clear(tableName: string): Promise<void> {
    this.cache.set(tableName, []);
    
    if (!this.isElectron()) return;
    
    // 清除该表的防抖定时器
    if (this.saveTimeout.has(tableName)) {
      window.clearTimeout(this.saveTimeout.get(tableName)!);
      this.saveTimeout.delete(tableName);
    }
    
    // 立即保存
    const fileName = this.getFileName(tableName);
    const result = await window.electronAPI!.writeFile(fileName, []);
    if (!result.success) {
      throw new Error(result.error);
    }
  }

  // 条件查询
  async where(tableName: string, field: string, value: any): Promise<any[]> {
    const items = await this.getAll(tableName);
    return items.filter(item => item[field] === value);
  }

  // 立即保存所有数据（用于关闭应用前或数据操作后）
  async saveAll(): Promise<void> {
    if (!this.isElectron()) return;
    
    // 清除所有防抖定时器
    this.saveTimeout.forEach(timeout => window.clearTimeout(timeout));
    this.saveTimeout.clear();

    const errors: string[] = [];
    const tablesToSave: string[] = [];
    
    // 收集需要保存的表
    for (const tableName of this.cache.keys()) {
      // 跳过标准表名（除了 classes），只保存班级隔离的表
      if (tableName in DATA_FILES && tableName !== 'classes') {
        continue;
      }
      tablesToSave.push(tableName);
    }
    
    // 逐个保存表（串行执行，避免并发问题）
    for (const tableName of tablesToSave) {
      const fileName = this.getFileName(tableName);
      const data = this.cache.get(tableName) || [];
      
      try {
        const result = await window.electronAPI!.writeFile(fileName, data);
        if (!result.success) {
          errors.push(`${tableName}: ${result.error}`);
          console.error(`保存表失败: ${tableName}`, result.error);
        }
        
        // 在每次保存后稍微等待，确保文件系统稳定
        await new Promise(resolve => setTimeout(resolve, 50));
      } catch (error) {
        const errorMsg = (error as Error).message;
        errors.push(`${tableName}: ${errorMsg}`);
        console.error(`保存表异常: ${tableName}`, error);
      }
    }
    
    if (errors.length > 0) {
      const errorMessage = `数据保存失败: ${errors.join(', ')}`;
      console.error(errorMessage);
      throw new Error(errorMessage);
    }
  }

  // 去重：清理表中重复的记录（基于ID）
  async deduplicateTable(tableName: string): Promise<number> {
    if (!this.isElectron()) return 0;

    const items = await this.getAll(tableName);
    const uniqueItems: any[] = [];
    const seenIds = new Set<string>();
    let duplicateCount = 0;

    for (const item of items) {
      if (item.id) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          uniqueItems.push(item);
        } else {
          duplicateCount++;
        }
      } else {
        uniqueItems.push(item);
      }
    }

    if (duplicateCount > 0) {
      this.cache.set(tableName, uniqueItems);
      await this.saveTable(tableName);
    }

    return duplicateCount;
  }

  // 去重所有表
  async deduplicateAll(): Promise<void> {
    if (!this.isElectron()) return;

    // 只去重 classes 表和缓存中的班级隔离表
    for (const tableName of this.cache.keys()) {
      // 跳过旧的标准表名（除了 classes）
      if (tableName in DATA_FILES && tableName !== 'classes') {
        continue;
      }
      await this.deduplicateTable(tableName);
    }
  }

  // 批量清空多个表（立即保存）
  async clearMultiple(tableNames: string[]): Promise<void> {
    if (!this.isElectron()) {
      throw new Error('批量清空仅支持Electron环境');
    }

    // 清空所有指定的表的缓存
    for (const tableName of tableNames) {
      this.cache.set(tableName, []);
      
      if (this.saveTimeout.has(tableName)) {
        window.clearTimeout(this.saveTimeout.get(tableName)!);
        this.saveTimeout.delete(tableName);
      }
    }

    // 立即保存所有表
    const errors: string[] = [];
    for (const tableName of tableNames) {
      const fileName = this.getFileName(tableName);
      try {
        const result = await window.electronAPI!.writeFile(fileName, []);
        if (!result.success) {
          errors.push(`${tableName}: ${result.error}`);
        }
      } catch (error) {
        errors.push(`${tableName}: ${(error as Error).message}`);
      }
    }

    if (errors.length > 0) {
      throw new Error(`批量清空部分失败: ${errors.join(', ')}`);
    }
  }
}

// 导出单例
export const localFileStorage = new LocalFileStorage();


