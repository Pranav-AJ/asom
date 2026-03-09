
import React, { useId } from 'react';

interface SparklineProps {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
  isLive?: boolean;
}

const Sparkline: React.FC<SparklineProps> = ({ 
  data, 
  color = '#6366f1', 
  width = 100, 
  height = 24,
  isLive = false
}) => {
  const id = useId();
  if (data.length < 2) return null;

  // Add micro-jitter for "live" telemetry effect only if active
  const displayData = data.map(v => isLive ? v + (Math.random() - 0.5) * (v * 0.02) : v);

  const min = Math.min(...displayData);
  const max = Math.max(...displayData);
  const range = max - min || 1;

  const getPoints = () => {
    return displayData.map((val, i) => {
      const x = (i / (displayData.length - 1)) * width;
      const y = height - ((val - min) / range) * height;
      return `${x},${y}`;
    }).join(' ');
  };

  const linePoints = getPoints();
  const areaPoints = `${linePoints} ${width},${height} 0,${height}`;

  return (
    <svg width={width} height={height} className={`overflow-visible transition-all duration-700 ${isLive ? 'opacity-100' : 'opacity-40'}`}>
      <defs>
        <linearGradient id={`spark-grad-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.5" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      
      <polygon
        points={areaPoints}
        fill={`url(#spark-grad-${id})`}
        className="transition-all duration-500"
      />
      
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={linePoints}
        className="transition-all duration-500"
      />
    </svg>
  );
};

export default Sparkline;
