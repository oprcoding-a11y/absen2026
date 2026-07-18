import React, { useEffect, useRef } from 'react';

export default function DigitalBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Particles config
    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      alpha: number;
    }> = [];

    const binaryElements: Array<{
      x: number;
      y: number;
      text: string;
      speed: number;
      opacity: number;
      fontSize: number;
    }> = [];

    const numParticles = Math.min(60, Math.floor((width * height) / 30000));
    
    // Initialize particles
    for (let i = 0; i < numParticles; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.random() * 2 + 1,
        alpha: Math.random() * 0.5 + 0.3,
      });
    }

    // Initialize binary streams/motifs
    const binaryWords = ['01', '10', 'SYS_OK', 'AUTH', 'DB_CONN', 'ACTIVE', 'NET_2026', 'SECURE'];
    const numBinaries = 15;
    for (let i = 0; i < numBinaries; i++) {
      binaryElements.push({
        x: Math.random() * width,
        y: Math.random() * height,
        text: binaryWords[Math.floor(Math.random() * binaryWords.length)],
        speed: Math.random() * 0.15 + 0.05,
        opacity: Math.random() * 0.12 + 0.03,
        fontSize: Math.floor(Math.random() * 4) + 9,
      });
    }

    // Track mouse position
    let mouse = { x: -1000, y: -1000, radius: 150 };
    
    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    const handleMouseLeave = () => {
      mouse.x = -1000;
      mouse.y = -1000;
    };

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseleave', handleMouseLeave);
    window.addEventListener('resize', handleResize);

    const drawGrid = () => {
      if (!ctx) return;
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.025)'; // very subtle green grid
      ctx.lineWidth = 1;
      const gridSize = 60;

      // Vertical lines
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // Horizontal lines
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    };

    const updateAndDraw = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // 1. Draw glowing digital grid
      drawGrid();

      // 2. Draw & Update Binary tech strings
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      binaryElements.forEach((el) => {
        el.y += el.speed;
        if (el.y > height) {
          el.y = -20;
          el.x = Math.random() * width;
        }
        ctx.fillStyle = `rgba(16, 185, 129, ${el.opacity})`;
        ctx.font = `bold ${el.fontSize}px "JetBrains Mono", monospace`;
        ctx.fillText(el.text, el.x, el.y);
      });

      // 3. Draw & Update Digitalization Plexus nodes
      particles.forEach((p, index) => {
        p.x += p.vx;
        p.y += p.vy;

        // Bounce boundaries
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Mouse attraction/repulsion slightly
        const dx = mouse.x - p.x;
        const dy = mouse.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < mouse.radius) {
          const force = (mouse.radius - dist) / mouse.radius;
          p.x -= (dx / dist) * force * 0.5;
          p.y -= (dy / dist) * force * 0.5;
        }

        // Draw node
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(16, 185, 129, ${p.alpha})`;
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#10b981';
        ctx.fill();
        ctx.shadowBlur = 0; // reset shadow

        // Connect lines
        for (let j = index + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const distNodes = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (distNodes < 110) {
            const alpha = (110 - distNodes) / 110 * 0.15;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(16, 185, 129, ${alpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        // Connect to mouse
        const distToMouse = Math.hypot(p.x - mouse.x, p.y - mouse.y);
        if (distToMouse < mouse.radius) {
          const alpha = (mouse.radius - distToMouse) / mouse.radius * 0.25;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = `rgba(52, 211, 153, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });

      animationId = requestAnimationFrame(updateAndDraw);
    };

    updateAndDraw();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none -z-10 bg-gradient-to-tr from-[#020617] via-[#0b1329] to-[#042f21]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block opacity-75"
      />
      {/* Dynamic Ambient Blur Orbs */}
      <div className="absolute top-[10%] left-[20%] w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl animate-pulse duration-10000" />
      <div className="absolute bottom-[20%] right-[15%] w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl animate-pulse duration-8000" />
      <div className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-600/5 rounded-full blur-3xl" />
    </div>
  );
}
