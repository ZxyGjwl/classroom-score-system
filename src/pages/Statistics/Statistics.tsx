import React, { useEffect, useState } from 'react';
import { Card, Table, Tag, Button, Space, App } from 'antd';
import { DownloadOutlined, BarChartOutlined } from '@ant-design/icons';
import { PageTitle } from '../../components/PageTitle/PageTitle';
import { useStudentStore } from '../../stores/useStudentStore';
import { scoreService } from '../../services/scoreService';
import { attendanceService } from '../../services/attendanceService';
import * as XLSX from 'xlsx';
import dayjs from 'dayjs';

export const Statistics: React.FC = () => {
  const { message } = App.useApp();
  const { students, loadStudents } = useStudentStore();
  const [statsData, setStatsData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortedInfo, setSortedInfo] = useState<any>({});
  
  const handleExport = () => {
    if (statsData.length === 0) {
      message.warning('暂无数据可导出');
      return;
    }
    
    // 根据当前排序方式对数据进行排序
    let dataToExport = [...statsData];
    if (sortedInfo.columnKey && sortedInfo.order) {
      dataToExport.sort((a, b) => {
        let aValue = a[sortedInfo.columnKey];
        let bValue = b[sortedInfo.columnKey];
        
        // 处理出勤率的百分比字符串
        if (sortedInfo.columnKey === 'attendanceRate') {
          aValue = parseFloat(aValue);
          bValue = parseFloat(bValue);
        }
        
        if (sortedInfo.order === 'ascend') {
          return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
        } else {
          return aValue < bValue ? 1 : aValue > bValue ? -1 : 0;
        }
      });
    }
    
    const exportData = dataToExport.map((item, index) => ({
      '排名': index + 1,
      '姓名': item.name,
      '学号': item.studentNo || '',
      '当前积分': item.currentScore,
      '积分记录数': item.scoreCount,
      '总签到次数': item.totalAttendance,
      '出勤次数': item.presentCount,
      '迟到次数': item.lateCount,
      '缺席次数': item.absentCount,
      '出勤率': item.attendanceRate,
    }));
    
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '学生统计');
    const filename = `学生综合统计_${dayjs().format('YYYY-MM-DD')}.xlsx`;
    XLSX.writeFile(workbook, filename);
    message.success('导出成功');
  };
  
  const handleTableChange = (pagination: any, filters: any, sorter: any) => {
    setSortedInfo(sorter);
  };
  
  useEffect(() => {
    let mounted = true;
    
    const loadData = async () => {
      setLoading(true);
      await loadStudents();
      if (!mounted) return;
      
      // 重新获取最新的学生数据
      const currentStudents = await import('../../services/studentService').then(m => m.studentService.getAllStudents());
      if (!mounted) return;
      
      const data = await Promise.all(
        currentStudents.map(async (student) => {
          const scoreHistory = await scoreService.getStudentScoreHistory(student.id);
          
          // 统计全部历史的签到数据（不限制日期范围）
          const attendanceStats = await attendanceService.getStudentAttendanceStats(
            student.id,
            '2000-01-01', // 使用一个足够早的日期，统计所有历史记录
            dayjs().format('YYYY-MM-DD')
          );
          
          return {
            key: student.id,
            name: student.name,
            studentNo: student.studentNo,
            currentScore: student.currentScore,
            scoreCount: scoreHistory.length,
            attendanceRate: attendanceStats.attendanceRate.toFixed(1) + '%',
            lateCount: attendanceStats.late,
            absentCount: attendanceStats.absent,
            totalAttendance: attendanceStats.total, // 总签到次数
            presentCount: attendanceStats.present, // 出勤次数
          };
        })
      );
      
      if (!mounted) return;
      setStatsData(data);
      setLoading(false);
    };
    
    loadData();
    
    return () => {
      mounted = false;
    };
  }, [loadStudents]);
  
  const columns = [
    {
      title: '排名',
      key: 'rank',
      render: (_: any, __: any, index: number) => index + 1,
      width: 60,
    },
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '学号',
      dataIndex: 'studentNo',
      key: 'studentNo',
    },
    {
      title: '当前积分',
      dataIndex: 'currentScore',
      key: 'currentScore',
      sorter: (a: any, b: any) => a.currentScore - b.currentScore,
      sortOrder: sortedInfo.columnKey === 'currentScore' ? sortedInfo.order : null,
      render: (score: number) => (
        <Tag color={score >= 80 ? 'green' : score >= 60 ? 'blue' : score >= 40 ? 'orange' : 'red'}>
          {score}
        </Tag>
      ),
    },
    {
      title: '积分记录数',
      dataIndex: 'scoreCount',
      key: 'scoreCount',
      sorter: (a: any, b: any) => a.scoreCount - b.scoreCount,
      sortOrder: sortedInfo.columnKey === 'scoreCount' ? sortedInfo.order : null,
    },
    {
      title: '总签到次数',
      dataIndex: 'totalAttendance',
      key: 'totalAttendance',
      sorter: (a: any, b: any) => a.totalAttendance - b.totalAttendance,
      sortOrder: sortedInfo.columnKey === 'totalAttendance' ? sortedInfo.order : null,
      render: (count: number) => <Tag color="blue">{count}</Tag>,
    },
    {
      title: '出勤次数',
      dataIndex: 'presentCount',
      key: 'presentCount',
      sorter: (a: any, b: any) => a.presentCount - b.presentCount,
      sortOrder: sortedInfo.columnKey === 'presentCount' ? sortedInfo.order : null,
      render: (count: number) => <Tag color="green">{count}</Tag>,
    },
    {
      title: '迟到次数',
      dataIndex: 'lateCount',
      key: 'lateCount',
      sorter: (a: any, b: any) => a.lateCount - b.lateCount,
      sortOrder: sortedInfo.columnKey === 'lateCount' ? sortedInfo.order : null,
      render: (count: number) => count > 0 ? <Tag color="orange">{count}</Tag> : count,
    },
    {
      title: '缺席次数',
      dataIndex: 'absentCount',
      key: 'absentCount',
      sorter: (a: any, b: any) => a.absentCount - b.absentCount,
      sortOrder: sortedInfo.columnKey === 'absentCount' ? sortedInfo.order : null,
      render: (count: number) => count > 0 ? <Tag color="red">{count}</Tag> : count,
    },
    {
      title: '出勤率',
      dataIndex: 'attendanceRate',
      key: 'attendanceRate',
      sorter: (a: any, b: any) => parseFloat(a.attendanceRate) - parseFloat(b.attendanceRate),
      sortOrder: sortedInfo.columnKey === 'attendanceRate' ? sortedInfo.order : null,
      render: (rate: string) => {
        const value = parseFloat(rate);
        const color = value >= 90 ? 'green' : value >= 75 ? 'blue' : value >= 60 ? 'orange' : 'red';
        return <Tag color={color}>{rate}</Tag>;
      },
    },
  ];
  
  return (
    <div>
      <PageTitle 
        icon={<BarChartOutlined />}
        subtitle="学生数据分析，导出统计报表"
        gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
      >
        数据统计中心
      </PageTitle>
      
      <Card 
        title="学生综合统计" 
        extra={
          <Space>
            <span style={{ fontSize: 14, color: '#999' }}>全部历史数据</span>
            <Button 
              type="primary" 
              icon={<DownloadOutlined />} 
              onClick={handleExport}
              disabled={statsData.length === 0}
            >
              导出Excel
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={statsData}
          loading={loading}
          pagination={{ pageSize: 20 }}
          locale={{ emptyText: '暂无学生数据' }}
          onChange={handleTableChange}
        />
      </Card>
    </div>
  );
};

