'use client'

import Spline from '@splinetool/react-spline'
import { useEffect, useRef, useState } from 'react'

interface SplineSceneProps {
  scene: string
  className?: string
}

export default function SplineScene({ scene, className }: SplineSceneProps) {
  const splineRef = useRef<any>(null)
  const [error, setError] = useState<string | null>(null)

  const disableInteractions = () => {
    try {
      // Find all canvas elements and disable interactions
      const canvases = document.querySelectorAll('canvas')
      canvases.forEach((canvas) => {
        canvas.style.pointerEvents = 'none'
        canvas.style.touchAction = 'none'
        canvas.style.userSelect = 'none'
        canvas.setAttribute('style', 
          `${canvas.getAttribute('style') || ''}; pointer-events: none !important; touch-action: none !important; user-select: none !important;`
        )
      })
    } catch (_) {}
  }

  const handleLoad = (spline: any) => {
    try {
      // Access the Spline application instance
      const app = splineRef.current
      if (app) {
        // Wait a bit for the scene to fully initialize
        setTimeout(() => {
          try {
            // Find the camera and zoom in
            const camera = app.findObjectByName('Camera') || app.findObjectByType('Camera')
            if (camera) {
              // Zoom in by adjusting camera position or zoom property
              // Method 1: Adjust camera position to zoom in (move closer)
              if (camera.position) {
                // Move camera closer to zoom in (adjust these values as needed)
                camera.position.z = camera.position.z * 0.7 // Zoom in by 30%
              }
              
              // Method 2: If camera has zoom property
              if (camera.zoom !== undefined) {
                camera.zoom = camera.zoom * 1.4 // Zoom in by 40%
              }
              
              // Lock the camera so it doesn't move
              if (camera.controls) {
                camera.controls.enabled = false
              }
            }
          } catch (err) {
            console.log('Could not adjust camera:', err)
          }
        }, 200)

        // Disable interactions
        setTimeout(disableInteractions, 50)
      }
    } catch (err) {
      console.error('Error handling Spline load:', err)
      disableInteractions()
    }
  }

  useEffect(() => {
    return () => {
      // 🔥 VERY IMPORTANT: cleanup WebGL
      try {
        splineRef.current?.dispose?.()
      } catch (_) {}
    }
  }, [])

  // Disable interactions after scene loads
  useEffect(() => {
    // Try immediately and also after delays to catch dynamically created canvases
    disableInteractions()
    const timer1 = setTimeout(disableInteractions, 100)
    const timer2 = setTimeout(disableInteractions, 500)
    const timer3 = setTimeout(disableInteractions, 1000)

    // Also watch for new canvas elements
    const observer = new MutationObserver(disableInteractions)
    observer.observe(document.body, { 
      childList: true, 
      subtree: true 
    })

    return () => {
      clearTimeout(timer1)
      clearTimeout(timer2)
      clearTimeout(timer3)
      observer.disconnect()
    }
  }, [])

  return (
    <div 
      className={`absolute inset-0 w-full h-full pointer-events-none ${className || ''}`}
      style={{ pointerEvents: 'none', touchAction: 'none' }}
    >
      {error && (
        <div className="absolute inset-0 flex items-center justify-center text-red-500 z-10 pointer-events-auto">
          Error loading scene
        </div>
      )}

      <div 
        className="w-full h-full pointer-events-none" 
        style={{ 
          pointerEvents: 'none',
          transform: 'scale(1.3)',
          transformOrigin: 'center center'
        }}
      >
        <Spline
          ref={splineRef}
          scene={scene}
          onLoad={handleLoad}
          // @ts-ignore
          onError={(e) => setError(e.message)}
          style={{ 
            width: '100%', 
            height: '100%',
            pointerEvents: 'none',
            touchAction: 'none'
          }}
        />
      </div>
    </div>
  )
}
