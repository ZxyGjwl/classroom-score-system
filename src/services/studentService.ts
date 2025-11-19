import { storage } from '../db/storageAdapter';
import { Student, StudentFormData } from '../types/student';
import { generateUUID } from '../utils/uuid';
import { Group } from '../types/group';
import { ScoreRecord } from '../types/score';
import { AttendanceRecord } from '../types/attendance';
import { CallRecord } from '../types/common';

export class StudentService {
  // 创建学生
  async createStudent(data: StudentFormData): Promise<Student> {
    const student: Student = {
      id: generateUUID(),
      name: data.name,
      studentNo: data.studentNo,
      gender: data.gender,
      tags: data.tags || [],
      status: 'active',
      currentScore: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    await storage.add('students', student);
    return student;
  }
  
  // 批量创建学生
  async batchCreateStudents(students: Student[]): Promise<void> {
    await storage.bulkAdd('students', students);
  }
  
  // 获取所有学生
  async getAllStudents(): Promise<Student[]> {
    return await storage.getAll('students');
  }
  
  // 获取单个学生
  async getStudent(id: string): Promise<Student | undefined> {
    return await storage.get('students', id);
  }
  
  // 更新学生信息
  async updateStudent(id: string, updates: Partial<Student>): Promise<void> {
    await storage.update('students', id, {
      ...updates,
      updatedAt: new Date(),
    });
  }
  
  // 删除学生（级联删除所有相关数据）
  async deleteStudent(id: string): Promise<void> {
    try {
      // 1. 删除该学生的所有积分记录
      const scoreRecords = await storage.getAll('scoreRecords') as ScoreRecord[];
      const studentScoreRecordIds = scoreRecords
        .filter(record => record.studentId === id)
        .map(record => record.id);
      
      if (studentScoreRecordIds.length > 0) {
        await storage.bulkDelete('scoreRecords', studentScoreRecordIds);
      }
      
      // 2. 从小组中移除该学生
      const groups = await storage.getAll('groups') as Group[];
      for (const group of groups) {
        let needUpdate = false;
        const updates: Partial<Group> = {};
        
        // 如果是组长，清除组长身份
        if (group.leaderId === id) {
          updates.leaderId = undefined;
          needUpdate = true;
        }
        
        // 从成员列表中移除
        if (group.memberIds.includes(id)) {
          updates.memberIds = group.memberIds.filter(memberId => memberId !== id);
          needUpdate = true;
        }
        
        if (needUpdate) {
          await storage.update('groups', group.id, updates);
        }
      }
      
      // 3. 删除该学生的所有考勤记录
      const attendanceRecords = await storage.getAll('attendances') as AttendanceRecord[];
      const studentAttendanceIds = attendanceRecords
        .filter(record => record.studentId === id)
        .map(record => record.id);
      
      if (studentAttendanceIds.length > 0) {
        await storage.bulkDelete('attendances', studentAttendanceIds);
      }
      
      // 4. 从点名记录中移除该学生
      const callRecords = await storage.getAll('callRecords') as CallRecord[];
      for (const record of callRecords) {
        if (record.studentIds.includes(id)) {
          const updatedStudentIds = record.studentIds.filter(studentId => studentId !== id);
          
          // 如果移除后还有其他学生，更新记录；否则删除记录
          if (updatedStudentIds.length > 0) {
            await storage.update('callRecords', record.id, {
              studentIds: updatedStudentIds
            });
          } else {
            await storage.delete('callRecords', record.id);
          }
        }
      }
      
      // 5. 最后删除学生本身
      await storage.delete('students', id);
    } catch (error) {
      console.error('删除学生失败:', error);
      throw error;
    }
  }
  
  // 批量删除学生（级联删除所有相关数据）
  async batchDeleteStudents(ids: string[]): Promise<void> {
    try {
      // 逐个删除，确保级联删除所有相关数据
      for (const id of ids) {
        await this.deleteStudent(id);
      }
    } catch (error) {
      console.error('批量删除学生失败:', error);
      throw error;
    }
  }
  
  // 获取活跃学生（排除请假和停用）
  async getActiveStudents(): Promise<Student[]> {
    return await storage.where('students', 'status', 'active');
  }
  
  // 更新学生积分
  async updateStudentScore(id: string, scoreDelta: number): Promise<void> {
    const student = await this.getStudent(id);
    if (student) {
      await storage.update('students', id, {
        currentScore: student.currentScore + scoreDelta,
        updatedAt: new Date(),
      });
    }
  }
  
  // 重置所有学生积分
  async resetAllScores(clearRecords: boolean = false): Promise<void> {
    const students = await this.getAllStudents();
    
    for (const student of students) {
      await storage.update('students', student.id, {
        currentScore: 0,
        updatedAt: new Date(),
      });
    }
    
    // 如果选择清除记录，删除所有积分记录
    if (clearRecords) {
      await storage.clear('scoreRecords');
    }
    
    if (typeof window !== 'undefined' && (window as any).electronAPI?.isElectron) {
      const { localFileStorage } = await import('../db/localFileStorage');
      await localFileStorage.saveAll();
      
      try {
        const { db } = await import('../db/database');
        await db.open();
        for (const student of students) {
          await db.students.update(student.id, {
            currentScore: 0,
            updatedAt: new Date(),
          });
        }
        // 如果选择清除记录，也删除IndexedDB中的积分记录
        if (clearRecords) {
          await db.scoreRecords.clear();
        }
      } catch (error) {
        // 忽略IndexedDB更新错误
      }
    }
  }
}

export const studentService = new StudentService();

