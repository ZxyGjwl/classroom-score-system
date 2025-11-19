import React, { useEffect, useState } from 'react';
import { Button, Space, InputNumber, Card, Result, Checkbox, Modal, Input, App, Avatar } from 'antd';
import { PhoneOutlined, TrophyOutlined, UserOutlined } from '@ant-design/icons';
import { motion, AnimatePresence } from 'framer-motion';
import { PageTitle } from '../../../components/PageTitle/PageTitle';
import { useStudentStore } from '../../../stores/useStudentStore';
import { useSettingStore } from '../../../stores/useSettingStore';
import { callService } from '../../../services/callService';
import { scoreService } from '../../../services/scoreService';
import { ScoreButton } from '../../../components/ScoreButton/ScoreButton';
import { Student } from '../../../types/student';

export const RandomCall: React.FC = () => {
  const { message } = App.useApp();
  const { students, loadStudents } = useStudentStore();
  const { scoreButtons } = useSettingStore();
  const [count, setCount] = useState(1);
  const [selectedStudents, setSelectedStudents] = useState<Student[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [excludeToday, setExcludeToday] = useState(true);
  const [todayCalledIds, setTodayCalledIds] = useState<string[]>([]);
  const [scoreModalVisible, setScoreModalVisible] = useState(false);
  const [scoreReason, setScoreReason] = useState('');
  const [selectedForScore, setSelectedForScore] = useState<string[]>([]);
  
  useEffect(() => {
    let mounted = true;
    
    const init = async () => {
      await loadStudents();
      if (!mounted) return;
      
      const ids = await callService.getTodayCalledStudents();
      if (!mounted) return;
      setTodayCalledIds(ids);
    };
    
    init();
    
    return () => {
      mounted = false;
    };
  }, [loadStudents]);
  
  const loadTodayCalledStudents = async () => {
    const ids = await callService.getTodayCalledStudents();
    setTodayCalledIds(ids);
  };
  
  const handleRandomCall = async () => {
    setIsAnimating(true);
    
    // 动画效果
    setTimeout(async () => {
      const excludeIds = excludeToday ? todayCalledIds : [];
      const result = await callService.randomCallStudents(count, excludeIds);
      setSelectedStudents(result);
      setIsAnimating(false);
      await loadTodayCalledStudents();
    }, 2000);
  };
  
  const handleResetTodayRecords = async () => {
    // 删除数据库中的今日记录
    await callService.clearTodayCallRecords();
    // 清空前端状态
    setTodayCalledIds([]);
    setSelectedStudents([]);
  };
  
  const handleOpenScoreModal = (studentIds: string[]) => {
    if (studentIds.length === 0) {
      message.warning('请先选择要加减分的学生');
      return;
    }
    setSelectedForScore(studentIds);
    setScoreModalVisible(true);
  };
  
  const handleScoreChange = async (score: number) => {
    try {
      await scoreService.batchAddScore(selectedForScore, score, scoreReason || '随机点名加减分');
      await loadStudents();
      message.success('积分已更新');
      setScoreModalVisible(false);
      setScoreReason('');
      setSelectedForScore([]);
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  const activeStudents = students.filter(s => s.status === 'active');
  const availableCount = excludeToday 
    ? activeStudents.filter(s => !todayCalledIds.includes(s.id)).length
    : activeStudents.length;
  
  const isAllCalled = excludeToday && availableCount === 0 && activeStudents.length > 0;
  
  return (
    <div>
      <PageTitle 
        icon={<PhoneOutlined />}
        subtitle="随机选择学生，激活课堂互动氛围"
        gradient="linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)"
      >
        随机点名系统
      </PageTitle>
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card 
          style={{
            borderRadius: '16px',
            boxShadow: '0 4px 16px rgba(139, 92, 246, 0.1)',
            border: '1px solid rgba(139, 92, 246, 0.1)',
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.9))',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <Space wrap size="middle" style={{ width: '100%', justifyContent: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 600, color: '#667eea' }}>抽取人数：</span>
                <InputNumber
                  min={1}
                  max={Math.min(10, availableCount)}
                  value={count}
                  onChange={(val) => setCount(val || 1)}
                  disabled={isAnimating}
                  style={{ 
                    borderRadius: '8px',
                    borderColor: '#667eea'
                  }}
                />
              </div>
              <Checkbox
                checked={excludeToday}
                onChange={(e) => setExcludeToday(e.target.checked)}
                disabled={isAnimating}
                style={{ fontWeight: 500 }}
              >
                排除今日已抽取学生
              </Checkbox>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  type="primary"
                  size="large"
                  icon={<PhoneOutlined />}
                  onClick={handleRandomCall}
                  loading={isAnimating}
                  disabled={availableCount === 0}
                  style={{
                    background: 'linear-gradient(135deg, #667eea, #764ba2)',
                    border: 'none',
                    borderRadius: '12px',
                    fontWeight: 600,
                    height: '48px',
                    padding: '0 32px',
                    boxShadow: '0 4px 16px rgba(102, 126, 234, 0.4)',
                  }}
                >
                  {isAnimating ? '抽取中...' : '开始抽取'}
                </Button>
              </motion.div>
              {todayCalledIds.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Button 
                    onClick={handleResetTodayRecords}
                    style={{ borderRadius: '12px', fontWeight: 500 }}
                  >
                    重置今日记录
                  </Button>
                </motion.div>
              )}
            </Space>
            <div style={{ 
              textAlign: 'center', 
              padding: '16px',
              background: isAllCalled 
                ? 'linear-gradient(135deg, rgba(251, 146, 60, 0.1), rgba(249, 115, 22, 0.1))'
                : 'linear-gradient(135deg, rgba(102, 126, 234, 0.05), rgba(118, 75, 162, 0.05))',
              borderRadius: '12px',
              fontWeight: 500
            }}>
              {isAllCalled ? (
                <span style={{ color: '#f59e0b', fontSize: 15 }}>
                  ⚠️ 今日所有学生已被抽取，请重置今日记录或取消"排除今日已抽取学生"选项
                </span>
              ) : (
                <span style={{ fontSize: 15 }}>
                  可抽取学生: <strong style={{ color: '#667eea', fontSize: 18 }}>{availableCount}</strong> 人 | 
                  今日已抽取: <strong style={{ color: '#764ba2', fontSize: 18 }}>{todayCalledIds.length}</strong> 人
                </span>
              )}
            </div>
          </Space>
        </Card>
      </motion.div>
        
        <motion.div 
          style={{ 
            minHeight: 500, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            marginTop: 24 
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          {isAnimating ? (
            <motion.div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 24
              }}
            >
              <motion.div
                animate={{ 
                  rotate: 360,
                  scale: [1, 1.2, 1]
                }}
                transition={{ 
                  rotate: { repeat: Infinity, duration: 1, ease: 'linear' },
                  scale: { repeat: Infinity, duration: 0.5 }
                }}
                style={{ fontSize: 120 }}
              >
                🎲
              </motion.div>
              <motion.div
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                style={{ 
                  fontSize: 24, 
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #667eea, #764ba2)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text'
                }}
              >
                正在随机抽取中...
              </motion.div>
            </motion.div>
          ) : selectedStudents.length > 0 ? (
            <AnimatePresence>
              <div style={{ width: '100%' }}>
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
                  <Result
                    status="success"
                    title={
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                        <motion.div
                          animate={{ rotate: [0, 10, -10, 0] }}
                          transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 1 }}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 16,
                            boxShadow: '0 4px 12px rgba(251, 191, 36, 0.4)'
                          }}
                        >
                          ✨
                        </motion.div>
                        <span style={{
                          background: 'linear-gradient(135deg, #667eea, #764ba2)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          backgroundClip: 'text',
                          fontSize: 28,
                          fontWeight: 700
                        }}>
                          抽取成功
                        </span>
                      </div>
                    }
                    subTitle={
                      <span style={{ fontSize: 16, fontWeight: 500 }}>
                        共抽取 {selectedStudents.length} 名学生
                      </span>
                    }
                  />
                </motion.div>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'center', 
                  gap: 24, 
                  flexWrap: 'wrap',
                  marginTop: 24 
                }}>
                  {selectedStudents.map((student, index) => (
                    <motion.div
                      key={student.id}
                      initial={{ scale: 0, opacity: 0, rotateY: 180 }}
                      animate={{ scale: 1, opacity: 1, rotateY: 0 }}
                      transition={{ 
                        delay: index * 0.2,
                        type: 'spring',
                        stiffness: 200,
                        damping: 20
                      }}
                      whileHover={{ 
                        scale: 1.05,
                        rotateY: 10,
                        transition: { duration: 0.3 }
                      }}
                    >
                      <Card 
                        style={{ 
                          width: 220, 
                          textAlign: 'center',
                          borderRadius: '16px',
                          background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.9))',
                          border: '2px solid rgba(102, 126, 234, 0.3)',
                          boxShadow: '0 8px 24px rgba(102, 126, 234, 0.2)',
                          overflow: 'hidden',
                          position: 'relative'
                        }}
                      >
                        <div style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          height: 4,
                          background: 'linear-gradient(90deg, #667eea, #764ba2)',
                        }} />
                        <motion.div 
                          style={{ marginBottom: 16, display: 'flex', justifyContent: 'center' }}
                          animate={{ 
                            scale: [1, 1.1, 1],
                            rotate: [0, 5, -5, 0]
                          }}
                          transition={{ 
                            duration: 2,
                            repeat: Infinity,
                            repeatType: 'reverse'
                          }}
                        >
                          {student.avatar ? (
                            <Avatar
                              size={80}
                              src={student.avatar}
                              style={{
                                border: '3px solid rgba(102, 126, 234, 0.3)',
                                boxShadow: '0 4px 16px rgba(102, 126, 234, 0.3)'
                              }}
                            />
                          ) : (
                            <Avatar
                              size={80}
                              icon={<UserOutlined />}
                              style={{
                                background: student.gender === 'male' 
                                  ? 'linear-gradient(135deg, #3b82f6, #2563eb)' 
                                  : 'linear-gradient(135deg, #ec4899, #db2777)',
                                border: '3px solid rgba(102, 126, 234, 0.3)',
                                boxShadow: '0 4px 16px rgba(102, 126, 234, 0.3)',
                                fontSize: 36
                              }}
                            />
                          )}
                        </motion.div>
                        <h2 style={{ 
                          margin: 0, 
                          fontSize: 36, 
                          fontWeight: 700,
                          background: 'linear-gradient(135deg, #667eea, #764ba2)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          backgroundClip: 'text',
                          marginBottom: 8
                        }}>
                          {student.name}
                        </h2>
                        {student.studentNo && (
                          <div style={{ 
                            color: '#999', 
                            marginTop: 8,
                            fontSize: 14,
                            fontWeight: 500
                          }}>
                            学号: {student.studentNo}
                          </div>
                        )}
                        {index === 0 && selectedStudents.length === 1 && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.5 }}
                            style={{
                              marginTop: 12,
                              padding: '8px 16px',
                              background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                              color: '#fff',
                              borderRadius: '8px',
                              fontWeight: 600,
                              fontSize: 14
                            }}
                          >
                            ⭐ 幸运儿
                          </motion.div>
                        )}
                      </Card>
                    </motion.div>
                  ))}
                </div>
                
                {/* 加减分操作区 */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: selectedStudents.length * 0.2 + 0.3 }}
                  style={{
                    marginTop: 40,
                    padding: 24,
                    background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.05), rgba(118, 75, 162, 0.05))',
                    borderRadius: '16px',
                    border: '1px solid rgba(102, 126, 234, 0.2)'
                  }}
                >
                   <div style={{ 
                     textAlign: 'center', 
                     marginBottom: 16,
                     display: 'flex',
                     alignItems: 'center',
                     justifyContent: 'center',
                     gap: 8
                   }}>
                     <div style={{
                       width: 3,
                       height: 16,
                       borderRadius: 2,
                       background: 'linear-gradient(180deg, #667eea, #764ba2)',
                     }} />
                     <span style={{
                       fontSize: 16,
                       fontWeight: 600,
                       color: '#667eea'
                     }}>
                       为抽取的学生加减分
                     </span>
                   </div>
                  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                      {selectedStudents.map((student) => (
                        <Button
                          key={student.id}
                          type={selectedForScore.includes(student.id) ? 'primary' : 'default'}
                          onClick={() => {
                            if (selectedForScore.includes(student.id)) {
                              setSelectedForScore(selectedForScore.filter(id => id !== student.id));
                            } else {
                              setSelectedForScore([...selectedForScore, student.id]);
                            }
                          }}
                          style={{
                            borderRadius: '8px',
                            fontWeight: 500
                          }}
                        >
                          {student.name}
                        </Button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                      <Button
                        onClick={() => setSelectedForScore(selectedStudents.map(s => s.id))}
                        style={{ borderRadius: '8px' }}
                      >
                        全选
                      </Button>
                      <Button
                        onClick={() => setSelectedForScore([])}
                        style={{ borderRadius: '8px' }}
                      >
                        清空
                      </Button>
                      <Button
                        type="primary"
                        icon={<TrophyOutlined />}
                        onClick={() => handleOpenScoreModal(selectedForScore)}
                        disabled={selectedForScore.length === 0}
                        style={{
                          background: 'linear-gradient(135deg, #667eea, #764ba2)',
                          border: 'none',
                          borderRadius: '8px',
                          fontWeight: 600
                        }}
                      >
                        批量加减分 ({selectedForScore.length})
                      </Button>
                    </div>
                  </Space>
                </motion.div>
              </div>
            </AnimatePresence>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
            >
              <Result
                icon={
                  <motion.div
                    animate={{ 
                      y: [0, -10, 0],
                      rotate: [0, 5, -5, 0]
                    }}
                    transition={{ 
                      duration: 2,
                      repeat: Infinity,
                      repeatType: 'reverse'
                    }}
                  >
                    <PhoneOutlined style={{ 
                      fontSize: 120,
                      background: 'linear-gradient(135deg, #667eea, #764ba2)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      backgroundClip: 'text'
                    }} />
                  </motion.div>
                }
                title={
                  <span style={{
                    background: 'linear-gradient(135deg, #667eea, #764ba2)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    fontSize: 24,
                    fontWeight: 700
                  }}>
                    点击开始按钮进行随机抽取
                  </span>
                }
                subTitle={
                  <span style={{ fontSize: 16, fontWeight: 500, color: '#666' }}>
                    支持单人或多人抽取，让课堂互动更有趣
                  </span>
                }
              />
            </motion.div>
          )}
        </motion.div>
        
        {/* 加减分Modal */}
        <Modal
          title="批量加减分"
          open={scoreModalVisible}
          onCancel={() => {
            setScoreModalVisible(false);
            setScoreReason('');
          }}
          footer={null}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              已选择 <strong>{selectedForScore.length}</strong> 名学生
            </div>
            <ScoreButton onScoreChange={handleScoreChange} buttons={scoreButtons} />
            <Input.TextArea
              placeholder="请输入加减分原因（可选）"
              value={scoreReason}
              onChange={(e) => setScoreReason(e.target.value)}
              rows={3}
            />
          </Space>
        </Modal>
      </div>
    );
};

