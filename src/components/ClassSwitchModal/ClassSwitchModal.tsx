import React, { useState, useEffect } from 'react';
import { Modal, List, Button, Input, Form, Space, Tag, App, Empty } from 'antd';
import { 
  PlusOutlined, 
  DeleteOutlined, 
  CheckOutlined,
  TrophyOutlined,
  ExclamationCircleOutlined 
} from '@ant-design/icons';
import { motion, AnimatePresence } from 'framer-motion';
import type { Class } from '../../types/common';
import dayjs from 'dayjs';

interface ClassSwitchModalProps {
  visible: boolean;
  classes: Class[];
  currentClassId: string | null;
  onClose: () => void;
  onSwitch: (classId: string) => void | Promise<void>;
  onAdd: (classData: Omit<Class, 'id' | 'createdAt'>) => void;
  onUpdate: (classId: string, updates: Partial<Omit<Class, 'id' | 'createdAt'>>) => void;
  onDelete: (classId: string) => void | Promise<void>;
}

export const ClassSwitchModal: React.FC<ClassSwitchModalProps> = ({
  visible,
  classes,
  currentClassId,
  onClose,
  onSwitch,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const { message, modal } = App.useApp();
  const [form] = Form.useForm();
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);

  // 添加班级
  const handleAddClass = () => {
    form.validateFields().then((values) => {
      onAdd({
        name: values.name,
        semester: new Date().getFullYear() + '学年',
      });
      
      message.success('班级添加成功');
      setAddModalVisible(false);
      form.resetFields();
    });
  };

  // 编辑班级
  const handleEditClass = (classItem: Class) => {
    setEditingClass(classItem);
    form.setFieldsValue({
      name: classItem.name,
    });
    setAddModalVisible(true);
  };

  // 保存编辑
  const handleSaveEdit = () => {
    if (!editingClass) return;
    
    form.validateFields().then((values) => {
      onUpdate(editingClass.id, {
        name: values.name,
      });
      
      message.success('班级信息已更新');
      setEditingClass(null);
      setAddModalVisible(false);
      form.resetFields();
    });
  };

  // 删除班级
  const handleDeleteClass = (classItem: Class) => {
    if (classes.length === 1) {
      message.warning('至少需要保留一个班级');
      return;
    }

    modal.confirm({
      title: '确认删除班级',
      icon: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
      content: (
        <div style={{ marginTop: 16 }}>
          <p>您确定要删除班级 <strong style={{ color: '#ff4d4f' }}>"{classItem.name}"</strong> 吗？</p>
          <div style={{ 
            marginTop: 12, 
            padding: 12, 
            background: '#fff1f0', 
            borderRadius: 6,
            border: '1px solid #ffa39e' 
          }}>
            <p style={{ margin: 0, color: '#ff4d4f', fontWeight: 600, fontSize: 13 }}>
              ⚠️ 危险操作警告
            </p>
            <ul style={{ margin: '8px 0 0 0', paddingLeft: 20, color: '#666', fontSize: 13 }}>
              <li>删除班级将永久删除该班级的所有数据</li>
              <li>包括学生信息、积分记录、分组、考勤等</li>
              <li>此操作不可恢复，请谨慎操作！</li>
            </ul>
          </div>
        </div>
      ),
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      width: 480,
      onOk: async () => {
        try {
          await onDelete(classItem.id);
          message.success('班级已删除');
        } catch (error) {
          message.error('删除班级失败: ' + (error as Error).message);
          throw error; // 阻止modal关闭
        }
      },
    });
  };

  // 单击延迟定时器（用于区分单击和双击）
  const [clickTimer, setClickTimer] = useState<number | null>(null);

  // 切换班级
  const handleSwitchClass = async (classId: string) => {
    try {
      await onSwitch(classId);
      message.success('已切换班级');
      onClose();
    } catch (error) {
      message.error('切换班级失败: ' + (error as Error).message);
    }
  };

  // 处理单击事件（延迟执行，避免与双击冲突）
  const handleSingleClick = (classId: string, isCurrent: boolean) => {
    if (isCurrent) return;

    // 如果已有定时器，说明是双击的第二次点击，忽略
    if (clickTimer) {
      window.clearTimeout(clickTimer);
      setClickTimer(null);
      return;
    }

    // 设置延迟执行切换
    const timer = window.setTimeout(() => {
      handleSwitchClass(classId);
      setClickTimer(null);
    }, 250); // 250ms延迟，足以区分双击

    setClickTimer(timer);
  };

  // 处理双击编辑（取消单击定时器）
  const handleDoubleClickEdit = (e: React.MouseEvent, classItem: Class) => {
    e.stopPropagation();
    
    // 取消单击定时器
    if (clickTimer) {
      window.clearTimeout(clickTimer);
      setClickTimer(null);
    }
    
    handleEditClass(classItem);
  };

  // 组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (clickTimer) {
        window.clearTimeout(clickTimer);
      }
    };
  }, [clickTimer]);

  return (
    <>
      <Modal
        title={
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 18,
            fontWeight: 600,
          }}>
            <TrophyOutlined style={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              fontSize: 22,
            }} />
            <span style={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              班级管理
            </span>
          </div>
        }
        open={visible}
        onCancel={onClose}
        footer={[
          <Button key="close" onClick={onClose}>
            关闭
          </Button>,
        ]}
        width={700}
      >
        <div style={{ marginTop: 16 }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
          }}>
            <div style={{ fontSize: 14, color: '#666' }}>
              共 <strong style={{ color: '#1890ff', fontSize: 15 }}>{classes.length}</strong> 个班级
            </div>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingClass(null);
                form.resetFields();
                setAddModalVisible(true);
              }}
            >
              添加班级
            </Button>
          </div>

          {classes.length === 0 ? (
            <Empty 
              description="暂无班级，请先添加班级"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            <List
              dataSource={classes}
              renderItem={(classItem, index) => {
                const isCurrent = classItem.id === currentClassId;
                
                return (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <List.Item
                      style={{
                        padding: '16px',
                        marginBottom: 12,
                        background: isCurrent 
                          ? 'linear-gradient(135deg, rgba(102, 126, 234, 0.1), rgba(118, 75, 162, 0.1))' 
                          : '#fafafa',
                        borderRadius: 12,
                        border: isCurrent 
                          ? '2px solid #667eea' 
                          : '1px solid #f0f0f0',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                      }}
                      onClick={() => handleSingleClick(classItem.id, isCurrent)}
                      onMouseEnter={(e) => {
                        if (!isCurrent) {
                          e.currentTarget.style.transform = 'translateX(4px)';
                          e.currentTarget.style.borderColor = '#667eea';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isCurrent) {
                          e.currentTarget.style.transform = 'translateX(0)';
                          e.currentTarget.style.borderColor = '#f0f0f0';
                        }
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: 8,
                          marginBottom: 8,
                        }}>
                          <span 
                            style={{ 
                              fontSize: 16, 
                              fontWeight: 600,
                              color: isCurrent ? '#667eea' : '#333',
                              cursor: 'text',
                              userSelect: 'none',
                            }}
                            onDoubleClick={(e) => handleDoubleClickEdit(e, classItem)}
                            title="双击编辑班级名称"
                          >
                            {classItem.name}
                          </span>
                          {isCurrent && (
                            <Tag 
                              icon={<CheckOutlined />}
                              color="purple"
                              style={{ 
                                borderRadius: 6,
                                fontSize: 12,
                              }}
                            >
                              当前班级
                            </Tag>
                          )}
                        </div>
                        
                        <div style={{ fontSize: 12, color: '#999' }}>
                          创建于 {dayjs(classItem.createdAt).format('YYYY-MM-DD')}
                        </div>
                      </div>
                      
                      <div onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => handleDeleteClass(classItem)}
                          disabled={classes.length === 1}
                        >
                          删除
                        </Button>
                      </div>
                    </List.Item>
                  </motion.div>
                );
              }}
            />
          )}
        </div>
      </Modal>

      {/* 添加/编辑班级Modal */}
      <Modal
        title={editingClass ? '编辑班级' : '添加班级'}
        open={addModalVisible}
        onOk={editingClass ? handleSaveEdit : handleAddClass}
        onCancel={() => {
          setAddModalVisible(false);
          setEditingClass(null);
          form.resetFields();
        }}
        okText={editingClass ? '保存' : '添加'}
        cancelText="取消"
        width={400}
      >
        <Form
          form={form}
          layout="vertical"
          style={{ marginTop: 24 }}
        >
          <Form.Item
            label="班级名称"
            name="name"
            rules={[{ required: true, message: '请输入班级名称' }]}
          >
            <Input 
              placeholder="例如：高一(1)班" 
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

