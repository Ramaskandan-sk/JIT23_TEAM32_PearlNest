import React from 'react'

export default function PearlLogo({
  className = 'h-10',
  dark = false,
  showTagline = true,
}) {
  return (
    <div className={`inline-flex flex-col items-center justify-center select-none ${className}`}>
      {/* Exact replica of the reference image text logo:
          PERL in dark navy (#102B38) / white (#FFFFFF in dark mode)
          NEST in vibrant cyan (#20B5D2)
          DENTAL INTELLIGENCE REDEFINED in steel-slate (#718995 / #94A3B8)
      */}
      <svg
        viewBox="0 0 220 54"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-auto max-h-full"
        style={{ minWidth: '135px' }}
      >
        <style>
          {`
            .perlnest-title {
              font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              font-weight: 900;
              font-size: 29px;
              letter-spacing: -0.015em;
            }
            .perlnest-tagline {
              font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              font-weight: 700;
              font-size: 8.5px;
              letter-spacing: 0.19em;
            }
          `}
        </style>

        {/* Line 1: PERLNEST */}
        <text x="110" y="30" textAnchor="middle" className="perlnest-title">
          <tspan fill={dark ? '#FFFFFF' : '#102B38'}>PERL</tspan>
          <tspan fill="#20B5D2" dx="0.5">NEST</tspan>
        </text>

        {/* Line 2: DENTAL INTELLIGENCE REDEFINED */}
        {showTagline && (
          <text
            x="110"
            y="46"
            textAnchor="middle"
            className="perlnest-tagline"
            fill={dark ? '#94A3B8' : '#718995'}
          >
            DENTAL INTELLIGENCE REDEFINED
          </text>
        )}
      </svg>
    </div>
  )
}
