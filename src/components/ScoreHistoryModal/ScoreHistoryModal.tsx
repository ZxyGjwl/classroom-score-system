import React from 'react';
import { Modal, List, Tag, Empty } from 'antd';
import { TrophyOutlined } from '@ant-design/icons';
import { motion } from 'framer-motion';
import { ScoreRecord } from '../../types/score';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';

dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

interface ScoreHistoryModalProps {
  visible: boolean;
  studentName: string;
  records: ScoreRecord[];
  onClose: () => void;
}

export const ScoreHistoryModal: React.FC<ScoreHistoryModalProps> = ({
  visible,
  studentName,
  records,
  onClose,
}) => {
  return (
    <Modal
      title={
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: 'linear-gradient(135deg, #667eea, #764ba2)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
          fontSize: 18,
          fontWeight: 700,
        }}>
          <TrophyOutlined />
          <span>{studentName} - 积分记录</span>
        </div>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={600}
      style={{ top: 40 }}
    >
      {records.length === 0 ? (
        <Empty 
          description="暂无积分记录"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      ) : (
        <List
          dataSource={records}
          style={{ maxHeight: 500, overflowY: 'auto' }}
          renderItem={(record, index) => (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <List.Item
                style={{
                  padding: '16px 0',
                  borderBottom: index < records.length - 1 ? '1px solid rgba(139, 92, 246, 0.1)' : 'none',
                }}
              >
                <List.Item.Meta
                  title={
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'space-between',
                      marginBottom: 4,
                    }}>
                      <span style={{ 
                        fontSize: 14, 
                        fontWeight: 500,
                        color: '#333',
                      }}>
                        {record.reason}
                      </span>
                      <Tag
                        style={{
                          backgroundColor: record.score > 0 ? '#10b981' : '#ef4444',
                          fontSize: 16,
                          fontWeight: 700,
                          padding: '4px 12px',
                          borderRadius: '8px',
                          border: 'none',
                          color: '#fff',
                          minWidth: 60,
                          textAlign: 'center',
                          boxShadow: `0 2px 8px ${record.score > 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                        }}
                      >
                        {record.score > 0 ? '+' : ''}{record.score}
                      </Tag>
                    </div>
                  }
                  description={
                    <div style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: 4,
                      marginTop: 4,
                    }}>
                      {record.type && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Tag 
                            color={record.type === 'personal' ? 'blue' : 'purple'}
                            style={{ 
                              fontSize: 11, 
                              padding: '0 6px',
                              borderRadius: 4,
                            }}
                          >
                            {record.type === 'personal' ? '个人' : '小组'}
                          </Tag>
                          {record.operatorId && (
                            <Tag 
                              color="default"
                              style={{ 
                                fontSize: 11, 
                                padding: '0 6px',
                                borderRadius: 4,
                              }}
                            >
                              {record.operatorId === 'system' ? '系统' : '教师'}
                            </Tag>
                          )}
                        </div>
                      )}
                      <span style={{ 
                        fontSize: 12, 
                        color: '#999',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}>
                        🕒 {dayjs(record.createdAt).fromNow()} • {dayjs(record.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                      </span>
                    </div>
                  }
                />
              </List.Item>
            </motion.div>
          )}
        />
      )}
      
      {records.length > 0 && (
        <div style={{
          marginTop: 16,
          padding: '12px',
          background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.05), rgba(118, 75, 162, 0.05))',
          borderRadius: '8px',
          textAlign: 'center',
          fontSize: 13,
          color: '#666',
        }}>
          共 {records.length} 条记录
        </div>
      )}
    </Modal>
  );
};

