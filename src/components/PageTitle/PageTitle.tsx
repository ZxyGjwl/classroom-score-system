import React from 'react';
import './PageTitle.css';

interface PageTitleProps {
  children: React.ReactNode;
  icon?: React.ReactNode;
  subtitle?: string;
  gradient?: string;
}

export const PageTitle: React.FC<PageTitleProps> = ({ 
  children, 
  icon,
  subtitle,
  gradient = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
}) => {
  return (
    <div className="page-title-wrapper">
      <div className="page-title-content">
        {icon && (
          <div className="page-title-icon" style={{ background: gradient }}>
            {icon}
          </div>
        )}
        <div className="page-title-text">
          <h1 
            className="page-title-main"
            style={{
              background: gradient,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}
          >
            {children}
          </h1>
          {subtitle && (
            <p className="page-title-subtitle">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="page-title-divider" style={{ background: gradient }}></div>
    </div>
  );
};

