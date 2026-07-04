'use client';

import React from 'react';

/*
 * LaserFlow — TEMPORARILY simplified.
 *
 * The original WebGL/THREE.js beam was removed because its renderer lifecycle
 * crashed under React 19 / Next 15 ("Cannot read properties of null (reading
 * 'trim')" inside renderer.render after dispose). This is a drop-in replacement
 * that renders a lightweight, static CSS beam with the same props/exports, so
 * every page keeps a subtle accent beam without any WebGL.
 *
 * To restore the full animated version later, recover this file from git
 * history (the THREE.js implementation lived here before this change).
 */
export const LaserFlow = ({
  color = '#00BFFF',
  className = '',
  style = {},
  // remaining props are accepted but ignored by the static fallback
  // eslint-disable-next-line no-unused-vars
  ...rest
}) => {
  return (
    <div className={`w-full h-full relative ${className}`} style={style}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          justifyContent: 'center',
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            width: 2,
            height: '55%',
            background: `linear-gradient(to bottom, ${color} 0%, transparent 100%)`,
            opacity: 0.85,
            boxShadow: `0 0 12px 3px ${color}59, 0 0 40px 8px ${color}1f`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            width: 480,
            height: 280,
            background: `radial-gradient(ellipse at top, ${color}14 0%, transparent 70%)`,
          }}
        />
      </div>
    </div>
  );
};

export default LaserFlow;
