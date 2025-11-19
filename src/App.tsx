import React, { useEffect, useState } from 'react';
import { ConfigProvider, Layout, Menu, theme, App as AntApp } from 'antd';
import {
  DashboardOutlined,
  TeamOutlined,
  TrophyOutlined,
  UsergroupAddOutlined,
  PhoneOutlined,
  CheckSquareOutlined,
  BarChartOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { HashRouter, Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { initDatabase } from './db/database';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { Students } from './pages/Students/Students';
import { Score } from './pages/Score/Score';
import { Group } from './pages/Group/Group';
import { RandomCall } from './pages/Interaction/RandomCall/RandomCall';
import { Attendance } from './pages/Interaction/Attendance/Attendance';
import { Statistics } from './pages/Statistics/Statistics';
import { Settings } from './pages/Settings/Settings';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ClassSwitchModal } from './components/ClassSwitchModal/ClassSwitchModal';
import { useClassStore } from './stores/useClassStore';
import { storage } from './db/storageAdapter';
import GradientText from './components/GradientText/GradientText';
import './App.css';

const { Sider, Content } = Layout;

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/students', icon: <TeamOutlined />, label: '学生管理' },
  { key: '/score', icon: <TrophyOutlined />, label: '积分管理' },
  { key: '/group', icon: <UsergroupAddOutlined />, label: '分组管理' },
  {
    key: 'interaction',
    icon: <PhoneOutlined />,
    label: '课堂互动',
    children: [
      { key: '/call', label: '随机点名' },
      { key: '/attendance', label: '签到考勤' },
    ],
  },
  { key: '/statistics', icon: <BarChartOutlined />, label: '数据统计' },
  { key: '/settings', icon: <SettingOutlined />, label: '系统设置' },
];

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [classSwitchVisible, setClassSwitchVisible] = useState(false);
  
  // 班级管理
  const { 
    currentClassId, 
    classes, 
    setCurrentClass, 
    addClass, 
    updateClass, 
    deleteClass,
    initializeDefaultClass,
  } = useClassStore();
  
  // 统一的刷新函数（与Settings保持一致）
  const reloadApplication = async () => {
    if (typeof window.electronAPI !== 'undefined' && window.electronAPI.isElectron) {
      // Electron环境：使用IPC重新加载（避免白屏）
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
  
  // 初始化默认班级和同步storage adapter
  useEffect(() => {
    initializeDefaultClass();
  }, [initializeDefaultClass]);
  
  // 同步当前班级ID到storage adapter（包括初始化时）
  useEffect(() => {
    storage.setCurrentClassId(currentClassId);
  }, [currentClassId]);
  
  // 确保应用启动时在根路径
  useEffect(() => {
    if (location.pathname === '' || location.pathname === '/index.html') {
      navigate('/', { replace: true });
    }
  }, []);
  
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        theme="light"
        width={260}
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          height: '100vh',
          overflow: 'auto',
          zIndex: 100,
          boxShadow: '2px 0 8px rgba(0, 0, 0, 0.05)'
        }}
      >
        <div className="logo" style={{ cursor: 'pointer' }} onClick={() => setClassSwitchVisible(true)}>
          <TrophyOutlined style={{ 
            fontSize: 32,
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            marginBottom: 4,
            transition: 'all 0.3s ease',
          }} 
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.1) rotate(10deg)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1) rotate(0deg)';
          }}
          />
          <GradientText 
            fontSize={18}
            fontWeight={700}
            animationSpeed={6}
            colors={['#667eea', '#764ba2', '#667eea']}
          >
            班级积分系统
          </GradientText>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          defaultOpenKeys={['interaction']}
          items={menuItems}
          onClick={({ key }) => {
            if (!key.includes('interaction')) {
              navigate(key);
            }
          }}
        />
      </Sider>
      
      <Layout style={{ marginLeft: 260 }}>
        <Content className="app-content" style={{ 
          margin: '24px',
          padding: '32px',
          minHeight: 280
        }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/students" element={<Students />} />
            <Route path="/score" element={<Score />} />
            <Route path="/group" element={<Group />} />
            <Route path="/call" element={<RandomCall />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/statistics" element={<Statistics />} />
            <Route path="/settings" element={<Settings />} />
            {/* 默认重定向到仪表盘 */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Content>
      </Layout>
      
      {/* 班级切换Modal */}
      <ClassSwitchModal
        visible={classSwitchVisible}
        classes={classes}
        currentClassId={currentClassId}
        onClose={() => setClassSwitchVisible(false)}
        onSwitch={async (classId) => {
          try {
            // 先保存当前班级的数据
            await storage.saveAll();
            
            // 等待文件系统完全同步（确保所有写入操作完成）
            await new Promise(resolve => setTimeout(resolve, 200));
            
            // 切换班级
            setCurrentClass(classId);
            // 更新storage adapter的班级ID
            storage.setCurrentClassId(classId);
            
            // 再次等待，确保状态更新完成
            await new Promise(resolve => setTimeout(resolve, 100));
            
            // 使用统一的刷新函数（避免白屏）
            await reloadApplication();
          } catch (error) {
            console.error('切换班级失败:', error);
            throw error;
          }
        }}
        onAdd={addClass}
        onUpdate={updateClass}
        onDelete={async (classId) => {
          // 删除班级数据
          await storage.deleteClassData(classId);
          // 删除班级记录
          deleteClass(classId);
          // 使用统一的刷新函数（避免白屏）
          await reloadApplication();
        }}
      />
    </Layout>
  );
}

function App() {
  const [dbInitialized, setDbInitialized] = React.useState(false);
  const [initError, setInitError] = React.useState<string | null>(null);
  
  useEffect(() => {
    let mounted = true;
    
    const init = async () => {
      if (!mounted) return;
      
      try {
        // 在数据库初始化之前，先从localStorage读取并设置当前班级ID
        const storedState = localStorage.getItem('class-storage');
        if (storedState) {
          try {
            const classState = JSON.parse(storedState);
            if (classState?.state?.currentClassId) {
              storage.setCurrentClassId(classState.state.currentClassId);
            }
          } catch (e) {
            console.error('读取班级状态失败:', e);
          }
        }
        
        await initDatabase();
        if (mounted) {
          setDbInitialized(true);
        }
      } catch (error) {
        console.error('数据库初始化失败:', error);
        if (mounted) {
          setInitError((error as Error).message);
          // 即使初始化失败，也显示应用（可能是首次运行）
          setTimeout(() => {
            if (mounted) {
              setDbInitialized(true);
            }
          }, 1000);
        }
      }
    };
    
    init();
    
    return () => {
      mounted = false;
    };
  }, []);
  
  // 显示加载状态
  if (!dbInitialized) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        flexDirection: 'column',
        gap: 20,
        background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)'
      }}>
        <GradientText 
          fontSize={32}
          fontWeight={700}
          animationSpeed={6}
          colors={['#667eea', '#764ba2', '#8b5cf6', '#667eea']}
        >
          班级积分管理系统
        </GradientText>
        <div style={{ fontSize: 15, color: '#666', fontWeight: 500 }}>
          正在初始化数据库...
        </div>
        {initError && (
          <div style={{ 
            fontSize: 13, 
            color: '#ff4d4f', 
            marginTop: 8,
            padding: '8px 16px',
            background: 'rgba(255, 77, 79, 0.1)',
            borderRadius: 8,
            border: '1px solid rgba(255, 77, 79, 0.2)'
          }}>
            初始化警告: {initError}
          </div>
        )}
      </div>
    );
  }
  
  return (
    <ErrorBoundary>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: '#667eea',
            borderRadius: 12,
            fontSize: 14,
            colorLink: '#667eea',
            colorSuccess: '#10b981',
            colorWarning: '#f59e0b',
            colorError: '#ef4444',
            colorInfo: '#3b82f6',
          },
          algorithm: theme.defaultAlgorithm,
        }}
        wave={{ disabled: true }}
      >
        <AntApp>
          <HashRouter>
            <AppContent />
          </HashRouter>
        </AntApp>
      </ConfigProvider>
    </ErrorBoundary>
  );
}

export default App;
