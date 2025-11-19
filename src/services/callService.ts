import { storage } from '../db/storageAdapter';
import { CallRecord } from '../types/common';
import { Student } from '../types/student';
import { generateUUID } from '../utils/uuid';
import { randomPick } from '../utils/random';

export class CallService {
  // 随机抽取学生
  async randomCallStudents(
    count: number = 1,
    excludeIds: string[] = []
  ): Promise<Student[]> {
    // 获取活跃学生（排除请假和停用）
    const activeStudents = await storage.where('students', 'status', 'active');
    
    // 随机抽取
    const selected = randomPick(activeStudents, count, 
      activeStudents.filter(s => excludeIds.includes(s.id))
    );
    
    // 记录抽取历史
    if (selected.length > 0) {
      await this.recordCall(selected.map(s => s.id), 
        count === 1 ? 'single' : 'multiple'
      );
    }
    
    return selected;
  }
  
  // 从指定小组随机抽取
  async randomCallFromGroup(groupId: string, count: number = 1): Promise<Student[]> {
    const group = await storage.get('groups', groupId);
    if (!group) return [];
    
    const allStudents = await storage.getAll('students');
    const students = allStudents.filter(s => group.memberIds.includes(s.id));
    const activeStudents = students.filter(s => s && s.status === 'active');
    
    const selected = randomPick(activeStudents, count);
    
    if (selected.length > 0) {
      await this.recordCall(selected.map(s => s.id), 'group');
    }
    
    return selected;
  }
  
  // 记录点名历史
  private async recordCall(studentIds: string[], type: 'single' | 'multiple' | 'group'): Promise<void> {
    const record: CallRecord = {
      id: generateUUID(),
      studentIds,
      type,
      createdAt: new Date(),
    };
    await storage.add('callRecords', record);
  }
  
  // 获取今日已抽取的学生
  async getTodayCalledStudents(): Promise<string[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const allRecords = await storage.getAll('callRecords');
    const records = allRecords.filter(r => {
      const recordDate = r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt);
      return recordDate >= today;
    });
    
    const calledIds = new Set<string>();
    records.forEach(record => {
      record.studentIds.forEach((id: string) => calledIds.add(id));
    });
    
    return Array.from(calledIds);
  }
  
  // 获取学生被抽取次数统计
  async getCallStats(startDate?: Date): Promise<Map<string, number>> {
    let records = await storage.getAll('callRecords');
    
    if (startDate) {
      records = records.filter(r => {
        const recordDate = r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt);
        return recordDate > startDate;
      });
    }
    
    const stats = new Map<string, number>();
    
    records.forEach(record => {
      record.studentIds.forEach((id: string) => {
        stats.set(id, (stats.get(id) || 0) + 1);
      });
    });
    
    return stats;
  }
  
  // 获取最近的点名记录
  async getRecentCallRecords(limit: number = 20): Promise<CallRecord[]> {
    return await storage.limit('callRecords', limit, 'createdAt', true);
  }
  
  // 清除今日所有点名记录
  async clearTodayCallRecords(): Promise<void> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const allRecords = await storage.getAll('callRecords');
    const todayRecords = allRecords.filter(r => {
      const recordDate = r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt);
      return recordDate >= today;
    });
    
    const ids = todayRecords.map(r => r.id);
    await storage.bulkDelete('callRecords', ids);
  }
}

export const callService = new CallService();

