import React from 'react';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { Theme } from './theme';

/** Original cute robot, drawn with vector shapes. */
export function Robot({
  size,
  theme,
  mood = 'happy',
}: {
  size: number;
  theme: Theme;
  mood?: 'happy' | 'error' | 'win';
}) {
  const eye = mood === 'error' ? theme.danger : theme.robotEye;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {/* antenna */}
      <Line x1={50} y1={8} x2={50} y2={20} stroke={theme.accent} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={50} cy={8} r={6} fill={mood === 'error' ? theme.danger : theme.accent2} />
      {/* ears */}
      <Rect x={8} y={44} width={9} height={20} rx={4.5} fill={theme.accent} />
      <Rect x={83} y={44} width={9} height={20} rx={4.5} fill={theme.accent} />
      {/* head */}
      <Rect x={16} y={20} width={68} height={60} rx={18} fill={theme.robotBody} stroke={theme.accent} strokeWidth={3} />
      {/* face screen */}
      <Rect x={25} y={30} width={50} height={40} rx={13} fill={theme.robotFace} />
      {/* eyes */}
      {mood === 'win' ? (
        <>
          <Line x1={34} y1={48} x2={39} y2={42} stroke={eye} strokeWidth={4.5} strokeLinecap="round" />
          <Line x1={39} y1={42} x2={44} y2={48} stroke={eye} strokeWidth={4.5} strokeLinecap="round" />
          <Line x1={56} y1={48} x2={61} y2={42} stroke={eye} strokeWidth={4.5} strokeLinecap="round" />
          <Line x1={61} y1={42} x2={66} y2={48} stroke={eye} strokeWidth={4.5} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Circle cx={39} cy={46} r={5} fill={eye} />
          <Circle cx={61} cy={46} r={5} fill={eye} />
        </>
      )}
      {/* mouth */}
      {mood === 'error' ? (
        <Line x1={42} y1={61} x2={58} y2={61} stroke={eye} strokeWidth={4} strokeLinecap="round" />
      ) : (
        <>
          <Line x1={42} y1={59} x2={50} y2={64} stroke={eye} strokeWidth={4} strokeLinecap="round" />
          <Line x1={50} y1={64} x2={58} y2={59} stroke={eye} strokeWidth={4} strokeLinecap="round" />
        </>
      )}
      {/* cheeks */}
      <Circle cx={30} cy={58} r={3.4} fill="#f9a8d4" opacity={0.85} />
      <Circle cx={70} cy={58} r={3.4} fill="#f9a8d4" opacity={0.85} />
      {/* neck light */}
      <Circle cx={50} cy={87} r={4} fill={theme.success} />
    </Svg>
  );
}

/** Simple X mark for eliminated cells. */
export function XMark({ size, color }: { size: number; color: string }) {
  const pad = size * 0.3;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Line x1={pad} y1={pad} x2={size - pad} y2={size - pad} stroke={color} strokeWidth={Math.max(2, size * 0.07)} strokeLinecap="round" />
      <Line x1={size - pad} y1={pad} x2={pad} y2={size - pad} stroke={color} strokeWidth={Math.max(2, size * 0.07)} strokeLinecap="round" />
    </Svg>
  );
}
