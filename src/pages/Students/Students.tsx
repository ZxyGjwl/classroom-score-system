import React, { useEffect, useState, useMemo } from 'react';
import { Button, Space, Modal, Form, Input, Select, Upload, Popconfirm, Row, Col, App } from 'antd';
import { PlusOutlined, UploadOutlined, DeleteOutlined, EditOutlined, DownloadOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons';
import { StudentCard } from '../../components/StudentCard/StudentCard';
import { ScoreHistoryModal } from '../../components/ScoreHistoryModal/ScoreHistoryModal';
import { PageTitle } from '../../components/PageTitle/PageTitle';
import { useStudentStore } from '../../stores/useStudentStore';
import { useSettingStore } from '../../stores/useSettingStore';
import { studentService } from '../../services/studentService';
import { scoreService } from '../../services/scoreService';
import { importStudentsFromExcel, exportStudentsToExcel, downloadTemplate } from '../../utils/excel';
import { Student } from '../../types/student';
import { ScoreRecord } from '../../types/score';

export const Students: React.FC = () => {
  const { message } = App.useApp();
  const { students, loadStudents, addStudent, updateStudent, deleteStudent } = useStudentStore();
  const { defaultStudentTags, requireScoreModal } = useSettingStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState('');
  
  // 查看历史记录
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [scoreHistory, setScoreHistory] = useState<ScoreRecord[]>([]);
  
  useEffect(() => {
    let mounted = true;
    
    const init = async () => {
      if (mounted) {
        await loadStudents();
      }
    };
    
    init();
    
    return () => {
      mounted = false;
    };
  }, [loadStudents]);
  
  const handleAdd = () => {
    setEditingStudent(null);
    form.resetFields();
    setIsModalOpen(true);
  };
  
  const handleEdit = (student: Student) => {
    setEditingStudent(student);
    // 直接使用标签数组
    form.setFieldsValue({
      ...student,
      tags: student.tags || []
    });
    setIsModalOpen(true);
  };
  
  const handleSubmit = async (values: any) => {
    try {
      // 处理标签数组，去除空值
      const processedValues = {
        ...values,
        tags: values.tags 
          ? values.tags.filter((tag: string) => tag && tag.trim() !== '').map((tag: string) => tag.trim())
          : [],
      };
      
      if (editingStudent) {
        await studentService.updateStudent(editingStudent.id, processedValues);
        // 重新加载所有学生数据以确保UI更新
        await loadStudents();
        message.success('学生信息已更新');
      } else {
        const newStudent = await studentService.createStudent(processedValues);
        addStudent(newStudent);
        message.success('学生已添加');
      }
      setIsModalOpen(false);
      form.resetFields();
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  const handleDelete = async (id: string) => {
    try {
      await studentService.deleteStudent(id);
      deleteStudent(id);
      message.success('学生及其所有相关数据已删除');
    } catch (error) {
      message.error('删除失败');
      console.error('删除学生失败:', error);
    }
  };
  
  const handleImport = async (file: File) => {
    try {
      const importedStudents = await importStudentsFromExcel(file);
      await studentService.batchCreateStudents(importedStudents);
      await loadStudents();
      message.success(`成功导入 ${importedStudents.length} 名学生`);
    } catch (error) {
      message.error('导入失败: ' + (error as Error).message);
    }
    return false; // 阻止默认上传行为
  };
  
  const handleExport = () => {
    exportStudentsToExcel(students);
    message.success('导出成功');
  };
  
  const handleViewHistory = async (studentId: string) => {
    const student = students.find(s => s.id === studentId);
    if (student) {
      setSelectedStudent(student);
      const history = await scoreService.getStudentScoreHistory(studentId);
      setScoreHistory(history);
      setHistoryModalVisible(true);
    }
  };
  
  const handleScoreEdit = async (studentId: string, newScore: number, reason?: string) => {
    try {
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      
      const diff = newScore - student.currentScore;
      if (diff === 0) return;
      
      const finalReason = reason || `调整积分 ${diff > 0 ? '+' : ''}${diff}`;
      await studentService.updateStudent(studentId, { currentScore: newScore });
      await scoreService.addPersonalScore(studentId, diff, finalReason, 'teacher');
      await loadStudents();
      message.success('积分已更新');
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  // 处理头像上传
  const handleAvatarUpload = async (studentId: string, file: File) => {
    try {
      // 检查文件大小（限制为 2MB）
      if (file.size > 2 * 1024 * 1024) {
        message.error('头像大小不能超过 2MB');
        return;
      }
      
      // 检查文件类型
      if (!file.type.startsWith('image/')) {
        message.error('只能上传图片文件');
        return;
      }
      
      // 转换为 Base64
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = e.target?.result as string;
        
        // 更新学生头像
        await studentService.updateStudent(studentId, { avatar: base64 });
        updateStudent(studentId, { avatar: base64 });
        message.success('头像上传成功');
      };
      reader.onerror = () => {
        message.error('头像上传失败');
      };
      reader.readAsDataURL(file);
    } catch (error) {
      message.error('头像上传失败');
    }
  };
  
  // 根据搜索文本过滤学生，并按首字母排序
  const filteredStudents = useMemo(() => {
    let result = students;
    
    if (searchText.trim()) {
      const searchLower = searchText.toLowerCase().trim();
      result = students.filter(student => 
        student.name.toLowerCase().includes(searchLower) ||
        student.studentNo?.toLowerCase().includes(searchLower) ||
        student.tags?.some(tag => tag.toLowerCase().includes(searchLower))
      );
    }
    
    // 按姓名首字母排序（中文拼音）
    return result.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  }, [students, searchText]);
  
  return (
    <div>
      <PageTitle 
        icon={<TeamOutlined />}
        subtitle="管理学生信息，查看积分详情"
        gradient="linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)"
      >
        学生管理中心
      </PageTitle>
      
      {/* 顶部操作栏 */}
      <div style={{
        marginBottom: 20,
        padding: '20px',
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.9))',
        borderRadius: '16px',
        boxShadow: '0 4px 16px rgba(139, 92, 246, 0.08)',
        border: '1px solid rgba(139, 92, 246, 0.1)',
      }}>
        <div style={{ 
          display: 'flex', 
          gap: '16px', 
          alignItems: 'center',
          flexWrap: 'wrap'
        }}>
          {/* 搜索框 */}
          <div style={{ flex: '1 1 300px', minWidth: '240px' }}>
            <Input
              placeholder="搜索学生姓名或学号..."
              prefix={<SearchOutlined style={{ color: '#667eea', fontSize: 16 }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              size="large"
              style={{
                borderRadius: '12px',
                borderColor: searchText ? '#667eea' : undefined,
                boxShadow: searchText ? '0 0 0 2px rgba(102, 126, 234, 0.1)' : undefined
              }}
            />
          </div>
          
          {/* 操作按钮组 */}
          <Space wrap style={{ flex: '0 0 auto' }}>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={handleAdd}
              size="large"
              style={{
                background: 'linear-gradient(135deg, #667eea, #764ba2)',
                border: 'none',
                borderRadius: '10px',
                fontWeight: 600,
                boxShadow: '0 3px 12px rgba(102, 126, 234, 0.3)',
                height: '40px',
                padding: '0 20px'
              }}
            >
              添加学生
            </Button>
            <Upload beforeUpload={handleImport} accept=".xlsx,.xls" showUploadList={false}>
              <Button 
                icon={<UploadOutlined />}
                size="large"
                style={{
                  borderRadius: '10px',
                  fontWeight: 500,
                  borderColor: '#667eea',
                  color: '#667eea',
                  height: '40px',
                  padding: '0 18px'
                }}
              >
                导入
              </Button>
            </Upload>
            <Button 
              icon={<DownloadOutlined />} 
              onClick={downloadTemplate}
              size="large"
              style={{
                borderRadius: '10px',
                fontWeight: 500,
                borderColor: '#8b5cf6',
                color: '#8b5cf6',
                height: '40px',
                padding: '0 18px'
              }}
            >
              模板
            </Button>
            <Button 
              icon={<DownloadOutlined />} 
              onClick={handleExport}
              size="large"
              style={{
                borderRadius: '10px',
                fontWeight: 500,
                borderColor: '#10b981',
                color: '#10b981',
                height: '40px',
                padding: '0 18px'
              }}
            >
              导出
            </Button>
          </Space>
        </div>
      </div>
      
      {searchText && (
        <div style={{ 
          marginBottom: 16, 
          padding: '8px 16px', 
          background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.05), rgba(118, 75, 162, 0.05))',
          borderRadius: '8px',
          fontSize: 14,
          color: '#666'
        }}>
          找到 <strong style={{ color: '#667eea' }}>{filteredStudents.length}</strong> 名学生
          {filteredStudents.length === 0 && <span style={{ marginLeft: 8, color: '#999' }}>- 试试其他关键词</span>}
        </div>
      )}
      
      <Row gutter={[16, 16]}>
        {filteredStudents.map(student => (
          <Col key={student.id} xs={24} sm={12} md={8} lg={6}>
            <div style={{ position: 'relative' }}>
               <StudentCard 
                 student={student} 
                 onViewHistory={handleViewHistory}
                 onScoreEdit={handleScoreEdit}
                 onAvatarUpload={handleAvatarUpload}
                 requireScoreReason={requireScoreModal}
               />
              <Space style={{ position: 'absolute', top: 8, right: 8, zIndex: 10 }}>
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(student)}
                />
                <Popconfirm
                  title="确定删除该学生吗？"
                  description="删除后将同时清除该学生的所有积分记录、考勤记录、点名记录及小组关联信息，此操作不可恢复！"
                  onConfirm={() => handleDelete(student.id)}
                  okText="确定"
                  cancelText="取消"
                  okType="danger"
                >
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            </div>
          </Col>
        ))}
      </Row>
      
      <Modal
        title={editingStudent ? '编辑学生' : '添加学生'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={600}
        styles={{
          body: { paddingTop: 16 }
        }}
      >
        <Form 
          form={form} 
          onFinish={handleSubmit} 
          layout="vertical"
          style={{ marginBottom: -8 }}
        >
          <Row gutter={12}>
            {/* 左列 */}
            <Col span={12}>
              <Form.Item 
                name="name" 
                label="姓名" 
                rules={[{ required: true, message: '请输入姓名' }]}
                style={{ marginBottom: 16 }}
              >
                <Input placeholder="请输入学生姓名" size="middle" />
              </Form.Item>
              <Form.Item 
                name="studentNo" 
                label="学号"
                style={{ marginBottom: 16 }}
              >
                <Input placeholder="请输入学号（可选）" size="middle" />
              </Form.Item>
              <Form.Item 
                name="gender" 
                label="性别"
                style={{ marginBottom: 16 }}
              >
                <Select 
                  placeholder="请选择性别（可选）" 
                  allowClear
                  size="middle"
                >
                  <Select.Option value="male">男</Select.Option>
                  <Select.Option value="female">女</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            
            {/* 右列 - 标签 */}
            <Col span={12}>
              <Form.Item 
                name="tags" 
                label="标签"
                tooltip="标签将以精简形式展示在学生卡片上"
                style={{ marginBottom: 16 }}
              >
                <Select
                  mode="tags"
                  placeholder="输入标签后按回车"
                  size="middle"
                  maxTagCount={2}
                  maxTagTextLength={6}
                  tokenSeparators={[',', '，']}
                  options={defaultStudentTags.map(tag => ({ label: tag, value: tag }))}
                  popupMatchSelectWidth={false}
                  listHeight={160}
                  style={{ width: '100%' }}
                />
              </Form.Item>
              
              {/* 提示信息 */}
              <div style={{
                fontSize: 11,
                color: '#999',
                lineHeight: 1.4,
                padding: '8px 12px',
                background: 'rgba(102, 126, 234, 0.05)',
                borderRadius: '6px',
                border: '1px solid rgba(102, 126, 234, 0.1)'
              }}>
                <div style={{ marginBottom: 4, fontWeight: 500, color: '#667eea' }}>💡 快捷提示</div>
                <div>• 可从下拉选择预设标签</div>
                <div>• 可直接输入自定义标签</div>
              </div>
            </Col>
          </Row>
        </Form>
      </Modal>
      
      {/* 积分历史记录Modal */}
      <ScoreHistoryModal
        visible={historyModalVisible}
        studentName={selectedStudent?.name || ''}
        records={scoreHistory}
        onClose={() => setHistoryModalVisible(false)}
      />
    </div>
  );
};

