import React from 'react';
import { Button, Space } from 'antd';
import { PlusOutlined, MinusOutlined } from '@ant-design/icons';
import { motion } from 'framer-motion';
import './ScoreButton.css';

interface ScoreButtonProps {
  onScoreChange: (score: number) => void;
  buttons?: number[];
  disabled?: boolean;
}

export const ScoreButton: React.FC<ScoreButtonProps> = ({
  onScoreChange,
  buttons = [1, -1, 5, -5, 10, -10],
  disabled = false,
}) => {
  const renderButton = (value: number, index: number) => {
    const isPositive = value > 0;
    const absValue = Math.abs(value);
    
    // 根据分值确定颜色深浅和样式强度
    const getGradient = () => {
      if (isPositive) {
        if (absValue >= 10) return 'linear-gradient(135deg, #10b981, #059669)';
        if (absValue >= 5) return 'linear-gradient(135deg, #34d399, #10b981)';
        return 'linear-gradient(135deg, #6ee7b7, #34d399)';
      } else {
        if (absValue >= 10) return 'linear-gradient(135deg, #ef4444, #dc2626)';
        if (absValue >= 5) return 'linear-gradient(135deg, #f87171, #ef4444)';
        return 'linear-gradient(135deg, #fca5a5, #f87171)';
      }
    };
    
    // 根据分值大小设置字体大小和粗细
    const getFontStyle = () => {
      if (absValue >= 10) return { fontSize: 18, fontWeight: 700 };
      if (absValue >= 5) return { fontSize: 16, fontWeight: 600 };
      return { fontSize: 15, fontWeight: 600 };
    };
    
    const fontStyle = getFontStyle();
    
    return (
      <motion.div
        key={value}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <Button
          type="primary"
          size="large"
          icon={isPositive ? <PlusOutlined /> : <MinusOutlined />}
          onClick={() => onScoreChange(value)}
          disabled={disabled}
          className={`score-button ${isPositive ? 'score-button-positive' : 'score-button-negative'}`}
          style={{
            background: getGradient(),
            border: 'none',
            borderRadius: '10px',
            fontWeight: fontStyle.fontWeight,
            fontSize: fontStyle.fontSize,
            boxShadow: isPositive 
              ? '0 4px 12px rgba(16, 185, 129, 0.3)' 
              : '0 4px 12px rgba(239, 68, 68, 0.3)',
            minWidth: '90px',
            height: '44px',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px'
          }}
        >
          <span style={{ lineHeight: 1 }}>
            {value > 0 && '+'}{value}
          </span>
        </Button>
      </motion.div>
    );
  };
  
  return (
    <Space wrap size={12} className="score-button-group">
      {buttons.map((btn, idx) => renderButton(btn, idx))}
    </Space>
  );
};

