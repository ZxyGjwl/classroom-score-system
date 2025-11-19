import { storage } from '../db/storageAdapter';
import { AttendanceRecord, AttendanceStatus, LeaveType } from '../types/attendance';
import { generateUUID } from '../utils/uuid';
import dayjs from 'dayjs';

export class AttendanceService {
  // 记录签到（每次完成签到都创建新记录，支持同一天多次签到统计）
  async markAttendance(
    studentId: string,
    status: AttendanceStatus,
    leaveType?: LeaveType,
    remark?: string
  ): Promise<AttendanceRecord> {
    const today = dayjs().format('YYYY-MM-DD');
    
    // 每次都创建新记录，不再检查是否已存在
    // 这样可以支持同一天多次完成签到并统计所有记录
    const record: AttendanceRecord = {
      id: generateUUID(),
      studentId,
      date: today,
      status,
      leaveType,
      remark,
      createdAt: new Date(),
    };
    await storage.add('attendances', record);
    return record;
  }
  
  // 批量签到（一键全部到齐）
  async batchMarkPresent(studentIds: string[]): Promise<void> {
    await storage.transaction(['attendances'], async () => {
      for (const studentId of studentIds) {
        await this.markAttendance(studentId, 'present');
      }
    });
  }
  
  // 获取某日考勤记录
  async getAttendanceByDate(date: string): Promise<AttendanceRecord[]> {
    return await storage.where('attendances', 'date', date);
  }
  
  // 获取学生的考勤历史
  async getStudentAttendance(studentId: string): Promise<AttendanceRecord[]> {
    const records = await storage.where('attendances', 'studentId', studentId);
    return records.sort((a, b) => b.date.localeCompare(a.date));
  }
  
  // 获取今日签到概览
  async getTodayAttendanceOverview(): Promise<{
    total: number;
    checked: number;
    present: number;
    late: number;
    absent: number;
    leave: number;
  }> {
    const today = dayjs().format('YYYY-MM-DD');
    const records = await this.getAttendanceByDate(today);
    
    // 统计最后一次签到的状态
    const studentStatus = new Map<string, AttendanceStatus>();
    records.forEach(record => {
      studentStatus.set(record.studentId, record.status);
    });
    
    const total = await storage.getAll('students');
    const activeStudents = total.filter(s => s.status === 'active');
    
    return {
      total: activeStudents.length,
      checked: studentStatus.size,
      present: Array.from(studentStatus.values()).filter(s => s === 'present').length,
      late: Array.from(studentStatus.values()).filter(s => s === 'late').length,
      absent: Array.from(studentStatus.values()).filter(s => s === 'absent').length,
      leave: Array.from(studentStatus.values()).filter(s => s === 'leave').length,
    };
  }
  
  // 获取学生在日期范围内的考勤统计
  async getStudentAttendanceStats(
    studentId: string,
    startDate: string,
    endDate: string
  ): Promise<{
    total: number;
    present: number;
    late: number;
    absent: number;
    leave: number;
    attendanceRate: number;
  }> {
    const records = await storage.whereAnd('attendances', 'studentId', studentId, 
      r => r.date >= startDate && r.date <= endDate
    );
    
    const stats = {
      total: records.length,
      present: records.filter(r => r.status === 'present').length,
      late: records.filter(r => r.status === 'late').length,
      absent: records.filter(r => r.status === 'absent').length,
      leave: records.filter(r => r.status === 'leave').length,
      attendanceRate: 0,
    };
    
    if (stats.total > 0) {
      stats.attendanceRate = ((stats.present + stats.late) / stats.total) * 100;
    }
    
    return stats;
  }
  
  // 删除今日所有签到记录
  async clearTodayAttendance(): Promise<void> {
    const today = dayjs().format('YYYY-MM-DD');
    const records = await this.getAttendanceByDate(today);
    const ids = records.map(r => r.id);
    await storage.bulkDelete('attendances', ids);
  }
}

export const attendanceService = new AttendanceService();

