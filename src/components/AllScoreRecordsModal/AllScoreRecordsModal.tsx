import React, { useState, useMemo } from 'react';
import { Modal, Table, Button, Space, Tag, App, Input, Select, Popconfirm } from 'antd';
import { DeleteOutlined, SearchOutlined, ReloadOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { ScoreRecord } from '../../types/score';
import { Student } from '../../types/student';
import dayjs from 'dayjs';

interface AllScoreRecordsModalProps {
  visible: boolean;
  records: ScoreRecord[];
  students: Student[];
  onClose: () => void;
  onRevoke: (recordIds: string[]) => Promise<void>;
  onRefresh: () => void;
}

export const AllScoreRecordsModal: React.FC<AllScoreRecordsModalProps> = ({
  visible,
  records,
  students,
  onClose,
  onRevoke,
  onRefresh,
}) => {
  const { message, modal } = App.useApp();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterOperator, setFilterOperator] = useState<string>('all');

  // 创建学生ID到学生信息的映射
  const studentMap = useMemo(() => {
    return new Map(students.map(s => [s.id, s]));
  }, [students]);

  // 筛选和搜索
  const filteredRecords = useMemo(() => {
    return records.filter(record => {
      const student = studentMap.get(record.studentId);
      
      // 搜索过滤
      if (searchText) {
        const searchLower = searchText.toLowerCase();
        const matchName = student?.name.toLowerCase().includes(searchLower);
        const matchReason = record.reason.toLowerCase().includes(searchLower);
        if (!matchName && !matchReason) return false;
      }
      
      // 积分类型过滤
      if (filterType !== 'all' && record.type !== filterType) return false;
      
      // 操作者类型过滤
      if (filterOperator !== 'all' && record.operatorId !== filterOperator) return false;
      
      return true;
    });
  }, [records, searchText, filterType, filterOperator, studentMap]);

  // 处理批量撤销
  const handleBatchRevoke = () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要撤销的记录');
      return;
    }

    const selectedRecords = records.filter(r => selectedRowKeys.includes(r.id));
    const totalScoreChange = selectedRecords.reduce((sum, r) => sum + r.score, 0);

    modal.confirm({
      title: '确认批量撤销积分记录',
      icon: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
      content: (
        <div style={{ marginTop: 16 }}>
          <p>您将撤销 <strong style={{ color: '#1890ff' }}>{selectedRowKeys.length}</strong> 条积分记录</p>
          <p>总积分变化：<strong style={{ color: totalScoreChange > 0 ? '#52c41a' : '#ff4d4f' }}>
            {totalScoreChange > 0 ? '+' : ''}{totalScoreChange}
          </strong></p>
          <div style={{ 
            marginTop: 12, 
            padding: 12, 
            background: '#fff7e6', 
            borderRadius: 6,
            border: '1px solid #ffd591' 
          }}>
            <p style={{ margin: 0, color: '#fa8c16', fontSize: 13 }}>
              ⚠️ 撤销后将：
            </p>
            <ul style={{ margin: '8px 0 0 0', paddingLeft: 20, color: '#666', fontSize: 13 }}>
              <li>删除这些积分记录</li>
              <li>恢复相应学生的积分</li>
              <li>此操作不可恢复</li>
            </ul>
          </div>
        </div>
      ),
      okText: '确认撤销',
      cancelText: '取消',
      okButtonProps: { danger: true },
      width: 480,
      onOk: async () => {
        try {
          setLoading(true);
          await onRevoke(selectedRowKeys as string[]);
          message.success(`成功撤销 ${selectedRowKeys.length} 条记录`);
          setSelectedRowKeys([]);
          onRefresh();
        } catch (error) {
          message.error('撤销失败: ' + (error as Error).message);
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // 表格列定义
  const columns: ColumnsType<ScoreRecord> = [
    {
      title: '学生姓名',
      dataIndex: 'studentId',
      key: 'studentName',
      width: 120,
      render: (studentId: string) => {
        const student = studentMap.get(studentId);
        return student ? (
          <span style={{ fontWeight: 500 }}>{student.name}</span>
        ) : (
          <span style={{ color: '#999' }}>未知</span>
        );
      },
      sorter: (a, b) => {
        const studentA = studentMap.get(a.studentId);
        const studentB = studentMap.get(b.studentId);
        return (studentA?.name || '').localeCompare(studentB?.name || '');
      },
    },
    {
      title: '学号',
      dataIndex: 'studentId',
      key: 'studentNo',
      width: 100,
      render: (studentId: string) => {
        const student = studentMap.get(studentId);
        return student?.studentNo || '-';
      },
    },
    {
      title: '积分变化',
      dataIndex: 'score',
      key: 'score',
      width: 100,
      align: 'center',
      render: (score: number) => (
        <Tag
          style={{
            backgroundColor: score > 0 ? '#f6ffed' : '#fff1f0',
            color: score > 0 ? '#52c41a' : '#ff4d4f',
            border: `1px solid ${score > 0 ? '#b7eb8f' : '#ffa39e'}`,
            fontSize: 14,
            fontWeight: 600,
            padding: '4px 12px',
            borderRadius: 6,
          }}
        >
          {score > 0 ? '+' : ''}{score}
        </Tag>
      ),
      sorter: (a, b) => a.score - b.score,
    },
    {
      title: '变更原因',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true,
      render: (reason: string) => (
        <span style={{ fontSize: 13 }}>{reason}</span>
      ),
    },
    {
      title: '积分类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      align: 'center',
      render: (type: string) => (
        <Tag color={type === 'personal' ? 'blue' : 'purple'}>
          {type === 'personal' ? '个人' : '小组'}
        </Tag>
      ),
      filters: [
        { text: '个人', value: 'personal' },
        { text: '小组', value: 'group' },
      ],
      onFilter: (value, record) => record.type === value,
    },
    {
      title: '操作类型',
      dataIndex: 'operatorId',
      key: 'operatorId',
      width: 110,
      align: 'center',
      render: (operatorId: string) => {
        let text = '教师操作';
        let color = 'default';
        
        if (operatorId === 'system') {
          text = '系统操作';
          color = 'cyan';
        } else if (operatorId === 'teacher') {
          text = '教师操作';
          color = 'green';
        }
        
        return <Tag color={color}>{text}</Tag>;
      },
      filters: [
        { text: '教师操作', value: 'teacher' },
        { text: '系统操作', value: 'system' },
      ],
      onFilter: (value, record) => record.operatorId === value,
    },
    {
      title: '操作时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (createdAt: Date) => (
        <span style={{ fontSize: 12, color: '#666' }}>
          {dayjs(createdAt).format('YYYY-MM-DD HH:mm:ss')}
        </span>
      ),
      sorter: (a, b) => {
        const timeA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
        const timeB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
        return timeA - timeB;
      },
      defaultSortOrder: 'descend',
    },
  ];

  // 重置筛选
  const handleResetFilters = () => {
    setSearchText('');
    setFilterType('all');
    setFilterOperator('all');
    setSelectedRowKeys([]);
  };

  return (
    <Modal
      title={
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 18,
          fontWeight: 600,
        }}>
          <span style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            全部积分明细
          </span>
        </div>
      }
      open={visible}
      onCancel={onClose}
      width={1200}
      footer={[
        <Button key="close" onClick={onClose}>
          关闭
        </Button>,
      ]}
      style={{ top: 20 }}
    >
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        {/* 搜索和筛选区域 */}
        <div style={{
          padding: 16,
          background: '#fafafa',
          borderRadius: 8,
          border: '1px solid #f0f0f0',
        }}>
          <Space wrap size="middle">
            <Input
              placeholder="搜索学生姓名或变更原因"
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{ width: 240 }}
              allowClear
            />
            
            <Select
              value={filterType}
              onChange={setFilterType}
              style={{ width: 120 }}
              options={[
                { label: '全部类型', value: 'all' },
                { label: '个人积分', value: 'personal' },
                { label: '小组积分', value: 'group' },
              ]}
            />
            
            <Select
              value={filterOperator}
              onChange={setFilterOperator}
              style={{ width: 140 }}
              options={[
                { label: '全部操作', value: 'all' },
                { label: '教师操作', value: 'teacher' },
                { label: '系统操作', value: 'system' },
              ]}
            />
            
            <Button
              icon={<ReloadOutlined />}
              onClick={handleResetFilters}
            >
              重置筛选
            </Button>
            
            <Button
              type="primary"
              danger
              icon={<DeleteOutlined />}
              onClick={handleBatchRevoke}
              disabled={selectedRowKeys.length === 0}
              loading={loading}
            >
              批量撤销 {selectedRowKeys.length > 0 && `(${selectedRowKeys.length})`}
            </Button>
          </Space>
        </div>

        {/* 统计信息 */}
        <div style={{
          padding: '12px 16px',
          background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.05), rgba(118, 75, 162, 0.05))',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ fontSize: 13, color: '#666' }}>
            共 <strong style={{ color: '#1890ff', fontSize: 14 }}>{filteredRecords.length}</strong> 条记录
            {filteredRecords.length !== records.length && (
              <span style={{ marginLeft: 8 }}>
                （已筛选，总计 {records.length} 条）
              </span>
            )}
          </div>
          {selectedRowKeys.length > 0 && (
            <div style={{ fontSize: 13, color: '#666' }}>
              已选择 <strong style={{ color: '#1890ff', fontSize: 14 }}>{selectedRowKeys.length}</strong> 条
            </div>
          )}
        </div>

        {/* 表格 */}
        <Table
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
            selections: [
              Table.SELECTION_ALL,
              Table.SELECTION_INVERT,
              Table.SELECTION_NONE,
            ],
          }}
          columns={columns}
          dataSource={filteredRecords}
          rowKey="id"
          size="small"
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
            pageSizeOptions: ['10', '20', '50', '100'],
          }}
          scroll={{ y: 450 }}
          loading={loading}
        />

        {/* 提示信息 */}
        <div style={{
          padding: 12,
          background: '#e6f7ff',
          borderRadius: 8,
          border: '1px solid #91d5ff',
        }}>
          <div style={{ fontWeight: 500, marginBottom: 6, color: '#1890ff', fontSize: 13 }}>
            💡 使用说明
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: '#666', fontSize: 12 }}>
            <li>勾选记录后可以批量撤销，撤销后积分会自动恢复</li>
            <li>撤销操作不会产生新的积分变更记录</li>
            <li>支持按学生姓名、变更原因搜索，以及按类型筛选</li>
            <li>点击表头可以对该列进行排序</li>
          </ul>
        </div>
      </Space>
    </Modal>
  );
};

