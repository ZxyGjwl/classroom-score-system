import { storage } from '../db/storageAdapter';
import { ScoreRecord } from '../types/score';
import { generateUUID } from '../utils/uuid';
import { studentService } from './studentService';

export class ScoreService {
  // 每个学生最多保存的积分记录数量
  private readonly MAX_RECORDS_PER_STUDENT = 50;
  
  // 清理学生的旧积分记录（超过最大数量时删除最早的记录）
  private async cleanupOldRecords(studentId: string): Promise<void> {
    // 获取该学生的所有记录
    const records = await storage.where('scoreRecords', 'studentId', studentId);
    
    // 如果记录数量超过限制
    if (records.length > this.MAX_RECORDS_PER_STUDENT) {
      // 按时间从旧到新排序
      const sortedRecords = records.sort((a, b) => {
        const timeA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
        const timeB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
        return timeA - timeB; // 升序：从旧到新
      });
      
      // 删除最早的记录，直到数量等于限制
      const recordsToDelete = sortedRecords.slice(0, records.length - this.MAX_RECORDS_PER_STUDENT);
      const idsToDelete = recordsToDelete.map(r => r.id);
      
      // 批量删除
      await storage.bulkDelete('scoreRecords', idsToDelete);
    }
  }
  // 个人加分
  async addPersonalScore(
    studentId: string,
    score: number,
    reason: string,
    operatorId: string = 'teacher'
  ): Promise<void> {
    await storage.transaction(['students', 'scoreRecords'], async () => {
      // 1. 更新学生当前积分
      await studentService.updateStudentScore(studentId, score);
      
      // 2. 记录积分历史
      await storage.add('scoreRecords', {
        id: generateUUID(),
        studentId,
        score,
        reason,
        type: 'personal',
        operatorId,
        createdAt: new Date(),
      });
      
      // 3. 清理该学生的旧记录（保持最多50条）
      await this.cleanupOldRecords(studentId);
    });
  }
  
  // 批量加分
  async batchAddScore(
    studentIds: string[],
    score: number,
    reason: string,
    operatorId: string = 'teacher'
  ): Promise<void> {
    await storage.transaction(['students', 'scoreRecords'], async () => {
      for (const studentId of studentIds) {
        await this.addPersonalScore(studentId, score, reason, operatorId);
      }
    });
  }
  
  // 小组加分（平均分配给成员）
  async addGroupScore(
    groupId: string,
    score: number,
    reason: string,
    operatorId: string = 'teacher'
  ): Promise<void> {
    const group = await storage.get('groups', groupId);
    if (!group) return;
    
    const scorePerMember = Math.floor(score / group.memberIds.length);
    
    await storage.transaction(['students', 'groups', 'scoreRecords'], async () => {
      // 更新小组总分
      await storage.update('groups', groupId, {
        currentScore: group.currentScore + score,
      });
      
      // 平均分配给每个成员
      for (const memberId of group.memberIds) {
        await studentService.updateStudentScore(memberId, scorePerMember);
        
        await storage.add('scoreRecords', {
          id: generateUUID(),
          studentId: memberId,
          groupId,
          score: scorePerMember,
          reason: `小组: ${reason}`,
          type: 'group',
          operatorId,
          createdAt: new Date(),
        });
        
        // 清理该成员的旧记录（保持最多50条）
        await this.cleanupOldRecords(memberId);
      }
    });
  }
  
  // 获取学生积分历史（按时间从新到旧）
  async getStudentScoreHistory(studentId: string): Promise<ScoreRecord[]> {
    const records = await storage.where('scoreRecords', 'studentId', studentId);
    
    // 按创建时间降序排序（从新到旧）
    // 兼容处理：createdAt可能是Date对象或字符串
    return records.sort((a, b) => {
      const timeA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
      const timeB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });
  }
  
  // 获取最近的积分记录（按时间从新到旧）
  async getRecentScoreRecords(limit: number = 50): Promise<ScoreRecord[]> {
    const records = await storage.limit('scoreRecords', limit, 'createdAt', true);
    
    // 再次排序确保顺序正确（兼容处理Date对象和字符串）
    return records.sort((a, b) => {
      const timeA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
      const timeB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });
  }
  
  // 删除积分记录（撤销操作）
  async deleteScoreRecord(recordId: string): Promise<void> {
    const record = await storage.get('scoreRecords', recordId);
    if (!record) return;
    
    await storage.transaction(['students', 'scoreRecords'], async () => {
      // 恢复学生积分
      await studentService.updateStudentScore(record.studentId, -record.score);
      
      // 删除记录
      await storage.delete('scoreRecords', recordId);
    });
  }
  
  // 批量撤销积分记录
  async batchDeleteScoreRecords(recordIds: string[]): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;
    
    await storage.transaction(['students', 'scoreRecords'], async () => {
      for (const recordId of recordIds) {
        try {
          const record = await storage.get('scoreRecords', recordId);
          if (!record) {
            failed++;
            continue;
          }
          
          // 恢复学生积分（不创建新记录，直接调整）
          await studentService.updateStudentScore(record.studentId, -record.score);
          
          // 删除记录
          await storage.delete('scoreRecords', recordId);
          success++;
        } catch (error) {
          console.error(`撤销记录 ${recordId} 失败:`, error);
          failed++;
        }
      }
    });
    
    return { success, failed };
  }
  
  // 获取所有积分记录（按时间从新到旧）
  async getAllScoreRecords(): Promise<ScoreRecord[]> {
    const records = await storage.orderBy('scoreRecords', 'createdAt', true);
    
    // 再次排序确保顺序正确（兼容处理Date对象和字符串）
    return records.sort((a, b) => {
      const timeA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
      const timeB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });
  }
}

export const scoreService = new ScoreService();

