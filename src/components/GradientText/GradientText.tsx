import './GradientText.css';
import React, { ReactNode } from 'react';

interface GradientTextProps {
  children: ReactNode;
  className?: string;
  colors?: string[];
  animationSpeed?: number;
  showBorder?: boolean;
  fontSize?: number;
  fontWeight?: number;
}

export default function GradientText({
  children,
  className = '',
  colors = ['#667eea', '#764ba2', '#667eea', '#764ba2', '#667eea'],
  animationSpeed = 8,
  showBorder = false,
  fontSize = 24,
  fontWeight = 700
}: GradientTextProps) {
  const gradientStyle = {
    backgroundImage: `linear-gradient(to right, ${colors.join(', ')})`,
    animationDuration: `${animationSpeed}s`,
    fontSize: `${fontSize}px`,
    fontWeight
  };

  return (
    <div className={`animated-gradient-text ${className}`}>
      {showBorder && <div className="gradient-overlay" style={gradientStyle}></div>}
      <div className="text-content" style={gradientStyle}>
        {children}
      </div>
    </div>
  );
}

