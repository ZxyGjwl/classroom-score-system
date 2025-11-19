import { Dexie, type Table } from 'dexie';
import type { Student } from '../types/student';
import type { ScoreRecord } from '../types/score';
import type { Group } from '../types/group';
import type { AttendanceRecord } from '../types/attendance';
import type { CallRecord, Class } from '../types/common';
import { localFileStorage } from './localFileStorage';

// 定义数据库类
export class AppDatabase extends Dexie {
  students!: Table<Student, string>;
  scoreRecords!: Table<ScoreRecord, string>;
  groups!: Table<Group, string>;
  attendances!: Table<AttendanceRecord, string>;
  callRecords!: Table<CallRecord, string>;
  classes!: Table<Class, string>;

  constructor() {
    super('ClassroomDB');
    
    // 定义数据库版本和表结构
    this.version(1).stores({
      students: 'id, name, studentNo, groupId, currentScore, status',
      scoreRecords: 'id, studentId, [studentId+createdAt], createdAt, type',
      groups: 'id, name, currentScore',
      attendances: 'id, studentId, [studentId+date], date, status',
      callRecords: 'id, createdAt',
      classes: 'id, name, semester'
    });
  }
}

// 创建数据库实例
export const db = new AppDatabase();

// 初始化锁，防止并发初始化
let isInitializing = false;
let isInitialized = false;
let initPromise: Promise<void> | null = null;

// 初始化数据库
export async function initDatabase() {
  // 如果已经初始化完成，直接返回
  if (isInitialized) {
    return;
  }
  
  // 如果正在初始化，返回现有的Promise
  if (isInitializing && initPromise) {
    return initPromise;
  }
  
  // 开始初始化
  isInitializing = true;
  
  initPromise = (async () => {
    try {
      if (localFileStorage.isElectron()) {
        // 清理旧的数据文件（班级功能添加之前的文件）
        await cleanupLegacyDataFiles().catch(() => {
          // 静默失败
        });
        
        await localFileStorage.initialize();
        
        // 去重
        await localFileStorage.deduplicateAll().catch(() => {
          // 静默失败，去重是优化操作
        });
        
        // 注册保存钩子（只注册一次）
        if (typeof window !== 'undefined' && !isInitialized) {
          window.addEventListener('beforeunload', () => {
            localFileStorage.saveAll();
          });
        }
        
        // 记录成功日志
        const electronAPI = window.electronAPI as any;
        if (electronAPI?.writeLog) {
          electronAPI.writeLog('INFO', '数据库初始化成功', {
            mode: 'localFileStorage'
          }).catch(() => {});
        }
      } else {
        await db.open();
      }
      
      isInitialized = true;
    } catch (error) {
      console.error('数据库初始化失败:', error);
      
      // 记录错误日志
      const electronAPI = window.electronAPI as any;
      if (localFileStorage.isElectron() && electronAPI?.writeLog) {
        electronAPI.writeLog('ERROR', '数据库初始化失败', {
          error: (error as Error).message,
          stack: (error as Error).stack
        }).catch(() => {});
      }
      
      // 尝试恢复：重新初始化
      try {
        if (localFileStorage.isElectron()) {
          await localFileStorage.initialize();
        }
        isInitialized = true;
      } catch (retryError) {
        console.error('数据库恢复失败:', retryError);
        throw retryError;
      }
    } finally {
      isInitializing = false;
    }
  })();
  
  return initPromise;
}

// 清理旧的数据文件（班级功能添加之前的文件）
async function cleanupLegacyDataFiles() {
  if (typeof window.electronAPI === 'undefined' || !window.electronAPI.isElectron) {
    return;
  }
  
  const legacyFiles = [
    'students.json',
    'score-records.json',
    'groups.json',
    'attendances.json',
    'call-records.json'
  ];
  
  const electronAPI = window.electronAPI as any;
  
  // 并行删除所有旧文件
  await Promise.all(
    legacyFiles.map(async (fileName) => {
      try {
        await electronAPI.deleteFile(fileName);
      } catch (error) {
        // 静默失败，不影响应用启动
      }
    })
  );
}

