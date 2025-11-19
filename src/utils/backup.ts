import { db } from '../db/database';
import { storage } from '../db/storageAdapter';
import { BackupData } from '../types/common';

// 导出所有数据为JSON
export async function exportAllData(): Promise<string> {
  // 使用 storage 适配器，自动根据环境选择从本地文件或IndexedDB读取
  const data: BackupData = {
    students: await storage.getAll('students'),
    scoreRecords: await storage.getAll('scoreRecords'),
    groups: await storage.getAll('groups'),
    attendances: await storage.getAll('attendances'),
    callRecords: await storage.getAll('callRecords'),
    classes: await storage.getAll('classes'),
    version: '1.0',
    exportedAt: new Date().toISOString()
  };
  return JSON.stringify(data, null, 2);
}

// 从JSON恢复数据
export async function importAllData(json: string): Promise<void> {
  try {
    const data: BackupData = JSON.parse(json);
    
    // 清空现有数据（使用 storage 适配器）
    await storage.clear('students');
    await storage.clear('scoreRecords');
    await storage.clear('groups');
    await storage.clear('attendances');
    await storage.clear('callRecords');
    await storage.clear('classes');
    
    // 导入新数据（使用 storage 适配器）
    if (data.students?.length) {
      for (const item of data.students) {
        await storage.add('students', item);
      }
    }
    if (data.scoreRecords?.length) {
      for (const item of data.scoreRecords) {
        await storage.add('scoreRecords', item);
      }
    }
    if (data.groups?.length) {
      for (const item of data.groups) {
        await storage.add('groups', item);
      }
    }
    if (data.attendances?.length) {
      for (const item of data.attendances) {
        await storage.add('attendances', item);
      }
    }
    if (data.callRecords?.length) {
      for (const item of data.callRecords) {
        await storage.add('callRecords', item);
      }
    }
    if (data.classes?.length) {
      for (const item of data.classes) {
        await storage.add('classes', item);
      }
    }
    
    // ⚠️ 关键修复：确保所有数据写入磁盘后再返回
    // 等待防抖完成并强制保存所有数据
    await storage.saveAll();
  } catch (error) {
    throw new Error('数据导入失败: ' + (error as Error).message);
  }
}

// 下载备份文件
export async function downloadBackup() {
  const json = await exportAllData();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().split('T')[0];
  link.href = url;
  link.download = `班级数据备份_${date}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// 从文件恢复备份
export async function restoreFromFile(file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const json = e.target?.result as string;
        await importAllData(json);
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

