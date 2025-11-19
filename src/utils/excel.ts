import * as XLSX from 'xlsx';
import { Student } from '../types/student';
import { generateUUID } from './uuid';

// 从Excel导入学生数据
export async function importStudentsFromExcel(file: File): Promise<Student[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet);
        
        // 转换为Student对象
        const students: Student[] = jsonData.map((row: any) => ({
          id: generateUUID(),
          name: row['姓名'] || row['name'] || row['Name'] || '',
          studentNo: row['学号'] || row['studentNo'] || row['StudentNo'] || '',
          gender: parseGender(row['性别'] || row['gender'] || row['Gender']),
          status: 'active' as const,
          currentScore: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }));
        
        resolve(students.filter(s => s.name)); // 过滤掉姓名为空的
      } catch (error) {
        reject(error);
      }
    };
    
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

// 导出学生数据到Excel
export function exportStudentsToExcel(students: Student[], filename: string = '学生名单') {
  const data = students.map(s => ({
    '姓名': s.name,
    '学号': s.studentNo || '',
    '性别': s.gender === 'male' ? '男' : s.gender === 'female' ? '女' : '',
    '当前积分': s.currentScore,
    '状态': s.status === 'active' ? '正常' : s.status === 'leave' ? '请假' : '停用',
  }));
  
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '学生名单');
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

// 导出积分记录到Excel
export function exportScoreRecordsToExcel(records: any[], filename: string = '积分记录') {
  const worksheet = XLSX.utils.json_to_sheet(records);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '积分记录');
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

// 解析性别
function parseGender(value: any): 'male' | 'female' | undefined {
  if (!value) return undefined;
  const str = String(value).toLowerCase();
  if (str === '男' || str === 'male' || str === 'm') return 'male';
  if (str === '女' || str === 'female' || str === 'f') return 'female';
  return undefined;
}

// 生成Excel模板
export function downloadTemplate() {
  const template = [
    { '姓名': '张三', '学号': '001', '性别': '男' },
    { '姓名': '李四', '学号': '002', '性别': '女' },
  ];
  
  const worksheet = XLSX.utils.json_to_sheet(template);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '学生名单模板');
  XLSX.writeFile(workbook, '学生导入模板.xlsx');
}

