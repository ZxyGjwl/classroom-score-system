import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, List, Badge, App } from 'antd';
import { UserOutlined, TrophyOutlined, TeamOutlined, CheckCircleOutlined, DashboardOutlined } from '@ant-design/icons';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useStudentStore } from '../../stores/useStudentStore';
import { useSettingStore } from '../../stores/useSettingStore';
import { studentService } from '../../services/studentService';
import { scoreService } from '../../services/scoreService';
import { groupService } from '../../services/groupService';
import { attendanceService } from '../../services/attendanceService';
import { StudentCard } from '../../components/StudentCard/StudentCard';
import { PageTitle } from '../../components/PageTitle/PageTitle';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';

dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

const StatCard: React.FC<{
  title: string;
  value: number;
  icon: React.ReactNode;
  gradient: string;
  suffix?: string;
  delay?: number;
  onClick?: () => void;
}> = ({ title, value, icon, gradient, suffix, delay = 0, onClick }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay }}
  >
    <Card
      hoverable
      onClick={onClick}
      style={{
        background: `linear-gradient(135deg, ${gradient})`,
        border: 'none',
        borderRadius: '16px',
        overflow: 'hidden',
        position: 'relative',
        boxShadow: '0 8px 24px rgba(139, 92, 246, 0.15)',
        transition: 'all 0.3s ease',
        height: '140px',
        cursor: onClick ? 'pointer' : 'default',
      }}
      styles={{
        body: { padding: '24px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-8px)';
        e.currentTarget.style.boxShadow = '0 12px 32px rgba(139, 92, 246, 0.25)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = '0 8px 24px rgba(139, 92, 246, 0.15)';
      }}
    >
      <div style={{ position: 'absolute', top: 16, right: 16, fontSize: 48, opacity: 0.2, color: '#fff' }}>
        {icon}
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: 14, marginBottom: 8, fontWeight: 500 }}>
          {title}
        </div>
        <div style={{ color: '#fff', fontSize: 32, fontWeight: 700, display: 'flex', alignItems: 'baseline', gap: 4 }}>
          {value}
          {suffix && <span style={{ fontSize: 16, opacity: 0.8 }}>{suffix}</span>}
        </div>
      </div>
    </Card>
  </motion.div>
);

export const Dashboard: React.FC = () => {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { students, loadStudents } = useStudentStore();
  const { requireScoreModal } = useSettingStore();
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalScore: 0,
    avgScore: 0,
    totalGroups: 0,
    todayAttendance: 0,
  });
  
  const [topStudents, setTopStudents] = useState<any[]>([]);
  const [recentRecords, setRecentRecords] = useState<any[]>([]);
  
  useEffect(() => {
    let mounted = true;
    
    const loadData = async () => {
      if (!mounted) return;
      
      const students = await studentService.getAllStudents();
      if (!mounted) return;
      
      const groups = await groupService.getAllGroups();
      if (!mounted) return;
      
      const attendanceOverview = await attendanceService.getTodayAttendanceOverview();
      if (!mounted) return;
      
      const scoreRecords = await scoreService.getRecentScoreRecords(10);
      if (!mounted) return;
      
      // 计算集体总积分和平均积分
      const totalScore = students.reduce((sum, student) => sum + student.currentScore, 0);
      const avgScore = students.length > 0 ? Math.round(totalScore / students.length) : 0;
      
      setStats({
        totalStudents: students.length,
        totalScore: totalScore,
        avgScore: avgScore,
        totalGroups: groups.length,
        todayAttendance: attendanceOverview.checked,
      });
      
      // 积分排行前10
      const sorted = [...students].sort((a, b) => b.currentScore - a.currentScore).slice(0, 10);
      if (!mounted) return;
      setTopStudents(sorted);
      
      // 最近积分记录（保持顺序）
      const records = [];
      for (const r of scoreRecords) {
        const student = await studentService.getStudent(r.studentId);
        records.push({ ...r, studentName: student?.name });
      }
      if (!mounted) return;
      setRecentRecords(records);
    };
    
    loadData();
    
    return () => {
      mounted = false;
    };
  }, []);
  
  const handleScoreEdit = async (studentId: string, newScore: number, reason?: string) => {
    try {
      // 先从数据库获取最新的学生数据，避免使用组件状态中的旧数据
      const student = await studentService.getStudent(studentId);
      if (!student) {
        message.error('学生不存在');
        return;
      }
      
      const diff = newScore - student.currentScore;
      if (diff === 0) return;
      
      const finalReason = reason || `调整积分 ${diff > 0 ? '+' : ''}${diff}`;
      await scoreService.addPersonalScore(studentId, diff, finalReason, 'teacher');
      
      // 重新加载学生数据到store
      await loadStudents();
      
      // 重新加载仪表盘数据
      const updatedStudents = await studentService.getAllStudents();
      const scoreRecords = await scoreService.getRecentScoreRecords(10);
      
      // 更新统计数据
      const totalScore = updatedStudents.reduce((sum, s) => sum + s.currentScore, 0);
      const avgScore = updatedStudents.length > 0 ? Math.round(totalScore / updatedStudents.length) : 0;
      
      setStats(prev => ({
        ...prev,
        totalScore: totalScore,
        avgScore: avgScore,
      }));
      
      // 更新排行榜
      const sorted = [...updatedStudents].sort((a, b) => b.currentScore - a.currentScore).slice(0, 10);
      setTopStudents(sorted);
      
      // 更新最近记录
      const records = [];
      for (const r of scoreRecords) {
        const s = await studentService.getStudent(r.studentId);
        records.push({ ...r, studentName: s?.name });
      }
      setRecentRecords(records);
      
      message.success('积分已更新');
    } catch (error) {
      console.error('积分更新失败:', error);
      message.error('操作失败');
    }
  };
  
  return (
    <div>
      <PageTitle 
        icon={<DashboardOutlined />}
        subtitle="班级数据总览，实时监控学生表现"
        gradient="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
      >
        数据仪表盘
      </PageTitle>
      
      <Row gutter={[24, 24]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="学生总数"
            value={stats.totalStudents}
            icon={<UserOutlined />}
            gradient="rgba(59, 130, 246, 0.8), rgba(147, 51, 234, 0.8)"
            delay={0}
            onClick={() => navigate('/students')}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <Card
              hoverable
              onClick={() => navigate('/score')}
              style={{
                background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.8), rgba(245, 158, 11, 0.8))',
                borderRadius: '16px',
                border: 'none',
                boxShadow: '0 8px 24px rgba(251, 191, 36, 0.2)',
                height: '140px',
                transition: 'all 0.3s ease',
                cursor: 'pointer',
              }}
              styles={{
                body: { padding: '24px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-8px)';
                e.currentTarget.style.boxShadow = '0 12px 32px rgba(251, 191, 36, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 8px 24px rgba(251, 191, 36, 0.2)';
              }}
            >
              <div style={{ position: 'absolute', top: 16, right: 16, fontSize: 48, opacity: 0.2, color: '#fff' }}>
                <TrophyOutlined />
              </div>
              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: 14, marginBottom: 8, fontWeight: 500 }}>
                  班级积分统计
                </div>
                <div style={{ color: '#fff', fontSize: 32, fontWeight: 700, lineHeight: 1.2 }}>
                  {stats.totalScore}
                </div>
              </div>
              <div style={{
                marginTop: 8,
                paddingTop: 8,
                borderTop: '1px solid rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: 12 }}>
                  平均积分
                </span>
                <span style={{ color: '#fff', fontSize: 16, fontWeight: 600 }}>
                  {stats.avgScore}
                </span>
              </div>
            </Card>
          </motion.div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="小组数量"
            value={stats.totalGroups}
            icon={<TeamOutlined />}
            gradient="rgba(139, 92, 246, 0.8), rgba(124, 58, 237, 0.8)"
            delay={0.2}
            onClick={() => navigate('/group')}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="今日签到"
            value={stats.todayAttendance}
            icon={<CheckCircleOutlined />}
            gradient="rgba(16, 185, 129, 0.8), rgba(5, 150, 105, 0.8)"
            suffix={` / ${stats.totalStudents}`}
            delay={0.3}
            onClick={() => navigate('/attendance')}
          />
        </Col>
      </Row>
      
      <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
        <Col xs={24} lg={12}>
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <Card 
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 4,
                    height: 20,
                    borderRadius: 2,
                    background: 'linear-gradient(180deg, #ffd700, #f59e0b)',
                    boxShadow: '0 2px 8px rgba(245, 158, 11, 0.3)'
                  }} />
                  <span style={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    fontSize: 18,
                    fontWeight: 700
                  }}>
                    积分排行榜 Top 10
                  </span>
                </div>
              }
              style={{
                borderRadius: '16px',
                boxShadow: '0 4px 16px rgba(139, 92, 246, 0.1)',
                border: '1px solid rgba(139, 92, 246, 0.1)',
              }}
            >
              <Row gutter={[16, 16]}>
                {topStudents.map((student, index) => (
                  <Col key={student.id} xs={24} sm={12} md={24} lg={12}>
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.1 }}
                      style={{ position: 'relative' }}
                    >
                      {index < 3 && (
                        <div style={{
                          position: 'absolute',
                          top: -8,
                          left: -8,
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          background: index === 0 ? '#ffd700' : index === 1 ? '#c0c0c0' : '#cd7f32',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 20,
                          zIndex: 10,
                          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
                        }}>
                          {['🥇', '🥈', '🥉'][index]}
                        </div>
                      )}
                       <StudentCard
                         student={student}
                         onScoreEdit={handleScoreEdit}
                         requireScoreReason={requireScoreModal}
                         showStudentNo={false}
                         size="small"
                       />
                    </motion.div>
                  </Col>
                ))}
              </Row>
            </Card>
          </motion.div>
        </Col>
        <Col xs={24} lg={12}>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
          >
            <Card 
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 4,
                    height: 20,
                    borderRadius: 2,
                    background: 'linear-gradient(180deg, #667eea, #764ba2)',
                    boxShadow: '0 2px 8px rgba(102, 126, 234, 0.3)'
                  }} />
                  <span style={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    fontSize: 18,
                    fontWeight: 700
                  }}>
                    最近积分记录
                  </span>
                </div>
              }
              style={{
                borderRadius: '16px',
                boxShadow: '0 4px 16px rgba(139, 92, 246, 0.1)',
                border: '1px solid rgba(139, 92, 246, 0.1)',
              }}
            >
              <List
                dataSource={recentRecords}
                renderItem={(record, index) => (
                  <List.Item style={{ 
                    padding: '12px 0',
                    borderBottom: index < recentRecords.length - 1 ? '1px solid rgba(139, 92, 246, 0.08)' : 'none'
                  }}>
                    <List.Item.Meta
                      title={<span style={{ fontSize: 15, fontWeight: 500 }}>{record.studentName}</span>}
                      description={
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span style={{ fontSize: 13, color: '#666' }}>
                            {record.reason}
                          </span>
                          <span style={{ fontSize: 12, color: '#999' }}>
                            {dayjs(record.createdAt).fromNow()} • {dayjs(record.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                          </span>
                        </div>
                      }
                    />
                    <Badge
                      count={`${record.score > 0 ? '+' : ''}${record.score}`}
                      style={{
                        backgroundColor: record.score > 0 ? '#10b981' : '#ef4444',
                        fontSize: 14,
                        fontWeight: 600,
                        padding: '4px 12px',
                        height: 'auto',
                        borderRadius: '8px',
                        boxShadow: `0 4px 12px ${record.score > 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                      }}
                    />
                  </List.Item>
                )}
              />
            </Card>
          </motion.div>
        </Col>
      </Row>
    </div>
  );
};

