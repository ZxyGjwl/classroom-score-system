// 考勤记录类型定义
export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'late' | 'absent' | 'leave';
  leaveType?: 'sick' | 'personal' | 'official';
  remark?: string;
  createdAt: Date;
}

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave';
export type LeaveType = 'sick' | 'personal' | 'official';

