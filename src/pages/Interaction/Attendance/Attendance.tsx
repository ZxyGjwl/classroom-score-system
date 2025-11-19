import React, { useEffect, useState, useMemo } from 'react';
import { Row, Col, Card, Button, Space, Badge, Statistic, App, Input } from 'antd';
import { CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined, FileTextOutlined, SearchOutlined, CheckSquareOutlined } from '@ant-design/icons';
import { PageTitle } from '../../../components/PageTitle/PageTitle';
import { useStudentStore } from '../../../stores/useStudentStore';
import { useSettingStore } from '../../../stores/useSettingStore';
import { attendanceService } from '../../../services/attendanceService';
import { scoreService } from '../../../services/scoreService';
import { AttendanceStatus } from '../../../types/attendance';
import dayjs from 'dayjs';

// sessionStorage 缓存键
const ATTENDANCE_CACHE_KEY = 'attendance_current_session';
const ATTENDANCE_DATE_KEY = 'attendance_session_date';

// 纯函数：移到组件外部避免重复创建
const getStatusColor = (status?: AttendanceStatus) => {
  if (!status) return 'default';
  switch (status) {
    case 'present': return 'green';
    case 'late': return 'orange';
    case 'absent': return 'red';
    case 'leave': return 'blue';
  }
};

const getStatusText = (status?: AttendanceStatus) => {
  if (!status) return '未签';
  switch (status) {
    case 'present': return '到';
    case 'late': return '迟到';
    case 'absent': return '缺席';
    case 'leave': return '请假';
  }
};

// 从缓存加载签到数据
const loadAttendanceFromCache = (): Map<string, AttendanceStatus> | null => {
  try {
    const cachedDate = sessionStorage.getItem(ATTENDANCE_DATE_KEY);
    const today = dayjs().format('YYYY-MM-DD');
    
    // 如果缓存日期不是今天，清除缓存
    if (cachedDate !== today) {
      sessionStorage.removeItem(ATTENDANCE_CACHE_KEY);
      sessionStorage.removeItem(ATTENDANCE_DATE_KEY);
      return null;
    }
    
    const cached = sessionStorage.getItem(ATTENDANCE_CACHE_KEY);
    if (!cached) return null;
    
    const data = JSON.parse(cached);
    return new Map(Object.entries(data));
  } catch (error) {
    return null;
  }
};

// 保存签到数据到缓存
const saveAttendanceToCache = (attendanceMap: Map<string, AttendanceStatus>) => {
  try {
    const data = Object.fromEntries(attendanceMap);
    sessionStorage.setItem(ATTENDANCE_CACHE_KEY, JSON.stringify(data));
    sessionStorage.setItem(ATTENDANCE_DATE_KEY, dayjs().format('YYYY-MM-DD'));
  } catch (error) {
    // 静默失败
  }
};

// 清除签到缓存
const clearAttendanceCache = () => {
  sessionStorage.removeItem(ATTENDANCE_CACHE_KEY);
  sessionStorage.removeItem(ATTENDANCE_DATE_KEY);
};

export const Attendance: React.FC = () => {
  const { message, modal } = App.useApp();
  const { students, loadStudents } = useStudentStore();
  const { enableAttendanceScore, lateScorePenalty, absentScorePenalty } = useSettingStore();
  const [searchText, setSearchText] = useState('');
  const [attendanceMap, setAttendanceMap] = useState<Map<string, AttendanceStatus>>(() => {
    // 组件初始化时从缓存加载
    return loadAttendanceFromCache() || new Map();
  });
  const [overview, setOverview] = useState({
    total: 0,
    checked: 0,
    present: 0,
    late: 0,
    absent: 0,
    leave: 0,
  });
  
  useEffect(() => {
    loadStudents();
  }, [loadStudents]);
  
  // 当学生数据变化时，更新统计数据
  useEffect(() => {
    const activeStudentCount = students.filter(s => s.status === 'active').length;
    
    // 如果有缓存数据，计算统计信息
    let checkedCount = 0;
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let leaveCount = 0;
    
    for (const [studentId, status] of attendanceMap.entries()) {
      // 检查学生是否还是活跃状态
      const student = students.find(s => s.id === studentId);
      if (student?.status === 'active') {
        checkedCount++;
        if (status === 'present') presentCount++;
        else if (status === 'late') lateCount++;
        else if (status === 'absent') absentCount++;
        else if (status === 'leave') leaveCount++;
      }
    }
    
    setOverview({
      total: activeStudentCount,
      checked: checkedCount,
      present: presentCount,
      late: lateCount,
      absent: absentCount,
      leave: leaveCount,
    });
  }, [students, attendanceMap]);
  
  // 使用 useMemo 缓存排序和过滤后的活跃学生列表
  const sortedActiveStudents = useMemo(() => {
    return students
      .filter(s => s.status === 'active')
      .filter(s => {
        if (!searchText.trim()) return true;
        const search = searchText.toLowerCase();
        return (
          s.name.toLowerCase().includes(search) ||
          s.studentNo?.toLowerCase().includes(search) ||
          s.tags?.some(tag => tag.toLowerCase().includes(search))
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  }, [students, searchText]);
  
  const handleMarkAttendance = (studentId: string, status: AttendanceStatus) => {
    const oldStatus = attendanceMap.get(studentId);
    const newMap = new Map(attendanceMap);
    newMap.set(studentId, status);
    setAttendanceMap(newMap);
    
    // 保存到缓存
    saveAttendanceToCache(newMap);
    
    setOverview(prev => {
      const newOverview = { ...prev };
      
      if (oldStatus) {
        if (oldStatus === 'present') newOverview.present--;
        else if (oldStatus === 'late') newOverview.late--;
        else if (oldStatus === 'absent') newOverview.absent--;
        else if (oldStatus === 'leave') newOverview.leave--;
      } else {
        newOverview.checked++;
      }
      
      if (status === 'present') newOverview.present++;
      else if (status === 'late') newOverview.late++;
      else if (status === 'absent') newOverview.absent++;
      else if (status === 'leave') newOverview.leave++;
      
      return newOverview;
    });
    
    message.success('签到状态已更新');
  };
  
  const handleAllPresent = () => {
    const activeStudents = students.filter(s => s.status === 'active');
    
    const newMap = new Map(attendanceMap);
    activeStudents.forEach(student => {
      newMap.set(student.id, 'present');
    });
    setAttendanceMap(newMap);
    
    // 保存到缓存
    saveAttendanceToCache(newMap);
    
    setOverview({
      total: activeStudents.length,
      checked: activeStudents.length,
      present: activeStudents.length,
      late: 0,
      absent: 0,
      leave: 0,
    });
    
    message.success('全员签到完成');
  };
  
  const handleResetAttendance = () => {
    modal.confirm({
      title: '确认重置签到',
      content: '此操作将清空当前签到状态，不会保存任何数据。确定要继续吗？',
      onOk: () => {
        setAttendanceMap(new Map());
        
        // 清除缓存
        clearAttendanceCache();
        
        const activeStudentCount = students.filter(s => s.status === 'active').length;
        setOverview({
          total: activeStudentCount,
          checked: 0,
          present: 0,
          late: 0,
          absent: 0,
          leave: 0,
        });
        
        message.success('签到已重置');
      },
    });
  };
  
  const handleFinishAttendance = () => {
    modal.confirm({
      title: '完成签到',
      content: enableAttendanceScore 
        ? '完成签到后，所有已标记的学生记录将永久保存，未签到的学生将自动标记为缺席。迟到和缺席的学生将自动扣除积分。确定要继续吗？'
        : '完成签到后，所有已标记的学生记录将永久保存，未签到的学生将自动标记为缺席。确定要继续吗？',
      onOk: async () => {
        try {
          const activeStudents = students.filter(s => s.status === 'active');
          
          // 1. 先保存所有已标记的学生记录
          for (const [studentId, status] of attendanceMap.entries()) {
            await attendanceService.markAttendance(studentId, status);
          }
          
          // 2. 找出所有未签到的学生，将他们标记为缺席并保存
          const unmarkedStudents = activeStudents.filter(
            student => !attendanceMap.has(student.id)
          );
          
          for (const student of unmarkedStudents) {
            await attendanceService.markAttendance(student.id, 'absent');
          }
          
          // 3. 如果启用了考勤自动扣分，为迟到和缺席的学生扣分
          if (enableAttendanceScore) {
            let lateCount = 0;
            let absentCount = 0;
            
            // 扣除已标记为迟到的学生的积分
            for (const [studentId, status] of attendanceMap.entries()) {
              if (status === 'late' && lateScorePenalty !== 0) {
                await scoreService.addPersonalScore(
                  studentId,
                  lateScorePenalty,
                  `考勤迟到自动扣分`,
                  'system'
                );
                lateCount++;
              } else if (status === 'absent' && absentScorePenalty !== 0) {
                await scoreService.addPersonalScore(
                  studentId,
                  absentScorePenalty,
                  `考勤缺席自动扣分`,
                  'system'
                );
                absentCount++;
              }
            }
            
            // 扣除未标记（自动标记为缺席）的学生的积分
            if (absentScorePenalty !== 0) {
              for (const student of unmarkedStudents) {
                await scoreService.addPersonalScore(
                  student.id,
                  absentScorePenalty,
                  `考勤缺席自动扣分`,
                  'system'
                );
                absentCount++;
              }
            }
            
            // 刷新学生数据以更新积分
            await loadStudents();
            
            // 显示扣分统计
            if (lateCount > 0 || absentCount > 0) {
              const scoreMessage = [];
              if (lateCount > 0) scoreMessage.push(`${lateCount}名迟到学生${lateScorePenalty}分`);
              if (absentCount > 0) scoreMessage.push(`${absentCount}名缺席学生${absentScorePenalty}分`);
              message.info(`自动扣分完成：${scoreMessage.join('，')}`);
            }
          }
          
          // 4. 清空前端状态（数据已经保存在数据库中）
          setAttendanceMap(new Map());
          
          // 清除缓存（签到已完成）
          clearAttendanceCache();
          
          // 5. 重置统计数据
          setOverview({
            total: activeStudents.length,
            checked: 0,
            present: 0,
            late: 0,
            absent: 0,
            leave: 0,
          });
          
          const unmarkedCount = unmarkedStudents.length;
          if (unmarkedCount > 0) {
            message.success(`签到已完成！已保存 ${activeStudents.length} 条记录（含 ${unmarkedCount} 名自动标记为缺席的学生）`);
          } else {
            message.success(`签到已完成！已保存 ${activeStudents.length} 条记录`);
          }
        } catch (error) {
          message.error('操作失败');
        }
      },
    });
  };
  
  return (
    <div>
      <PageTitle 
        icon={<CheckSquareOutlined />}
        subtitle="便捷管理学生出勤，自动统计考勤数据"
        gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
      >
        签到考勤管理
      </PageTitle>
      
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Row gutter={16}>
          <Col span={6}>
            <Card>
              <Statistic title="总人数" value={overview.total} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="已签到" value={overview.checked} suffix={`/ ${overview.total}`} valueStyle={{ color: '#1890ff' }} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="出勤" value={overview.present} valueStyle={{ color: '#52c41a' }} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="迟到" value={overview.late} valueStyle={{ color: '#faad14' }} />
            </Card>
          </Col>
        </Row>
        
        <Card>
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Input
              placeholder="搜索学生姓名、学号或标签..."
              prefix={<SearchOutlined />}
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              size="large"
              style={{ width: '100%', maxWidth: 400 }}
            />
            <Space wrap size="middle">
              <Button type="primary" size="large" onClick={handleAllPresent}>
                一键全员到齐
              </Button>
              <Button size="large" onClick={handleFinishAttendance}>
                完成签到
              </Button>
              <Button size="large" onClick={handleResetAttendance}>
                重置签到
              </Button>
              {searchText && (
                <span style={{ color: '#1890ff' }}>
                  搜索结果：{sortedActiveStudents.length} 人
                </span>
              )}
              <span style={{ color: '#999' }}>
                提示："完成签到"会保存记录并重置；"重置签到"只清空状态不保存记录
              </span>
            </Space>
          </Space>
        </Card>
        
        <Row gutter={[16, 16]}>
          {sortedActiveStudents.map(student => {
              const status = attendanceMap.get(student.id);
              return (
                <Col key={student.id} xs={24} sm={12} md={8} lg={6}>
                  <Badge.Ribbon text={getStatusText(status)} color={getStatusColor(status)}>
                    <Card 
                      title={student.name}
                      style={{ cursor: 'pointer' }}
                    >
                    <Space wrap>
                      <Button
                        type={status === 'present' ? 'primary' : 'default'}
                        icon={<CheckCircleOutlined />}
                        onClick={() => handleMarkAttendance(student.id, 'present')}
                        size="small"
                      >
                        到
                      </Button>
                      <Button
                        type={status === 'late' ? 'primary' : 'default'}
                        icon={<ClockCircleOutlined />}
                        onClick={() => handleMarkAttendance(student.id, 'late')}
                        size="small"
                      >
                        迟到
                      </Button>
                      <Button
                        type={status === 'absent' ? 'primary' : 'default'}
                        danger={status === 'absent'}
                        icon={<CloseCircleOutlined />}
                        onClick={() => handleMarkAttendance(student.id, 'absent')}
                        size="small"
                      >
                        缺席
                      </Button>
                      <Button
                        type={status === 'leave' ? 'primary' : 'default'}
                        icon={<FileTextOutlined />}
                        onClick={() => handleMarkAttendance(student.id, 'leave')}
                        size="small"
                      >
                        请假
                      </Button>
                    </Space>
                  </Card>
                </Badge.Ribbon>
              </Col>
            );
          })}
        </Row>
      </Space>
    </div>
  );
};

