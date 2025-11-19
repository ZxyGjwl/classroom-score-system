import { storage } from '../db/storageAdapter';
import { Group, GroupFormData } from '../types/group';
import { Student } from '../types/student';
import { generateUUID } from '../utils/uuid';
import { fisherYatesShuffle } from '../utils/random';

export class GroupService {
  // 创建小组
  async createGroup(data: GroupFormData): Promise<Group> {
    const group: Group = {
      id: generateUUID(),
      name: data.name,
      color: data.color,
      slogan: data.slogan,
      leaderId: data.leaderId,
      memberIds: [],
      currentScore: 0,
      independentScore: false, // 默认不独立计算
      createdAt: new Date(),
    };
    
    await storage.add('groups', group);
    return group;
  }
  
  // 获取所有小组
  async getAllGroups(): Promise<Group[]> {
    return await storage.getAll('groups');
  }
  
  // 获取单个小组
  async getGroup(id: string): Promise<Group | undefined> {
    return await storage.get('groups', id);
  }
  
  // 更新小组信息
  async updateGroup(id: string, updates: Partial<Group>): Promise<void> {
    await storage.update('groups', id, updates);
  }
  
  // 删除小组
  async deleteGroup(id: string): Promise<void> {
    // 清除成员的groupId
    const group = await this.getGroup(id);
    if (group) {
      await storage.transaction(['students', 'groups'], async () => {
        for (const memberId of group.memberIds) {
          await storage.update('students', memberId, { groupId: undefined });
        }
        await storage.delete('groups', id);
      });
    }
  }
  
  // 添加成员到小组
  async addMemberToGroup(groupId: string, studentId: string): Promise<void> {
    const group = await this.getGroup(groupId);
    if (group && !group.memberIds.includes(studentId)) {
      await storage.transaction(['groups', 'students'], async () => {
        await storage.update('groups', groupId, {
          memberIds: [...group.memberIds, studentId],
        });
        await storage.update('students', studentId, { groupId });
      });
    }
  }
  
  // 从小组移除成员
  async removeMemberFromGroup(groupId: string, studentId: string): Promise<void> {
    const group = await this.getGroup(groupId);
    if (group) {
      await storage.transaction(['groups', 'students'], async () => {
        await storage.update('groups', groupId, {
          memberIds: group.memberIds.filter(id => id !== studentId),
        });
        await storage.update('students', studentId, { groupId: undefined });
      });
    }
  }
  
  // 转组
  async transferMember(studentId: string, fromGroupId: string, toGroupId: string): Promise<void> {
    await storage.transaction(['groups', 'students'], async () => {
      await this.removeMemberFromGroup(fromGroupId, studentId);
      await this.addMemberToGroup(toGroupId, studentId);
    });
  }
  
  // 按积分均衡分组（蛇形分配）
  async balancedGrouping(students: Student[], groupCount: number): Promise<Group[]> {
    // 按积分降序排序
    const sorted = [...students].sort((a, b) => b.currentScore - a.currentScore);
    
    // 创建空组
    const groups: Group[] = [];
    for (let i = 0; i < groupCount; i++) {
      groups.push({
        id: generateUUID(),
        name: `第${i + 1}组`,
        color: this.getDefaultColor(i),
        memberIds: [],
        currentScore: 0,
        independentScore: false,
        createdAt: new Date(),
      });
    }
    
    // 蛇形分配
    let direction = 1;
    let groupIndex = 0;
    
    for (const student of sorted) {
      groups[groupIndex].memberIds.push(student.id);
      groupIndex += direction;
      
      if (groupIndex === groupCount || groupIndex === -1) {
        direction *= -1;
        groupIndex += direction;
      }
    }
    
    // 保存到数据库
    await storage.transaction(['groups', 'students'], async () => {
      for (const group of groups) {
        await storage.add('groups', group);
        for (const memberId of group.memberIds) {
          await storage.update('students', memberId, { groupId: group.id });
        }
      }
    });
    
    return groups;
  }
  
  // 随机分组
  async randomGrouping(students: Student[], groupCount: number): Promise<Group[]> {
    const shuffled = fisherYatesShuffle(students);
    return this.balancedGrouping(shuffled, groupCount);
  }
  
  // 清除所有分组
  async clearAllGroups(): Promise<void> {
    await storage.transaction(['groups', 'students'], async () => {
      const students = await storage.getAll('students');
      for (const student of students) {
        await storage.update('students', student.id, { groupId: undefined });
      }
      await storage.clear('groups');
    });
  }
  
  // 获取默认颜色
  private getDefaultColor(index: number): string {
    const colors = [
      '#1890ff', // 蓝色
      '#52c41a', // 绿色
      '#faad14', // 橙色
      '#f5222d', // 红色
      '#722ed1', // 紫色
      '#13c2c2', // 青色
    ];
    return colors[index % colors.length];
  }
}

export const groupService = new GroupService();

