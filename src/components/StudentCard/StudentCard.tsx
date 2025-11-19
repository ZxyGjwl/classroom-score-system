import React, { useState, useRef, useEffect, memo, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { Card, Avatar, Tag, Typography, Space, InputNumber, Button, Input } from 'antd';
import { UserOutlined, TrophyOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { motion, AnimatePresence } from 'framer-motion';
import { Student } from '../../types/student';
import './StudentCard.css';

const { Text } = Typography;

// 提取常量样式对象，避免每次渲染重新创建
const CARD_STYLES = {
  base: {
    borderRadius: '10px',
    overflow: 'visible',
    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  container: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
  },
  avatarContainer: {
    position: 'relative' as const,
    flexShrink: 0,
  },
  infoContainer: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
  },
  nameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
};

const getCardBorderColor = (selected: boolean) => selected ? 'rgba(102, 126, 234, 0.5)' : 'rgba(139, 92, 246, 0.1)';
const getCardBoxShadow = (selected: boolean) => selected 
  ? '0 8px 24px rgba(102, 126, 234, 0.3), 0 0 0 3px rgba(102, 126, 234, 0.1)' 
  : '0 4px 16px rgba(139, 92, 246, 0.08)';
const getCardBackground = (selected: boolean) => selected 
  ? 'linear-gradient(135deg, rgba(102, 126, 234, 0.05), rgba(118, 75, 162, 0.05))' 
  : '#fff';

interface StudentCardProps {
  student: Student;
  selected?: boolean;
  onClick?: () => void;
  onScoreEdit?: (studentId: string, newScore: number, reason?: string) => void;
  onViewHistory?: (studentId: string) => void;
  onAvatarUpload?: (studentId: string, file: File) => void;
  showScore?: boolean;
  showStudentNo?: boolean;
  size?: 'small' | 'default' | 'large';
  requireScoreReason?: boolean;
}

const StudentCardComponent: React.FC<StudentCardProps> = ({
  student,
  selected = false,
  onClick,
  onScoreEdit,
  onViewHistory,
  onAvatarUpload,
  showScore = true,
  showStudentNo = true,
  size = 'default',
  requireScoreReason = false,
}) => {
  const [isEditingScore, setIsEditingScore] = useState(false);
  const [editScore, setEditScore] = useState(student.currentScore);
  const [editReason, setEditReason] = useState('');
  const [isHoveringAvatar, setIsHoveringAvatar] = useState(false);
  const [editPanelPosition, setEditPanelPosition] = useState({ top: 0, left: 0 });
  const editPanelRef = useRef<HTMLDivElement>(null);
  const scoreButtonRef = useRef<HTMLDivElement>(null);
  
  // 点击外部关闭编辑框
  useEffect(() => {
    if (!isEditingScore) return;
    
    const handleClickOutside = (event: MouseEvent) => {
      if (editPanelRef.current && !editPanelRef.current.contains(event.target as Node)) {
        setIsEditingScore(false);
        setEditScore(student.currentScore);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isEditingScore, student.currentScore]);
  
  const handleScoreDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (onScoreEdit && scoreButtonRef.current) {
      const rect = scoreButtonRef.current.getBoundingClientRect();
      setEditPanelPosition({
        top: rect.bottom + 8,
        left: rect.right - 200
      });
      setIsEditingScore(true);
      setEditScore(student.currentScore);
    }
  }, [onScoreEdit, student.currentScore]);
  
  const handleScoreSubmit = useCallback(() => {
    if (onScoreEdit && editScore !== student.currentScore) {
      if (requireScoreReason && !editReason.trim()) {
        return;
      }
      onScoreEdit(student.id, editScore, editReason || undefined);
    }
    setIsEditingScore(false);
    setEditScore(student.currentScore);
    setEditReason('');
  }, [onScoreEdit, editScore, student.currentScore, student.id, editReason, requireScoreReason]);
  
  const handleScoreCancel = useCallback(() => {
    setIsEditingScore(false);
    setEditScore(student.currentScore);
    setEditReason('');
  }, [student.currentScore]);
  
  const handleQuickAdjust = useCallback((delta: number) => {
    setEditScore(prev => prev + delta);
  }, []);
  
  const getStatusColor = (status: Student['status']) => {
    switch (status) {
      case 'active': return 'green';
      case 'leave': return 'orange';
      case 'inactive': return 'default';
    }
  };
  
  const getStatusText = (status: Student['status']) => {
    switch (status) {
      case 'active': return '正常';
      case 'leave': return '请假';
      case 'inactive': return '停用';
    }
  };
  
  const getScoreColor = (score: number) => {
    if (score >= 80) return '#52c41a';
    if (score >= 60) return '#1890ff';
    if (score >= 40) return '#faad14';
    return '#f5222d';
  };
  
  const handleCardDoubleClick = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.score-edit-area')) {
      return;
    }
    if (onViewHistory) {
      onViewHistory(student.id);
    }
  }, [onViewHistory, student.id]);
  
  const handleAvatarClick = useCallback((e: React.MouseEvent) => {
    if (onAvatarUpload) {
      e.stopPropagation();
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (event: any) => {
        const file = event.target?.files?.[0];
        if (file) {
          onAvatarUpload(student.id, file);
        }
      };
      input.click();
    }
  }, [onAvatarUpload, student.id]);
  
  // 动态计算样式
  const cardStyle = {
    ...CARD_STYLES.base,
    border: `1.5px solid ${getCardBorderColor(selected)}`,
    boxShadow: getCardBoxShadow(selected),
    background: getCardBackground(selected),
    position: 'relative' as const,
  };
  
  return (
    <Card
      className={`student-card ${selected ? 'student-card-selected' : ''} student-card-${size}`}
      onClick={onClick}
      onDoubleClick={handleCardDoubleClick}
      hoverable={!!onClick}
      style={cardStyle}
    >
      <div style={{ 
        ...CARD_STYLES.container,
        gap: size === 'small' ? '8px' : '12px',
      }}>
            {/* 左侧头像区域 */}
            <div style={CARD_STYLES.avatarContainer}>
              <div 
                style={{ 
                  cursor: onAvatarUpload ? 'pointer' : 'default'
                }}
                onClick={handleAvatarClick}
                onMouseEnter={() => setIsHoveringAvatar(true)}
                onMouseLeave={() => setIsHoveringAvatar(false)}
                title={onAvatarUpload ? "点击上传头像" : undefined}
              >
        <Avatar
                  size={size === 'large' ? 52 : size === 'small' ? 40 : 46}
          src={student.avatar}
          icon={!student.avatar && <UserOutlined />}
          style={{ 
                    backgroundColor: student.avatar ? undefined : 'transparent',
                    background: !student.avatar ? 'linear-gradient(135deg, #667eea, #764ba2)' : undefined,
                    border: selected ? '2px solid #667eea' : '1.5px solid rgba(139, 92, 246, 0.2)',
                    boxShadow: selected ? '0 2px 12px rgba(102, 126, 234, 0.3)' : '0 2px 6px rgba(139, 92, 246, 0.1)',
                    transition: 'all 0.3s ease',
                    opacity: isHoveringAvatar && onAvatarUpload ? 0.8 : 1
                  }}
                />
                {/* 头像悬停上传提示 */}
                {isHoveringAvatar && onAvatarUpload && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      borderRadius: '50%',
                      background: 'rgba(0, 0, 0, 0.5)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontSize: size === 'large' ? 20 : size === 'small' ? 16 : 18,
                      pointerEvents: 'none'
                    }}
                  >
                    📷
                  </motion.div>
                )}
                {selected && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 'bold',
                      boxShadow: '0 2px 8px rgba(16, 185, 129, 0.5)',
                      border: '2px solid #fff'
                    }}
                  >
                    ✓
                  </motion.div>
                )}
                {student.gender && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: -3,
                      right: -3,
                      width: size === 'large' ? 20 : size === 'small' ? 16 : 18,
                      height: size === 'large' ? 20 : size === 'small' ? 16 : 18,
                      borderRadius: '50%',
                      background: student.gender === 'male' 
                        ? 'linear-gradient(135deg, #3b82f6, #2563eb)' 
                        : 'linear-gradient(135deg, #ec4899, #db2777)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontSize: size === 'large' ? 11 : size === 'small' ? 9 : 10,
                      fontWeight: '600',
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.15)',
                      border: '2px solid #fff',
                    }}
                  >
                    {student.gender === 'male' ? '♂' : '♀'}
                  </div>
                )}
              </div>
            </div>
            
            {/* 中间信息区域 */}
            <div style={CARD_STYLES.infoContainer}>
              <div style={CARD_STYLES.nameRow}>
                <Text 
                  strong 
                  ellipsis 
                  style={{ 
                    fontSize: size === 'large' ? 15 : size === 'small' ? 13 : 14,
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    flex: 1,
                    lineHeight: 1.4
                  }}
                >
            {student.name}
          </Text>
                {student.status !== 'active' && (
                  <Tag 
                    color={getStatusColor(student.status)}
                    style={{ 
                      borderRadius: '4px', 
                      fontWeight: 500,
                      border: 'none',
                      fontSize: '10px',
                      padding: '0 4px',
                      lineHeight: '16px',
                      margin: 0,
                      flexShrink: 0
                    }}
                  >
                    {getStatusText(student.status)}
                  </Tag>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {/* 学号区域 - 始终保持固定高度，确保卡片高度统一 */}
                <div style={{ minHeight: 14 }}>
          {showStudentNo && student.studentNo && (
                    <Text type="secondary" style={{ fontSize: 11, lineHeight: 1.2 }} ellipsis>
                {student.studentNo}
              </Text>
                  )}
                </div>
                {/* 标签区域 - 始终保持固定高度，确保卡片高度统一 */}
                <div style={{ 
                  minHeight: 18, 
                  display: 'flex', 
                  gap: 4, 
                  flexWrap: 'wrap',
                  alignItems: 'flex-start'
                }}>
                  {student.tags && student.tags.length > 0 ? (
                    <>
                      {student.tags.slice(0, 2).map(tag => (
                        <span
                          key={tag}
                          style={{
                            fontSize: 10,
                            padding: '1px 6px',
                            borderRadius: '4px',
                            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1), rgba(124, 58, 237, 0.1))',
                            color: '#8b5cf6',
                            border: '1px solid rgba(139, 92, 246, 0.2)',
                            fontWeight: 500,
                            lineHeight: 1.4,
                            height: 'fit-content'
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                      {student.tags.length > 2 && (
                        <span
                          style={{
                            fontSize: 10,
                            padding: '1px 6px',
                            borderRadius: '4px',
                            background: 'rgba(0, 0, 0, 0.03)',
                            color: '#999',
                            fontWeight: 500,
                            lineHeight: 1.4,
                            height: 'fit-content'
                          }}
                        >
                          +{student.tags.length - 2}
                        </span>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            </div>
            
            {/* 右侧积分区域 */}
            {showScore && (
              <div style={{ flexShrink: 0, position: 'relative' }} ref={scoreButtonRef}>
                <motion.div 
                  className="score-edit-area"
                  style={{ 
                    cursor: onScoreEdit ? 'pointer' : 'default',
                  }}
                  animate={{ 
                    scale: isEditingScore ? 1.05 : 1,
                    y: isEditingScore ? -2 : 0
                  }}
                  whileHover={!isEditingScore ? { scale: 1.08 } : {}}
                  onDoubleClick={handleScoreDoubleClick}
                  title={onScoreEdit && !isEditingScore ? "双击编辑积分" : undefined}
                >
                  <div style={{
                    position: 'relative',
                    width: size === 'large' ? 52 : size === 'small' ? 44 : 48,
                    height: size === 'large' ? 52 : size === 'small' ? 44 : 48,
                    borderRadius: '10px',
                    background: isEditingScore 
                      ? 'linear-gradient(135deg, #f59e0b, #fbbf24)' 
                      : 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: isEditingScore 
                      ? '0 4px 16px rgba(251, 191, 36, 0.5)' 
                      : '0 3px 12px rgba(251, 191, 36, 0.35)',
                    border: isEditingScore 
                      ? '2.5px solid #fff' 
                      : '2px solid rgba(255, 255, 255, 0.95)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                  }}>
                    <TrophyOutlined style={{ 
                      fontSize: size === 'large' ? 18 : size === 'small' ? 14 : 16, 
                      color: '#fff',
                      marginBottom: 2,
                      opacity: isEditingScore ? 0.7 : 1
                    }} />
                    <span style={{ 
                      fontSize: size === 'large' ? 18 : size === 'small' ? 14 : 16, 
                      fontWeight: '800',
                      color: '#fff',
                      lineHeight: 1,
                      textShadow: '0 1px 3px rgba(0, 0, 0, 0.2)'
                    }}>
                      {isEditingScore ? editScore : student.currentScore}
                    </span>
                  </div>
                </motion.div>
                
                {/* 创意编辑面板 - 使用Portal渲染到body */}
                {isEditingScore && onScoreEdit && ReactDOM.createPortal(
                  <AnimatePresence>
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.9 }}
                      transition={{ duration: 0.2 }}
                      style={{
                        position: 'fixed',
                        top: editPanelPosition.top,
                        left: editPanelPosition.left,
                        background: 'linear-gradient(135deg, #fff, #fafafa)',
                        borderRadius: '10px',
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
                        padding: '12px',
                        border: '2px solid #fbbf24',
                        zIndex: 9999,
                        minWidth: 200
                      }}
                      ref={editPanelRef}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {/* 快捷调整按钮 */}
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
                          {[-10, -5, -1, 1, 5, 10].map(delta => (
                            <Button
                              key={delta}
                              size="small"
                              type={delta > 0 ? 'primary' : 'default'}
                              danger={delta < 0}
                              onClick={() => handleQuickAdjust(delta)}
                              style={{
                                minWidth: 45,
                                fontSize: 11,
                                height: 24,
                                padding: '0 6px',
                                background: delta > 0 
                                  ? 'linear-gradient(135deg, #10b981, #059669)' 
                                  : undefined,
                                border: delta < 0 ? '1px solid #ef4444' : 'none',
                                color: delta < 0 ? '#ef4444' : undefined
                              }}
                            >
                              {delta > 0 ? '+' : ''}{delta}
                            </Button>
                          ))}
                        </div>
                        
                        {/* 精确输入 */}
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <InputNumber
                            size="small"
                            value={editScore}
                            onChange={(val) => setEditScore(val || 0)}
                            placeholder="积分"
                            style={{ 
                              width: 80,
                              borderColor: '#fbbf24',
                              borderRadius: '6px'
                            }}
                            controls={false}
                            autoFocus
                            onPressEnter={!requireScoreReason ? handleScoreSubmit : undefined}
                          />
                          <Button
                            type="primary"
                            size="small"
                            icon={<CheckOutlined />}
                            onClick={handleScoreSubmit}
                            disabled={requireScoreReason && !editReason.trim()}
                            style={{
                              background: (requireScoreReason && !editReason.trim()) 
                                ? '#d9d9d9' 
                                : 'linear-gradient(135deg, #10b981, #059669)',
                              border: 'none',
                              borderRadius: '6px'
                            }}
                          />
                          <Button
                            size="small"
                            icon={<CloseOutlined />}
                            onClick={handleScoreCancel}
                            style={{
                              borderRadius: '6px'
                            }}
                          />
        </div>
        
                        {/* 备注输入（如果需要） */}
                        {requireScoreReason && (
                          <Input.TextArea
                            size="small"
                            value={editReason}
                            onChange={(e) => setEditReason(e.target.value)}
                            placeholder="请输入加减分原因（必填）*"
                            rows={2}
                            style={{
                              borderColor: !editReason.trim() ? '#ff4d4f' : '#fbbf24',
                              borderRadius: '6px',
                              fontSize: 11
                            }}
                            onPressEnter={(e) => {
                              if (e.shiftKey) return; // Shift+Enter换行
                              e.preventDefault();
                              if (editReason.trim()) {
                                handleScoreSubmit();
                              }
                            }}
                          />
                        )}
                        
                        {/* 差值显示 */}
                        {editScore !== student.currentScore && (
          <div style={{ 
                            textAlign: 'center',
                            fontSize: 11,
                            color: editScore > student.currentScore ? '#10b981' : '#ef4444',
                            fontWeight: 600
                          }}>
                            {editScore > student.currentScore ? '+' : ''}
                            {editScore - student.currentScore}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </AnimatePresence>,
                  document.body
                )}
              </div>
            )}
          </div>
    </Card>
  );
};

// 使用memo优化，避免不必要的重渲染
export const StudentCard = memo(StudentCardComponent, (prevProps, nextProps) => {
  // 比较学生对象的所有相关字段
  const prevStudent = prevProps.student;
  const nextStudent = nextProps.student;
  
  // 比较标签数组
  const tagsEqual = (() => {
    if (!prevStudent.tags && !nextStudent.tags) return true;
    if (!prevStudent.tags || !nextStudent.tags) return false;
    if (prevStudent.tags.length !== nextStudent.tags.length) return false;
    return prevStudent.tags.every((tag, i) => tag === nextStudent.tags![i]);
  })();
  
  return (
    prevStudent.id === nextStudent.id &&
    prevStudent.currentScore === nextStudent.currentScore &&
    prevStudent.name === nextStudent.name &&
    prevStudent.studentNo === nextStudent.studentNo &&
    prevStudent.avatar === nextStudent.avatar &&
    prevStudent.status === nextStudent.status &&
    prevStudent.gender === nextStudent.gender &&
    tagsEqual &&
    prevProps.selected === nextProps.selected &&
    prevProps.showScore === nextProps.showScore &&
    prevProps.showStudentNo === nextProps.showStudentNo &&
    prevProps.size === nextProps.size &&
    prevProps.requireScoreReason === nextProps.requireScoreReason
  );
});

