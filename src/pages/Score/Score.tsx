import React, { useEffect, useState } from 'react';
import { Row, Col, Input, Modal, Button, Space, App, Card, Tooltip } from 'antd';
import { SearchOutlined, QuestionCircleOutlined, TrophyOutlined } from '@ant-design/icons';
import { StudentCard } from '../../components/StudentCard/StudentCard';
import { ScoreButton } from '../../components/ScoreButton/ScoreButton';
import { ScoreHistoryModal } from '../../components/ScoreHistoryModal/ScoreHistoryModal';
import { PageTitle } from '../../components/PageTitle/PageTitle';
import { useStudentStore } from '../../stores/useStudentStore';
import { useSettingStore } from '../../stores/useSettingStore';
import { scoreService } from '../../services/scoreService';
import { studentService } from '../../services/studentService';
import { Student } from '../../types/student';
import { ScoreRecord } from '../../types/score';

export const Score: React.FC = () => {
  const { message } = App.useApp();
  const { students, selectedIds, toggleSelect, clearSelection, setSelectedIds, loadStudents } = useStudentStore();
  const { scoreButtons, requireScoreModal } = useSettingStore();
  const [searchText, setSearchText] = useState('');
  const [scoreModalVisible, setScoreModalVisible] = useState(false);
  const [scoreValue, setScoreValue] = useState(0);
  const [scoreReason, setScoreReason] = useState('');
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  
  // 查看积分历史
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [scoreHistory, setScoreHistory] = useState<ScoreRecord[]>([]);
  
  useEffect(() => {
    loadStudents();
  }, [loadStudents]);
  
  // 过滤并排序学生：主排序积分从高到低，次排序首字母
  const filteredStudents = students
    .filter(s => {
      const search = searchText.toLowerCase();
      return (
        s.name.toLowerCase().includes(search) ||
        s.studentNo?.toLowerCase().includes(search) ||
        s.tags?.some(tag => tag.toLowerCase().includes(search))
      );
    })
    .sort((a, b) => {
      // 主排序：积分从高到低
      if (b.currentScore !== a.currentScore) {
        return b.currentScore - a.currentScore;
      }
      // 次排序：首字母排序（中文拼音）
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  
  const handleScoreChange = (score: number) => {
    if (selectedIds.length === 0) {
      message.warning('请先选择学生');
      return;
    }
    setScoreValue(score);
    setEditingStudentId(null); // 批量加分
    if (requireScoreModal) {
      setScoreModalVisible(true);
    } else {
      applyScore(score, '快捷加减分');
    }
  };
  
  const applyScore = async (score: number, reason: string) => {
    try {
      // 如果是编辑单个学生
      if (editingStudentId) {
        await scoreService.addPersonalScore(editingStudentId, score, reason, 'teacher');
      } else {
        // 批量加分
        await scoreService.batchAddScore(selectedIds, score, reason);
        clearSelection();
      }
      await loadStudents();
      message.success('积分已更新');
      setScoreModalVisible(false);
      setScoreReason('');
      setEditingStudentId(null);
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  const handleScoreEdit = async (studentId: string, newScore: number, reason?: string) => {
    try {
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      
      const diff = newScore - student.currentScore;
      if (diff === 0) return;
      
      // 使用提供的原因，如果没有则使用默认原因
      const finalReason = reason || `调整积分 ${diff > 0 ? '+' : ''}${diff}`;
      await scoreService.addPersonalScore(studentId, diff, finalReason, 'teacher');
      await loadStudents();
      message.success('积分已更新');
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  const handleViewHistory = async (studentId: string) => {
    const student = await studentService.getStudent(studentId);
    if (student) {
      setSelectedStudent(student);
      const history = await scoreService.getStudentScoreHistory(studentId);
      setScoreHistory(history);
      setHistoryModalVisible(true);
    }
  };
  
  // 全选功能：选择当前过滤后的所有学生
  const handleSelectAll = () => {
    const allFilteredIds = filteredStudents.map(s => s.id);
    // 合并已选择的和新选择的，避免重复
    const newSelectedIds = Array.from(new Set([...selectedIds, ...allFilteredIds]));
    setSelectedIds(newSelectedIds);
    message.success(`已选择 ${allFilteredIds.length} 名学生（共 ${newSelectedIds.length} 人）`);
  };
  
  return (
    <div>
      <PageTitle 
        icon={<TrophyOutlined />}
        subtitle="批量管理学生积分，实时更新排名"
        gradient="linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)"
      >
        积分管理面板
      </PageTitle>
      
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {/* 操作控制面板 */}
        <div style={{
          padding: '20px',
          background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.9))',
          borderRadius: '16px',
          boxShadow: '0 4px 16px rgba(139, 92, 246, 0.08)',
          border: '1px solid rgba(139, 92, 246, 0.1)',
        }}>
          <Space direction="vertical" size="small" style={{ width: '100%' }}>
            {/* 搜索和选择信息 */}
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
              <Input
                placeholder="搜索学生姓名或学号"
                prefix={<SearchOutlined style={{ color: '#667eea', fontSize: 16 }} />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                size="large"
                style={{ 
                  flex: '1 1 300px',
                  minWidth: '240px',
                  borderRadius: '12px',
                  borderColor: searchText ? '#667eea' : undefined,
                  boxShadow: searchText ? '0 0 0 2px rgba(102, 126, 234, 0.1)' : undefined
                }}
              />
              <div style={{
                flex: '0 0 auto',
                padding: '8px 20px',
                background: selectedIds.length > 0 
                  ? 'linear-gradient(135deg, rgba(102, 126, 234, 0.1), rgba(118, 75, 162, 0.1))' 
                  : 'rgba(0, 0, 0, 0.02)',
                borderRadius: '10px',
                fontSize: 14,
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                border: selectedIds.length > 0 ? '1.5px solid rgba(102, 126, 234, 0.2)' : '1.5px solid transparent'
              }}>
                <span>已选择</span>
                <span style={{ 
                  fontSize: 20, 
                  fontWeight: 700, 
                  color: selectedIds.length > 0 ? '#667eea' : '#999',
                  fontFamily: 'monospace'
                }}>
                  {selectedIds.length}
                </span>
                <span>人</span>
                <Button 
                  type="text" 
                  size="small"
                  onClick={handleSelectAll}
                  style={{ 
                    color: '#667eea',
                    fontWeight: 600,
                    padding: '0 8px',
                    height: 24
                  }}
                >
                  全选
                </Button>
                {selectedIds.length > 0 && (
                  <Button 
                    type="text" 
                    size="small"
                    onClick={clearSelection}
                    style={{ 
                      color: '#764ba2',
                      fontWeight: 600,
                      padding: '0 8px',
                      height: 24
                    }}
                  >
                    清除
                  </Button>
                )}
              </div>
            </div>
            
            {/* 积分按钮组 */}
            <div style={{ marginTop: 4 }}>
              <ScoreButton onScoreChange={handleScoreChange} buttons={scoreButtons} />
            </div>
          </Space>
        </div>
        
        <Row gutter={[16, 16]}>
          {filteredStudents.map(student => (
            <Col key={student.id} xs={24} sm={12} md={8} lg={6}>
              <div style={{ position: 'relative' }}>
                <StudentCard
                  student={student}
                  selected={selectedIds.includes(student.id)}
                  onClick={() => toggleSelect(student.id)}
                  onScoreEdit={handleScoreEdit}
                  requireScoreReason={requireScoreModal}
                />
                {/* 查看积分历史按钮 */}
                <Tooltip title="查看积分记录" placement="top">
                  <Button
                    type="text"
                    size="small"
                    icon={<QuestionCircleOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleViewHistory(student.id);
                    }}
                    style={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      width: 28,
                      height: 28,
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                      background: 'rgba(255, 255, 255, 0.9)',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                      border: '1px solid rgba(102, 126, 234, 0.2)',
                      color: '#667eea',
                      fontSize: 16,
                      transition: 'all 0.3s ease',
                      zIndex: 10,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#667eea';
                      e.currentTarget.style.color = '#fff';
                      e.currentTarget.style.transform = 'scale(1.1)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.9)';
                      e.currentTarget.style.color = '#667eea';
                      e.currentTarget.style.transform = 'scale(1)';
                      e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.1)';
                    }}
                  />
                </Tooltip>
              </div>
            </Col>
          ))}
        </Row>
      </Space>
      
      <Modal
        title={editingStudentId ? "修改积分" : "批量加减分"}
        open={scoreModalVisible}
        onOk={() => {
          if (!scoreReason.trim()) {
            message.warning('请填写原因');
            return;
          }
          applyScore(scoreValue, scoreReason);
        }}
        onCancel={() => {
          setScoreModalVisible(false);
          setScoreReason('');
          setEditingStudentId(null);
        }}
        okText="确定"
        cancelText="取消"
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <div style={{ 
            padding: '12px 16px',
            background: scoreValue >= 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
            borderRadius: 8,
            border: `1px solid ${scoreValue >= 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
            textAlign: 'center'
          }}>
            <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>
              {editingStudentId ? '积分变化' : `共 ${selectedIds.length} 人`}
            </div>
            <div style={{ 
              fontSize: 28, 
              fontWeight: 700,
              color: scoreValue >= 0 ? '#10b981' : '#ef4444'
            }}>
              {scoreValue > 0 ? '+' : ''}{scoreValue}
            </div>
          </div>
          <Input.TextArea
            placeholder="请输入加减分原因（必填）"
            value={scoreReason}
            onChange={(e) => setScoreReason(e.target.value)}
            rows={4}
            maxLength={100}
            showCount
          />
        </Space>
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

