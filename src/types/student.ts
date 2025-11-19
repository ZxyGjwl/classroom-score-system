// 学生类型定义
export interface Student {
  id: string;
  name: string;
  studentNo?: string;
  gender?: 'male' | 'female';
  avatar?: string;
  tags?: string[];
  status: 'active' | 'leave' | 'inactive';
  groupId?: string;
  currentScore: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentFormData {
  name: string;
  studentNo?: string;
  gender?: 'male' | 'female';
  tags?: string[];
}

