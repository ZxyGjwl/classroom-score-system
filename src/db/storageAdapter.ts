// 存储适配器 - 统一IndexedDB和本地文件存储的接口
import { db } from './database';
import { localFileStorage } from './localFileStorage';

class StorageAdapter {
  // 当前班级ID（从store获取）
  private _currentClassId: string | null = null;
  
  // 设置当前班级ID
  setCurrentClassId(classId: string | null) {
    this._currentClassId = classId;
  }
  
  // 获取当前班级ID
  getCurrentClassId(): string | null {
    return this._currentClassId;
  }
  
  // 获取带班级前缀的表名
  private getClassTableName(tableName: string): string {
    // classes 表不需要班级前缀
    if (tableName === 'classes') {
      return tableName;
    }
    
    // 如果没有设置班级ID，使用默认表名（向后兼容）
    if (!this._currentClassId) {
      return tableName;
    }
    
    return `${this._currentClassId}_${tableName}`;
  }
  
  // 检查是否使用本地文件存储
  private useLocalStorage(): boolean {
    return localFileStorage.isElectron();
  }

  // 获取所有记录
  async getAll(tableName: string): Promise<any[]> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      return await localFileStorage.getAll(classTableName);
    } else {
      // IndexedDB: 对于非classes表，需要特殊处理
      if (tableName === 'classes') {
        return await (db as any)[tableName].toArray();
      }
      return await (db as any)[tableName].toArray();
    }
  }

  // 根据ID获取记录
  async get(tableName: string, id: string): Promise<any | undefined> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      return await localFileStorage.get(classTableName, id);
    } else {
      return await (db as any)[tableName].get(id);
    }
  }

  // 添加记录
  async add(tableName: string, item: any): Promise<string> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      await localFileStorage.add(classTableName, item);
      return item.id;
    } else {
      return await (db as any)[tableName].add(item);
    }
  }

  // 批量添加记录
  async bulkAdd(tableName: string, items: any[]): Promise<void> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      await localFileStorage.bulkAdd(classTableName, items);
    } else {
      await (db as any)[tableName].bulkAdd(items);
    }
  }

  // 更新记录
  async update(tableName: string, id: string, updates: Partial<any>): Promise<void> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      await localFileStorage.update(classTableName, id, updates);
    } else {
      await (db as any)[tableName].update(id, updates);
    }
  }

  // 删除记录
  async delete(tableName: string, id: string): Promise<void> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      await localFileStorage.delete(classTableName, id);
    } else {
      await (db as any)[tableName].delete(id);
    }
  }

  // 批量删除记录
  async bulkDelete(tableName: string, ids: string[]): Promise<void> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      await localFileStorage.bulkDelete(classTableName, ids);
    } else {
      await (db as any)[tableName].bulkDelete(ids);
    }
  }

  // 清空表
  async clear(tableName: string): Promise<void> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      await localFileStorage.clear(classTableName);
      
      try {
        await db.open();
        await (db as any)[tableName].clear();
      } catch (error) {
        // 忽略IndexedDB清空错误
      }
    } else {
      await (db as any)[tableName].clear();
    }
  }

  // 批量清空多个表（立即保存，不使用事务）
  async clearMultiple(tableNames: string[]): Promise<void> {
    if (this.useLocalStorage()) {
      // 转换为带班级前缀的表名
      const classTableNames = tableNames.map(name => this.getClassTableName(name));
      await localFileStorage.clearMultiple(classTableNames);
      
      try {
        await db.open();
        await db.transaction('rw', tableNames.map(name => (db as any)[name]), async () => {
          for (const tableName of tableNames) {
            await (db as any)[tableName].clear();
          }
        });
      } catch (error) {
        // 忽略IndexedDB清空错误
      }
    } else {
      await db.transaction('rw', tableNames.map(name => (db as any)[name]), async () => {
        for (const tableName of tableNames) {
          await (db as any)[tableName].clear();
        }
      });
    }
  }

  // 条件查询 - where
  async where(tableName: string, field: string, value: any): Promise<any[]> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      return await localFileStorage.where(classTableName, field, value);
    } else {
      return await (db as any)[tableName].where(field).equals(value).toArray();
    }
  }

  // 条件查询 - where with and
  async whereAnd(tableName: string, field: string, value: any, condition: (item: any) => boolean): Promise<any[]> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      const items = await localFileStorage.where(classTableName, field, value);
      return items.filter(condition);
    } else {
      return await (db as any)[tableName].where(field).equals(value).and(condition).toArray();
    }
  }

  // 排序查询
  async orderBy(tableName: string, field: string, reverse: boolean = false): Promise<any[]> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      const items = await localFileStorage.getAll(classTableName);
      items.sort((a, b) => {
        const aVal = a[field];
        const bVal = b[field];
        
        // 处理日期
        if (aVal instanceof Date || bVal instanceof Date) {
          const aTime = aVal instanceof Date ? aVal.getTime() : new Date(aVal).getTime();
          const bTime = bVal instanceof Date ? bVal.getTime() : new Date(bVal).getTime();
          return reverse ? bTime - aTime : aTime - bTime;
        }
        
        // 处理数字
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return reverse ? bVal - aVal : aVal - bVal;
        }
        
        // 处理字符串
        return reverse 
          ? String(bVal).localeCompare(String(aVal))
          : String(aVal).localeCompare(String(bVal));
      });
      return items;
    } else {
      const collection = (db as any)[tableName].orderBy(field);
      return reverse ? await collection.reverse().toArray() : await collection.toArray();
    }
  }

  // 限制查询结果数量
  async limit(tableName: string, count: number, orderByField?: string, reverse: boolean = false): Promise<any[]> {
    const classTableName = this.getClassTableName(tableName);
    
    if (this.useLocalStorage()) {
      const items = orderByField 
        ? await this.orderBy(tableName, orderByField, reverse)
        : await localFileStorage.getAll(classTableName);
      return items.slice(0, count);
    } else {
      const collection = orderByField
        ? (db as any)[tableName].orderBy(orderByField)
        : (db as any)[tableName].toCollection();
      
      const result = reverse ? collection.reverse() : collection;
      return await result.limit(count).toArray();
    }
  }

  // 事务处理（简化版）
  async transaction(tables: string[], callback: () => Promise<void>): Promise<void> {
    if (this.useLocalStorage()) {
      // 本地文件存储不需要事务，直接执行
      await callback();
    } else {
      // IndexedDB使用事务
      const tableObjects = tables.map(name => (db as any)[name]);
      await db.transaction('rw', tableObjects, callback);
    }
  }

  // 立即保存所有数据（用于关闭应用前或数据导入后）
  async saveAll(): Promise<void> {
    if (this.useLocalStorage()) {
      await localFileStorage.saveAll();
    }
    // IndexedDB不需要手动保存
  }
  
  // 删除班级的所有数据
  async deleteClassData(classId: string): Promise<void> {
    if (!this.useLocalStorage()) {
      // IndexedDB环境下暂不实现（需要特殊处理）
      return;
    }
    
    const tables = ['students', 'scoreRecords', 'groups', 'attendances', 'callRecords'];
    
    for (const tableName of tables) {
      const classTableName = `${classId}_${tableName}`;
      try {
        await localFileStorage.clear(classTableName);
      } catch (error) {
        console.error(`删除班级 ${classId} 的表 ${tableName} 失败:`, error);
      }
    }
    
    await localFileStorage.saveAll();
  }
}

// 导出单例
export const storage = new StorageAdapter();

