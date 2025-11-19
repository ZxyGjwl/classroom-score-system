import React, { Component, ReactNode } from 'react';
import { Button, Result } from 'antd';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('错误边界捕获到错误:', error, errorInfo);
    
    // 如果是Electron环境，记录到日志
    const electronAPI = window.electronAPI as any;
    if (electronAPI?.writeLog) {
      electronAPI.writeLog('ERROR', '应用错误', {
        error: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack,
      }).catch(() => {
        console.error('无法写入错误日志');
      });
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  handleClearData = async () => {
    if (window.confirm('清空数据可能解决问题，但会删除所有本地数据。确定要继续吗？')) {
      try {
        // 清空IndexedDB
        if ('indexedDB' in window) {
          await window.indexedDB.deleteDatabase('ClassroomDB');
        }
        
        // 清空localStorage
        localStorage.clear();
        
        alert('数据已清空，页面即将刷新');
        window.location.reload();
      } catch (error) {
        alert('清空数据失败，请手动清空浏览器缓存');
      }
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ 
          height: '100vh', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          background: '#f5f5f5'
        }}>
          <Result
            status="error"
            title="应用出错"
            subTitle={
              <div>
                <p>抱歉，应用遇到了一个错误。</p>
                {this.state.error && (
                  <div style={{ 
                    marginTop: 16, 
                    padding: 12, 
                    background: '#fff', 
                    borderRadius: 4,
                    textAlign: 'left',
                    fontSize: 12,
                    color: '#666',
                    maxWidth: 600,
                    wordBreak: 'break-word'
                  }}>
                    <strong>错误信息：</strong>
                    <pre style={{ margin: '8px 0 0 0', whiteSpace: 'pre-wrap' }}>
                      {this.state.error.message}
                    </pre>
                  </div>
                )}
              </div>
            }
            extra={[
              <Button type="primary" key="reload" onClick={this.handleReload}>
                刷新页面
              </Button>,
              <Button key="clear" onClick={this.handleClearData}>
                清空数据重试
              </Button>,
            ]}
          />
        </div>
      );
    }

    return this.props.children;
  }
}

