import React, { useState } from 'react';
import { Card, Button, Space, Upload, App, Switch, InputNumber, Select, Tag, Modal, Checkbox, Table, Drawer } from 'antd';
import { DownloadOutlined, UploadOutlined, DeleteOutlined, ExclamationCircleOutlined, PlusOutlined, FileTextOutlined, FileSearchOutlined, FolderOpenOutlined, SettingOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { PageTitle } from '../../components/PageTitle/PageTitle';
import { AllScoreRecordsModal } from '../../components/AllScoreRecordsModal/AllScoreRecordsModal';
import { downloadBackup, restoreFromFile } from '../../utils/backup';
import { storage } from '../../db/storageAdapter';
import { studentService } from '../../services/studentService';
import { scoreService } from '../../services/scoreService';
import { useSettingStore } from '../../stores/useSettingStore';
import * as XLSX from 'xlsx';
import dayjs from 'dayjs';
import type { ScoreRecord } from '../../types/score';
import type { Student } from '../../types/student';
// 导入二维码图片（Vite 会自动处理 public 目录的资源）
import developerQrcode from '/developer-qrcode.png?url';

export const Settings: React.FC = () => {
  const { message, modal } = App.useApp();
  const [loading, setLoading] = useState(false);
  const [resetScoreModalVisible, setResetScoreModalVisible] = useState(false);
  const [clearScoreRecords, setClearScoreRecords] = useState(false);
  const [logDrawerVisible, setLogDrawerVisible] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [logFiles, setLogFiles] = useState<any[]>([]);
  
  // 全部积分明细Modal相关状态
  const [allScoreRecordsVisible, setAllScoreRecordsVisible] = useState(false);
  const [allScoreRecords, setAllScoreRecords] = useState<ScoreRecord[]>([]);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const {
    enableAttendanceScore,
    lateScorePenalty,
    absentScorePenalty,
    requireScoreModal,
    defaultStudentTags,
    setEnableAttendanceScore,
    setLateScorePenalty,
    setAbsentScorePenalty,
    setRequireScoreModal,
    setDefaultStudentTags,
  } = useSettingStore();
  
  // 统一的刷新函数
  const reloadApplication = async () => {
    if (typeof window.electronAPI !== 'undefined' && window.electronAPI.isElectron) {
      // Electron环境：使用IPC重新加载（忽略缓存）
      try {
        const electronAPI = window.electronAPI as any;
        await electronAPI.reloadApp();
      } catch (error) {
        console.error('Electron刷新失败，尝试降级方案', error);
        window.location.reload();
      }
    } else {
      // Web环境：使用标准刷新
      window.location.reload();
    }
  };
  
  const handleBackup = async () => {
    try {
      setLoading(true);
      await downloadBackup();
      message.success('备份成功');
    } catch (error) {
      message.error('备份失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };
  
  const handleRestore = async (file: File) => {
    try {
      setLoading(true);
      await restoreFromFile(file);
      message.success('数据恢复成功，即将刷新页面...', 3);
      // 等待3秒确保数据完全写入磁盘，并让用户看到成功提示
      setTimeout(async () => {
        await reloadApplication();
      }, 3000);
    } catch (error) {
      console.error('数据恢复失败:', error);
      message.error('恢复失败: ' + (error as Error).message);
      setLoading(false);
    }
    // loading状态在刷新后会自动消失，不需要手动setLoading(false)
    return false;
  };
  
  const handleResetScores = () => {
    setResetScoreModalVisible(true);
    setClearScoreRecords(false);
  };

  const handleResetScoresConfirm = async () => {
    try {
      await studentService.resetAllScores(clearScoreRecords);
      message.success('积分已重置，即将刷新页面', 2);
      setResetScoreModalVisible(false);
      setTimeout(async () => {
        await reloadApplication();
      }, 2000);
    } catch (error) {
      console.error('重置积分失败:', error);
      message.error('操作失败');
    }
  };

  const handleExportScoreDetails = async () => {
    try {
      setLoading(true);
      message.loading('正在导出积分明细...', 0);
      
      // 获取所有积分记录
      const allScoreRecords = await scoreService.getAllScoreRecords();
      
      if (allScoreRecords.length === 0) {
        message.destroy();
        message.warning('暂无积分记录可导出');
        setLoading(false);
        return;
      }
      
      // 获取所有学生信息
      const students = await studentService.getAllStudents();
      const studentMap = new Map(students.map(s => [s.id, s]));
      
      // 构建导出数据
      const exportData = allScoreRecords.map((record, index) => {
        const student = studentMap.get(record.studentId);
        
        // 判断操作类型
        let operationType = '个人积分';
        if (record.type === 'group') {
          operationType = '小组积分';
        } else if (record.operatorId === 'system') {
          operationType = '系统操作';
        } else if (record.operatorId === 'teacher') {
          operationType = '教师操作';
        }
        
        return {
          '序号': index + 1,
          '学生姓名': student?.name || '未知',
          '学号': student?.studentNo || '',
          '积分变化': record.score > 0 ? `+${record.score}` : record.score,
          '变更原因': record.reason || '',
          '操作类型': operationType,
          '积分类型': record.type === 'personal' ? '个人' : '小组',
          '操作时间': dayjs(record.createdAt).format('YYYY-MM-DD HH:mm:ss'),
          '日期': dayjs(record.createdAt).format('YYYY-MM-DD'),
          '时间': dayjs(record.createdAt).format('HH:mm:ss'),
        };
      });
      
      // 创建工作簿
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      
      // 设置列宽
      const colWidths = [
        { wch: 8 },   // 序号
        { wch: 12 },  // 学生姓名
        { wch: 12 },  // 学号
        { wch: 10 },  // 积分变化
        { wch: 30 },  // 变更原因
        { wch: 12 },  // 操作类型
        { wch: 10 },  // 积分类型
        { wch: 20 },  // 操作时间
        { wch: 12 },  // 日期
        { wch: 10 },  // 时间
      ];
      worksheet['!cols'] = colWidths;
      
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, '积分变更明细');
      
      const filename = `积分变更明细表_${dayjs().format('YYYY-MM-DD_HHmmss')}.xlsx`;
      XLSX.writeFile(workbook, filename);
      
      message.destroy();
      message.success(`导出成功！共导出 ${allScoreRecords.length} 条记录`);
    } catch (error) {
      message.destroy();
      message.error('导出失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };
  
  const handleResetAttendance = () => {
    modal.confirm({
      title: '确认重置全部签到信息',
      icon: <ExclamationCircleOutlined />,
      content: '此操作将清空所有签到记录，但不会影响学生信息和积分。确定要继续吗？',
      okText: '确定重置',
      cancelText: '取消',
      onOk: async () => {
        try {
          await storage.clear('attendances');
          await storage.saveAll();
          message.success('签到信息已重置，即将刷新页面', 2);
          setTimeout(async () => {
            await reloadApplication();
          }, 2000);
        } catch (error) {
          console.error('重置签到失败:', error);
          message.error('操作失败');
        }
      },
    });
  };
  
  const handleClearAllData = () => {
    modal.confirm({
      title: '确认清空当前班级所有数据',
      icon: <ExclamationCircleOutlined />,
      content: '此操作将删除当前班级的所有数据，包括学生、积分、考勤等，且无法恢复。请务必先备份！确定要继续吗？',
      okText: '确定删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        const hideLoading = message.loading('正在清空数据...', 0);
        try {
          if (typeof window.electronAPI === 'undefined' || !window.electronAPI.isElectron) {
            hideLoading();
            message.error('当前环境不支持清空操作，请使用Electron桌面版');
            return;
          }
          
          // 只清空当前班级的数据，不包括classes表（班级列表是全局的）
          await storage.clearMultiple(['students', 'scoreRecords', 'groups', 'attendances', 'callRecords']);
          await storage.saveAll();
          
          hideLoading();
          message.success('当前班级数据已清空，即将刷新页面', 2);
          setTimeout(async () => {
            await reloadApplication();
          }, 2000);
        } catch (error) {
          console.error('清空数据失败:', error);
          hideLoading();
          message.error('操作失败: ' + (error as Error).message);
        }
      },
    });
  };

  const handleViewLogs = async () => {
    try {
      if (typeof window.electronAPI === 'undefined' || !window.electronAPI.isElectron) {
        message.warning('日志功能仅在Electron桌面版中可用');
        return;
      }

      setLoading(true);
      const result = await (window as any).electronAPI.getLogs(200);
      if (result.success) {
        setLogs(result.logs);
        setLogDrawerVisible(true);
      } else {
        message.error('获取日志失败');
      }
    } catch (error) {
      message.error('获取日志失败');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenLogFolder = async () => {
    try {
      if (typeof window.electronAPI === 'undefined' || !window.electronAPI.isElectron) {
        message.warning('日志功能仅在Electron桌面版中可用');
        return;
      }

      const result = await (window as any).electronAPI.getLogDir();
      if (result.success) {
        message.success(`日志目录: ${result.logDir}`);
        // 可以使用shell.openPath打开文件夹（需要在preload中暴露）
      }
    } catch (error) {
      message.error('获取日志目录失败');
    }
  };

  // 查看全部积分明细
  const handleViewAllScoreRecords = async () => {
    try {
      setLoading(true);
      const hideLoading = message.loading('正在加载积分明细...', 0);
      
      // 获取所有积分记录和学生信息
      const [records, students] = await Promise.all([
        scoreService.getAllScoreRecords(),
        studentService.getAllStudents(),
      ]);
      
      hideLoading();
      
      if (records.length === 0) {
        message.warning('暂无积分记录');
        setLoading(false);
        return;
      }
      
      setAllScoreRecords(records);
      setAllStudents(students);
      setAllScoreRecordsVisible(true);
    } catch (error) {
      message.error('加载失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 刷新积分明细
  const handleRefreshScoreRecords = async () => {
    try {
      const [records, students] = await Promise.all([
        scoreService.getAllScoreRecords(),
        studentService.getAllStudents(),
      ]);
      setAllScoreRecords(records);
      setAllStudents(students);
    } catch (error) {
      message.error('刷新失败: ' + (error as Error).message);
    }
  };

  // 批量撤销积分记录
  const handleRevokeScoreRecords = async (recordIds: string[]) => {
    const result = await scoreService.batchDeleteScoreRecords(recordIds);
    
    if (result.failed > 0) {
      message.warning(`成功撤销 ${result.success} 条，失败 ${result.failed} 条`);
    }
    
    // 保存数据
    await storage.saveAll();
  };

  const logColumns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (text: string) => dayjs(text).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '级别',
      dataIndex: 'level',
      key: 'level',
      width: 80,
      render: (level: string) => {
        const colors: Record<string, string> = {
          INFO: 'blue',
          WARN: 'orange',
          ERROR: 'red',
          DEBUG: 'gray',
        };
        return <Tag color={colors[level]}>{level}</Tag>;
      },
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
      ellipsis: true,
    },
    {
      title: '详情',
      dataIndex: 'data',
      key: 'data',
      width: 100,
      render: (data: any) => data ? (
        <Button 
          size="small" 
          type="link"
          onClick={() => {
            modal.info({
              title: '日志详情',
              content: <pre style={{ maxHeight: 400, overflow: 'auto' }}>{JSON.stringify(data, null, 2)}</pre>,
              width: 600,
            });
          }}
        >
          查看
        </Button>
      ) : '-',
    },
  ];
  
  return (
    <div>
      <PageTitle 
        icon={<SettingOutlined />}
        subtitle="系统配置，数据管理与备份"
        gradient="linear-gradient(135deg, #ef4444 0%, #dc2626 100%)"
      >
        系统设置中心
      </PageTitle>
      
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Card title="学生标签设置">
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <div style={{ marginBottom: 12 }}>
                <span style={{ fontWeight: 500, fontSize: 14 }}>默认学生标签选项：</span>
                <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>
                  设置添加/编辑学生时可选的标签选项，支持自定义添加
                </div>
              </div>
              <Select
                mode="tags"
                style={{ width: '100%' }}
                placeholder="输入标签后按回车添加，可删除不需要的标签"
                value={defaultStudentTags}
                onChange={setDefaultStudentTags}
                maxTagCount="responsive"
                tokenSeparators={[',', '，']}
                tagRender={(props) => {
                  const { label, closable, onClose } = props;
                  return (
                    <Tag
                      color="purple"
                      closable={closable}
                      onClose={onClose}
                      style={{ 
                        marginRight: 3,
                        borderRadius: 6,
                        padding: '2px 8px',
                        fontSize: 13
                      }}
                    >
                      {label}
                    </Tag>
                  );
                }}
              />
            </div>
            
            <div style={{ 
              padding: 12, 
              background: '#f0f5ff', 
              borderRadius: 8,
              border: '1px solid #d6e4ff'
            }}>
              <div style={{ fontWeight: 500, marginBottom: 8, color: '#1890ff' }}>
                💡 使用说明
              </div>
              <ul style={{ margin: 0, paddingLeft: 20, color: '#666', fontSize: 13 }}>
                <li>这些标签会在添加/编辑学生时作为下拉选项显示</li>
                <li>可以随时添加、删除或修改标签</li>
                <li>学生仍然可以输入自定义标签</li>
                <li>已添加给学生的标签不受影响</li>
              </ul>
            </div>
          </Space>
        </Card>
        
        <Card title="积分修改设置">
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <Space align="center">
                <span style={{ fontWeight: 500 }}>修改积分时弹窗填写备注：</span>
                <Switch
                  checked={requireScoreModal}
                  onChange={setRequireScoreModal}
                />
                <span style={{ color: '#999', fontSize: 12 }}>
                  {requireScoreModal ? '已启用' : '未启用'}
                </span>
              </Space>
              <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>
                开启后，在积分管理页面修改积分时会弹出对话框要求填写修改原因
              </div>
            </div>
            
            <div style={{ 
              padding: 12, 
              background: '#f0f5ff', 
              borderRadius: 8,
              border: '1px solid #d6e4ff'
            }}>
              <div style={{ fontWeight: 500, marginBottom: 8, color: '#1890ff' }}>
                💡 使用说明
              </div>
              <ul style={{ margin: 0, paddingLeft: 20, color: '#666', fontSize: 13 }}>
                <li>启用后可以确保每次积分变更都有明确记录</li>
                <li>未启用时会使用快捷按钮直接加减分</li>
                <li>无论是否启用，都会记录积分历史</li>
              </ul>
            </div>
          </Space>
        </Card>
        
        <Card title="考勤扣分设置">
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <Space align="center">
                <span style={{ fontWeight: 500 }}>启用考勤自动扣分：</span>
                <Switch
                  checked={enableAttendanceScore}
                  onChange={setEnableAttendanceScore}
                />
                <span style={{ color: '#999', fontSize: 12 }}>
                  {enableAttendanceScore ? '已启用' : '未启用'}
                </span>
              </Space>
              <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>
                开启后，完成签到时会自动为迟到和缺席的学生扣除积分
              </div>
            </div>
            
            <div style={{ 
              opacity: enableAttendanceScore ? 1 : 0.5,
              pointerEvents: enableAttendanceScore ? 'auto' : 'none'
            }}>
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <div>
                  <Space align="center">
                    <span style={{ fontWeight: 500, width: 100 }}>迟到扣分：</span>
                    <InputNumber
                      value={lateScorePenalty}
                      onChange={(val) => setLateScorePenalty(val || 0)}
                      min={-100}
                      max={0}
                      step={1}
                      style={{ width: 120 }}
                      disabled={!enableAttendanceScore}
                    />
                    <span style={{ color: '#999', fontSize: 12 }}>
                      每次迟到扣除的积分（负数）
                    </span>
                  </Space>
                </div>
                
                <div>
                  <Space align="center">
                    <span style={{ fontWeight: 500, width: 100 }}>缺席扣分：</span>
                    <InputNumber
                      value={absentScorePenalty}
                      onChange={(val) => setAbsentScorePenalty(val || 0)}
                      min={-100}
                      max={0}
                      step={1}
                      style={{ width: 120 }}
                      disabled={!enableAttendanceScore}
                    />
                    <span style={{ color: '#999', fontSize: 12 }}>
                      每次缺席扣除的积分（负数）
                    </span>
                  </Space>
                </div>
              </Space>
            </div>
            
            <div style={{ 
              padding: 12, 
              background: '#f0f5ff', 
              borderRadius: 8,
              border: '1px solid #d6e4ff'
            }}>
              <div style={{ fontWeight: 500, marginBottom: 8, color: '#1890ff' }}>
                💡 使用说明
              </div>
              <ul style={{ margin: 0, paddingLeft: 20, color: '#666', fontSize: 13 }}>
                <li>扣分值应为负数（如-1、-2）</li>
                <li>扣分在"完成签到"时自动执行</li>
                <li>"重置签到"不会触发扣分</li>
                <li>请假和正常签到不会扣分</li>
              </ul>
            </div>
          </Space>
        </Card>
        
        <Card title="数据备份与恢复">
          <Space direction="vertical" size="middle">
            <div>
              <p>定期备份数据可以防止数据丢失。备份文件为JSON格式，包含所有学生、积分、考勤等数据。</p>
            </div>
            <Space wrap>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={handleBackup}
                loading={loading}
              >
                导出备份
              </Button>
              <Upload
                beforeUpload={handleRestore}
                accept=".json"
                showUploadList={false}
              >
                <Button icon={<UploadOutlined />} loading={loading}>
                  从备份恢复
                </Button>
              </Upload>
            </Space>
          </Space>
        </Card>
        
        <Card title="数据管理">
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <div>
              <h4>积分明细</h4>
              <p>查看、导出和管理所有学生的积分变更明细记录。</p>
              <Space wrap>
                <Button 
                  type="primary"
                  icon={<UnorderedListOutlined />} 
                  onClick={handleViewAllScoreRecords}
                  loading={loading}
                >
                  查看全部积分明细
                </Button>
                <Button 
                  icon={<FileTextOutlined />} 
                  onClick={handleExportScoreDetails}
                  loading={loading}
                >
                  导出积分变更明细表
                </Button>
              </Space>
            </div>
            
            <div style={{ marginTop: 24 }}>
              <h4>重置积分</h4>
              <p>将所有学生的当前积分重置为0，但保留积分历史记录。</p>
              <Button onClick={handleResetScores}>
                重置所有积分
              </Button>
            </div>
            
            <div style={{ marginTop: 24 }}>
              <h4>重置签到信息</h4>
              <p>清空所有学生的签到记录，不影响学生信息和积分。</p>
              <Button onClick={handleResetAttendance}>
                重置全部签到信息
              </Button>
            </div>
            
            <div style={{ marginTop: 24 }}>
              <h4>清空当前班级数据</h4>
              <p style={{ color: '#f5222d' }}>
                ⚠️ 危险操作：将删除当前班级的所有数据，包括学生、积分、考勤、分组等，且无法恢复。请务必先备份！
              </p>
              <Button danger icon={<DeleteOutlined />} onClick={handleClearAllData}>
                清空当前班级数据
              </Button>
            </div>
          </Space>
        </Card>
        
        <Card title="系统日志">
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <div>
              <p>查看应用运行日志，帮助诊断问题和监控系统状态。</p>
              <p style={{ color: '#999', fontSize: 12 }}>
                💡 日志文件保留最近7天，超过10MB自动分割，定期自动清理旧日志。
              </p>
            </div>
            <Space wrap>
              <Button 
                icon={<FileSearchOutlined />}
                onClick={handleViewLogs}
                loading={loading}
                disabled={typeof window.electronAPI === 'undefined' || !window.electronAPI?.isElectron}
              >
                查看运行日志
              </Button>
              <Button 
                icon={<FolderOpenOutlined />}
                onClick={handleOpenLogFolder}
                disabled={typeof window.electronAPI === 'undefined' || !window.electronAPI?.isElectron}
              >
                打开日志文件夹
              </Button>
            </Space>
            {(typeof window.electronAPI === 'undefined' || !window.electronAPI?.isElectron) && (
              <div style={{ 
                padding: 12, 
                background: '#fff7e6', 
                borderRadius: 8,
                border: '1px solid #ffd591'
              }}>
                <p style={{ margin: 0, color: '#fa8c16', fontSize: 13 }}>
                  ⚠️ 日志功能仅在Electron桌面版中可用，Web版本不支持。
                </p>
              </div>
            )}
          </Space>
        </Card>
        
        <Card title="关于系统">
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <p><strong>系统名称：</strong>班级课堂积分管理工具</p>
              <p><strong>版本：</strong>v1.0.0</p>
              <p><strong>数据存储：</strong>本地IndexedDB（离线可用）</p>
              <p><strong>技术栈：</strong>React + TypeScript + Ant Design + Dexie.js</p>
            </div>
            
            {/* 开发者信息 */}
            <div style={{ 
              marginTop: 16,
              paddingTop: 24, 
              borderTop: '1px solid #f0f0f0'
            }}>
              <div style={{ 
                display: 'flex',
                alignItems: 'center',
                gap: 24,
                padding: '16px 0'
              }}>
                <div style={{ flex: 1 }}>
                  <h4 style={{ 
                    fontSize: 15, 
                    fontWeight: 600, 
                    marginBottom: 12,
                    color: '#1890ff'
                  }}>
                    👨‍💻 开发者信息
                  </h4>
                  <Space direction="vertical" size="small">
                    <p style={{ margin: 0, fontSize: 14 }}>
                      <strong>开发者：</strong>Zxy
                    </p>
                    <p style={{ margin: 0, fontSize: 14 }}>
                      <strong>微信：</strong>z994562524
                    </p>
                    <p style={{ 
                      margin: '8px 0 0 0', 
                      fontSize: 12, 
                      color: '#999',
                      lineHeight: 1.5
                    }}>
                      如有问题或建议，欢迎扫描右侧二维码<br/>添加微信联系
                    </p>
                  </Space>
                </div>
                
                <div style={{ 
                  textAlign: 'center',
                  padding: 12,
                  background: '#fafafa',
                  borderRadius: 8,
                  border: '1px solid #e8e8e8'
                }}>
                  <div style={{
                    width: 120,
                    height: 120,
                    background: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 4,
                    marginBottom: 8
                  }}>
                    <img 
                      src={developerQrcode} 
                      alt="开发者微信二维码"
                      style={{ 
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain'
                      }}
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                        target.parentElement!.innerHTML = '<div style="font-size: 12px; color: #999;">二维码加载失败</div>';
                      }}
                    />
                  </div>
                  <div style={{ 
                    fontSize: 12, 
                    color: '#666',
                    fontWeight: 500
                  }}>
                    扫码添加微信
                  </div>
                </div>
              </div>
            </div>
          </Space>
        </Card>
      </Space>

      {/* 重置积分确认Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ExclamationCircleOutlined style={{ color: '#faad14', fontSize: 20 }} />
            <span>确认重置积分</span>
          </div>
        }
        open={resetScoreModalVisible}
        onOk={handleResetScoresConfirm}
        onCancel={() => {
          setResetScoreModalVisible(false);
          setClearScoreRecords(false);
        }}
        okText="确定"
        cancelText="取消"
        width={480}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div style={{ 
            padding: '12px 16px', 
            background: 'rgba(250, 173, 20, 0.1)', 
            borderRadius: '8px',
            border: '1px solid rgba(250, 173, 20, 0.3)'
          }}>
            <p style={{ margin: 0, color: '#666', lineHeight: 1.6 }}>
              此操作将把所有学生的当前积分重置为 0。
            </p>
          </div>

          <Checkbox
            checked={clearScoreRecords}
            onChange={(e) => setClearScoreRecords(e.target.checked)}
            style={{ fontSize: 14 }}
          >
            <span style={{ fontWeight: 500 }}>同时清除所有积分历史记录</span>
          </Checkbox>

          {clearScoreRecords && (
            <div style={{ 
              padding: '12px 16px', 
              background: 'rgba(255, 77, 79, 0.1)', 
              borderRadius: '8px',
              border: '1px solid rgba(255, 77, 79, 0.3)',
              marginLeft: 24
            }}>
              <p style={{ margin: 0, color: '#ff4d4f', fontSize: 13, lineHeight: 1.6 }}>
                ⚠️ 警告：勾选此项将删除所有学生的积分历史记录，此操作不可恢复！
              </p>
            </div>
          )}

          <div style={{ 
            padding: '8px 12px', 
            background: 'rgba(0, 0, 0, 0.02)', 
            borderRadius: '6px',
            fontSize: 12,
            color: '#999'
          }}>
            💡 提示：如果只想重置积分但保留历史记录以供查询，请不要勾选上述选项。
          </div>
        </Space>
      </Modal>

      {/* 日志查看Drawer */}
      <Drawer
        title="运行日志"
        placement="right"
        width={800}
        open={logDrawerVisible}
        onClose={() => setLogDrawerVisible(false)}
        extra={
          <Space>
            <Button 
              size="small" 
              onClick={handleViewLogs}
              loading={loading}
            >
              刷新
            </Button>
          </Space>
        }
      >
        <Table
          columns={logColumns}
          dataSource={logs}
          rowKey="timestamp"
          size="small"
          pagination={{
            pageSize: 50,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条日志`,
          }}
          scroll={{ y: 'calc(100vh - 200px)' }}
        />
      </Drawer>

      {/* 全部积分明细Modal */}
      <AllScoreRecordsModal
        visible={allScoreRecordsVisible}
        records={allScoreRecords}
        students={allStudents}
        onClose={() => setAllScoreRecordsVisible(false)}
        onRevoke={handleRevokeScoreRecords}
        onRefresh={handleRefreshScoreRecords}
      />
    </div>
  );
};

